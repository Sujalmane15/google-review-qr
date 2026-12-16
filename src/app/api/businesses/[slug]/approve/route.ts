import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getStorage } from "@/lib/storage";
import { ApprovalActionSchema } from "@/lib/validations";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const session = await getSession(req);
  if (!session || session.role !== "admin") {
    return NextResponse.json(
      { error: "Unauthorized: Admin permission required to approve or reject businesses." },
      { status: 403 }
    );
  }

  try {
    const { slug } = await context.params;
    const body = await req.json();
    const validation = ApprovalActionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid approval action", details: validation.error.format() },
        { status: 400 }
      );
    }

    const storage = getStorage();
    const businesses = await storage.getAllBusinesses(false);
    const target = businesses.find(
      (b) => b.id === slug || b.slug.toLowerCase() === slug.toLowerCase()
    );

    if (!target) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 });
    }

    const updated =
      validation.data.action === "approve"
        ? await storage.approveBusiness(target.id, session.userId)
        : await storage.rejectBusiness(target.id, session.userId, validation.data.reason);

    if (!updated) {
      return NextResponse.json({ error: "Failed to update approval status" }, { status: 500 });
    }

    return NextResponse.json(updated, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error processing approval";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
