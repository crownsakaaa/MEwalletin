import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getWalletPayload } from "@/lib/wallet";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
  }
  return NextResponse.json(await getWalletPayload(user));
}
