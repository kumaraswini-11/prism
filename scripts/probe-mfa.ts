import { base32 } from "@better-auth/utils/base32";
import { createOTP } from "@better-auth/utils/otp";

const baseURL = process.env.PRISM_PROBE_BASE_URL ?? "http://localhost:3000";
const password = "PrismProbe123!";
const email = `mfa-probe-${Date.now()}@prism.dev`;

const cookies = new Map<string, string>();

function storeCookies(response: Response) {
  for (const header of response.headers.getSetCookie()) {
    const pair = header.split(";")[0];
    if (!pair) continue;
    const index = pair.indexOf("=");
    if (index === -1) continue;
    const name = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    if (!value || /max-age=0/i.test(header)) cookies.delete(name);
    else cookies.set(name, value);
  }
}

async function post<T>(
  path: string,
  body: unknown,
  expected = 200,
): Promise<T> {
  const response = await fetch(`${baseURL}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: [...cookies]
        .map(([name, value]) => `${name}=${value}`)
        .join("; "),
      origin: baseURL,
    },
    body: JSON.stringify(body),
  });
  storeCookies(response);
  const text = await response.text();
  let json: unknown = {};
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
  }
  if (response.status !== expected) {
    throw new Error(
      `${path} expected ${expected}, got ${response.status}: ${text}`,
    );
  }
  return json as T;
}

function pass(name: string) {
  console.log(`  PASS ${name}`);
}

const signUp = await post<{ user: { id: string; email: string } }>(
  "/api/auth/sign-up/email",
  { name: "MFA Probe", email, password },
);
pass("credential user signs up");

const enable = await post<{
  method: "totp";
  totpURI: string;
  backupCodes: string[];
}>("/api/auth/two-factor/enable", { password });
if (
  enable.method !== "totp" ||
  !enable.totpURI ||
  enable.backupCodes.length !== 10
) {
  throw new Error("enable did not return TOTP URI and 10 backup codes");
}
pass("MFA enable returns TOTP URI and backup codes");

const secret = new URL(enable.totpURI).searchParams.get("secret");
if (!secret) throw new Error("TOTP URI did not contain a setup secret");
const secretBytes = base32.decode(secret);
const firstCode = await createOTP(secretBytes).totp();
const verified = await post<{
  token: string;
  user: { twoFactorEnabled?: boolean };
}>("/api/auth/two-factor/verify-totp", { code: firstCode });
if (!verified.token)
  throw new Error("TOTP verification did not retain a session");
pass("first TOTP verification completes enrollment");

const regenerated = await post<{ backupCodes: string[] }>(
  "/api/auth/two-factor/generate-backup-codes",
  { password },
);
if (
  regenerated.backupCodes.length !== 10 ||
  regenerated.backupCodes.some((code) => enable.backupCodes.includes(code))
) {
  throw new Error("backup-code regeneration did not return a distinct new set");
}
pass("backup codes regenerate as a distinct set");

// A fresh credential sign-in must now stop at the two-factor challenge instead
// of creating a usable session.
cookies.clear();
const challenge = await post<{
  twoFactorRedirect?: boolean;
  twoFactorMethods?: string[];
}>("/api/auth/sign-in/email", { email, password });
if (
  !challenge.twoFactorRedirect ||
  !challenge.twoFactorMethods?.includes("totp")
) {
  throw new Error(
    `expected two-factor challenge, got ${JSON.stringify(challenge)}`,
  );
}
pass("password sign-in creates a TOTP challenge");

const challengeCode = await createOTP(secretBytes).totp();
const challengedSession = await post<{ token?: string; user?: { id: string } }>(
  "/api/auth/two-factor/verify-totp",
  { code: challengeCode, trustDevice: false },
);
if (!challengedSession.token || challengedSession.user?.id !== signUp.user.id) {
  throw new Error("challenge verification did not create the expected session");
}
pass("TOTP challenge creates the signed-in session");

// Backup codes are a real recovery path, not decoration: consume one through
// a fresh sign-in challenge before disabling MFA for this probe user.
cookies.clear();
await post("/api/auth/sign-in/email", { email, password });
const backupSession = await post<{ token?: string; user?: { id: string } }>(
  "/api/auth/two-factor/verify-backup-code",
  { code: regenerated.backupCodes[0], trustDevice: false },
);
if (!backupSession.token || backupSession.user?.id !== signUp.user.id) {
  throw new Error(
    "backup-code verification did not create the expected session",
  );
}
pass("backup-code challenge creates the signed-in session");

const disabled = await post<{ status: boolean }>(
  "/api/auth/two-factor/disable",
  { password },
);
if (!disabled.status) throw new Error("disable did not return success");
pass("MFA disables with password confirmation");

console.log("mfa probe passed");
