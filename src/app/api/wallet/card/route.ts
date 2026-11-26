import { NextResponse } from "next/server";
import { getSessionUser, UserRow } from "@/lib/auth";
import { getDb, queryOne, runSql } from "@/lib/db";
import { getWalletPayload } from "@/lib/wallet";

export async function PATCH() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  const db = await getDb();
  const nextFrozen = user.frozen ? 0 : 1;
  await runSql("UPDATE users SET frozen = ? WHERE id = ?", [nextFrozen, user.id], db);

  const updated = (await queryOne<UserRow>("SELECT * FROM users WHERE id = ?", [user.id], db))!;
  return NextResponse.json({ ok: true, wallet: await getWalletPayload(updated) });
}
