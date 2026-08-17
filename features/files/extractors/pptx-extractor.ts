import { readZipEntries } from "./zip-helper";

const extractSlideText = (xml: string): string => {
  const textMatches: string[] = [];
  const regex = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/gi;
  let pMatch: RegExpExecArray | null;

  while ((pMatch = regex.exec(xml)) !== null) {
    const pContent = pMatch[1];
    const tRegex = /<a:t\b[^>]*>([\s\S]*?)<\/a:t>/gi;
    let tMatch: RegExpExecArray | null;
    const lineParts: string[] = [];

    while ((tMatch = tRegex.exec(pContent)) !== null) {
      const decoded = tMatch[1]
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'");
      lineParts.push(decoded);
    }

    const line = lineParts.join("").trim();
    if (line.length > 0) {
      textMatches.push(line);
    }
  }

  return textMatches.join("\n");
};

const extractLegacyPptText = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  const textPieces: string[] = [];
  const decoder = new TextDecoder("utf-16le");

  let i = 0;
  while (i < bytes.length - 8) {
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

export const extractPptxContent = async (
  file: File | ArrayBuffer,
  isLegacy = false,
): Promise<string> => {
  const buffer = file instanceof File ? await file.arrayBuffer() : file;

  if (isLegacy) {
    const text = extractLegacyPptText(buffer);
    return text || "Legacy PowerPoint presentation (.ppt) with non-extractable text stream.";
  }

  try {
    const entries = readZipEntries(buffer);
    const slideKeys = Array.from(entries.keys())
      .filter((k) => k.startsWith("ppt/slides/slide") && k.endsWith(".xml"))
      .sort((a, b) => {
        const numA = parseInt(a.replace(/\D/g, "") || "0", 10);
        const numB = parseInt(b.replace(/\D/g, "") || "0", 10);
        return numA - numB;
      });

    if (slideKeys.length === 0) {
      return extractLegacyPptText(buffer) || "Empty PowerPoint presentation.";
    }

    const slideOutputs: string[] = [];

    for (let i = 0; i < slideKeys.length; i++) {
      const slideEntry = entries.get(slideKeys[i]);
      if (!slideEntry) continue;

      const xml = await slideEntry.getText();
      const slideText = extractSlideText(xml);
      if (slideText) {
        slideOutputs.push(`--- Slide ${i + 1} ---\n${slideText}`);
      }
    }

    return slideOutputs.join("\n\n") || "Empty PowerPoint presentation.";
  } catch {
    return extractLegacyPptText(buffer);
  }
};
