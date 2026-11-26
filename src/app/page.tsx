import { redirect } from "next/navigation";
import { getAuthState, isClerkConfigured } from "@/lib/auth";
import { LandingAuth } from "@/components/LandingAuth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const state = await getAuthState();
  if (state.needsSetup) {
    redirect("/setup-account");
  }
  if (state.user) {
    redirect("/dashboard");
  }
  return <LandingAuth clerkEnabled={isClerkConfigured()} />;
}
