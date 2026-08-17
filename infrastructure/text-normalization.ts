/**
 * Pure text normalization utilities to ensure all displayed and generated text
 * adheres to clean, standard ASCII-compatible characters.
 *
 * Replaces decorative Unicode characters (em/en dashes, curly quotes, curly
 * apostrophes, decorative bullets, ellipsis, etc.) with standard keyboard
 * equivalents and cleans decorative Unicode symbols / emoji.
 */

// Quotation marks mapping
const DOUBLE_QUOTES_REGEX = /[“”„‟«»″❝❞]/gu;
const SINGLE_QUOTES_REGEX = /[‘’‚‛′‵՚Ꞌꞌ❛❜ʻʼʽ´]/gu;

// Dashes mapping
const DASHES_REGEX = /[—–―‒−˗‐‑]/gu;

// Ellipsis
const ELLIPSIS_REGEX = /…/gu;

// Spaces
const NON_BREAKING_SPACES_REGEX = /[\u00A0\u2002-\u200A\u202F\u205F\u3000]/gu;
const ZERO_WIDTH_SPACES_REGEX = /[\u200B-\u200D\uFEFF\u2060]/gu;

// Decorative bullet points at line starts (e.g., "• item" -> "- item")
const LINE_START_BULLETS_REGEX = /(^|\n)[ \t]*[•‣⁃∙·○●◦■▪▫◆◇✦✧★☆❖✓✔✕✖➢➤➔➜→][ \t]*/gu;

// Inline bullets (e.g. "foo • bar" -> "foo - bar")
const INLINE_BULLETS_REGEX = /[ \t]*[•‣⁃∙·○●◦■▪▫◆◇✦✧★☆❖✓✔✕✖➢➤➔➜→][ \t]*/gu;

// Emoji & Pictographs
// Strips emoji characters unless explicitly needed
const EMOJI_PICTOGRAPH_REGEX = /\p{Extended_Pictographic}/gu;

/**
 * Normalizes text to clean ASCII-compatible characters.
 * Preserves the meaning while replacing decorative / unusual Unicode punctuation.
 */
export const normalizeText = (text: string): string => {
  if (!text) return "";

  return text
    .replace(ZERO_WIDTH_SPACES_REGEX, "")
    .replace(NON_BREAKING_SPACES_REGEX, " ")
    .replace(DOUBLE_QUOTES_REGEX, '"')
    .replace(SINGLE_QUOTES_REGEX, "'")
    .replace(DASHES_REGEX, "-")
    .replace(ELLIPSIS_REGEX, "...")
    .replace(LINE_START_BULLETS_REGEX, "$1- ")
    .replace(EMOJI_PICTOGRAPH_REGEX, "")
    .replace(INLINE_BULLETS_REGEX, " - ")
    .replace(/[ \t]+/g, (match, offset, str) => {
      // Don't collapse newlines, only consecutive spaces/tabs if not leading indentation
      return match.includes("\t") ? match : match.length > 1 && str[offset - 1] !== "\n" ? " " : match;
    });
};
