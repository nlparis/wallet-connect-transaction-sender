import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    // Server-side debug log so WalletConnect send attempts are visible in terminal.
    console.log("[walletconnect-debug]", payload);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[walletconnect-debug] Failed to parse payload", error);
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
