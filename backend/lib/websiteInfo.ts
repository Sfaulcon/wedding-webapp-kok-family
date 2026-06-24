import fs from "fs-extra";

import { dataFile } from "./paths";

const BANK_INFO_FILE = dataFile("bank_info.json");
const FOOD_OPTIONS_FILE = dataFile("food_options.json");
const STORY_FILE = dataFile("story.json");
const SERVICE_PROGRAM_FILE = dataFile("service_program.json");
const ADDITIONAL_INFORMATION_FILE = dataFile("additional_information.json");
const SITE_SETTINGS_FILE = dataFile("site_settings.json");
const BRAAI_DETAILS_FILE = dataFile("braai_details.json");

function rowVal(row: Record<string, unknown>, ...keys: string[]): string {
  const norm = (s: string) => s.toLowerCase().replace(/\s/g, "_");
  for (const key of keys) {
    for (const k of Object.keys(row)) {
      if (norm(k) === norm(key)) {
        const v = row[k];
        if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
        return "";
      }
    }
  }
  return "";
}

function rowNum(row: Record<string, unknown>, ...keys: string[]): number {
  const val = rowVal(row, ...keys);
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function pick<T>(rows: Array<Record<string, unknown>>, itemKey: string, valueKey = "Value"): string {
  const norm = (s: string) => s.toLowerCase().replace(/\s/g, "_");
  const row = rows.find((r) => {
    const item = r.Item ?? r.item;
    return item && norm(String(item)) === norm(itemKey);
  });
  if (!row) return "";
  const v = row[valueKey] ?? row.value;
  return v != null ? String(v).trim() : "";
}

export interface ServiceProgramItem {
  order_num: number;
  time: string;
  title: string;
  notes: string;
}

export interface AdditionalInformationItem {
  id: number;
  title: string;
  note: string;
}

export interface SiteSettings {
  venue_name: string;
  venue_address: string;
  maps_url: string;
  wedding_time: string;
  rsvp_deadline: string;
  welcome_message: string;
  accomodation_payment_deadline: string;
}

export interface BraaiDetails {
  date: string;
  time: string;
  location: string;
  notes: string;
}

export interface WebsiteInfo {
  food_options: { starters: string[]; mains: string[]; desserts: string[] };
  story: Array<{ id: string; date: string; title: string; description: string }>;
  service_program: ServiceProgramItem[];
  additional_information: AdditionalInformationItem[];
  site: SiteSettings;
  braai_details: BraaiDetails;
  banking: {
    bank_name: string;
    account_holder: string;
    account_type: string;
    account_number: string;
    branch_code: string;
    formatted: string;
  };
}

export async function loadWebsiteInfo(): Promise<WebsiteInfo> {
  const defaults: WebsiteInfo = {
    food_options: { starters: [], mains: [], desserts: [] },
    story: [],
    service_program: [],
    additional_information: [],
    site: {
      venue_name: "",
      venue_address: "",
      maps_url: "",
      wedding_time: "",
      rsvp_deadline: "",
      welcome_message: "",
      accomodation_payment_deadline: "",
    },
    braai_details: { date: "", time: "", location: "", notes: "" },
    banking: {
      bank_name: "TBD",
      account_holder: "TBD",
      account_type: "TBD",
      account_number: "TBD",
      branch_code: "TBD",
      formatted: "TBD",
    },
  };

  try {
    let bankRows: Array<Record<string, unknown>> = [];
    if (await fs.pathExists(BANK_INFO_FILE)) {
      bankRows = (await fs.readJSON(BANK_INFO_FILE)) as Array<Record<string, unknown>>;
    }

    const bank_name = pick(bankRows, "bank_name") || "TBD";
    const account_holder = pick(bankRows, "account_holder") || pick(bankRows, "account_name") || "TBD";
    const account_type = pick(bankRows, "account_type") || "";
    const account_number = pick(bankRows, "account_number") || "TBD";
    const branch_code = pick(bankRows, "branch_code") || "TBD";

    const hasBanking = bank_name !== "TBD" && account_holder !== "TBD" && account_number !== "TBD";
    const parts: string[] = [];
    if (hasBanking) {
      parts.push(bank_name, account_holder);
      if (account_type) parts.push(account_type);
      parts.push(account_number);
      if (branch_code !== "TBD") parts.push(`Branch: ${branch_code}`);
    }
    const formatted = hasBanking ? parts.join(" | ") : "TBD";

    let foodRows: Array<Record<string, unknown>> = [];
    if (await fs.pathExists(FOOD_OPTIONS_FILE)) {
      foodRows = (await fs.readJSON(FOOD_OPTIONS_FILE)) as Array<Record<string, unknown>>;
    }

    const getCourse = (name: string) => {
      const norm = (s: string) => s.toLowerCase().trim();
      return foodRows
        .filter((r) => {
          const c = r.Course ?? r.course;
          return c && norm(String(c)) === norm(name);
        })
        .map((r) => String(r.Option ?? r.option ?? "").trim())
        .filter(Boolean);
    };

    const starters = getCourse("Starter") || getCourse("Starters");
    const mains = getCourse("Main") || getCourse("Mains") || getCourse("Main Course");
    const desserts = getCourse("Dessert") || getCourse("Desserts");

    let storyRows: Array<Record<string, unknown>> = [];
    if (await fs.pathExists(STORY_FILE)) {
      storyRows = (await fs.readJSON(STORY_FILE)) as Array<Record<string, unknown>>;
    }

    const story = storyRows
      .sort((a, b) => Number(a.Order ?? a.order ?? 0) - Number(b.Order ?? b.order ?? 0))
      .map((r, i) => ({
        id: String(i + 1),
        date: String(r.Date ?? r.date ?? ""),
        title: String(r.Title ?? r.title ?? ""),
        description: String(r.Description ?? r.description ?? ""),
      }))
      .filter((s) => s.date || s.title);

    let serviceProgramRows: Array<Record<string, unknown>> = [];
    if (await fs.pathExists(SERVICE_PROGRAM_FILE)) {
      serviceProgramRows = (await fs.readJSON(SERVICE_PROGRAM_FILE)) as Array<Record<string, unknown>>;
    }

    const service_program = serviceProgramRows
      .map((r) => ({
        order_num: rowNum(r, "order_num", "order"),
        time: rowVal(r, "time"),
        title: rowVal(r, "title"),
        notes: rowVal(r, "notes", "note"),
      }))
      .filter((item) => item.title || item.time || item.notes)
      .sort((a, b) => a.order_num - b.order_num);

    let additionalInfoRows: Array<Record<string, unknown>> = [];
    if (await fs.pathExists(ADDITIONAL_INFORMATION_FILE)) {
      additionalInfoRows = (await fs.readJSON(ADDITIONAL_INFORMATION_FILE)) as Array<Record<string, unknown>>;
    }

    const additional_information = additionalInfoRows
      .map((r) => ({
        id: rowNum(r, "id"),
        title: rowVal(r, "title"),
        note: rowVal(r, "note", "notes"),
      }))
      .filter((item) => item.title || item.note)
      .sort((a, b) => a.id - b.id);

    let siteSettingsRows: Array<Record<string, unknown>> = [];
    if (await fs.pathExists(SITE_SETTINGS_FILE)) {
      siteSettingsRows = (await fs.readJSON(SITE_SETTINGS_FILE)) as Array<Record<string, unknown>>;
    }

    const settingsRow = siteSettingsRows[0] ?? {};
    const site: SiteSettings = {
      venue_name: rowVal(settingsRow, "venue_name"),
      venue_address: rowVal(settingsRow, "venue_address"),
      maps_url: rowVal(settingsRow, "maps_url"),
      wedding_time: rowVal(settingsRow, "wedding_time"),
      rsvp_deadline: rowVal(settingsRow, "rsvp_deadline"),
      welcome_message: rowVal(settingsRow, "welcome_message"),
      accomodation_payment_deadline: rowVal(
        settingsRow,
        "accomodation_payment_deadline",
        "accommodation_payment_deadline"
      ),
    };

    let braaiRows: Array<Record<string, unknown>> = [];
    if (await fs.pathExists(BRAAI_DETAILS_FILE)) {
      braaiRows = (await fs.readJSON(BRAAI_DETAILS_FILE)) as Array<Record<string, unknown>>;
    }
    const braaiRow = braaiRows[0] ?? {};
    const braai_details: BraaiDetails = {
      date: rowVal(braaiRow, "date"),
      time: rowVal(braaiRow, "time"),
      location: rowVal(braaiRow, "location"),
      notes: rowVal(braaiRow, "notes", "note"),
    };

    return {
      food_options: { starters, mains, desserts },
      story: story.length ? story : defaults.story,
      service_program,
      additional_information,
      site,
      braai_details,
      banking: {
        bank_name,
        account_holder,
        account_type,
        account_number,
        branch_code,
        formatted,
      },
    };
  } catch (err) {
    return defaults;
  }
}
