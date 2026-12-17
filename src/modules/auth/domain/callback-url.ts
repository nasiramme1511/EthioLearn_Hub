/**
 * Accepts only same-origin paths as post-login destinations so a crafted
 * `callbackUrl` query parameter cannot turn the login page into an open
 * redirect. Auth-page URLs and the public homepage fall back to the student
 * dashboard.
 */
export function safeCallbackUrl(value: string | undefined) {
  if (!value) return "/dashboard";
  try {
    const target = new URL(value, "https://ethiolearn.invalid");
    if (target.origin !== "https://ethiolearn.invalid") return "/dashboard";
    if (
      target.pathname === "/" ||
      target.pathname === "/login" ||
      target.pathname === "/register" ||
      target.pathname === "/verify"
    ) {
      return "/dashboard";
    }
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/dashboard";
  }
}
