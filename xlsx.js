'use strict';
/* Dokan Hishab designed XLSX writer.
   No dependency and no macros/external links. The workbook is a real Office
   Open XML file with Nikosh Bangla text, Calibri Latin/numbers, coloured
   headers, KPI cards, filters, freeze panes, formulas and A4 print setup. */
const zlib = require('zlib');

const xmlEsc = v => String(v ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const colName = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (const b of buf) c = crcTable[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function zip(files) {
  const locals = [], centrals = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
  for (const [name, content] of files) {
    const raw = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const data = zlib.deflateRawSync(raw, { level: 9 });
    const nameBuf = Buffer.from(name, 'utf8'), crc = crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(8, 8);
    local.writeUInt16LE(dosTime, 10); local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameBuf.length, 26);
    locals.push(local, nameBuf, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10); central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14); central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28); central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + data.length;
  }
  const centralSize = centrals.reduce((s, b) => s + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10); end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

/* Style indexes used below. Keep this table and styles.xml in sync. */
const S = {
  normal: 0, title: 1, subtitle: 2, meta: 3, section: 4,
  kpiLabel: 5, kpiMoney: 6, kpiGreen: 7, kpiRed: 8, kpiAmber: 9,
  header: 10, text: 11, textAlt: 12, center: 13, centerAlt: 14,
  money: 15, moneyAlt: 16, moneyGreen: 17, moneyRed: 18, moneyAmber: 19,
  number: 20, numberAlt: 21, date: 22, dateAlt: 23,
  totalLabel: 24, totalMoney: 25, totalNumber: 26, note: 27,
  statusPaid: 28, statusDue: 29, statusPartial: 30, latin: 31, latinAlt: 32
};
const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3">
 <numFmt numFmtId="164" formatCode="&quot;৳&quot;#,##0.##&quot; &quot;;[Red]-&quot;৳&quot;#,##0.##&quot; &quot;"/>
 <numFmt numFmtId="165" formatCode="#,##0.##"/>
 <numFmt numFmtId="166" formatCode="dd-mmm-yyyy"/>
</numFmts>
<fonts count="12">
 <font><sz val="11"/><name val="Nikosh"/><family val="2"/></font>
 <font><b/><sz val="17"/><color rgb="FFFFFFFF"/><name val="Nikosh"/></font>
 <font><sz val="11"/><color rgb="FFDCE7FF"/><name val="Nikosh"/></font>
 <font><sz val="10"/><color rgb="FF5B6472"/><name val="Nikosh"/></font>
 <font><b/><sz val="12"/><color rgb="FF172554"/><name val="Nikosh"/></font>
 <font><b/><sz val="10"/><color rgb="FF5B6472"/><name val="Nikosh"/></font>
 <font><b/><sz val="14"/><color rgb="FF172554"/><name val="Calibri"/></font>
 <font><b/><sz val="14"/><color rgb="FF087F5B"/><name val="Calibri"/></font>
 <font><b/><sz val="14"/><color rgb="FFC92A2A"/><name val="Calibri"/></font>
 <font><b/><sz val="14"/><color rgb="FFB45309"/><name val="Calibri"/></font>
 <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Nikosh"/></font>
 <font><b/><sz val="11"/><color rgb="FF172554"/><name val="Nikosh"/></font>
</fonts>
<fills count="14">
 <fill><patternFill patternType="none"/></fill>
 <fill><patternFill patternType="gray125"/></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FF172554"/><bgColor rgb="FF172554"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FF4A3BD6"/><bgColor rgb="FF4A3BD6"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/><bgColor rgb="FFEEF2FF"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor rgb="FFFFFFFF"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FFF6F7FB"/><bgColor rgb="FFF6F7FB"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FFE7F5EE"/><bgColor rgb="FFE7F5EE"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FFFFECEC"/><bgColor rgb="FFFFECEC"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FFFFF3D6"/><bgColor rgb="FFFFF3D6"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FFDCE7FF"/><bgColor rgb="FFDCE7FF"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/><bgColor rgb="FF0F766E"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FFE0F2F1"/><bgColor rgb="FFE0F2F1"/></patternFill></fill>
 <fill><patternFill patternType="solid"><fgColor rgb="FFFFE8CC"/><bgColor rgb="FFFFE8CC"/></patternFill></fill>
</fills>
<borders count="4">
 <border><left/><right/><top/><bottom/><diagonal/></border>
 <border><left style="thin"><color rgb="FFD8DEE9"/></left><right style="thin"><color rgb="FFD8DEE9"/></right><top style="thin"><color rgb="FFD8DEE9"/></top><bottom style="thin"><color rgb="FFD8DEE9"/></bottom><diagonal/></border>
 <border><left style="thin"><color rgb="FFB9C4D6"/></left><right style="thin"><color rgb="FFB9C4D6"/></right><top style="medium"><color rgb="FF172554"/></top><bottom style="double"><color rgb="FF172554"/></bottom><diagonal/></border>
 <border><left style="thin"><color rgb="FFD8DEE9"/></left><right style="thin"><color rgb="FFD8DEE9"/></right><top style="thin"><color rgb="FFD8DEE9"/></top><bottom style="medium"><color rgb="FF0F766E"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="33">
 <xf numFmtId="0" fontId="0" fillId="5" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf>
 <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf>
 <xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf>
 <xf numFmtId="0" fontId="3" fillId="5" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf>
 <xf numFmtId="0" fontId="4" fillId="10" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center"/></xf>
 <xf numFmtId="0" fontId="5" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
 <xf numFmtId="164" fontId="6" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="164" fontId="7" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="164" fontId="8" fillId="8" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="164" fontId="9" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="0" fontId="10" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
 <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" wrapText="1" indent="1"/></xf>
 <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment vertical="center" wrapText="1" indent="1"/></xf>
 <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
 <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
 <xf numFmtId="164" fontId="0" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="164" fontId="0" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="164" fontId="7" fillId="7" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="164" fontId="8" fillId="8" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="164" fontId="9" fillId="9" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="165" fontId="0" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="165" fontId="0" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="166" fontId="0" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="166" fontId="0" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="0" fontId="11" fillId="10" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="164" fontId="11" fillId="10" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="165" fontId="11" fillId="10" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="right" vertical="center"/></xf>
 <xf numFmtId="0" fontId="3" fillId="5" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center" wrapText="1"/></xf>
 <xf numFmtId="0" fontId="7" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="0" fontId="8" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="0" fontId="9" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
 <xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"><alignment horizontal="center" vertical="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function excelDate(v) {
  if (typeof v === 'number') return v;
  const d = v instanceof Date ? v : new Date(String(v).length === 10 ? `${v}T00:00:00Z` : v);
  if (Number.isNaN(d.getTime())) return null;
  return d.getTime() / 86400000 + 25569;
}
function cellXml(ref, cell, fallbackStyle) {
  const c = cell && typeof cell === 'object' && !Array.isArray(cell) && ('v' in cell || 'f' in cell || 's' in cell)
    ? cell : { v: cell };
  const style = c.s ?? fallbackStyle ?? S.text;
  if (c.f) return `<c r="${ref}" s="${style}"><f>${xmlEsc(c.f)}</f><v>${Number(c.v || 0)}</v></c>`;
  if (c.v === null || c.v === undefined || c.v === '') return `<c r="${ref}" s="${style}"/>`;
  if (c.date) {
    const serial = excelDate(c.v);
    if (serial !== null) return `<c r="${ref}" s="${style}"><v>${serial}</v></c>`;
  }
  if (typeof c.v === 'number' && Number.isFinite(c.v)) return `<c r="${ref}" s="${style}"><v>${c.v}</v></c>`;
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(c.v)}</t></is></c>`;
}
function safeSheetName(name, used) {
  let n = String(name || 'Sheet').replace(/[\\/?*\[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet';
  let base = n, i = 2;
  while (used.has(n.toLowerCase())) { const suffix = ` ${i++}`; n = base.slice(0, 31 - suffix.length) + suffix; }
  used.add(n.toLowerCase());
  return n;
}

function sheetXml(sheet, shop) {
  const headers = sheet.headers || [];
  const widths = sheet.widths || headers.map(() => 18);
  const cols = Math.max(headers.length || widths.length, 3);
  const lastCol = colName(cols - 1);
  const rows = [];
  const merges = [];
  const addRow = (r, cells, height) => {
    rows.push(`<row r="${r}"${height ? ` ht="${height}" customHeight="1"` : ''}>${cells.map((c, i) => cellXml(`${colName(i)}${r}`, c)).join('')}</row>`);
  };
  const blankStyled = (style, first) => Array.from({ length: cols }, (_, i) => ({ v: i === 0 ? first : '', s: style }));

  addRow(1, blankStyled(S.title, shop.name || 'দোকান হিসাব'), 28);
  merges.push(`A1:${lastCol}1`);
  const contact = [shop.address, shop.phone, shop.ownerName ? `মালিক: ${shop.ownerName}` : ''].filter(Boolean).join('  •  ');
  addRow(2, blankStyled(S.subtitle, contact || 'কম্পিউটার • প্রিন্ট • অনলাইন সার্ভিস'), 17);
  merges.push(`A2:${lastCol}2`);
  addRow(3, blankStyled(S.section, sheet.title || ''), 22);
  merges.push(`A3:${lastCol}3`);
  addRow(4, blankStyled(S.meta, sheet.subtitle || ''), 16);
  merges.push(`A4:${lastCol}4`);

  let r = 5;
  const kpis = (sheet.kpis || []).slice(0, 6);
  const kpiPerRow = kpis.length <= cols ? kpis.length : Math.max(1, Math.ceil(kpis.length / 2));
  for (let kpiStart = 0; kpiStart < kpis.length; kpiStart += kpiPerRow) {
    const chunk = kpis.slice(kpiStart, kpiStart + kpiPerRow);
    const span = Math.max(1, Math.floor(cols / chunk.length));
    const labelCells = Array.from({ length: cols }, () => ({ v: '', s: S.kpiLabel }));
    const valueCells = Array.from({ length: cols }, () => ({ v: '', s: S.kpiMoney }));
    chunk.forEach((k, i) => {
      const start = i * span;
      const end = i === chunk.length - 1 ? cols - 1 : Math.min(cols - 1, start + span - 1);
      labelCells[start] = { v: k[0], s: S.kpiLabel };
      const tone = k[2] === 'green' ? S.kpiGreen : k[2] === 'red' ? S.kpiRed : k[2] === 'amber' ? S.kpiAmber : S.kpiMoney;
      valueCells[start] = { v: Number(k[1] || 0), s: tone };
      for (let c = start; c <= end; c++) {
        if (c !== start) { labelCells[c] = { v: '', s: S.kpiLabel }; valueCells[c] = { v: '', s: tone }; }
      }
      if (end > start) { merges.push(`${colName(start)}${r}:${colName(end)}${r}`); merges.push(`${colName(start)}${r + 1}:${colName(end)}${r + 1}`); }
    });
    addRow(r, labelCells, 16); addRow(r + 1, valueCells, 24); r += 2;
  }
  addRow(r, Array.from({ length: cols }, () => ({ v: '', s: S.normal })), 4); r++;

  const headerRow = r;
  if (headers.length) {
    addRow(r, headers.map(h => ({ v: h, s: S.header })), 24);
    r++;
  }
  const firstData = r;
  const data = sheet.rows || [];
  data.forEach((row, idx) => {
    const alt = idx % 2 === 1;
    const cells = Array.from({ length: cols }, (_, i) => {
      const raw = row[i];
      if (raw && typeof raw === 'object' && ('v' in raw || 'f' in raw || 's' in raw)) {
        return { ...raw, s: raw.s ?? (alt ? S.textAlt : S.text) };
      }
      const kind = (sheet.kinds || [])[i] || 'text';
      let style = alt ? S.textAlt : S.text;
      if (kind === 'money') style = alt ? S.moneyAlt : S.money;
      if (kind === 'number') style = alt ? S.numberAlt : S.number;
      if (kind === 'date') style = alt ? S.dateAlt : S.date;
      if (kind === 'center' || kind === 'latin') style = alt ? S.centerAlt : S.center;
      return { v: raw, s: style, date: kind === 'date' };
    });
    const longest = Math.max(...cells.map(c => String(c.v ?? '').length), 0);
    addRow(r, cells, longest > 70 ? 34 : longest > 42 ? 26 : 18);
    r++;
  });
  const lastData = r - 1;

  if (sheet.totalLabel && headers.length && data.length) {
    const totalCols = new Set(sheet.totalCols || []);
    const cells = Array.from({ length: cols }, (_, i) => {
      if (i === 0) return { v: sheet.totalLabel, s: S.totalLabel };
      if (totalCols.has(i)) {
        const kind = (sheet.kinds || [])[i];
        /* cached value = real sum, so previews that trust it never show 0 */
        const cached = Math.round(data.reduce((t, row) => {
          const c = Array.isArray(row) ? row[i] : null;
          const v = c && typeof c === 'object' ? Number(c.v) : Number(c);
          return t + (Number.isFinite(v) ? v : 0);
        }, 0) * 100) / 100;
        return { f: `SUM(${colName(i)}${firstData}:${colName(i)}${lastData})`, v: cached, s: kind === 'number' ? S.totalNumber : S.totalMoney };
      }
      return { v: '', s: S.totalLabel };
    });
    addRow(r, cells, 21); r++;
  }
  if (!data.length && headers.length) {
    addRow(r, blankStyled(S.center, 'কোনো তথ্য নাই'), 22);
    merges.push(`A${r}:${lastCol}${r}`); r++;
  }
  r++;
  addRow(r, blankStyled(S.note, sheet.note || 'টাকার অঙ্ক formula দিয়ে যোগ করা • A4 প্রিন্টের জন্য সাজানো'), 16);
  merges.push(`A${r}:${lastCol}${r}`);
  const lastRow = r;

  const orientation = sheet.orientation || (cols > 7 ? 'landscape' : 'portrait');
  const freeze = sheet.freeze === false ? '' : `<pane ySplit="${headerRow}" topLeftCell="A${headerRow + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${headerRow + 1}" sqref="A${headerRow + 1}"/>`;
  const filter = headers.length && data.length ? `<autoFilter ref="A${headerRow}:${lastCol}${lastData}"/>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><tabColor rgb="${sheet.tabColor || 'FF4A3BD6'}"/><pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="A1:${lastCol}${lastRow}"/>
<sheetViews><sheetView workbookViewId="0" showGridLines="0">${freeze}</sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(8, Math.min(48, Number(w) || 18))}" customWidth="1"/>`).join('')}</cols>
<sheetData>${rows.join('')}</sheetData>
${filter}
<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>
<printOptions horizontalCentered="1"/>
<pageMargins left="0.22" right="0.22" top="0.32" bottom="0.32" header="0.15" footer="0.15"/>
<pageSetup paperSize="9" orientation="${orientation}" fitToWidth="1" fitToHeight="0" horizontalDpi="300" verticalDpi="300"/>
<headerFooter><oddHeader><center>&amp;"Nikosh,Bold"&amp;12${xmlEsc(shop.name || 'দোকান হিসাব')}</center></oddHeader><oddFooter><left>&amp;"Nikosh"&amp;9${xmlEsc(sheet.title || '')}</left><center>&amp;"Nikosh"&amp;9পৃষ্ঠা &amp;P / &amp;N</center><right>&amp;"Calibri"&amp;9&amp;D &amp;T</right></oddFooter></headerFooter>
<rowBreaks count="0"/>
</worksheet>`;
}

function buildWorkbook({ shop = {}, title = 'দোকান হিসাব', sheets = [] } = {}) {
  const used = new Set();
  const cleanSheets = (sheets.length ? sheets : [{ name: 'রিপোর্ট', title, headers: ['বিবরণ'], rows: [] }])
    .map(s => ({ ...s, name: safeSheetName(s.name, used) }));
  const files = [];
  files.push(['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
${cleanSheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
</Types>`]);
  files.push(['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`]);
  files.push(['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<fileVersion appName="Dokan Hishab"/>
<workbookPr date1904="0"/>
<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="18000" windowHeight="10000" activeTab="0"/></bookViews>
<sheets>${cleanSheets.map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
<definedNames>${cleanSheets.map((s, i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${xmlEsc(s.name.replace(/'/g, "''"))}'!$1:$${(6 + ((s.kpis||[]).length ? Math.ceil(Math.min(s.kpis.length,6) / Math.max(1,Math.min(s.kpis.length,(s.headers||[]).length || 3))) * 2 : 0))}</definedName>`).join('')}</definedNames>
<calcPr calcId="191029" fullCalcOnLoad="1"/>
</workbook>`]);
  files.push(['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${cleanSheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}
<Relationship Id="rId${cleanSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`]);
  files.push(['xl/styles.xml', stylesXml]);
  cleanSheets.forEach((s, i) => files.push([`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s, shop)]));
  const now = new Date().toISOString();
  files.push(['docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${xmlEsc(title)}</dc:title><dc:creator>${xmlEsc(shop.name || 'দোকান হিসাব')}</dc:creator>
<cp:lastModifiedBy>Dokan Hishab</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
<dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`]);
  files.push(['docProps/app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Dokan Hishab</Application><Company>${xmlEsc(shop.name || 'দোকান হিসাব')}</Company></Properties>`]);
  return zip(files);
}

module.exports = { buildWorkbook, styles: S };
