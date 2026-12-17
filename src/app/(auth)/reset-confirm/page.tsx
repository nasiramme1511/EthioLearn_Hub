import { ResetConfirmForm } from "./reset-confirm-form";

export const metadata = { title: "Choose new password" };

export default async function ResetConfirmPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <ResetConfirmForm initialToken={token ?? ""} />;
}
