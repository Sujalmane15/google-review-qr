import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { checkLoginRateLimit, setAuthCookie, setAdminSessionCookie, verifyAdminPassword } from "@/lib/auth";
import { getStorage } from "@/lib/storage";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "127.0.0.1";
    const rateCheck = checkLoginRateLimit(ip);

    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again in 15 minutes." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : undefined;
    const password = typeof body.password === "string" ? body.password : "";

    if (!password || password.length > 128) {
      return NextResponse.json({ error: "Valid password is required" }, { status: 400 });
    }

    const storage = getStorage();

    // 1. If email is provided, verify the actual persisted user record
    if (email) {
      const user = await storage.getUserByEmail(email);

      if (!user) {
        // Timing-safe dummy compare to prevent user enumeration attacks
        await bcrypt.compare(password, "$2b$12$exQec3nmzaEGwBSQtlQTVe12kOJl4SDrjJrLPOCG3fxdma/SCCwQW");
        return NextResponse.json(
          { error: "Invalid email or password", remainingAttempts: rateCheck.remainingAttempts },
          { status: 401 }
        );
      }

      // If persisted user is an admin, allow either env ADMIN_PASSWORD or their bcrypt passwordHash
      if (user.role === "admin") {
        const isEnvAdminPass = await verifyAdminPassword(password).catch(() => false);
        const isHashValid = user.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;

        if (isEnvAdminPass || isHashValid) {
          const response = NextResponse.json({
            success: true,
            role: "admin",
            user: {
              id: user.id,
              email: user.email,
              name: user.name,
              role: "admin",
            },
          });
          return await setAuthCookie(response, {
            userId: user.id,
            email: user.email,
            name: user.name,
            role: "admin",
          });
        }

        return NextResponse.json(
          { error: "Invalid email or password", remainingAttempts: rateCheck.remainingAttempts },
          { status: 401 }
        );
      }

      // Standard client authentication requires a valid stored passwordHash
      if (!user.passwordHash) {
        return NextResponse.json(
          { error: "Invalid email or password", remainingAttempts: rateCheck.remainingAttempts },
          { status: 401 }
        );
      }

      const isValid = await bcrypt.compare(password, user.passwordHash);

      if (isValid) {
        const response = NextResponse.json({
          success: true,
          role: user.role,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            companyName: user.companyName,
          },
        });
        return await setAuthCookie(response, {
          userId: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        });
      }

      return NextResponse.json(
        { error: "Invalid email or password", remainingAttempts: rateCheck.remainingAttempts },
        { status: 401 }
      );
    }

    // 2. Pure password provided (legacy admin login)
    const isAdminValid = await verifyAdminPassword(password);
    if (!isAdminValid) {
      return NextResponse.json(
        {
          error: "Invalid credentials",
          remainingAttempts: rateCheck.remainingAttempts,
        },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      success: true,
      role: "admin",
      message: "Logged in successfully as Administrator",
    });
    return await setAdminSessionCookie(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Authentication error";
    console.error("Login route error:", message);
    return NextResponse.json({ error: "Server authentication error" }, { status: 500 });
  }
}
