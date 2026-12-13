import { db, must } from "./db";

export const OFFER_SELECT = "*, events(*)";

export type Offer = {
  id: string; event_id: string; category: string; description: string | null; image_url: string | null; hospitality: boolean; kind: "last_minute" | "preview";
  price_cents: number; stock_initial: number; starts_at: string; ends_at: string; status: "draft" | "published" | "closed" | "cancelled";
  events: { id: string; name: string; sport: string; venue: string; city: string; starts_at: string; nominative: boolean };
};

export const seatsLeft = async (offerId: string) => must(await db.rpc("seats_left", { p_offer: offerId })) as number;

export const isLive = (o: Offer, now = Date.now()) =>
  o.status === "published" && new Date(o.starts_at).getTime() <= now && now < new Date(o.ends_at).getTime();
