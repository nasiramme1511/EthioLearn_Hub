import { createTransport } from "nodemailer";
import { errors } from "@/lib/validation/errors";

interface SmtpConfig {
  host: string;
  port: number;
  from: string;
  appUrl: URL;
  auth?: { user: string; pass: string };
}

function getSmtpConfig(): SmtpConfig {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const portValue = process.env.SMTP_PORT?.trim();
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  const appUrlValue = process.env.AUTH_URL || process.env.NEXT_PUBLIC_APP_URL;

  if (!host || !from) {
    throw errors.serviceUnavailable("Email verification is not configured. Please contact support.");
  }

  const port = portValue ? Number(portValue) : 587;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw errors.serviceUnavailable("Email verification is not configured correctly. Please contact support.");
  }
  if (Boolean(user) !== Boolean(password)) {
    throw errors.serviceUnavailable("Email verification is not configured correctly. Please contact support.");
  }

  let appUrl: URL;
  try {
    appUrl = new URL(appUrlValue ?? "");
  } catch {
    throw errors.serviceUnavailable("Email verification is not configured correctly. Please contact support.");
  }
  if (!["http:", "https:"].includes(appUrl.protocol) || appUrl.username || appUrl.password) {
    throw errors.serviceUnavailable("Email verification is not configured correctly. Please contact support.");
  }

  return {
    host,
    port,
    from,
    appUrl,
    ...(user && password ? { auth: { user, pass: password } } : {}),
  };
}

export function assertVerificationEmailConfigured() {
  getSmtpConfig();
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character]!;
  });
}

export async function sendVerificationEmail(email: string, name: string | null, token: string) {
  const config = getSmtpConfig();
  const verificationUrl = new URL("/verify", config.appUrl);
  verificationUrl.searchParams.set("token", token);
  const greeting = name?.trim() ? `Hello ${name.trim()},` : "Hello,";
  let transport: ReturnType<typeof createTransport> | undefined;

  try {
    transport = createTransport({
      host: config.host,
      port: config.port,
      secure: config.port === 465,
      ...(config.auth ? { auth: config.auth } : {}),
    });
    await transport.sendMail({
      from: config.from,
      to: email,
      subject: "Verify your EthioLearn Hub account",
      text: `${greeting}\n\nVerify your email address to activate your EthioLearn Hub account:\n${verificationUrl}\n\nThis link expires in 24 hours. If you did not create this account, you can ignore this email.`,
      html: `<p>${escapeHtml(greeting)}</p><p>Verify your email address to activate your EthioLearn Hub account:</p><p><a href="${escapeHtml(verificationUrl.toString())}">Verify email address</a></p><p>This link expires in 24 hours. If you did not create this account, you can ignore this email.</p>`,
    });
  } catch (error) {
    const deliveryError = error as { code?: unknown; name?: unknown };
    console.error("Verification email delivery failed", {
      name: typeof deliveryError.name === "string" ? deliveryError.name : "UnknownError",
      code: typeof deliveryError.code === "string" ? deliveryError.code : undefined,
    });
    throw errors.serviceUnavailable("We could not send your verification email. Please request a new link.");
  } finally {
    transport?.close();
  }
}
