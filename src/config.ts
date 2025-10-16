import dotenv from 'dotenv';

dotenv.config();

export type AllTicketConfig = {
  email: string;
  password: string;
  eventUrl: string;
  cardLast4?: string;
  cardHolderName?: string;
  cvv?: string;
  expMonth?: string;
  expYear?: string;
  // Advanced automation options
  autoPollBuyMs?: number; // interval to poll/click buy button
  autoBuyMaxWaitMs?: number; // max time to wait for buy button
  autoAdvance?: boolean; // auto click next/confirm where possible
  seatKeywords?: string[]; // keywords to match seats/zones
  seatMaxPrice?: number; // upper bound price filter
  blockHeavyResources?: boolean; // block images/video/ads to speed up
};

export function loadConfig(): AllTicketConfig {
  return {
    email: process.env.ALLTICKET_EMAIL ?? '',
    password: process.env.ALLTICKET_PASSWORD ?? '',
    eventUrl: process.env.ALLTICKET_EVENT_URL ?? '',
    cardLast4: process.env.ALLTICKET_CARD_LAST4,
    cardHolderName: process.env.ALLTICKET_HOLDER_NAME,
    cvv: process.env.ALLTICKET_CVV,
    expMonth: process.env.ALLTICKET_EXPMONTH,
    expYear: process.env.ALLTICKET_EXPYEAR,
    autoPollBuyMs: envNumber(process.env.ALLTICKET_AUTO_POLL_MS),
    autoBuyMaxWaitMs: envNumber(process.env.ALLTICKET_AUTO_MAX_WAIT_MS),
    autoAdvance: envBool(process.env.ALLTICKET_AUTO_ADVANCE),
    seatKeywords: envList(process.env.ALLTICKET_SEAT_KEYWORDS),
    seatMaxPrice: envNumber(process.env.ALLTICKET_SEAT_MAX_PRICE),
    blockHeavyResources: envBool(process.env.ALLTICKET_BLOCK_HEAVY),
  };
}

export function assertMinimalConfig(cfg: AllTicketConfig): void {
  const missing: string[] = [];
  if (!cfg.email) missing.push('ALLTICKET_EMAIL');
  if (!cfg.password) missing.push('ALLTICKET_PASSWORD');
  if (!cfg.eventUrl) missing.push('ALLTICKET_EVENT_URL');
  if (missing.length > 0) {
    throw new Error(`Missing required env: ${missing.join(', ')}`);
  }
}

function envNumber(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

function envBool(v: string | undefined): boolean | undefined {
  if (!v) return undefined;
  const s = v.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(s)) return true;
  if (['0', 'false', 'no', 'off'].includes(s)) return false;
  return undefined;
}

function envList(v: string | undefined): string[] | undefined {
  if (!v) return undefined;
  const items = v
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x.length > 0);
  return items.length > 0 ? items : undefined;
}


