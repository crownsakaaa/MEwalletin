"use client";

import { useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

interface LogoutRowProps {
  viaClerk?: boolean;
  clerkEnabled?: boolean;
  isEn?: boolean;
}

function ClerkLogoutRow({ isEn = false }: { isEn?: boolean }) {
  const { signOut } = useClerk();
  const router = useRouter();

  async function onLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    await signOut({ redirectUrl: "/" });
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={onLogout}
      className="w-full px-5 py-4 flex items-center gap-4 text-left cursor-pointer"
    >
      <LogOut className="w-5 h-5 text-[var(--red)] shrink-0" />
      <span>
        <b className="block text-[15px] text-[var(--red)]">
          {isEn ? "Sign out" : "Keluar dari akun"}
        </b>
        <small className="block text-xs text-[var(--mute)]">
          {isEn ? "Sign out from Clerk & MEwalletin session." : "Keluar dari sesi Clerk & MEwalletin."}
        </small>
      </span>
    </button>
  );
}

export function LogoutRow({ viaClerk, clerkEnabled, isEn = false }: LogoutRowProps) {
  const router = useRouter();

  if (viaClerk && clerkEnabled) {
    return <ClerkLogoutRow isEn={isEn} />;
  }

  async function onLocalLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={onLocalLogout}
      className="w-full px-5 py-4 flex items-center gap-4 text-left cursor-pointer"
    >
      <LogOut className="w-5 h-5 text-[var(--red)] shrink-0" />
      <span>
        <b className="block text-[15px] text-[var(--red)]">
          {isEn ? "Sign out" : "Keluar dari akun"}
        </b>
        <small className="block text-xs text-[var(--mute)]">
          {isEn
            ? "You will need to sign in again to access this account."
            : "Kamu perlu masuk lagi untuk membuka akun ini."}
        </small>
      </span>
    </button>
  );
}
