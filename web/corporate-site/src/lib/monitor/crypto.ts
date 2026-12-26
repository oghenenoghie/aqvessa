import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const OPTIONS: ScryptOptions = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize("NFKC"), salt, 32, OPTIONS, (error, key) => (error ? reject(error) : resolve(key))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("base64url")}.${(await derive(password, salt)).toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split(".").map((part) => Buffer.from(part, "base64url"));
  if (!salt || !key || key.length !== 32) return false;
  return timingSafeEqual(await derive(password, salt), key);
}

export const newToken = () => randomBytes(32).toString("base64url");
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Compares a supplied secret with a configured one. A missing or short configured secret never matches. */
export function secretMatches(supplied: string | null | undefined, configured: string | undefined): boolean {
  if (!supplied || !configured || configured.length < 24) return false;
  return timingSafeEqual(Buffer.from(sha256(supplied)), Buffer.from(sha256(configured)));
}

export const bearer = (request: Request) => request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1] ?? null;
