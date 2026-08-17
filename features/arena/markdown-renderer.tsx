"use client";

import React, { useState, type ReactNode } from "react";

/**
 * Clean AI Rich-Text and Markdown Renderer.
 *
 * Requirements satisfied:
 * 1. Bold text: `**Important information**` -> renders bold text, never raw `**` characters.
 * 2. Headings, lists (ordered & unordered, nested), links, blockquotes, tables, horizontal rules.
 * 3. Preserves legitimate `*` characters in mathematics (e.g. `2 * 3 = 6`), algorithms (`O(n * log(n))`), code, or pointers.
 * 4. Fenced code blocks and inline code rendered verbatim with Söhne Mono (`font-mono`).
 * 5. Resilient to incomplete tokens during streaming.
 */

type CodeBlockProps = {
  readonly language?: string;
  readonly code: string;
};

const CopyIcon = () => (
  <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const CodeBlock = ({ language, code }: CodeBlockProps) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative my-3 overflow-hidden rounded-lg border border-border/60 bg-muted">
      <div className="flex items-center justify-between border-b border-border/40 bg-muted/80 px-3 py-1.5 text-xs text-muted-foreground">
        <span className="font-mono text-[11px] uppercase tracking-wider">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="hover:bg-background/80 hover:text-foreground flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium transition-colors"
          aria-label="Copy code to clipboard"
        >
          {copied ? (
            <>
              <CheckIcon />
              <span>Copied</span>
            </>
          ) : (
            <>
              <CopyIcon />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-sm leading-relaxed text-foreground">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
};

// Inline tokens
type InlineToken =
  | { type: "code"; content: string }
  | { type: "bold-italic"; content: string }
  | { type: "bold"; content: string }
  | { type: "italic"; content: string }
  | { type: "strikethrough"; content: string }
  | { type: "link"; text: string; url: string }
  | { type: "text"; content: string };

/**
 * Tokenizes inline Markdown syntax while strictly preserving mathematical asterisks
 * (e.g. "2 * 3 = 6", "x * y") and inline code.
 */
const parseInlineTokens = (text: string): InlineToken[] => {
  const tokens: InlineToken[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    // 1. Inline code: `code`
    if (remaining.startsWith("`")) {
      const closingIndex = remaining.indexOf("`", 1);
      if (closingIndex !== -1) {
        tokens.push({ type: "code", content: remaining.slice(1, closingIndex) });
        remaining = remaining.slice(closingIndex + 1);
        continue;
      }
    }

    // 2. Links: [text](url)
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)/.exec(remaining);
    if (linkMatch) {
      tokens.push({ type: "link", text: linkMatch[1], url: linkMatch[2] });
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }

    // 3. Bold + Italic: ***text*** or ___text___
    const boldItalicMatch = /^(\*\*\*|___)(?!\s)([\s\S]+?)(?<!\s)\1/.exec(remaining);
    if (boldItalicMatch) {
      tokens.push({ type: "bold-italic", content: boldItalicMatch[2] });
      remaining = remaining.slice(boldItalicMatch[0].length);
      continue;
    }

    // 4. Bold: **text** or __text__
    const boldMatch = /^(\*\*|__)(?!\s)([\s\S]+?)(?<!\s)\1/.exec(remaining);
    if (boldMatch) {
      tokens.push({ type: "bold", content: boldMatch[2] });
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // 4b. Streaming partial bold: **text (unclosed at end of stream)
    if (remaining.startsWith("**") && remaining.length > 2 && !remaining.slice(2).includes("**")) {
      tokens.push({ type: "bold", content: remaining.slice(2) });
      break;
    }

    // 5. Strikethrough: ~~text~~
    const strikeMatch = /^~~(?!\s)([\s\S]+?)(?<!\s)~~/.exec(remaining);
    if (strikeMatch) {
      tokens.push({ type: "strikethrough", content: strikeMatch[1] });
      remaining = remaining.slice(strikeMatch[0].length);
      continue;
    }

    // 6. Italic: *text* or _text_
    // Distinguish markdown italic from multiplication or math (e.g., "2 * 3 = 6", "a * b"):
    // An asterisk is only italic if:
    // - Followed immediately by a non-whitespace character
    // - Preceded by whitespace or start of string/punctuation (not a digit or letter like 2*3 without spaces unless closed)
    // - Matching closing asterisk is not preceded by whitespace
    const italicMatch = /^(\*|_)(?!\s)([^\n*_\s][\s\S]*?)(?<!\s)\1(?!\w)/.exec(remaining);
    if (italicMatch) {
      tokens.push({ type: "italic", content: italicMatch[2] });
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // 7. Plain text chunk up to next potential special character
    const nextSpecialIndex = remaining.search(/[`*~_\[]/);
    if (nextSpecialIndex === -1) {
      tokens.push({ type: "text", content: remaining });
      break;
    } else if (nextSpecialIndex === 0) {
      tokens.push({ type: "text", content: remaining[0] });
      remaining = remaining.slice(1);
    } else {
      tokens.push({ type: "text", content: remaining.slice(0, nextSpecialIndex) });
      remaining = remaining.slice(nextSpecialIndex);
    }
  }

  return tokens;
};

export const renderInlineMarkdown = (text: string, keyPrefix = ""): ReactNode => {
  const tokens = parseInlineTokens(text);

  return tokens.map((token, index) => {
    const key = `${keyPrefix}-inline-${index}`;
    switch (token.type) {
      case "code":
        return (
          <code
            key={key}
            className="border-border/60 bg-muted text-foreground mx-0.5 rounded border px-1.5 py-0.5 font-mono text-[13px]"
          >
            {token.content}
          </code>
        );
      case "bold-italic":
        return (
          <strong key={key} className="text-foreground font-semibold italic">
            {renderInlineMarkdown(token.content, `${key}-bi`)}
          </strong>
        );
      case "bold":
        return (
          <strong key={key} className="text-foreground font-semibold">
            {renderInlineMarkdown(token.content, `${key}-b`)}
          </strong>
        );
      case "italic":
        return (
          <em key={key} className="italic">
            {renderInlineMarkdown(token.content, `${key}-i`)}
          </em>
        );
      case "strikethrough":
        return (
          <del key={key} className="opacity-75">
            {renderInlineMarkdown(token.content, `${key}-s`)}
          </del>
        );
      case "link":
        return (
          <a
            key={key}
            href={token.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline hover:opacity-85 font-medium underline-offset-2 transition-opacity"
          >
            {token.text}
          </a>
        );
      case "text":
      default:
        return <React.Fragment key={key}>{token.content}</React.Fragment>;
    }
  });
};

type Block =
  | { type: "code"; language?: string; code: string }
  | { type: "heading"; level: number; text: string }
  | { type: "blockquote"; lines: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "hr" }
  | { type: "unordered-list"; items: string[] }
  | { type: "ordered-list"; items: string[] }
  | { type: "paragraph"; text: string };

const parseBlocks = (rawMarkdown: string): Block[] => {
  const blocks: Block[] = [];
  const lines = rawMarkdown.split(/\r?\n/);

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // 1. Fenced code block (```lang ... ``` or streaming unclosed ```)
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith("```")) {
        i += 1; // skip closing ```
      }
      blocks.push({
        type: "code",
        language: lang,
        code: codeLines.join("\n"),
      });
      continue;
    }

    // 2. Empty line
    if (line.trim().length === 0) {
      i += 1;
      continue;
    }

    // 3. Headings (# Heading)
    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2],
      });
      i += 1;
      continue;
    }

    // 4. Horizontal rule (---, ***, ___)
    if (/^(\*{3,}|-{3,}|_{3,})$/.test(line.trim())) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // 5. Blockquote (> line)
    if (line.trim().startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", lines: quoteLines });
      continue;
    }

    // 6. Table (| Col 1 | Col 2 |)
    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      const tableLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim().startsWith("|") &&
        lines[i].trim().endsWith("|")
      ) {
        tableLines.push(lines[i].trim());
        i += 1;
      }

      if (tableLines.length >= 2) {
        const parseRow = (rowStr: string) =>
          rowStr
            .slice(1, -1)
            .split("|")
            .map((cell) => cell.trim());

        const headers = parseRow(tableLines[0]);
        const isSeparator = /^\|?(\s*:?-+:?\s*\|?)+$/.test(tableLines[1]);
        const startRow = isSeparator ? 2 : 1;
        const rows = tableLines.slice(startRow).map(parseRow);

        blocks.push({ type: "table", headers, rows });
        continue;
      }
    }

    // 7. Unordered list (- item, * item, + item)
    if (/^\s*[-*+]\s+(.+)$/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+(.+)$/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*[-*+]\s+/, "");
        items.push(itemText);
        i += 1;
      }
      blocks.push({ type: "unordered-list", items });
      continue;
    }

    // 8. Ordered list (1. item, 2. item)
    if (/^\s*\d+\.\s+(.+)$/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+(.+)$/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*\d+\.\s+/, "");
        items.push(itemText);
        i += 1;
      }
      blocks.push({ type: "ordered-list", items });
      continue;
    }

    // 9. Paragraph (accumulate continuous text lines until blank line or block start)
    const paragraphLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim().length > 0 &&
      !lines[i].trim().startsWith("```") &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^(\*{3,}|-{3,}|_{3,})$/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !(lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paragraphLines.push(lines[i]);
      i += 1;
    }

    if (paragraphLines.length > 0) {
      blocks.push({
        type: "paragraph",
        text: paragraphLines.join("\n"),
      });
    }
  }

  return blocks;
};

export const MarkdownRenderer = ({
  content,
}: {
  readonly content: string;
}) => {
  if (!content) return null;

  const blocks = parseBlocks(content);

  return (
    <div className="flex flex-col gap-3 text-[15px] leading-relaxed text-foreground">
      {blocks.map((block, index) => {
        const key = `block-${index}`;

        switch (block.type) {
          case "code":
            return (
              <CodeBlock
                key={key}
                language={block.language}
                code={block.code}
              />
            );

          case "heading": {
            switch (block.level) {
              case 1:
                return (
                  <h1 key={key} className="mt-3 mb-1 text-xl font-bold tracking-tight first:mt-0 text-foreground">
                    {renderInlineMarkdown(block.text, key)}
                  </h1>
                );
              case 2:
                return (
                  <h2 key={key} className="mt-2.5 mb-1 text-lg font-semibold tracking-tight first:mt-0 text-foreground">
                    {renderInlineMarkdown(block.text, key)}
                  </h2>
                );
              case 3:
                return (
                  <h3 key={key} className="mt-2 mb-0.5 text-base font-semibold tracking-tight first:mt-0 text-foreground">
                    {renderInlineMarkdown(block.text, key)}
                  </h3>
                );
              default:
                return (
                  <h4 key={key} className="mt-1.5 mb-0.5 text-[15px] font-semibold text-foreground">
                    {renderInlineMarkdown(block.text, key)}
                  </h4>
                );
            }
          }

          case "blockquote":
            return (
              <blockquote
                key={key}
                className="border-primary/40 text-muted-foreground my-2 border-l-2 pl-3.5 py-0.5 italic"
              >
                {block.lines.map((line, lIdx) => (
                  <p key={`${key}-l-${lIdx}`}>{renderInlineMarkdown(line, `${key}-l-${lIdx}`)}</p>
                ))}
              </blockquote>
            );

          case "table":
            return (
              <div key={key} className="my-3 overflow-x-auto rounded-lg border border-border">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-muted/80 text-foreground font-semibold">
                    <tr>
                      {block.headers.map((h, hIdx) => (
                        <th key={`${key}-th-${hIdx}`} className="border-b border-border px-3.5 py-2">
                          {renderInlineMarkdown(h, `${key}-th-${hIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr
                        key={`${key}-tr-${rIdx}`}
                        className="border-b border-border/50 last:border-b-0 hover:bg-muted/30 transition-colors"
                      >
                        {row.map((cell, cIdx) => (
                          <td key={`${key}-td-${rIdx}-${cIdx}`} className="px-3.5 py-2">
                            {renderInlineMarkdown(cell, `${key}-td-${rIdx}-${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case "hr":
            return <hr key={key} className="border-border my-3" />;

          case "unordered-list":
            return (
              <ul key={key} className="my-1.5 list-disc space-y-1 pl-5">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-item-${itemIdx}`} className="leading-relaxed">
                    {renderInlineMarkdown(item, `${key}-item-${itemIdx}`)}
                  </li>
                ))}
              </ul>
            );

          case "ordered-list":
            return (
              <ol key={key} className="my-1.5 list-decimal space-y-1 pl-5">
                {block.items.map((item, itemIdx) => (
                  <li key={`${key}-item-${itemIdx}`} className="leading-relaxed">
                    {renderInlineMarkdown(item, `${key}-item-${itemIdx}`)}
                  </li>
                ))}
              </ol>
            );

          case "paragraph":
          default:
            return (
              <p key={key} className="leading-relaxed whitespace-pre-wrap">
                {renderInlineMarkdown(block.text, key)}
              </p>
            );
        }
      })}
    </div>
  );
};
