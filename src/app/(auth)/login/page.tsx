import { safeCallbackUrl } from "@/modules/auth/domain/callback-url";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export { safeCallbackUrl };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; verified?: string }>;
}) {
  const { callbackUrl, verified } = await searchParams;
  return <LoginForm callbackUrl={safeCallbackUrl(callbackUrl)} verified={verified === "1"} />;
}
