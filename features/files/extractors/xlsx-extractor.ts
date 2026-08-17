import { readZipEntries } from "./zip-helper";

const parseSharedStrings = (xml: string): string[] => {
  const strings: string[] = [];
  const regex = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(xml)) !== null) {
    const siContent = match[1];
    const textPieces: string[] = [];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/gi;
    let tMatch: RegExpExecArray | null;

    while ((tMatch = tRegex.exec(siContent)) !== null) {
      const val = tMatch[1]
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'");
      textPieces.push(val);
    }
    strings.push(textPieces.join(""));
  }

  return strings;
};

const parseSheetData = (xml: string, sharedStrings: string[]): string[][] => {
  const rows: string[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/gi;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    const rowContent = rowMatch[1];
    const rowCells: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>|<c\b([^>]*)\/>/gi;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const attributes = cellMatch[1] || cellMatch[3] || "";
      const body = cellMatch[2] || "";
      const isString = /t="s"/i.test(attributes);
      const isInlineString = /t="inlineStr"/i.test(attributes);

      if (isInlineString) {
        const tMatch = /<t\b[^>]*>([\s\S]*?)<\/t>/i.exec(body);
        rowCells.push(tMatch ? tMatch[1] : "");
      } else {
        const valMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/i.exec(body);
        const rawVal = valMatch ? valMatch[1].trim() : "";
        if (isString && rawVal !== "") {
          const stringIndex = parseInt(rawVal, 10);
          rowCells.push(sharedStrings[stringIndex] ?? rawVal);
        } else {
          rowCells.push(rawVal);
        }
      }
    }

    if (rowCells.some((c) => c.trim().length > 0)) {
      rows.push(rowCells);
    }
  }

  return rows;
};

const formatRowsAsTable = (rows: string[][]): string => {
  if (rows.length === 0) return "Empty spreadsheet.";

  // Format as clean CSV / Markdown table
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const clean = cell.replace(/\r?\n/g, " ").trim();
          return clean.includes(",") || clean.includes('"')
            ? `"${clean.replace(/"/g, '""')}"`
            : clean;
        })
        .join(", "),
    )
    .join("\n");
};

export const parseCsvText = (csv: string): string => {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return "Empty CSV file.";
  return csv.trim();
};

export const extractXlsxContent = async (file: File | ArrayBuffer): Promise<string> => {
  const buffer = file instanceof File ? await file.arrayBuffer() : file;

  try {
    const entries = readZipEntries(buffer);
    const sharedStringsEntry = entries.get("xl/sharedStrings.xml");
    const sharedStrings = sharedStringsEntry
      ? parseSharedStrings(await sharedStringsEntry.getText())
      : [];

    const sheetEntries = Array.from(entries.keys())
      .filter((k) => k.startsWith("xl/worksheets/sheet") && k.endsWith(".xml"))
      .sort();

    if (sheetEntries.length === 0) {
      return "Empty or unrecognized Excel workbook.";
    }

    const sheetOutputs: string[] = [];

    for (let i = 0; i < sheetEntries.length; i++) {
      const sheetKey = sheetEntries[i];
      const sheetEntry = entries.get(sheetKey);
      if (!sheetEntry) continue;

      const xml = await sheetEntry.getText();
      const rows = parseSheetData(xml, sharedStrings);
      if (rows.length > 0) {
        const table = formatRowsAsTable(rows);
        sheetOutputs.push(`--- Sheet ${i + 1} ---\n${table}`);
      }
    }

    return sheetOutputs.join("\n\n") || "Empty Excel workbook.";
  } catch (error) {
    return `Excel document could not be decompressed: ${(error as Error).message}`;
  }
};
