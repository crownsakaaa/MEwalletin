import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getDb, queryOne, runSql } from "./db";
import { verifySecret } from "./crypto";

export const SESSION_COOKIE = "mew_sid";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  pin_hash: string;
  balance: number;
  card_number: string;
  card_cvv: string;
  card_expiry: string;
  frozen: number;
  theme: string;
  lang: string;
  clerk_id?: string | null;
  setup_completed?: number;
  birth_date?: string | null;
  created_at: number;
}

export interface ClerkProfile {
  clerkId: string;
  name: string;
  email: string;
}

export interface AuthState {
  user: UserRow | null;
  needsSetup: boolean;
  clerkProfile: ClerkProfile | null;
  viaClerk: boolean;
}

export function isClerkConfigured(): boolean {
  const pk = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "";
  const sk = process.env.CLERK_SECRET_KEY || "";
  return pk.startsWith("pk_") && sk.startsWith("sk_");
}

export async function createSession(userId: string): Promise<string> {
  const db = await getDb();
  const token = randomBytes(32).toString("hex");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await runSql(
    "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
    [token, userId, expiresAt],
    db
  );
  return token;
}

export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await runSql("DELETE FROM sessions WHERE token = ?", [token], db);
  }
  store.delete(SESSION_COOKIE);
}

export async function getAuthState(): Promise<AuthState> {
  const db = await getDb();

  // 1. Check local session cookie (used by demo accounts & email/phone login)
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const localUser = await queryOne<UserRow>(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ?`,
      [token, Date.now()],
      db
    );

    if (localUser) {
      return {
        user: localUser,
        needsSetup: localUser.setup_completed === 0,
        clerkProfile: null,
        viaClerk: false,
      };
    }
  }

  // 2. Check Clerk session if Clerk keys are configured
  if (isClerkConfigured()) {
    try {
      const { userId } = await auth();
      if (userId) {
        let user = await queryOne<UserRow>(
          "SELECT * FROM users WHERE clerk_id = ?",
          [userId],
          db
        );

        const cu = await currentUser();
        const primaryEmail =
          cu?.emailAddresses.find((e) => e.id === cu.primaryEmailAddressId)?.emailAddress ||
          cu?.emailAddresses[0]?.emailAddress ||
          "";
        const fullName =
          [cu?.firstName, cu?.lastName].filter(Boolean).join(" ").trim() ||
          cu?.username ||
          primaryEmail.split("@")[0] ||
          "Pengguna";

        // Link existing account with same email if not linked yet
        if (!user && primaryEmail) {
          const byEmail = await queryOne<UserRow>(
            "SELECT * FROM users WHERE lower(email) = ?",
            [primaryEmail.toLowerCase()],
            db
          );
          if (byEmail) {
            await runSql(
              "UPDATE users SET clerk_id = ? WHERE id = ?",
              [userId, byEmail.id],
              db
            );
            user = { ...byEmail, clerk_id: userId };
          }
        }

        if (user) {
          return {
            user,
            needsSetup: user.setup_completed === 0,
            clerkProfile: { clerkId: userId, name: fullName, email: primaryEmail },
            viaClerk: true,
          };
        }

        return {
          user: null,
          needsSetup: true,
          clerkProfile: { clerkId: userId, name: fullName, email: primaryEmail },
          viaClerk: true,
        };
      }
    } catch {
      // ignore Clerk lookup errors if misconfigured
    }
  }

  return { user: null, needsSetup: false, clerkProfile: null, viaClerk: false };
}

export async function getSessionUser(): Promise<UserRow | null> {
  const state = await getAuthState();
  if (!state.user || state.needsSetup) return null;
  return state.user;
}

export function assertValidPin(user: UserRow, pin: unknown): string | null {
  if (typeof pin !== "string" || !/^\d{6}$/.test(pin)) {
    return "PIN transaksi harus 6 digit angka.";
  }
  if (!verifySecret(pin, user.pin_hash)) {
    return "PIN transaksi salah.";
  }
  return null;
}
