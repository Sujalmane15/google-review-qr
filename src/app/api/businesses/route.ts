import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getStorage } from "@/lib/storage";
import { BusinessInputSchema } from "@/lib/validations";
import { ApprovalStatus } from "@/types";

export async function GET(req: NextRequest) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const storage = getStorage();

  // If client, only return businesses belonging to this client
  if (session.role === "client") {
    const clientBusinesses = await storage.getBusinessesByClient(session.userId);
    return NextResponse.json(clientBusinesses);
  }

  // Admin gets all non-deleted businesses (including pending approvals)
  const businesses = await storage.getAllBusinesses();
  return NextResponse.json(businesses);
}

export async function POST(req: NextRequest) {
  const session = await getSession(req);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const validation = BusinessInputSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid business input", details: validation.error.format() },
        { status: 400 }
      );
    }

    const storage = getStorage();
    const allBusinesses = await storage.getAllBusinesses(false);
    const cleanSlug = validation.data.slug.toLowerCase().trim();
    const existingBySlug = allBusinesses.find((b) => b.slug.toLowerCase() === cleanSlug);
    const existingById = body.id ? allBusinesses.find((b) => b.id === body.id) : undefined;

    if (existingBySlug && body.id && existingBySlug.id !== body.id) {
      return NextResponse.json(
        { error: "A business with this slug already exists." },
        { status: 409 }
      );
    } else if (existingBySlug && !body.id) {
      return NextResponse.json(
        { error: "A business with this slug already exists. Please choose a unique slug." },
        { status: 409 }
      );
    }

    // Ownership enforcement if editing as client
    if (session.role === "client" && existingById && existingById.clientId !== session.userId) {
      return NextResponse.json(
        { error: "Forbidden: You do not have permission to modify this business." },
        { status: 403 }
      );
    }

    // Resolve Category Names
    let parentCategoryName = validation.data.parentCategoryName;
    if (validation.data.parentCategoryId && !parentCategoryName) {
      const parent = await storage.getParentCategoryById(validation.data.parentCategoryId);
      if (parent) parentCategoryName = parent.name;
    }

    let subcategoryName = validation.data.subcategoryName;
    if (validation.data.subcategoryId && !subcategoryName) {
      const sub = await storage.getSubcategoryById(validation.data.subcategoryId);
      if (sub) subcategoryName = sub.name;
    }

    // Determine client owner
    let clientId = session.role === "client"
      ? session.userId
      : validation.data.clientId || existingById?.clientId || session.userId;

    let clientName = session.role === "client"
      ? session.name
      : validation.data.clientName || existingById?.clientName;

    if (session.role === "admin" && clientId && !clientName) {
      const targetUser = await storage.getUserById(clientId);
      if (targetUser) clientName = targetUser.name;
    }

    // Enforce Admin Permission / Approval Policy
    let approvalStatus: ApprovalStatus = "approved";
    let isActive = validation.data.isActive ?? true;
    let approvedBy: string | undefined = existingById?.approvedBy;
    let approvedAt: string | undefined = existingById?.approvedAt;
    let rejectionReason: string | undefined = existingById?.rejectionReason;

    if (session.role === "admin") {
      approvalStatus = "approved";
      approvedBy = session.userId;
      approvedAt = new Date().toISOString();
      rejectionReason = undefined;
    } else {
      // Client/Employee creating a new business or resubmitting a pending/rejected one requires Admin permission
      if (!existingById || existingById.approvalStatus !== "approved") {
        approvalStatus = "pending";
        isActive = false;
        rejectionReason = undefined;
      } else {
        approvalStatus = "approved";
      }
    }

    const saved = await storage.upsertBusiness(
      {
        id: body.id,
        clientId,
        clientName,
        name: validation.data.name,
        slug: cleanSlug,
        parentCategoryId: validation.data.parentCategoryId || undefined,
        parentCategoryName,
        subcategoryId: validation.data.subcategoryId || undefined,
        subcategoryName,
        reviewQuestion: validation.data.reviewQuestion || undefined,
        categoryId: validation.data.subcategoryId || validation.data.categoryId || undefined,
        categoryName: subcategoryName || validation.data.categoryName || undefined,
        googleReviewUrl: validation.data.googleReviewUrl,
        logoUrl: validation.data.logoUrl || undefined,
        description: validation.data.description || undefined,
        accentColor: validation.data.accentColor || "#16a34a",
        customServices: validation.data.customServices || [],
        status: validation.data.status || "active",
        isActive,
        approvalStatus,
        approvedBy,
        approvedAt,
        rejectionReason,
        isPlatformProvider: session.role === "admin" ? (validation.data.isPlatformProvider ?? false) : false,
        contactEmail: validation.data.contactEmail || undefined,
        contactPhone: validation.data.contactPhone || undefined,
        address: validation.data.address || undefined,
      },
      session.userId,
      session.role
    );

    return NextResponse.json(saved, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error saving business";
    console.error("Save business error:", message);
    return NextResponse.json({ error: message || "Failed to save business profile" }, { status: 500 });
  }
}
