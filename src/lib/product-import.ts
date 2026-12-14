// Reads a seller's product list (a spreadsheet, a CSV or a photo) in the browser; the server's AI turns it into drafts.
import { sellerApi, type Variant } from "@/lib/seller";

export interface ImportDraft {
  name: string;
  brand: string;
  categoryId: string;
  emoji: string;
  description: string;
  specs: string[];
  price: number;
  oldPrice: number;
  stock: number | null;
  variants: Variant[];
  issues: string[];
  duplicate: boolean;
}

/** A table: its header line and its rows, all as text. */
export interface ListPart {
  header: string[];
  rows: string[][];
}

export const MAX_ROWS = 400;
const CHUNK = 30;

const text = (value: unknown) => (value instanceof Date ? value.toISOString().slice(0, 10) : value === null || value === undefined ? "" : String(value).trim());

/** Splits a table into a header and rows; empty lines are dropped. */
function toPart(table: unknown[][]): ListPart | null {
  const lines = table.map((row) => row.map(text)).filter((row) => row.some(Boolean));
  if (lines.length < 2) return null;
  return { header: lines[0], rows: lines.slice(1) };
}

/** CSV with quotes, commas or semicolons. */
export function parseCsv(input: string): string[][] {
  const first = input.split(/\r?\n/, 1)[0] ?? "";
  const separator = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : first.includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let at = 0; at < input.length; at++) {
    const char = input[at];
    if (quoted) {
      if (char === '"' && input[at + 1] === '"') { cell += '"'; at++; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === separator) { row.push(cell); cell = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[at + 1] === "\n") at++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

/** The tables in a spreadsheet file (.xlsx, or .csv). */
export async function readTables(file: File): Promise<ListPart[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xls")) throw new Error("This is an old .xls file. Open it in Excel or Google Sheets and save it as .xlsx, then choose it again.");
  let tables: unknown[][][];
  if (name.endsWith(".csv") || name.endsWith(".txt") || file.type === "text/csv") {
    tables = [parseCsv((await file.text()).replace(/^﻿/, ""))];
  } else {
    const { default: readXlsxFile } = await import("read-excel-file/web-worker");
    try {
      tables = (await readXlsxFile(file)).map((sheet) => sheet.data as unknown[][]);
    } catch {
      throw new Error("This file could not be opened. Choose an Excel (.xlsx) or CSV file.");
    }
  }
  const parts = tables.map(toPart).filter((part): part is ListPart => part !== null);
  if (!parts.length) throw new Error("There are no product rows in this file. The first row should be the column names, then one product on each row.");
  const rows = parts.reduce((sum, part) => sum + part.rows.length, 0);
  if (rows > MAX_ROWS) throw new Error(`This list has ${rows} rows. Add up to ${MAX_ROWS} at a time: split the file and import each part.`);
  return parts;
}

/** A photo of a list, big enough to read small print, as a JPEG data URL under the server's limit. */
export async function toListImage(file: Blob): Promise<string> {
  const image = await createImageBitmap(file);
  let side = 1800;
  for (;;) {
    const scale = Math.min(1, side / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const draw = canvas.getContext("2d")!;
    draw.fillStyle = "#fff";
    draw.fillRect(0, 0, canvas.width, canvas.height);
    draw.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.55]) {
      const url = canvas.toDataURL("image/jpeg", quality);
      if (url.length <= 1_900_000) return url;
    }
    if (side < 900) throw new Error("This photo is too big to send. Take it again from a little farther away.");
    side = Math.round(side * 0.75);
  }
}

interface Preview {
  drafts: ImportDraft[];
  failed: number;
}

/** Sends a table to the AI a few rows at a time; `progress` hears how many rows are read. */
export async function readRows(parts: ListPart[], progress: (done: number, total: number) => void): Promise<Preview> {
  const total = parts.reduce((sum, part) => sum + part.rows.length, 0);
  const drafts: ImportDraft[] = [];
  let failed = 0;
  let done = 0;
  for (const part of parts) {
    for (let at = 0; at < part.rows.length; at += CHUNK) {
      const rows = part.rows.slice(at, at + CHUNK);
      try {
        const result = await sellerApi<Preview>("import/preview", { header: part.header.slice(0, 60), rows });
        drafts.push(...result.drafts);
        failed += result.failed;
      } catch (problem) {
        // A refusal that applies to everything (no AI, too many requests) stops here instead of failing every group.
        if (!drafts.length && at === 0 && parts[0] === part) throw problem;
        failed += rows.length;
      }
      done += rows.length;
      progress(done, total);
    }
  }
  return { drafts, failed };
}

export async function readPhoto(file: Blob): Promise<Preview> {
  const result = await sellerApi<Preview>("import/preview", { image: await toListImage(file) });
  return { drafts: result.drafts, failed: 0 };
}

export interface ImportResult {
  added: Array<{ id: number; name: string }>;
  skipped: Array<{ name: string; reason: string }>;
}
