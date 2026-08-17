import { type FileAttachment, formatFileSize, getCategoryLabel } from "./file-types";

export type PersistedAttachmentMeta = {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly type: string;
  readonly category: FileAttachment["category"];
  readonly previewUrl?: string;
};

const ATTACHMENT_HEADER_PREFIX = "<!--ATTACHMENTS:";
const ATTACHMENT_HEADER_SUFFIX = "-->\n";

/**
 * Builds the comprehensive prompt text that includes document and image content
 * as conversation context for the AI, while embedding metadata for UI rendering.
 */
export const buildPromptWithAttachments = (
  userPrompt: string,
  attachments: readonly FileAttachment[],
): string => {
  const readyAttachments = attachments.filter((a) => a.status === "ready");

  if (readyAttachments.length === 0) {
    return userPrompt;
  }

  const metaList: PersistedAttachmentMeta[] = readyAttachments.map((a) => ({
    id: a.id,
    name: a.name,
    size: a.size,
    type: a.type,
    category: a.category,
    previewUrl: a.category === "image" ? a.previewUrl : undefined,
  }));

  const metaHeader = `${ATTACHMENT_HEADER_PREFIX}${JSON.stringify(metaList)}${ATTACHMENT_HEADER_SUFFIX}`;

  const documentContextBlocks = readyAttachments
    .map((att) => {
      const typeLabel = getCategoryLabel(att.category);
      const sizeLabel = formatFileSize(att.size);

      if (att.category === "image") {
        return `[Attached Image: ${att.name} (${typeLabel}, ${sizeLabel})]`;
      }

      const content = att.extractedText?.trim() || "(No text content extracted)";
      return `--- Attached Document: ${att.name} (${typeLabel}, ${sizeLabel}) ---\n${content}\n---------------------------------------------`;
    })
    .join("\n\n");

  const promptBody = userPrompt.trim()
    ? userPrompt.trim()
    : "Please analyze the attached file(s) and provide a summary of key information.";

  return `${metaHeader}${documentContextBlocks}\n\n${promptBody}`;
};

/**
 * Parses raw stored prompt text into user visible prompt and attachment chips.
 */
export const parseStoredPrompt = (
  rawPrompt: string,
): {
  userPrompt: string;
  attachments: readonly FileAttachment[];
} => {
  if (!rawPrompt.startsWith(ATTACHMENT_HEADER_PREFIX)) {
    return {
      userPrompt: rawPrompt,
      attachments: [],
    };
  }

  const headerEnd = rawPrompt.indexOf(ATTACHMENT_HEADER_SUFFIX);
  if (headerEnd === -1) {
    return {
      userPrompt: rawPrompt,
      attachments: [],
    };
  }

  const jsonStr = rawPrompt.slice(ATTACHMENT_HEADER_PREFIX.length, headerEnd);
  let metaList: PersistedAttachmentMeta[] = [];

  try {
    metaList = JSON.parse(jsonStr);
  } catch {
    return {
      userPrompt: rawPrompt,
      attachments: [],
    };
  }

  const bodyAfterHeader = rawPrompt.slice(headerEnd + ATTACHMENT_HEADER_SUFFIX.length);

  // Extract the user prompt at the end (after any document blocks)
  let userPrompt = bodyAfterHeader;
  const lastDelimiterIndex = bodyAfterHeader.lastIndexOf("---------------------------------------------");
  if (lastDelimiterIndex !== -1) {
    userPrompt = bodyAfterHeader.slice(lastDelimiterIndex + 45).trim();
  } else {
    // Check if there are attached image tags
    const lines = bodyAfterHeader.split("\n\n");
    const nonImageLines = lines.filter((l) => !l.startsWith("[Attached Image:"));
    userPrompt = nonImageLines.join("\n\n").trim();
  }

  const attachments: FileAttachment[] = metaList.map((meta) => ({
    id: meta.id,
    name: meta.name,
    size: meta.size,
    type: meta.type,
    category: meta.category,
    status: "ready" as const,
    previewUrl: meta.previewUrl,
  }));

  return {
    userPrompt: userPrompt || "(Attached files analysis)",
    attachments,
  };
};
