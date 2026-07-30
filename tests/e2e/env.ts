export const e2eEnv = {
  baseUrl: process.env.E2E_BASE_URL ?? "http://localhost:3010",
  userA: {
    email: process.env.E2E_USER_A_EMAIL ?? "",
    password: process.env.E2E_USER_A_PASSWORD ?? "",
  },
  userB: {
    email: process.env.E2E_USER_B_EMAIL ?? "",
    password: process.env.E2E_USER_B_PASSWORD ?? "",
  },
};

export function hasUserA() {
  return Boolean(process.env.E2E_USER_A_EMAIL && process.env.E2E_USER_A_PASSWORD);
}

export function hasUserB() {
  return Boolean(process.env.E2E_USER_B_EMAIL && process.env.E2E_USER_B_PASSWORD);
}

/** Returns true only when STRIPE_SECRET_KEY looks like a real key (not a placeholder). */
export function hasStripe() {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  return /^sk_(test|live)_[A-Za-z0-9]{20,}$/.test(key);
}

export function uniqueEmail() {
  return `e2e+${Date.now()}@dealdraft.test`;
}
