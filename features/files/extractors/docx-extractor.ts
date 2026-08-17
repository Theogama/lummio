import { readZipEntries } from "./zip-helper";

const stripXml = (xml: string): string => {
  // Convert paragraph endings and line breaks to newlines
  const withLineBreaks = xml
    .replace(/<\/w:p>/gi, "\n")
    .replace(/<w:br\b[^>]*\/>/gi, "\n")
    .replace(/<w:tab\b[^>]*\/>/gi, "\t")
    .replace(/<\/w:tr>/gi, "\n")
    .replace(/<\/w:tc>/gi, "\t");

  // Extract text inside <w:t> tags
  const textMatches: string[] = [];
  const regex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|(\n)/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(withLineBreaks)) !== null) {
    if (match[1] !== undefined) {
      // Decode basic xml entities
      const text = match[1]
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'");
      textMatches.push(text);
    } else if (match[2] !== undefined) {
      textMatches.push("\n");
    }
  }

  return textMatches
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

const extractLegacyDocText = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  const textPieces: string[] = [];
  const decoder = new TextDecoder("utf-16le");

  // Scan for UTF-16LE text runs (common in Word 97-2003 binary streams)
  let i = 0;
  while (i < bytes.length - 8) {
    // Look for readable UTF-16LE runs: ascii byte followed by 0x00
    let runLength = 0;
    while (
      i + runLength + 1 < bytes.length &&
      bytes[i + runLength + 1] === 0 &&
      bytes[i + runLength] >= 32 &&
      bytes[i + runLength] <= 126
    ) {
      runLength += 2;
    }

    if (runLength >= 8) {
      const slice = bytes.subarray(i, i + runLength);
      const decoded = decoder.decode(slice).trim();
      if (decoded.length > 3) {
        textPieces.push(decoded);
      }
      i += runLength;
    } else {
      i += 1;
    }
  }

  if (textPieces.length > 0) {
    return textPieces.join("\n\n");
  }

  // Fallback to ASCII string extraction
  const asciiDecoder = new TextDecoder("ascii");
  let asciiRuns: string[] = [];
  let start = -1;

  for (let j = 0; j < bytes.length; j++) {
    const b = bytes[j];
    if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
      if (start === -1) start = j;
    } else {
      if (start !== -1 && j - start >= 6) {
        const str = asciiDecoder.decode(bytes.subarray(start, j)).trim();
        if (str.length >= 4) asciiRuns.push(str);
      }
      start = -1;
    }
  }

  return asciiRuns.join("\n").replace(/\n{3,}/g, "\n\n").trim();
};

export const extractDocxContent = async (
  file: File | ArrayBuffer,
  isLegacyDoc = false,
): Promise<string> => {
  const buffer = file instanceof File ? await file.arrayBuffer() : file;

  if (isLegacyDoc) {
    const text = extractLegacyDocText(buffer);
    return text || "Legacy Word document (.doc) with non-extractable text stream.";
  }

  try {
    const entries = readZipEntries(buffer);
    const docXmlEntry = entries.get("word/document.xml");

    if (!docXmlEntry) {
      // If not standard DOCX, try legacy extractor fallback
      return extractLegacyDocText(buffer);
    }

    const xml = await docXmlEntry.getText();
    const extracted = stripXml(xml);
    return extracted || "Empty Word document.";
  } catch {
    return extractLegacyDocText(buffer);
  }
};
