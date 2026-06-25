import fs from "fs-extra";

import { dataFile } from "./paths";
import { parseSheetBool } from "./sheetBool";

const GUESTS_FILE = dataFile("guests.json");

function getRowValue(row: Record<string, unknown>, ...keys: string[]): unknown {
  const norm = (s: string) => s.toLowerCase().replace(/\s/g, "_");
  for (const key of keys) {
    for (const k of Object.keys(row)) {
      if (norm(k) === norm(key)) {
        const v = row[k];
        if (v !== undefined && v !== null && String(v).trim() !== "") return v;
        return undefined;
      }
    }
  }
  return undefined;
}

export type GuestInviteFlags = {
  invited_wedding: boolean;
  invited_braai: boolean;
};

export function readGuestInviteFlags(guest: Record<string, unknown>): GuestInviteFlags {
  return {
    invited_wedding: parseSheetBool(
      getRowValue(guest, "invited_wedding", "invited wedding") ?? guest.invited_wedding
    ),
    invited_braai: parseSheetBool(
      getRowValue(guest, "invited_braai", "invited braai") ?? guest.invited_braai
    ),
  };
}

export async function getGuestForInvite(
  inviteToken: string,
  guestId: string
): Promise<Record<string, unknown> | null> {
  try {
    if (!(await fs.pathExists(GUESTS_FILE))) return null;
    const guests = (await fs.readJSON(GUESTS_FILE)) as Array<Record<string, unknown>>;
    return (
      guests.find(
        (g) =>
          String(g.invite_token ?? "") === inviteToken &&
          String(g.guest_id ?? "") === guestId
      ) ?? null
    );
  } catch {
    return null;
  }
}

/**
 * Verify that the guest_id belongs to the invite_token. Prevents submitting
 * RSVPs or song requests for other guests' invites.
 */
export async function isGuestInInvite(
  inviteToken: string,
  guestId: string
): Promise<boolean> {
  return (await getGuestForInvite(inviteToken, guestId)) !== null;
}
