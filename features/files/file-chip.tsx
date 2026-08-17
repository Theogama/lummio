"use client";

import {
  type FileAttachment,
  formatFileSize,
  getCategoryLabel,
} from "./file-types";

type FileChipProps = {
  readonly file: FileAttachment;
  readonly onRemove?: (id: string) => void;
  readonly compact?: boolean;
};

const FileIcon = ({ category }: { readonly category: FileAttachment["category"] }) => {
  switch (category) {
    case "pdf":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-red-500/15 text-[10px] font-bold text-red-600 dark:text-red-400">
          PDF
        </span>
      );
    case "docx":
    case "doc":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-blue-500/15 text-[10px] font-bold text-blue-600 dark:text-blue-400">
          DOC
        </span>
      );
    case "xlsx":
    case "xls":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-emerald-500/15 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
          XLS
        </span>
      );
    case "csv":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-teal-500/15 text-[10px] font-bold text-teal-600 dark:text-teal-400">
          CSV
        </span>
      );
    case "pptx":
    case "ppt":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-orange-500/15 text-[10px] font-bold text-orange-600 dark:text-orange-400">
          PPT
        </span>
      );
    case "json":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-amber-500/15 text-[10px] font-bold text-amber-600 dark:text-amber-400">
          JSON
        </span>
      );
    case "markdown":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-purple-500/15 text-[10px] font-bold text-purple-600 dark:text-purple-400">
          MD
        </span>
      );
    case "txt":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-slate-500/15 text-[10px] font-bold text-slate-600 dark:text-slate-400">
          TXT
        </span>
      );
    case "image":
    default:
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded bg-indigo-500/15 text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
          IMG
        </span>
      );
  }
};

const RemoveIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="size-3.5"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden
  >
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
);

const SpinnerIcon = () => (
  <svg
    className="size-3.5 animate-spin text-muted-foreground"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden
  >
    <circle
      className="opacity-25"
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeWidth="4"
    />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
    />
  </svg>
);

export const FileChip = ({ file, onRemove, compact = false }: FileChipProps) => {
  const isImage = file.category === "image" && file.previewUrl;
  const isError = file.status === "error";
  const isUploading = file.status === "uploading";

  return (
    <div
      className={`group relative flex items-center gap-2 rounded-lg border bg-card/90 p-1.5 transition-all ${
        isError
          ? "border-destructive/60 bg-destructive/5 text-destructive"
          : "border-border hover:border-foreground/20 text-foreground"
      } ${compact ? "max-w-[200px]" : "max-w-[260px]"}`}
      title={isError ? file.errorMessage : `${file.name} (${formatFileSize(file.size)})`}
    >
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={file.previewUrl}
          alt={file.name}
          className="size-8 rounded object-cover border border-border shrink-0"
        />
      ) : (
        <FileIcon category={file.category} />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-xs font-medium leading-tight">
          {file.name}
        </span>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span>{getCategoryLabel(file.category)}</span>
          <span>•</span>
          <span>{formatFileSize(file.size)}</span>
          {isUploading && (
            <>
              <span>•</span>
              <span className="flex items-center gap-1 text-accent font-medium">
                <SpinnerIcon /> Processing
              </span>
            </>
          )}
          {isError && (
            <>
              <span>•</span>
              <span className="text-destructive font-medium">Failed</span>
            </>
          )}
        </div>
      </div>

      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(file.id);
          }}
          className="hover:bg-muted text-muted-foreground hover:text-foreground shrink-0 rounded-md p-1 transition-colors"
          aria-label={`Remove ${file.name}`}
          title="Remove file"
        >
          <RemoveIcon />
        </button>
      )}
    </div>
  );
};
