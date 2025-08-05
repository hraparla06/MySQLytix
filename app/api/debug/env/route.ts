import { NextRequest, NextResponse } from "next/server"
import { auth0 } from "@/lib/auth0"

export async function GET(request: NextRequest) {
  // Get session following official Auth0 documentation pattern
  const session = await auth0.getSession();
  
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  return NextResponse.json({
    DB_HOST: process.env.DB_HOST || 'NOT_SET',
    DB_PORT: process.env.DB_PORT || 'NOT_SET',
    DB_USER: process.env.DB_USER || 'NOT_SET',
    DB_PASSWORD: process.env.DB_PASSWORD ? 'SET' : 'NOT_SET',
    NODE_ENV: process.env.NODE_ENV || 'NOT_SET'
  })
}
