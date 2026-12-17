import { VerifyForm } from "./verify-form";

export const metadata = { title: "Verify email" };

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; email?: string }>;
}) {
  const { token, email } = await searchParams;
  return <VerifyForm initialToken={token ?? ""} initialEmail={email ?? ""} />;
}
