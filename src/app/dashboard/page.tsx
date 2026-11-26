import { redirect } from "next/navigation";
import { getAuthState, isClerkConfigured } from "@/lib/auth";
import { getWalletPayload } from "@/lib/wallet";
import { WalletApp } from "@/components/wallet/WalletApp";
import { WalletData } from "@/types/wallet";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const state = await getAuthState();
  if (state.needsSetup) {
    redirect("/setup-account");
  }
  if (!state.user) {
    redirect("/");
  }
  const initialData = (await getWalletPayload(state.user)) as unknown as WalletData;
  return (
    <WalletApp
      initialData={initialData}
      viaClerk={state.viaClerk}
      clerkEnabled={isClerkConfigured()}
    />
  );
}
