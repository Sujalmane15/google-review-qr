import { describe, it, expect, beforeAll } from "vitest";
import path from "path";
import fs from "fs/promises";
import { JsonStorageAdapter } from "@/lib/storage/json-adapter";
import {
  PostgresStorageAdapter,
  sanitizePostgresConnectionString,
} from "@/lib/storage/postgres-adapter";

describe("Storage Adapter (Local Dev & Verification)", () => {
  const testDbPath = path.join(process.cwd(), "data", "test-businesses.json");
  let adapter: JsonStorageAdapter;

  beforeAll(async () => {
    // Clean up test file if exists
    try {
      await fs.unlink(testDbPath);
    } catch {
      // Ignore
    }
    adapter = new JsonStorageAdapter(testDbPath);
    await adapter.init();
  });

  it("should initialize with the seed business 'RMSolution Tech'", async () => {
    const rmsolution = await adapter.getBusinessBySlug("rmsolution-tech");
    expect(rmsolution).not.toBeNull();
    expect(rmsolution?.name).toBe("RMSolution Tech");
    expect(rmsolution?.categoryName).toBe("IT & Technology Companies");
  });

  it("should create a new business profile", async () => {
    const created = await adapter.upsertBusiness({
      name: "Spice Symphony",
      slug: "spice-symphony",
      googleReviewUrl: "https://g.page/r/spice-symphony/review",
      description: "Fine Indian dining",
      accentColor: "#f59e0b",
    });

    expect(created.id).toBeDefined();
    expect(created.slug).toBe("spice-symphony");

    const fetched = await adapter.getBusinessBySlug("spice-symphony");
    expect(fetched?.name).toBe("Spice Symphony");
  });

  it("should update an existing business profile", async () => {
    const existing = await adapter.getBusinessBySlug("spice-symphony");
    expect(existing).not.toBeNull();

    const updated = await adapter.upsertBusiness({
      id: existing!.id,
      name: "Spice Symphony Premium",
      slug: "spice-symphony",
      googleReviewUrl: existing!.googleReviewUrl,
      description: "Updated description",
    });

    expect(updated.name).toBe("Spice Symphony Premium");
    expect(updated.description).toBe("Updated description");
  });

  it("should delete a business by id", async () => {
    const toDelete = await adapter.getBusinessBySlug("spice-symphony");
    expect(toDelete).not.toBeNull();

    const deleted = await adapter.deleteBusiness(toDelete!.id);
    expect(deleted).toBe(true);

    const check = await adapter.getBusinessBySlug("spice-symphony");
    expect(check).toBeNull();
  });

  it("should persist records across simulated server restarts", async () => {
    // 1. Create a business on the first adapter instance
    await adapter.upsertBusiness({
      name: "Restart Resilience Bistro",
      slug: "restart-resilience-bistro",
      googleReviewUrl: "https://g.page/r/restart-resilience/review",
      description: "Persists through restarts",
    });

    // 2. Simulate complete server shutdown & fresh restart by initializing a brand new adapter instance
    const restartedAdapter = new JsonStorageAdapter(testDbPath);
    await restartedAdapter.init();

    // 3. Confirm that the record created before shutdown persists intact
    const persisted = await restartedAdapter.getBusinessBySlug("restart-resilience-bistro");
    expect(persisted).not.toBeNull();
    expect(persisted?.name).toBe("Restart Resilience Bistro");
    expect(persisted?.description).toBe("Persists through restarts");
  });
});

describe("PostgresStorageAdapter Initialization & SSL Safety", () => {
  it("sanitizes sslmode query params from Supabase/Vercel connection strings", () => {
    const raw =
      "postgres://postgres.abc:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require&supa=base-pooler.x";
    const { cleanUrl, useSsl } = sanitizePostgresConnectionString(raw);
    expect(useSsl).toBe(true);
    expect(cleanUrl).not.toContain("sslmode=");
    expect(cleanUrl).toContain("supa=base-pooler.x");
  });

  it("initializes and seeds empty Postgres tables without infinite recursion and deduplicates concurrent init calls", async () => {
    const adapter = new PostgresStorageAdapter(
      "postgres://postgres:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require"
    );

    let ddlCalls = 0;
    const mockQuery = async (sql: string, params?: unknown[]) => {
      if (sql.includes("CREATE TABLE IF NOT EXISTS")) {
        ddlCalls += 1;
        return { rows: [], rowCount: 0 };
      }
      if (sql.includes("SELECT COUNT(*)")) {
        return { rows: [{ count: "0" }], rowCount: 1 };
      }
      if (sql.includes("INSERT INTO users")) {
        return {
          rows: [
            {
              id: params?.[0],
              email: params?.[1],
              passwordHash: params?.[2],
              name: params?.[3],
              role: params?.[4],
              companyName: params?.[5],
              phone: params?.[6],
              createdAt: params?.[7],
              updatedAt: params?.[7],
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.includes("INSERT INTO parent_categories")) {
        return {
          rows: [
            {
              id: params?.[0],
              name: params?.[1],
              slug: params?.[2],
              icon: params?.[3],
              description: params?.[4],
              isActive: params?.[5],
              displayOrder: params?.[6],
              createdAt: params?.[7],
              updatedAt: params?.[7],
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.includes("INSERT INTO subcategories")) {
        return {
          rows: [
            {
              id: params?.[0],
              parentId: params?.[1],
              name: params?.[2],
              slug: params?.[3],
              description: params?.[4],
              reviewQuestion: params?.[5],
              services: params?.[6],
              placeholderText: params?.[7],
              isActive: params?.[8],
              displayOrder: params?.[9],
              createdAt: params?.[10],
              updatedAt: params?.[10],
            },
          ],
          rowCount: 1,
        };
      }
      if (sql.includes("INSERT INTO businesses")) {
        return {
          rows: [
            {
              id: params?.[0],
              clientId: params?.[1],
              clientName: params?.[2],
              name: params?.[3],
              slug: params?.[4],
              parentCategoryId: params?.[5],
              parentCategoryName: params?.[6],
              subcategoryId: params?.[7],
              subcategoryName: params?.[8],
              categoryId: params?.[9],
              categoryName: params?.[10],
              reviewQuestion: params?.[11],
              isPlatformProvider: params?.[12],
              googleReviewUrl: params?.[13],
              logoUrl: params?.[14],
              description: params?.[15],
              accentColor: params?.[16],
              customServices: params?.[17],
              status: params?.[18],
              isActive: params?.[19],
              approvalStatus: params?.[20],
              approvedBy: params?.[21],
              approvedAt: params?.[22],
              rejectionReason: params?.[23],
              contactEmail: params?.[24],
              contactPhone: params?.[25],
              address: params?.[26],
              createdAt: params?.[27],
              updatedAt: params?.[27],
            },
          ],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    };

    // Replace internal pool.query with mockQuery
    (adapter as unknown as { pool: { query: typeof mockQuery } }).pool = { query: mockQuery };

    // Simulate concurrent cold-start calls
    await Promise.all([adapter.init(), adapter.init(), adapter.init()]);
    expect(ddlCalls).toBe(1);
  });
});
