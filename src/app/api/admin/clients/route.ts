import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { isAdmin } from "@/lib/auth";
import { getStorage } from "@/lib/storage";
import { ClientRegisterSchema } from "@/lib/validations";

export async function GET(req: NextRequest) {
  try {
    const isUserAdmin = await isAdmin(req);
    if (!isUserAdmin) {
      return NextResponse.json({ error: "Unauthorized: Admin privileges required." }, { status: 403 });
    }

    const storage = getStorage();
    const users = await storage.getAllUsers();
    const allBusinesses = await storage.getAllBusinesses(false);

    const clientsWithCount = users.map((u) => {
      const bizCount = allBusinesses.filter((b) => b.clientId === u.id).length;
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        companyName: u.companyName,
        phone: u.phone,
        businessCount: bizCount,
        createdAt: u.createdAt,
      };
    });

    return NextResponse.json(clientsWithCount);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error fetching clients";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const isUserAdmin = await isAdmin(req);
    if (!isUserAdmin) {
      return NextResponse.json({ error: "Unauthorized: Admin privileges required." }, { status: 403 });
    }

    const body = await req.json();
    const validation = ClientRegisterSchema.safeParse(body);

    if (!validation.success) {
      const firstIssue = validation.error.issues[0]?.message || "Invalid client data";
      return NextResponse.json(
        { error: firstIssue, details: validation.error.format() },
        { status: 400 }
      );
    }

    const { name, email, password, companyName, phone } = validation.data;
    const storage = getStorage();

    const existing = await storage.getUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email address already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await storage.upsertUser({
      name,
      email,
      passwordHash,
      role: "client",
      companyName: companyName || name,
      phone,
    });

    return NextResponse.json(
      {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
        companyName: created.companyName,
        phone: created.phone,
        businessCount: 0,
        createdAt: created.createdAt,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error creating client account";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
