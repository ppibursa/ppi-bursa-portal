// Builds the board's "DATABASE PUSAT" workbook: same tabs, same column names, same column order.
// Pure: rows in, .xlsx bytes out (no database access), so it can be checked outside the browser.
import ExcelJS from "exceljs";
import JSZip from "jszip";

export type XRow = {
  id: string; no: number; lifecycle: "active" | "alumni" | "left"; status: "Updated" | "Non Updated";
  name: string; gender: string; birthCity: string; birthDate: string | null; religion: string; arrivalYear: number | null;
  institution: string; faculty: string; department: string; level: string; blood: string;
  addressId: string; addressTr: string; whatsapp: string; phone2: string; email: string;
  tc: string; passport: string; route: string; studentCard: string; kemlu: string; allergies: string;
  graduationYear: number | null; job: string; diploma: string; proof: string; method: string;
};

type Cell = string | number | Date | null | { formula: string; result: number | string } | { text: string; hyperlink: string };
type Col = { h: string; w: number; v: (r: XRow, i: number) => Cell };

const date = (s: string | null) => { if (!s) return null; const [y, m, d] = s.split("-").map(Number); return y ? new Date(Date.UTC(y, (m || 1) - 1, d || 1)) : null; };
const link = (u: string): Cell => (/^https?:\/\//.test(u) ? { text: u, hyperlink: u } : u || null);
const no: Col = { h: "No", w: 8.7, v: (_r, i) => ({ formula: "ROW()-ROW($A$1)", result: i + 1 }) };
const KEMLU = "Apakah Anda sudah melaporkan diri ke https://peduliwni.kemlu.go.id ?";

// DATABASE and BırakPindah Kota (the legacy tabs)
const DB: Col[] = [
  no,
  { h: "Status", w: 15, v: (r) => r.status },
  { h: "Nama Lengkap", w: 36, v: (r) => r.name },
  { h: "Jenis Kelamin", w: 15, v: (r) => r.gender },
  { h: "Kota Kelahiran", w: 22, v: (r) => r.birthCity },
  { h: "Tanggal Kelahiran", w: 18, v: (r) => date(r.birthDate) },
  { h: "Agama", w: 12, v: (r) => r.religion },
  { h: "Tahun Kedatangan ke Turki", w: 26, v: (r) => r.arrivalYear },
  { h: "Institusi Pendidikan", w: 28, v: (r) => r.institution },
  { h: "Fakultas", w: 34, v: (r) => r.faculty },
  { h: "Jurusan", w: 32, v: (r) => r.department },
  { h: "Apa jenjang pendidikan yang ditempuh sekarang?", w: 44, v: (r) => r.level },
  { h: "Golongan Darah Anggota", w: 23, v: (r) => r.blood },
  { h: "Alamat Lengkap di Indonesia", w: 60, v: (r) => r.addressId },
  { h: "Alamat Lengkap di Turki", w: 60, v: (r) => r.addressTr },
  { h: "No Whatsapp", w: 20, v: (r) => r.whatsapp },
  { h: "Nomor HP ke-2", w: 20, v: (r) => r.phone2 },
  { h: "Email Anggota", w: 32, v: (r) => r.email },
  { h: "Nomor TC KIMLIK", w: 18, v: (r) => r.tc },
  { h: "Nomor passport", w: 16, v: (r) => r.passport },
  { h: "Jalur kedatangan ke Turki", w: 24, v: (r) => r.route },
  { h: "Kartu Pelajar/Öğrenci Belgesi", w: 38, v: (r) => link(r.studentCard) },
  { h: KEMLU, w: 30, v: (r) => r.kemlu },
  { h: "Alergi", w: 20, v: (r) => r.allergies },
];

// 2017 … 2025: the per-year form tabs (no Status column; "Kota  Kelahiran" has two spaces in the original)
const YEAR: Col[] = DB.filter((c) => c.h !== "Status").map((c) => (c.h === "Kota Kelahiran" ? { ...c, h: "Kota  Kelahiran" } : c));

// 2026 onward: the current form's own column order, with the payment columns
const FORM: Col[] = [
  { h: "Nama Lengkap", w: 33, v: (r) => r.name },
  { h: "Jenis Kelamin", w: 15, v: (r) => r.gender },
  { h: "Tanggal Kelahiran", w: 18, v: (r) => date(r.birthDate) },
  { h: "Agama", w: 12, v: (r) => r.religion },
  { h: "Kota Kelahiran", w: 22, v: (r) => r.birthCity },
  { h: "Email Anggota", w: 32, v: (r) => r.email },
  { h: "Nomor TC KIMLIK", w: 18, v: (r) => r.tc },
  { h: "Nomor Passport", w: 16, v: (r) => r.passport },
  { h: "Nomor Whatsapp Aktif", w: 22, v: (r) => r.whatsapp },
  { h: "Nomor HP ke-2", w: 20, v: (r) => r.phone2 },
  { h: "Alamat Lengkap di Indonesia ", w: 60, v: (r) => r.addressId },
  { h: "Alamat Lengkap di Turki", w: 60, v: (r) => r.addressTr },
  { h: "Golongan Darah Anggota?", w: 23, v: (r) => r.blood },
  { h: "Tahun Kedatangan", w: 18, v: (r) => r.arrivalYear },
  { h: "Institusi Pendidikan", w: 28, v: (r) => r.institution },
  { h: "Fakultas", w: 34, v: (r) => r.faculty },
  { h: "Jurusan", w: 32, v: (r) => r.department },
  { h: "Jenjang pendidikan yang sedang ditempuh?", w: 40, v: (r) => r.level },
  { h: "Jalur Kedatangan ke Turki", w: 24, v: (r) => r.route },
  { h: "Kartu Pelajar/Öğrenci Belgesi", w: 38, v: (r) => link(r.studentCard) },
  { h: KEMLU, w: 30, v: (r) => r.kemlu },
  { h: "Alergi", w: 20, v: (r) => r.allergies },
  { h: "Upload Bukti Transfer/Dekont", w: 38, v: (r) => link(r.proof) },
  { h: "Metode Pembayaran", w: 30, v: (r) => r.method },
];

const ALUMNI: Col[] = [
  { h: "NO", w: 6, v: (_r, i) => i + 1 },
  { h: "NAMA LENGKAP", w: 36, v: (r) => r.name },
  { h: "JENIS KELAMIN", w: 15, v: (r) => r.gender },
  { h: "TEMPAT LAHIR", w: 18, v: (r) => r.birthCity },
  { h: "TANGGAL LAHIR", w: 15, v: (r) => date(r.birthDate) },
  { h: "AGAMA", w: 10, v: (r) => r.religion },
  { h: "KELULUSAN", w: 12, v: (r) => r.graduationYear },
  { h: "UNIVERSITAS / SEKOLAH", w: 28, v: (r) => r.institution },
  { h: "FAKULTAS", w: 28, v: (r) => r.faculty },
  { h: "JURUSAN", w: 24, v: (r) => r.department },
  { h: "ALAMAT DI INDONESIA", w: 50, v: (r) => r.addressId },
  { h: "NOMOR WHATSAPP", w: 18, v: (r) => r.whatsapp },
  { h: "EMAIL", w: 32, v: (r) => r.email },
  { h: "PEKERJAAN SEKARANG", w: 30, v: (r) => r.job },
  { h: "LINK IJAZAH / BUKTI KELULUSAN LAINNYA", w: 44, v: (r) => link(r.diploma) },
];

// tab colours of the original year tabs
const TAB: Record<number, string> = { 2017: "FFDD7E6B", 2018: "FFB4A7D6", 2019: "FFFFFF00", 2020: "FF3C78D8", 2021: "FFFF0000", 2022: "FF000000", 2023: "FF674EA7", 2024: "FF00FF00", 2026: "FFFF00FF" };
const FORM_FROM = 2026;   // the year the form changed to its new column order
const DATE_FMT = 'mm"/"dd"/"yyyy';

function sheet(wb: ExcelJS.Workbook, name: string, cols: Col[], rows: XRow[], o: { freeze?: boolean; status?: boolean; offset?: boolean; font?: string; tab?: string; center?: boolean } = {}) {
  const ws = wb.addWorksheet(name, { properties: o.tab ? { tabColor: { argb: o.tab } } : {}, views: o.freeze ? [{ state: "frozen", ySplit: 1 }] : [] });
  const r0 = o.offset ? 2 : 1, c0 = o.offset ? 2 : 1;   // the Alumni tab starts at B2
  cols.forEach((c, j) => { ws.getColumn(c0 + j).width = c.w; });
  const head = ws.getRow(r0);
  cols.forEach((c, j) => { const cell = head.getCell(c0 + j); cell.value = c.h; if (o.font || o.offset) cell.font = { name: o.font ?? "Calibri", bold: true, size: o.offset ? 10 : 11 }; if (o.center) cell.alignment = { horizontal: "center" }; });
  head.height = o.offset ? 14.25 : 22.5;
  rows.forEach((r, i) => {
    const row = ws.getRow(r0 + 1 + i);
    cols.forEach((c, j) => {
      const v = c.v(r, i);
      if (v === null || v === "") return;
      const cell = row.getCell(c0 + j);
      cell.value = v as ExcelJS.CellValue;
      if (v instanceof Date) cell.numFmt = DATE_FMT;
      if (typeof v === "object" && v && "hyperlink" in v) cell.font = { color: { argb: "FF1155CC" }, underline: true };
      if (o.font) cell.font = { ...(cell.font ?? {}), name: o.font };
    });
  });
  if (o.status && rows.length) {
    const col = String.fromCharCode(64 + cols.findIndex((c) => c.h === "Status") + 1);
    (ws as unknown as { dataValidations: { add(range: string, dv: ExcelJS.DataValidation): void } })
      .dataValidations.add(`${col}2:${col}${rows.length + 1}`, { type: "list", allowBlank: true, formulae: ['"Updated,Non Updated"'] });
  }
  return ws;
}

export type BuiltStats = { years: string[]; updated: number[]; nonUpdated: number[] };

function totalSheet(wb: ExcelJS.Workbook, active: XRow[], years: number[]): BuiltStats {
  const ws = wb.addWorksheet("Total");
  [10, 16.7, 17, 19.7, 4, 10, 18, 4, 10, 14, 15, 15.9].forEach((w, j) => { ws.getColumn(j + 1).width = w; });
  const bold = { bold: true }, center = { horizontal: "center" as const };
  ws.mergeCells("A1:D1"); ws.mergeCells("I1:L1");
  ws.getCell("A1").value = "LIVE UPDATE DATABASE"; ws.getCell("I1").value = "TOTAL UPDATE DATABASE 1 PERIODE";
  const heads: [string, string][] = [["A", "TAHUN"], ["B", "UPDATED"], ["C", "NON UPDATED"], ["D", "TOTAL ANGGOTA"], ["F", "TAHUN"], ["G", "TOTAL ANGGOTA"], ["I", "TAHUN"], ["J", "UPDATED"], ["K", "NON UPDATED"], ["L", "TOTAL ANGGOTA"]];
  for (const [c, h] of heads) ws.getCell(`${c}2`).value = h;
  for (const a of ["A1", "I1", ...heads.map(([c]) => `${c}2`)]) { ws.getCell(a).font = bold; ws.getCell(a).alignment = center; }

  const inYear = (r: XRow, y: number, first: boolean) => r.arrivalYear != null && (first ? r.arrivalYear <= y : r.arrivalYear === y);
  const stats: BuiltStats = { years: [], updated: [], nonUpdated: [] };
  const n = years.length;
  years.forEach((y, k) => {
    const row = 3 + k, first = k === 0;
    const all = active.filter((r) => inYear(r, y, first)), upd = all.filter((r) => r.status === "Updated").length;
    const crit = first ? `"<=${y}"` : `A${row}`;
    ws.getCell(`A${row}`).value = y;
    ws.getCell(`B${row}`).value = { formula: `COUNTIFS(DATABASE!$H:$H,${crit},DATABASE!$B:$B,"Updated")`, result: upd };
    ws.getCell(`C${row}`).value = { formula: `D${row}-B${row}`, result: all.length - upd };
    ws.getCell(`D${row}`).value = { formula: `COUNTIF(DATABASE!$H:$H,${crit})`, result: all.length };
    // F:G: members listed on each year tab (2016 and earlier have no tab of their own)
    ws.getCell(`F${row}`).value = y;
    ws.getCell(`G${row}`).value = first ? { formula: `D${row}`, result: all.length } : { formula: `COUNTA('${y}'!A:A)-1`, result: all.length };
    // I:L: this period's figures at the moment of download
    ws.getCell(`I${row}`).value = first ? `${y}+` : y;
    ws.getCell(`J${row}`).value = upd;
    ws.getCell(`K${row}`).value = { formula: `L${row}-J${row}`, result: all.length - upd };
    ws.getCell(`L${row}`).value = all.length;
    stats.years.push(first ? `${y}+` : String(y)); stats.updated.push(upd); stats.nonUpdated.push(all.length - upd);
  });
  const t = 3 + n, last = 2 + n;
  const sum = (c: string, res: number) => ({ formula: `SUM(${c}3:${c}${last})`, result: res });
  const U = stats.updated.reduce((a, b) => a + b, 0), N = stats.nonUpdated.reduce((a, b) => a + b, 0);
  ws.getCell(`A${t}`).value = "TOTAL"; ws.getCell(`B${t}`).value = sum("B", U); ws.getCell(`C${t}`).value = sum("C", N); ws.getCell(`D${t}`).value = sum("D", U + N);
  ws.getCell(`I${t}`).value = "TOTAL"; ws.getCell(`J${t}`).value = sum("J", U); ws.getCell(`K${t}`).value = sum("K", N); ws.getCell(`L${t}`).value = sum("L", U + N);
  for (const c of ["A", "B", "C", "D", "I", "J", "K", "L"]) ws.getCell(`${c}${t}`).font = bold;
  const unknown = active.filter((r) => r.arrivalYear == null).length;
  if (unknown) ws.getCell(`A${t + 2}`).value = `${unknown} anggota tanpa tahun kedatangan tidak masuk hitungan ini.`;
  return stats;
}

export async function buildWorkbook(rows: XRow[], period: string): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "PPI Bursa portal";
  wb.created = new Date();
  const byNo = (a: XRow, b: XRow) => a.no - b.no;
  const active = rows.filter((r) => r.lifecycle === "active").sort(byNo);

  wb.addWorksheet("DIAGRAM");
  sheet(wb, "BırakPindah Kota", DB, rows.filter((r) => r.lifecycle === "left").sort(byNo), { status: true });
  sheet(wb, "DATABASE", DB, active, { freeze: true, status: true, center: true });
  sheet(wb, "Alumni", ALUMNI, rows.filter((r) => r.lifecycle === "alumni").sort(byNo), { offset: true });

  const known = active.map((r) => r.arrivalYear).filter((y): y is number => y != null);
  const maxYear = Math.max(Number(period.slice(0, 4)) || 0, ...known, 2017);
  for (let y = 2017; y <= maxYear; y++) {
    const list = active.filter((r) => r.arrivalYear === y);
    if (y >= FORM_FROM) sheet(wb, String(y), FORM, list, { freeze: true, font: "Roboto", tab: TAB[y] });
    else sheet(wb, String(y), YEAR, list, { freeze: true, tab: TAB[y] });
  }
  const years = Array.from({ length: maxYear - 2015 }, (_, k) => 2016 + k);   // first row is "2016 and earlier"
  const stats = totalSheet(wb, active, years);

  const buf = await wb.xlsx.writeBuffer();
  return addChart(new Uint8Array(buf as ArrayBuffer), stats);
}

// ---- the DIAGRAM chart (exceljs cannot write charts, so it is added to the finished file) ----
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
function series(i: number, col: string, name: string, color: string, cats: string[], vals: number[], last: number) {
  const pts = (xs: (string | number)[]) => xs.map((x, k) => `<c:pt idx="${k}"><c:v>${esc(String(x))}</c:v></c:pt>`).join("");
  return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:strRef><c:f>Total!$${col}$2</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${name}</c:v></c:pt></c:strCache></c:strRef></c:tx>`
    + `<c:spPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>`
    + `<c:dLbls><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`
    + `<c:cat><c:strRef><c:f>Total!$I$3:$I$${last}</c:f><c:strCache><c:ptCount val="${cats.length}"/>${pts(cats)}</c:strCache></c:strRef></c:cat>`
    + `<c:val><c:numRef><c:f>Total!$${col}$3:$${col}$${last}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${vals.length}"/>${pts(vals)}</c:numCache></c:numRef></c:val></c:ser>`;
}
function title(t: string) {
  return `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr b="1"/></a:pPr><a:r><a:rPr lang="id-ID" b="1"/><a:t>${t}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
}
function chartXml(s: BuiltStats) {
  const last = 2 + s.years.length;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><c:roundedCorners val="0"/><c:chart>${title("UPDATED DATABASE")}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>`
    + `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>`
    + series(0, "J", "UPDATED", "3D85C6", s.years, s.updated, last) + series(1, "K", "NON UPDATED", "980000", s.years, s.nonUpdated, last)
    + `<c:gapWidth val="150"/><c:axId val="1001"/><c:axId val="1002"/></c:barChart>`
    + `<c:catAx><c:axId val="1001"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/>${title("TAHUN")}<c:numFmt formatCode="General" sourceLinked="1"/><c:tickLblPos val="nextTo"/><c:crossAx val="1002"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="1"/></c:catAx>`
    + `<c:valAx><c:axId val="1002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln><a:solidFill><a:srgbClr val="B7B7B7"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="General" sourceLinked="1"/><c:tickLblPos val="nextTo"/><c:crossAx val="1001"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`
    + `</c:plotArea><c:legend><c:legendPos val="r"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
}
const DRAWING = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:twoCellAnchor><xdr:from><xdr:col>1</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>14</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>30</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="DIAGRAM"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`;
const RELS = (target: string, type: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`;

async function addChart(bytes: Uint8Array, stats: BuiltStats): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(bytes);
  const sheetPath = "xl/worksheets/sheet1.xml";   // DIAGRAM is the first sheet
  const xml = await zip.file(sheetPath)!.async("string");
  if (zip.file("xl/worksheets/_rels/sheet1.xml.rels")) return bytes;   // unexpected: leave the file without a chart
  zip.file(sheetPath, xml.replace("</worksheet>", '<drawing xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/></worksheet>'));
  zip.file("xl/worksheets/_rels/sheet1.xml.rels", RELS("../drawings/drawing1.xml", "drawing"));
  zip.file("xl/drawings/drawing1.xml", DRAWING);
  zip.file("xl/drawings/_rels/drawing1.xml.rels", RELS("../charts/chart1.xml", "chart"));
  zip.file("xl/charts/chart1.xml", chartXml(stats));
  const ct = await zip.file("[Content_Types].xml")!.async("string");
  zip.file("[Content_Types].xml", ct.replace("</Types>",
    '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>'
    + '<Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>'));
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

// ---- reading the old workbook (one-off fill of full ID numbers) ----

const norm = (v: unknown) => String(v ?? "").replace(/\.0+$/, "").toUpperCase().replace(/[^0-9A-Z]/g, "");

/** Reads every tab of the old workbook and returns each TC Kimlik and passport number found in it. */
export async function readLegacyIds(file: File): Promise<string[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const found = new Set<string>();
  wb.eachSheet((ws) => {
    // the header is on row 1 (row 2 on the Alumni tab)
    for (const hr of [1, 2]) {
      const cols: number[] = [];
      ws.getRow(hr).eachCell((c, j) => { const h = String(c.text ?? "").toLowerCase(); if (/kimlik|pas+por/.test(h)) cols.push(j); });
      if (!cols.length) continue;
      ws.eachRow((row, r) => {
        if (r <= hr) return;
        for (const j of cols) {
          const v = norm(row.getCell(j).text);
          if (/^\d{11}$/.test(v) || /^[A-Z0-9]{6,9}$/.test(v)) found.add(v);
        }
      });
      break;
    }
  });
  return [...found];
}
