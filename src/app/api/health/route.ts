import { NextResponse } from "next/server";
import { getStorage, isPostgresConfigured } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const storage = getStorage();
    const parents = await storage.getAllParentCategories();
    const pgConnected = isPostgresConfigured();

    return NextResponse.json({
      status: "ok",
      storage: pgConnected ? "postgresql" : "local_json",
      persistentCloud: pgConnected,
      parentCategoriesCount: parents.length,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Health check failed";
    return NextResponse.json(
      { status: "error", error: message, timestamp: new Date().toISOString() },
      { status: 500 }
    );
  }
}
