import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export function hashSecret(secret: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(secret, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifySecret(secret: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = scryptSync(secret, salt, 32);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

export function generateId(prefix = "id"): string {
  return `${prefix}_${randomBytes(8).toString("hex")}`;
}

export function generateRefCode(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `MEW-${ymd}-${suffix}`;
}

export function generateCardNumber(): string {
  const g1 = "4378";
  const rand4 = () => String(1000 + Math.floor(Math.random() * 9000));
  return `${g1} ${rand4()} ${rand4()} ${rand4()}`;
}

export function generatePlnToken(): string {
  return Array.from({ length: 5 }, () => String(1000 + Math.floor(Math.random() * 9000))).join(" ");
}
