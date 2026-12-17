import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { ok } from "@/lib/validation/api";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok({ status: "healthy", database: "available" });
  } catch (error) {
    console.error("Health probe database query failed", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVICE_UNAVAILABLE", message: "Health check failed" } },
      { status: 503 },
    );
  }
}
