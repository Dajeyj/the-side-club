import { timingSafeEqual } from "crypto";

/** Les tâches planifiées s'authentifient par « Authorization: Bearer <CRON_SECRET> » ; sans secret configuré, tout est refusé. */
export function cronAuthorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return !!secret && given.length === expected.length && timingSafeEqual(given, expected);
}
