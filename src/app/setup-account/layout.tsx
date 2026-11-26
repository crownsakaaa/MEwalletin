import { redirect } from "next/navigation";
import { getAuthState } from "@/lib/auth";
import { SetupProvider } from "@/components/setup/SetupProvider";

export const dynamic = "force-dynamic";

export default async function SetupAccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const state = await getAuthState();

  if (!state.user && !state.clerkProfile) {
    redirect("/");
  }

  if (state.user && !state.needsSetup) {
    redirect("/dashboard");
  }

  const initialName = state.clerkProfile?.name || state.user?.name || "";
  const email = state.clerkProfile?.email || state.user?.email || "";

  return (
    <SetupProvider initialName={initialName} email={email}>
      {children}
    </SetupProvider>
  );
}
