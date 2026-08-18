const inflateStream = async (compressed: Uint8Array): Promise<Uint8Array> => {
  if (typeof DecompressionStream !== "undefined") {
    const normalized = new Uint8Array(
      compressed.buffer.slice(
        compressed.byteOffset,
        compressed.byteOffset + compressed.byteLength,
      ) as ArrayBuffer,
    );
    const body = new Blob([normalized]);

    try {
      const stream = new Response(body).body?.pipeThrough(
        new DecompressionStream("deflate"),
      );
      if (stream) {
        const buffer = await new Response(stream).arrayBuffer();
        return new Uint8Array(buffer);
      }
    } catch {
      try {
        const stream = new Response(body).body?.pipeThrough(
          new DecompressionStream("deflate-raw"),
        );
        if (stream) {
          const buffer = await new Response(stream).arrayBuffer();
          return new Uint8Array(buffer);
        }
      } catch {
        return compressed;
      }
    }
  }

  return compressed;
};

const parsePdfString = (raw: string): string => {
  // Octal escape handling \123
  let text = raw.replace(/\\([0-7]{1,3})/g, (_, oct) =>
    String.fromCharCode(parseInt(oct, 8)),
  );
  // Standard escapes
  text = text
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\b/g, "\b")
    .replace(/\\f/g, "\f")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
  return text;
};

const parseHexPdfString = (hex: string): string => {
  const cleanHex = hex.replace(/\s+/g, "");
  let text = "";
  for (let i = 0; i < cleanHex.length; i += 2) {
    const byteHex = cleanHex.slice(i, i + 2);
    if (byteHex.length === 2) {
      text += String.fromCharCode(parseInt(byteHex, 16));
    }
  }
  return text;
};

const extractTextFromDecodedStream = (streamText: string): string => {
  const results: string[] = [];
  // Match BT ... ET blocks
  const btRegex = /BT([\s\S]*?)ET/g;
  let btMatch: RegExpExecArray | null;

  while ((btMatch = btRegex.exec(streamText)) !== null) {
    const block = btMatch[1];
    const lines: string[] = [];
    let currentLine = "";

    // Match Tj or TJ or Td or T* operators
    // TJ: [ (part1) -10 (part2) ] TJ
    // Tj: (text) Tj or <hex> Tj
    // ' or ": 'text' or "text"
    // T*, Td, TD: newlines
    const tokenRegex =
      /\[((?:[^[\]]|\\[[\]])*)\]\s*TJ|\(((?:[^()\\]|\\[\s\S])*)\)\s*Tj|<([0-9a-fA-F]+)>\s*Tj|\(((?:[^()\\]|\\[\s\S])*)\)\s*['"]|<([0-9a-fA-F]+)>\s*['"]|(?:T\*|Td|TD)/g;
    let tokenMatch: RegExpExecArray | null;

    while ((tokenMatch = tokenRegex.exec(block)) !== null) {
      if (tokenMatch[1] !== undefined) {
        // TJ array
        const arrayBody = tokenMatch[1];
        const innerRegex = /\(((?:[^()\\]|\\[\s\S])*)\)|<([0-9a-fA-F]+)>/g;
        let innerMatch: RegExpExecArray | null;
        while ((innerMatch = innerRegex.exec(arrayBody)) !== null) {
          if (innerMatch[1] !== undefined) {
            currentLine += parsePdfString(innerMatch[1]);
          } else if (innerMatch[2] !== undefined) {
            currentLine += parseHexPdfString(innerMatch[2]);
          }
        }
      } else if (tokenMatch[2] !== undefined) {
        // (text) Tj
        currentLine += parsePdfString(tokenMatch[2]);
      } else if (tokenMatch[3] !== undefined) {
        // <hex> Tj
        currentLine += parseHexPdfString(tokenMatch[3]);
      } else if (tokenMatch[4] !== undefined) {
        // (text) ' or "
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = parsePdfString(tokenMatch[4]);
      } else if (tokenMatch[5] !== undefined) {
        // <hex> ' or "
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = parseHexPdfString(tokenMatch[5]);
      } else {
        // T*, Td, TD
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
          currentLine = "";
        }
      }
    }

    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    if (lines.length > 0) {
      results.push(lines.join("\n"));
    }
  }

  return results.join("\n\n");
};

export const extractPdfContent = async (file: File | ArrayBuffer): Promise<string> => {
  const buffer = file instanceof File ? await file.arrayBuffer() : file;
  const bytes = new Uint8Array(buffer);
  const latin1Decoder = new TextDecoder("latin1");
  const fullText = latin1Decoder.decode(bytes);

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  const extractedSections: string[] = [];

  while ((match = streamRegex.exec(fullText)) !== null) {
    const streamStart = match.index + match[0].indexOf("\n") + 1;
    const streamLength = match[1].length;
    const streamBytes = bytes.subarray(streamStart, streamStart + streamLength);

    try {
      const decompressed = await inflateStream(streamBytes);
      const text = latin1Decoder.decode(decompressed);
      const extracted = extractTextFromDecodedStream(text);
      if (extracted.trim().length > 0) {
        extractedSections.push(extracted.trim());
      }
    } catch {
      // Try raw stream text if not compressed
      const extracted = extractTextFromDecodedStream(match[1]);
      if (extracted.trim().length > 0) {
        extractedSections.push(extracted.trim());
      }
    }
  }

  // If stream blocks didn't yield text, check for uncompressed BT blocks across full file
  if (extractedSections.length === 0) {
    const directExtract = extractTextFromDecodedStream(fullText);
    if (directExtract.trim().length > 0) {
      return directExtract;
    }
  }

  return (
    extractedSections.join("\n\n") || "PDF content extracted (empty or scanned pages)."
  );
};
