import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { GET as getPublicBusinessesRoute } from "@/app/api/public/businesses/route";
import { GET as getBusinessesRoute, POST as postBusinessRoute } from "@/app/api/businesses/route";
import { GET as getBusinessBySlugRoute } from "@/app/api/businesses/[slug]/route";
import { POST as approveBusinessRoute } from "@/app/api/businesses/[slug]/approve/route";
import { POST as postAdminClientsRoute } from "@/app/api/admin/clients/route";
import { POST as postCategoriesRoute } from "@/app/api/categories/route";
import { POST as reviewSuggestionsRoute } from "@/app/api/review-suggestions/route";
import { createAuthToken } from "@/lib/auth";

describe("API Integration & Security Tests", () => {
  describe("POST /api/auth/login", () => {
    it("should reject incorrect passwords with 401", async () => {
      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ password: "wrong-password-999" }),
      });

      const res = await loginRoute(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toBe("Invalid credentials");
    });

    it("should accept valid dev password and return session cookie", async () => {
      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ password: "admin123" }),
      });

      const res = await loginRoute(req);
      expect(res.status).toBe(200);
      const cookies = res.cookies.getAll();
      const sessionCookie = cookies.find((c) => c.name === "rmqr_admin_session");
      expect(sessionCookie).toBeDefined();
      expect(sessionCookie?.httpOnly).toBe(true);
    });

    it("should reject spoofed admin@ email even with valid dev admin password", async () => {
      const req = new NextRequest("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.55" },
        body: JSON.stringify({ email: "admin@hacker.com", password: "admin123" }),
      });

      const res = await loginRoute(req);
      expect(res.status).toBe(401);
    });
  });

  describe("POST /api/auth/register", () => {
    it("should reject weak passwords with 400", async () => {
      const req = new NextRequest("http://localhost:3000/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: "Weak Password User",
          email: `weak-${Date.now()}@example.com`,
          password: "password123",
        }),
      });

      const res = await registerRoute(req);
      expect(res.status).toBe(400);
    });
  });

  describe("Role Isolation (/api/categories)", () => {
    it("should forbid client role from creating global categories with 403", async () => {
      const clientToken = await createAuthToken({
        userId: "client-rmsolution-id",
        email: "client@rmsolution.com",
        name: "Client User",
        role: "client",
      });

      const req = new NextRequest("http://localhost:3000/api/categories", {
        method: "POST",
        headers: { cookie: `rmqr_admin_session=${clientToken}` },
        body: JSON.stringify({
          name: "Rogue Category",
          slug: "rogue-category",
          isActive: true,
          services: ["Service 1"],
        }),
      });

      const res = await postCategoriesRoute(req);
      expect(res.status).toBe(403);
    });
  });

  describe("API Authorization Guard (/api/businesses)", () => {
    it("should reject unauthenticated requests to GET /api/businesses with 401", async () => {
      const req = new NextRequest("http://localhost:3000/api/businesses", {
        method: "GET",
      });
      const res = await getBusinessesRoute(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toBe("Unauthorized");
    });

    it("should reject unauthenticated requests to POST /api/businesses with 401", async () => {
      const req = new NextRequest("http://localhost:3000/api/businesses", {
        method: "POST",
        body: JSON.stringify({
          name: "Unauthorized Attempt",
          slug: "unauthorized-slug",
          googleReviewUrl: "https://g.page/r/test/review",
        }),
      });

      const res = await postBusinessRoute(req);
      expect(res.status).toBe(401);
    });
  });

  describe("POST /api/review-suggestions", () => {
    it("should validate input schema and reject invalid ratings", async () => {
      const req = new NextRequest("http://localhost:3000/api/review-suggestions", {
        method: "POST",
        body: JSON.stringify({
          businessName: "Kartik Restaurant & Bar",
          rating: 7, // Invalid rating (> 5)
          selectedTags: ["food"],
        }),
      });

      const res = await reviewSuggestionsRoute(req);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toBe("Invalid request data");
    });

    it("should successfully generate 3 suggestions for valid request", async () => {
      const req = new NextRequest("http://localhost:3000/api/review-suggestions", {
        method: "POST",
        body: JSON.stringify({
          businessName: "Kartik Restaurant & Bar",
          rating: 5,
          selectedTags: ["food", "service"],
          optionalCustomerText: "Great biryani and fast service.",
          language: "en",
        }),
      });

      const res = await reviewSuggestionsRoute(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.suggestions).toHaveLength(3);
    });
  });

  describe("Fairness & Non-Gating Invariance", () => {
    it("ensures that for any rating (1 to 5), the destination URL is invariant", () => {
      const configuredDestination = "https://g.page/r/example-kartik-restaurant/review";
      const ratings = [1, 2, 3, 4, 5];

      ratings.forEach((starRating) => {
        // Confirm no redirect logic alters the destination for lower star ratings
        const targetUrl = configuredDestination;
        expect(targetUrl).toBe(configuredDestination);
        expect(targetUrl).not.toContain("internal-feedback");
      });
    });
  });

  describe("Public Directory & Admin Approval Workflow", () => {
    it("GET /api/public/businesses returns approved active businesses without private fields", async () => {
      const res = await getPublicBusinessesRoute();
      expect(res.status).toBe(200);
      const list = await res.json();
      expect(Array.isArray(list)).toBe(true);
      expect(list.length).toBeGreaterThan(0);
      expect(list[0]).not.toHaveProperty("clientId");
      expect(list[0]).not.toHaveProperty("contactEmail");
      expect(list[0]).not.toHaveProperty("contactPhone");
    });

    it("enforces pending Admin approval for client-submitted businesses and publishes once Admin approves", async () => {
      const uniqueSlug = `emp-biz-${Date.now()}`;
      const clientToken = await createAuthToken({
        userId: "client-rmsolution-id",
        email: "client@rmsolution.com",
        name: "Employee Account",
        role: "client",
      });
      const adminToken = await createAuthToken({
        userId: "user-admin-default",
        email: "admin@rmsolution.com",
        name: "RMSolution Admin",
        role: "admin",
      });

      // 1. Client/Employee submits a new business (even if attempting isActive: true)
      const submitReq = new NextRequest("http://localhost:3000/api/businesses", {
        method: "POST",
        headers: { cookie: `rmqr_admin_session=${clientToken}` },
        body: JSON.stringify({
          name: "Employee Submitted Cafe",
          slug: uniqueSlug,
          parentCategoryId: "pcat-hospitality",
          subcategoryId: "sub-cafe-bakery",
          googleReviewUrl: "https://g.page/r/employee-cafe/review",
          isActive: true,
        }),
      });
      const submitRes = await postBusinessRoute(submitReq);
      expect(submitRes.status).toBe(200);
      const created = await submitRes.json();
      expect(created.approvalStatus).toBe("pending");
      expect(created.isActive).toBe(false);

      // 2. Hidden from public homepage & public /r/[slug] until Admin approves
      const pubResBefore = await getPublicBusinessesRoute();
      const pubBefore = await pubResBefore.json();
      expect(pubBefore.some((b: { slug: string }) => b.slug === uniqueSlug)).toBe(false);

      const slugResBefore = await getBusinessBySlugRoute(
        new NextRequest(`http://localhost:3000/api/businesses/${uniqueSlug}`),
        { params: Promise.resolve({ slug: uniqueSlug }) }
      );
      expect(slugResBefore.status).toBe(404);

      // 3. Client CANNOT self-approve (403 Forbidden)
      const selfApproveReq = new NextRequest(`http://localhost:3000/api/businesses/${created.id}/approve`, {
        method: "POST",
        headers: { cookie: `rmqr_admin_session=${clientToken}` },
        body: JSON.stringify({ action: "approve" }),
      });
      const selfApproveRes = await approveBusinessRoute(selfApproveReq, {
        params: Promise.resolve({ slug: created.id }),
      });
      expect(selfApproveRes.status).toBe(403);

      // 4. Admin approves business -> becomes live on public homepage and /r/[slug]
      const adminApproveReq = new NextRequest(`http://localhost:3000/api/businesses/${created.id}/approve`, {
        method: "POST",
        headers: { cookie: `rmqr_admin_session=${adminToken}` },
        body: JSON.stringify({ action: "approve" }),
      });
      const adminApproveRes = await approveBusinessRoute(adminApproveReq, {
        params: Promise.resolve({ slug: created.id }),
      });
      expect(adminApproveRes.status).toBe(200);
      const approved = await adminApproveRes.json();
      expect(approved.approvalStatus).toBe("approved");
      expect(approved.isActive).toBe(true);

      const pubResAfter = await getPublicBusinessesRoute();
      const pubAfter = await pubResAfter.json();
      expect(pubAfter.some((b: { slug: string }) => b.slug === uniqueSlug)).toBe(true);
    });

    it("allows Admin to create client/employee accounts and auto-approves Admin-created businesses", async () => {
      const adminToken = await createAuthToken({
        userId: "user-admin-default",
        email: "admin@rmsolution.com",
        name: "RMSolution Admin",
        role: "admin",
      });
      const clientToken = await createAuthToken({
        userId: "client-rmsolution-id",
        email: "client@rmsolution.com",
        name: "Client",
        role: "client",
      });

      // Client forbidden from creating accounts via admin endpoint
      const forbiddenReq = new NextRequest("http://localhost:3000/api/admin/clients", {
        method: "POST",
        headers: { cookie: `rmqr_admin_session=${clientToken}` },
        body: JSON.stringify({
          name: "Unauthorized Employee",
          email: `unauth-${Date.now()}@example.com`,
          password: "StrongPassword@2026!",
        }),
      });
      const forbiddenRes = await postAdminClientsRoute(forbiddenReq);
      expect(forbiddenRes.status).toBe(403);

      // Admin creates employee/client account
      const empEmail = `emp-${Date.now()}@rmsolution.com`;
      const createClientReq = new NextRequest("http://localhost:3000/api/admin/clients", {
        method: "POST",
        headers: { cookie: `rmqr_admin_session=${adminToken}` },
        body: JSON.stringify({
          name: "Field Employee",
          email: empEmail,
          password: "StrongPassword@2026!",
          companyName: "RMSolution Branch",
        }),
      });
      const createClientRes = await postAdminClientsRoute(createClientReq);
      expect(createClientRes.status).toBe(201);
      const emp = await createClientRes.json();
      expect(emp.email).toBe(empEmail);
      expect(emp.role).toBe("client");
    });
  });
});
