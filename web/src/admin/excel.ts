// The Excel files: hands the rows to excel-build.ts.
// Loaded on demand (dynamic import) so the admin console doesn't carry the Excel library until it's used.
import { supabase } from "../lib/supabase";
import { buildTable, buildWorkbook } from "./excel-build";
import type { XRow } from "./sheet";
export { readLegacyIds } from "./excel-build";

const blob = (b: Uint8Array) => new Blob([b], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

/** The whole DATABASE PUSAT workbook: every tab, every member. */
export const workbookFile = async (rows: XRow[], period: string) => blob(await buildWorkbook(rows, period));

/** Only the rows the members table is showing, on their DATABASE PUSAT tab. */
export const tableFile = async (rows: XRow[], lifecycle: XRow["lifecycle"]) => blob(await buildTable(rows, lifecycle));

// ---- one-off: full numbers from the old workbook ----

export async function fillIds(values: string[]) {
  const { data, error } = await supabase.rpc("admin_fill_ids", { p_values: values });
  if (error) throw new Error(error.message);
  return data as { filled: number; already: number; unmatched: number; missing: number };
}
