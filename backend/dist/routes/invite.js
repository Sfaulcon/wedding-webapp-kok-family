"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const fs_extra_1 = __importDefault(require("fs-extra"));
const logger_1 = require("../lib/logger");
const paths_1 = require("../lib/paths");
const validation_1 = require("../lib/validation");
const websiteInfo_1 = require("../lib/websiteInfo");
const sheetBool_1 = require("../lib/sheetBool");
const router = (0, express_1.Router)();
const INVITES_FILE = (0, paths_1.dataFile)("invites.json");
const GUESTS_FILE = (0, paths_1.dataFile)("guests.json");
const ACCOMMODATION_FILE = (0, paths_1.dataFile)("accommodation.json");
const RSVPS_FILE = (0, paths_1.dataFile)("rsvps.json");
const RSVPS_FROM_SHEET_FILE = (0, paths_1.dataFile)("rsvps_from_sheet.json");
const SONG_REQUESTS_FILE = (0, paths_1.dataFile)("song_requests.json");
const VENUE_PAYMENTS_FILE = (0, paths_1.dataFile)("venue_payments.json");
/**
 * TRUE/true/Yes/yes = has accommodation (don't show options)
 * FALSE/false/No/empty = needs accommodation (show options)
 */
function hasAccommodation(val) {
    if (val == null || val === "")
        return false;
    const s = String(val).toUpperCase();
    return s === "TRUE" || s === "YES" || s === "1";
}
function getInviteToken(row) {
    for (const k of Object.keys(row)) {
        if (k.toLowerCase().replace(/\s/g, "_") === "invite_token") {
            return String(row[k] ?? "");
        }
    }
    return undefined;
}
function getGuestId(row) {
    for (const k of Object.keys(row)) {
        if (k.toLowerCase().replace(/\s/g, "_") === "guest_id") {
            return String(row[k] ?? "");
        }
    }
    return undefined;
}
function getRowValue(row, ...keys) {
    const norm = (s) => s.toLowerCase().replace(/\s/g, "_");
    for (const key of keys) {
        for (const k of Object.keys(row)) {
            if (norm(k) === norm(key)) {
                const v = row[k];
                if (v !== undefined && v !== null && String(v).trim() !== "")
                    return String(v).trim();
                return undefined;
            }
        }
    }
    return undefined;
}
function isPaymentReceived(val) {
    if (val == null || val === "")
        return false;
    const s = String(val).toUpperCase();
    return s === "TRUE" || s === "YES" || s === "1";
}
function normGuestName(name) {
    return name.toLowerCase().replace(/\s+/g, " ").trim();
}
function resolveVenuePayment(guestId, guestName, index) {
    const byId = index.byGuestId.get(guestId);
    const guestNorm = normGuestName(guestName);
    if (byId) {
        const venueName = byId.full_name ? normGuestName(byId.full_name) : "";
        if (!venueName || venueName === guestNorm)
            return byId;
    }
    return index.byName.get(guestNorm);
}
async function getVenuePaymentsByToken(token) {
    const byGuestId = new Map();
    const byName = new Map();
    try {
        if (!(await fs_extra_1.default.pathExists(VENUE_PAYMENTS_FILE)))
            return { byGuestId, byName };
        const rows = (await fs_extra_1.default.readJSON(VENUE_PAYMENTS_FILE));
        for (const row of rows) {
            const rowToken = getInviteToken(row) ?? row.invite_token;
            if (String(rowToken) !== token)
                continue;
            const guestIdRaw = getGuestId(row) ?? row.guest_id;
            const guestId = guestIdRaw != null && String(guestIdRaw).trim() !== "" ? String(guestIdRaw).trim() : undefined;
            const fullName = getRowValue(row, "full_name", "name");
            if (!guestId && !fullName)
                continue;
            const cottage = getRowValue(row, "cottage_number", "cottage");
            const amount = getRowValue(row, "amount_owed", "amount");
            const paymentVal = getRowValue(row, "payment_received", "payment_recieved");
            const info = {
                cottage_number: cottage,
                amount_owed: amount,
                payment_received: isPaymentReceived(paymentVal ?? row.payment_received ?? row.payment_recieved),
                full_name: fullName,
            };
            if (guestId)
                byGuestId.set(guestId, info);
            if (fullName)
                byName.set(normGuestName(fullName), info);
        }
    }
    catch (err) {
        logger_1.logger.warn("Failed to read venue_payments.json", { token, error: String(err) });
    }
    return { byGuestId, byName };
}
async function getRsvpResponsesByToken(token) {
    const map = new Map();
    const applyRow = (row) => {
        const t = String(row.invite_token ?? getInviteToken(row) ?? "");
        if (t !== token)
            return;
        const guestId = String(row.guest_id ?? getGuestId(row) ?? "");
        if (!guestId)
            return;
        const ts = Date.parse(String(row.timestamp ?? "")) || 0;
        const existing = map.get(guestId);
        if (existing && existing.ts > ts)
            return;
        map.set(guestId, {
            attending_wedding: parseAttendance(row.attending_wedding),
            attending_braai: parseAttendance(row.attending_braai),
            dietary_requirements: String(row.dietary_requirements ?? ""),
            ts,
        });
    };
    try {
        if (await fs_extra_1.default.pathExists(RSVPS_FROM_SHEET_FILE)) {
            const fromSheet = (await fs_extra_1.default.readJSON(RSVPS_FROM_SHEET_FILE));
            fromSheet.forEach(applyRow);
        }
    }
    catch (err) {
        logger_1.logger.warn("Failed to read rsvps_from_sheet.json", { token, error: String(err) });
    }
    try {
        if (await fs_extra_1.default.pathExists(RSVPS_FILE)) {
            const rsvps = (await fs_extra_1.default.readJSON(RSVPS_FILE));
            rsvps.forEach(applyRow);
            logger_1.logger.debug("Loaded RSVPs from local file", { token, count: rsvps.length });
        }
    }
    catch (err) {
        logger_1.logger.warn("Failed to read rsvps.json", { token, error: String(err) });
    }
    const result = new Map();
    for (const [guestId, { attending_wedding, attending_braai, dietary_requirements }] of map) {
        result.set(guestId, { attending_wedding, attending_braai, dietary_requirements });
    }
    return result;
}
function parseAttendance(val) {
    if (val === true || val === false)
        return val;
    if (val == null || val === "")
        return null;
    const s = String(val).toUpperCase();
    if (s === "YES" || s === "TRUE" || s === "1")
        return true;
    if (s === "NO" || s === "FALSE" || s === "0")
        return false;
    return null;
}
async function getSongRequestsForToken(token) {
    try {
        if (!(await fs_extra_1.default.pathExists(SONG_REQUESTS_FILE)))
            return [];
        const data = (await fs_extra_1.default.readJSON(SONG_REQUESTS_FILE));
        return data
            .filter((r) => (r.invite_token ?? getInviteToken(r)) === token)
            .map((r) => ({
            song_title: String(r.song_title ?? ""),
            artist: r.artist ? String(r.artist) : undefined,
            guest_id: r.guest_id ? String(r.guest_id) : undefined,
        }));
    }
    catch (err) {
        logger_1.logger.warn("Failed to read song_requests.json", { token, error: String(err) });
        return [];
    }
}
// GET /api/invite/:token
router.get("/:token", async (req, res) => {
    const token = req.params.token;
    if (!(0, validation_1.isValidToken)(token)) {
        return res.status(400).json({ message: "Invalid invite token" });
    }
    logger_1.logger.debug("Invite lookup started", { token });
    try {
        const invites = await fs_extra_1.default.readJSON(INVITES_FILE);
        const guests = await fs_extra_1.default.readJSON(GUESTS_FILE);
        const accommodation = await fs_extra_1.default.readJSON(ACCOMMODATION_FILE);
        const invite = invites.find((i) => i.invite_token === token);
        if (!invite) {
            logger_1.logger.warn("Invite not found", { token });
            return res.status(404).json({ message: "Invite not found" });
        }
        const guestsForInvite = guests.filter((g) => g.invite_token === token);
        const rsvpResponses = await getRsvpResponsesByToken(token);
        const rsvpedIds = new Set(rsvpResponses.keys());
        const venuePayments = await getVenuePaymentsByToken(token);
        logger_1.logger.debug("RSVP status loaded", {
            token,
            guestCount: guestsForInvite.length,
            rsvpedCount: rsvpedIds.size,
            rsvpedGuestIds: Array.from(rsvpedIds),
        });
        const guestsWithRsvp = guestsForInvite.map((g) => {
            const val = g.accomodation_required ?? g.accommodation_required;
            const gid = String(g.guest_id ?? "");
            const guestName = String(g.full_name ?? "");
            const venue = resolveVenuePayment(gid, guestName, venuePayments);
            const rsvp = rsvpResponses.get(gid);
            const weddingRaw = getRowValue(g, "invited_wedding", "invited wedding") ?? g.invited_wedding;
            const braaiRaw = getRowValue(g, "invited_braai", "invited braai") ?? g.invited_braai;
            return {
                ...g,
                invited_wedding: (0, sheetBool_1.sheetBoolString)(weddingRaw),
                invited_braai: (0, sheetBool_1.sheetBoolString)(braaiRaw),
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
        const needsAccommodation = guestsWithRsvp.some((g) => g.accomodation_required === "FALSE");
        const song_requests = await getSongRequestsForToken(token);
        const websiteInfo = await (0, websiteInfo_1.loadWebsiteInfo)();
        logger_1.logger.info("Invite served successfully", {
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
    }
    catch (err) {
        logger_1.logger.error("Invite lookup failed", err, { token });
        res.status(500).json({ message: "Internal server error" });
    }
});
exports.default = router;
