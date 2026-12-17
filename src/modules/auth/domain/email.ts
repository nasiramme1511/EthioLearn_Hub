/** Canonical email normalization shared by registration, verification and sign-in. */
export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}
