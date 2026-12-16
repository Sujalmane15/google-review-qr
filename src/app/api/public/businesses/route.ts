import { NextResponse } from "next/server";
import { getStorage } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const storage = getStorage();
    const businesses = await storage.getPublicBusinesses();
    return NextResponse.json(businesses);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error fetching public businesses";
    console.error("Public businesses GET error:", message);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
