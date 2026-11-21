// RFC 4180-ish CSV: quoted fields, escaped quotes, CRLF/LF, optional semicolon
// or tab delimiter detection. Kept dependency-free and unit tested.

export type CsvDialect = "," | ";" | "\t";

export function detectDelimiter(sample: string): CsvDialect {
  const firstLine = sample.split(/\r?\n/).find((line) => line.trim() !== "") ?? "";
  const counts: Record<CsvDialect, number> = {
    ",": (firstLine.match(/,/g) ?? []).length,
    ";": (firstLine.match(/;/g) ?? []).length,
    "\t": (firstLine.match(/\t/g) ?? []).length,
  };
  const best = (Object.keys(counts) as CsvDialect[]).sort((a, b) => counts[b] - counts[a])[0];
  return counts[best] > 0 ? best : ",";
}

export function parseCsv(text: string, delimiter?: CsvDialect): string[][] {
  const sep = delimiter ?? detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === "") {
      quoted = true;
    } else if (ch === sep) {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.length > 1 || r[0] !== "");
}

export function toCsv(rows: readonly (readonly string[])[], delimiter: CsvDialect = ","): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const value = cell ?? "";
          return /["\n\r]|^\s|\s$|,|;|\t/.test(value)
            ? `"${value.replace(/"/g, '""')}"`
            : value;
        })
        .join(delimiter),
    )
    .join("\r\n");
}