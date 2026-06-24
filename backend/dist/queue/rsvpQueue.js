"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.saveRSVPToJSON = saveRSVPToJSON;
exports.appendRSVPToJSON = appendRSVPToJSON;
const fs_extra_1 = __importDefault(require("fs-extra"));
const logger_1 = require("../lib/logger");
const paths_1 = require("../lib/paths");
const sheetsWriteQueue_1 = require("./sheetsWriteQueue");
const RSVPS_FILE = (0, paths_1.dataFile)("rsvps.json");
const LOG_FILE = (0, paths_1.dataFile)("rsvp_log.json");
/**
 * Upsert RSVP in JSON (one row per invite_token + guest_id), then enqueue Sheet upsert.
 */
async function saveRSVPToJSON(rsvp) {
    let data = [];
    if (await fs_extra_1.default.pathExists(RSVPS_FILE)) {
        data = (await fs_extra_1.default.readJSON(RSVPS_FILE));
    }
    const timestamped = [];
    let updated = 0;
    let inserted = 0;
    for (const resp of rsvp.responses) {
        const entry = {
            ...resp,
            timestamp: new Date().toISOString(),
            synced: false,
            dietary_requirements: resp.dietary_requirements ?? "",
        };
        const idx = data.findIndex((r) => r.invite_token === resp.invite_token && r.guest_id === resp.guest_id);
        if (idx >= 0) {
            data[idx] = entry;
            updated++;
        }
        else {
            data.push(entry);
            inserted++;
        }
        timestamped.push(entry);
    }
    await fs_extra_1.default.writeJSON(RSVPS_FILE, data, { spaces: 2 });
    logger_1.logger.info("RSVP saved to JSON", {
        invite_token: rsvp.invite_token,
        guest_ids: rsvp.responses.map((r) => r.guest_id),
        updated,
        inserted,
        totalRsvpsInFile: data.length,
    });
    const rows = timestamped.map((r) => ({
        timestamp: r.timestamp,
        invite_token: r.invite_token,
        guest_id: r.guest_id,
        attending_wedding: r.attending_wedding,
        attending_braai: r.attending_braai,
        dietary_requirements: r.dietary_requirements || "",
    }));
    (0, sheetsWriteQueue_1.enqueueRsvpSheetAppend)(rows);
    const logEntry = {
        timestamp: new Date().toISOString(),
        action: "RSVP_SAVED",
        invite_token: rsvp.invite_token,
        guest_ids: rsvp.responses.map((r) => r.guest_id),
        updated,
        inserted,
    };
    let logData = [];
    if (await fs_extra_1.default.pathExists(LOG_FILE)) {
        logData = (await fs_extra_1.default.readJSON(LOG_FILE));
    }
    logData.push(logEntry);
    await fs_extra_1.default.writeJSON(LOG_FILE, logData, { spaces: 2 });
}
/** @deprecated Use saveRSVPToJSON */
async function appendRSVPToJSON(rsvp) {
    return saveRSVPToJSON(rsvp);
}
