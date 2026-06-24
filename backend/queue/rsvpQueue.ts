import fs from "fs-extra";

import { logger } from "../lib/logger";
import { dataFile } from "../lib/paths";
import { enqueueRsvpSheetAppend } from "./sheetsWriteQueue";

interface GuestRSVP {
  timestamp: string;
  invite_token: string;
  guest_id: string;
  attending_wedding?: boolean;
  attending_braai?: boolean;
  dietary_requirements: string;
  needs_shuttle?: boolean;
  selected_accommodation?: string;
  synced?: boolean;
}

/** Input type: timestamp is added by saveRSVPToJSON */
export type GuestRSVPInput = Omit<GuestRSVP, "timestamp"> & { timestamp?: string };

export interface RSVPSubmission {
  invite_token: string;
  responses: GuestRSVPInput[];
}

const RSVPS_FILE = dataFile("rsvps.json");
const LOG_FILE = dataFile("rsvp_log.json");

/**
 * Upsert RSVP in JSON (one row per invite_token + guest_id), then enqueue Sheet upsert.
 */
export async function saveRSVPToJSON(rsvp: RSVPSubmission): Promise<void> {
  let data: GuestRSVP[] = [];
  if (await fs.pathExists(RSVPS_FILE)) {
    data = (await fs.readJSON(RSVPS_FILE)) as GuestRSVP[];
  }

  const timestamped: GuestRSVP[] = [];
  let updated = 0;
  let inserted = 0;

  for (const resp of rsvp.responses) {
    const entry: GuestRSVP = {
      ...resp,
      timestamp: new Date().toISOString(),
      synced: false,
      dietary_requirements: resp.dietary_requirements ?? "",
    };

    const idx = data.findIndex(
      (r) => r.invite_token === resp.invite_token && r.guest_id === resp.guest_id
    );
    if (idx >= 0) {
      data[idx] = entry;
      updated++;
    } else {
      data.push(entry);
      inserted++;
    }
    timestamped.push(entry);
  }

  await fs.writeJSON(RSVPS_FILE, data, { spaces: 2 });

  logger.info("RSVP saved to JSON", {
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
  enqueueRsvpSheetAppend(rows);

  const logEntry = {
    timestamp: new Date().toISOString(),
    action: "RSVP_SAVED",
    invite_token: rsvp.invite_token,
    guest_ids: rsvp.responses.map((r) => r.guest_id),
    updated,
    inserted,
  };
  let logData: unknown[] = [];
  if (await fs.pathExists(LOG_FILE)) {
    logData = (await fs.readJSON(LOG_FILE)) as unknown[];
  }
  logData.push(logEntry);
  await fs.writeJSON(LOG_FILE, logData, { spaces: 2 });
}

/** @deprecated Use saveRSVPToJSON */
export async function appendRSVPToJSON(rsvp: RSVPSubmission): Promise<void> {
  return saveRSVPToJSON(rsvp);
}
