import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { isClerkConfigured } from "@/lib/auth";
import { BrandMark } from "@/components/BrandMark";

export const dynamic = "force-dynamic";

export default function ClerkSignInPage() {
  const configured = isClerkConfigured();

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] grid place-items-center p-6">
      <div className="w-full max-w-[440px] flex flex-col items-center gap-6">
        <Link href="/" className="flex items-center gap-2.5 font-bold text-xl">
          <BrandMark size={34} />
          <span>MEwalletin</span>
        </Link>

        {configured ? (
          <SignIn
            fallbackRedirectUrl="/setup-account"
            signUpUrl="/sign-up"
          />
        ) : (
          <div className="w-full rounded-[28px] bg-[var(--panel)] p-6 space-y-4">
            <h1 className="text-xl font-bold m-0">Key Clerk belum dipasang</h1>
            <p className="text-sm text-[var(--mute)] m-0 leading-relaxed">
              Untuk mengaktifkan login Clerk (Google / Email OTP), tambahkan{" "}
              <code className="text-[var(--lime)]">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> dan{" "}
              <code className="text-[var(--lime)]">CLERK_SECRET_KEY</code> dari{" "}
              <b>dashboard.clerk.com</b> ke file <code className="text-[var(--text)]">.env.local</code>, lalu restart server.
            </p>
            <Link
              href="/"
              className="block text-center bg-[var(--lime)] text-[var(--onlime)] font-semibold rounded-full py-3.5 text-sm"
            >
              Kembali ke halaman masuk
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
