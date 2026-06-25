import { Router } from "express";
import fs from "fs-extra";
import { logger } from "../lib/logger";
import { dataFile } from "../lib/paths";
import { isValidToken } from "../lib/validation";
import { loadWebsiteInfo } from "../lib/websiteInfo";
import { sheetBoolString } from "../lib/sheetBool";

const router = Router();

const INVITES_FILE = dataFile("invites.json");
const GUESTS_FILE = dataFile("guests.json");
const ACCOMMODATION_FILE = dataFile("accommodation.json");
const RSVPS_FILE = dataFile("rsvps.json");
const RSVPS_FROM_SHEET_FILE = dataFile("rsvps_from_sheet.json");
const SONG_REQUESTS_FILE = dataFile("song_requests.json");
const VENUE_PAYMENTS_FILE = dataFile("venue_payments.json");

/**
 * TRUE/true/Yes/yes = has accommodation (don't show options)
 * FALSE/false/No/empty = needs accommodation (show options)
 */
function hasAccommodation(val: unknown): boolean {
  if (val == null || val === "") return false;
  const s = String(val).toUpperCase();
  return s === "TRUE" || s === "YES" || s === "1";
}

function getInviteToken(row: Record<string, unknown>): string | undefined {
  for (const k of Object.keys(row)) {
    if (k.toLowerCase().replace(/\s/g, "_") === "invite_token") {
      return String(row[k] ?? "");
    }
  }
  return undefined;
}

function getGuestId(row: Record<string, unknown>): string | undefined {
  for (const k of Object.keys(row)) {
    if (k.toLowerCase().replace(/\s/g, "_") === "guest_id") {
      return String(row[k] ?? "");
    }
  }
  return undefined;
}

function getRowValue(row: Record<string, unknown>, ...keys: string[]): string | undefined {
  const norm = (s: string) => s.toLowerCase().replace(/\s/g, "_");
  for (const key of keys) {
    for (const k of Object.keys(row)) {
      if (norm(k) === norm(key)) {
        const v = row[k];
        if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
        return undefined;
      }
    }
  }
  return undefined;
}

function isPaymentReceived(val: unknown): boolean {
  if (val == null || val === "") return false;
  const s = String(val).toUpperCase();
  return s === "TRUE" || s === "YES" || s === "1";
}

function normGuestName(name: string): string {
  return name.toLowerCase().replace(/\s+/g, " ").trim();
}

type VenuePaymentInfo = {
  cottage_number?: string;
  amount_owed?: string;
  payment_received: boolean;
  full_name?: string;
};

type VenuePaymentsIndex = {
  byGuestId: Map<string, VenuePaymentInfo>;
  byName: Map<string, VenuePaymentInfo>;
};

function resolveVenuePayment(
  guestId: string,
  guestName: string,
  index: VenuePaymentsIndex
): VenuePaymentInfo | undefined {
  const byId = index.byGuestId.get(guestId);
  const guestNorm = normGuestName(guestName);
  if (byId) {
    const venueName = byId.full_name ? normGuestName(byId.full_name) : "";
    if (!venueName || venueName === guestNorm) return byId;
  }
  return index.byName.get(guestNorm);
}

async function getVenuePaymentsByToken(token: string): Promise<VenuePaymentsIndex> {
  const byGuestId = new Map<string, VenuePaymentInfo>();
  const byName = new Map<string, VenuePaymentInfo>();
  try {
    if (!(await fs.pathExists(VENUE_PAYMENTS_FILE))) return { byGuestId, byName };
    const rows = (await fs.readJSON(VENUE_PAYMENTS_FILE)) as Array<Record<string, unknown>>;
    for (const row of rows) {
      const rowToken = getInviteToken(row) ?? row.invite_token;
      if (String(rowToken) !== token) continue;
      const guestIdRaw = getGuestId(row) ?? row.guest_id;
      const guestId = guestIdRaw != null && String(guestIdRaw).trim() !== "" ? String(guestIdRaw).trim() : undefined;
      const fullName = getRowValue(row, "full_name", "name");
      if (!guestId && !fullName) continue;
      const cottage = getRowValue(row, "cottage_number", "cottage");
      const amount = getRowValue(row, "amount_owed", "amount");
      const paymentVal = getRowValue(row, "payment_received", "payment_recieved");
      const info: VenuePaymentInfo = {
        cottage_number: cottage,
        amount_owed: amount,
        payment_received: isPaymentReceived(paymentVal ?? row.payment_received ?? row.payment_recieved),
        full_name: fullName,
      };
      if (guestId) byGuestId.set(guestId, info);
      if (fullName) byName.set(normGuestName(fullName), info);
    }
  } catch (err) {
    logger.warn("Failed to read venue_payments.json", { token, error: String(err) });
  }
  return { byGuestId, byName };
}

async function getRsvpResponsesByToken(
  token: string
): Promise<Map<string, { attending_wedding: boolean | null; attending_braai: boolean | null; dietary_requirements: string }>> {
  const map = new Map<
    string,
    { attending_wedding: boolean | null; attending_braai: boolean | null; dietary_requirements: string; ts: number }
  >();

  const applyRow = (row: Record<string, unknown>) => {
    const t = String(row.invite_token ?? getInviteToken(row) ?? "");
    if (t !== token) return;
    const guestId = String(row.guest_id ?? getGuestId(row) ?? "");
    if (!guestId) return;

    const ts = Date.parse(String(row.timestamp ?? "")) || 0;
    const existing = map.get(guestId);
    if (existing && existing.ts > ts) return;

    map.set(guestId, {
      attending_wedding: parseAttendance(row.attending_wedding),
      attending_braai: parseAttendance(row.attending_braai),
      dietary_requirements: String(row.dietary_requirements ?? ""),
      ts,
    });
  };

  try {
    if (await fs.pathExists(RSVPS_FROM_SHEET_FILE)) {
      const fromSheet = (await fs.readJSON(RSVPS_FROM_SHEET_FILE)) as Array<Record<string, unknown>>;
      fromSheet.forEach(applyRow);
    }
  } catch (err) {
    logger.warn("Failed to read rsvps_from_sheet.json", { token, error: String(err) });
  }

  try {
    if (await fs.pathExists(RSVPS_FILE)) {
      const rsvps = (await fs.readJSON(RSVPS_FILE)) as Array<Record<string, unknown>>;
      rsvps.forEach(applyRow);
      logger.debug("Loaded RSVPs from local file", { token, count: rsvps.length });
    }
  } catch (err) {
    logger.warn("Failed to read rsvps.json", { token, error: String(err) });
  }

  const result = new Map<
    string,
    { attending_wedding: boolean | null; attending_braai: boolean | null; dietary_requirements: string }
  >();
  for (const [guestId, { attending_wedding, attending_braai, dietary_requirements }] of map) {
    result.set(guestId, { attending_wedding, attending_braai, dietary_requirements });
  }
  return result;
}

function parseAttendance(val: unknown): boolean | null {
  if (val === true || val === false) return val;
  if (val == null || val === "") return null;
  const s = String(val).toUpperCase();
  if (s === "YES" || s === "TRUE" || s === "1") return true;
  if (s === "NO" || s === "FALSE" || s === "0") return false;
  return null;
}

async function getSongRequestsForToken(token: string): Promise<Array<{ song_title: string; artist?: string; guest_id?: string }>> {
  try {
    if (!(await fs.pathExists(SONG_REQUESTS_FILE))) return [];
    const data = (await fs.readJSON(SONG_REQUESTS_FILE)) as Array<Record<string, unknown>>;
    return data
      .filter((r) => (r.invite_token ?? getInviteToken(r)) === token)
      .map((r) => ({
        song_title: String(r.song_title ?? ""),
        artist: r.artist ? String(r.artist) : undefined,
        guest_id: r.guest_id ? String(r.guest_id) : undefined,
      }));
  } catch (err) {
    logger.warn("Failed to read song_requests.json", { token, error: String(err) });
    return [];
  }
}

// GET /api/invite/:token
router.get("/:token", async (req, res) => {
  const token = req.params.token;
  if (!isValidToken(token)) {
    return res.status(400).json({ message: "Invalid invite token" });
  }
  logger.debug("Invite lookup started", { token });

  try {
    const invites = await fs.readJSON(INVITES_FILE);
    const guests = await fs.readJSON(GUESTS_FILE);
    const accommodation = await fs.readJSON(ACCOMMODATION_FILE);

    const invite = invites.find((i: Record<string, unknown>) => i.invite_token === token);
    if (!invite) {
      logger.warn("Invite not found", { token });
      return res.status(404).json({ message: "Invite not found" });
    }

    const guestsForInvite = guests.filter((g: Record<string, unknown>) => g.invite_token === token);
    const rsvpResponses = await getRsvpResponsesByToken(token);
    const rsvpedIds = new Set(rsvpResponses.keys());
    const venuePayments = await getVenuePaymentsByToken(token);

    logger.debug("RSVP status loaded", {
      token,
      guestCount: guestsForInvite.length,
      rsvpedCount: rsvpedIds.size,
      rsvpedGuestIds: Array.from(rsvpedIds),
    });

    const guestsWithRsvp = guestsForInvite.map((g: Record<string, unknown>) => {
      const val = g.accomodation_required ?? g.accommodation_required;
      const gid = String(g.guest_id ?? "");
      const guestName = String(g.full_name ?? "");
      const venue = resolveVenuePayment(gid, guestName, venuePayments);
      const rsvp = rsvpResponses.get(gid);
      const weddingRaw =
        getRowValue(g, "invited_wedding", "invited wedding") ?? g.invited_wedding;
      const braaiRaw = getRowValue(g, "invited_braai", "invited braai") ?? g.invited_braai;
      return {
        ...g,
        invited_wedding: sheetBoolString(weddingRaw),
        invited_braai: sheetBoolString(braaiRaw),
        accomodation_required: hasAccommodation(val) ? "TRUE" : "FALSE",
        has_rsvped: rsvpedIds.has(gid),
        attending_wedding: rsvp?.attending_wedding ?? null,
        attending_braai: rsvp?.attending_braai ?? null,
        dietary_requirements: rsvp?.dietary_requirements ?? "",
        cottage_number: venue?.cottage_number,
        amount_owed: venue?.amount_owed,
        payment_received: venue?.payment_received ?? false,
      };
    });

    const needsAccommodation = guestsWithRsvp.some(
      (g: Record<string, unknown>) => g.accomodation_required === "FALSE"
    );
    const song_requests = await getSongRequestsForToken(token);
    const websiteInfo = await loadWebsiteInfo();
    logger.info("Invite served successfully", {
      token,
      groupName: invite.group_name,
      guestCount: guestsWithRsvp.length,
      needsAccommodation,
    });

    res.json({
      group_name: invite.group_name,
      guests: guestsWithRsvp,
      accommodation_options: accommodation,
      banking_details: websiteInfo.banking.formatted,
      song_requests,
      website_info: websiteInfo,
      rsvp_lock_at: websiteInfo.site.rsvp_deadline || null,
    });
  } catch (err) {
    logger.error("Invite lookup failed", err, { token });
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
