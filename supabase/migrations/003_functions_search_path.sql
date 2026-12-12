alter function seats_left(uuid) set search_path = public;
alter function reserve_seats(uuid, uuid, int) set search_path = public;
alter function confirm_order(uuid, text) set search_path = public;
alter function campaign_recipients(uuid, uuid[]) set search_path = public;
