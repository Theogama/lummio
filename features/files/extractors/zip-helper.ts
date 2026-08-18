/**
 * Self-contained ZIP unpacker for browser and server environments.
 * Extracts entries from ZIP archives (.docx, .xlsx, .pptx).
 */

export type ZipEntry = {
  readonly path: string;
  readonly getData: () => Promise<Uint8Array>;
  readonly getText: () => Promise<string>;
};

const inflateBuffer = async (compressed: Uint8Array): Promise<Uint8Array> => {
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
        new DecompressionStream("deflate-raw"),
      );
      if (stream) {
        const buffer = await new Response(stream).arrayBuffer();
        return new Uint8Array(buffer);
      }
    } catch {
      // fallback if deflate-raw header requires standard deflate
      try {
        const stream = new Response(body).body?.pipeThrough(
          new DecompressionStream("deflate"),
        );
        if (stream) {
          const buffer = await new Response(stream).arrayBuffer();
          return new Uint8Array(buffer);
        }
      } catch {
        // Return raw compressed bytes if decompression fails
        return compressed;
      }
    }
  }

  return compressed;
};

export const readZipEntries = (buffer: ArrayBuffer): Map<string, ZipEntry> => {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const entries = new Map<string, ZipEntry>();
  const decoder = new TextDecoder("utf-8");

  let offset = 0;
  const length = bytes.length;

  while (offset + 30 <= length) {
    const signature = view.getUint32(offset, true);

    // Local file header signature 0x04034b50 ("PK\x03\x04")
    if (signature === 0x04034b50) {
      const compressionMethod = view.getUint16(offset + 8, true);
      const compressedSize = view.getUint32(offset + 18, true);
      const fileNameLength = view.getUint16(offset + 26, true);
      const extraFieldLength = view.getUint16(offset + 28, true);

      const fileNameStart = offset + 30;
      const fileNameEnd = fileNameStart + fileNameLength;
      const fileName = decoder.decode(bytes.subarray(fileNameStart, fileNameEnd));

      const dataStart = fileNameEnd + extraFieldLength;
      const dataEnd = dataStart + compressedSize;

      if (dataEnd <= length) {
        const compressedData = bytes.subarray(dataStart, dataEnd);

        entries.set(fileName, {
          path: fileName,
          getData: async () => {
            if (compressionMethod === 0) {
              return compressedData;
            }
            if (compressionMethod === 8) {
              return await inflateBuffer(compressedData);
            }
            throw new Error(`Unsupported compression method: ${compressionMethod}`);
          },
          getText: async () => {
            const data =
              compressionMethod === 0
                ? compressedData
                : await inflateBuffer(compressedData);
            return decoder.decode(data);
          },
        });
      }

      offset = dataEnd;
      continue;
    }

    // Central directory header signature 0x02014b50 or End of central dir 0x06054b50
    if (signature === 0x02014b50 || signature === 0x06054b50) {
      break;
    }

    offset += 1;
  }

  return entries;
};
