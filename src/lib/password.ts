import { scrypt as _scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scrypt = promisify(_scrypt) as (pw: string, salt: string, len: number) => Promise<Buffer>;

// Format écrit par scripts/create-operator.mjs : scrypt$<sel>$<hash hex>
export async function verifyPassword(pw: string, stored: string) {
  const [, salt, hex] = stored.split("$");
  if (!salt || !hex) return false;
  return timingSafeEqual(await scrypt(pw, salt, 64), Buffer.from(hex, "hex"));
}
