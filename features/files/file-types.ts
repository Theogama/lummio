export type FileCategory =
  | "pdf"
  | "docx"
  | "doc"
  | "xlsx"
  | "xls"
  | "csv"
  | "pptx"
  | "ppt"
  | "txt"
  | "json"
  | "markdown"
  | "image";

export type FileAttachment = {
  readonly id: string;
  readonly name: string;
  readonly size: number;
  readonly type: string;
  readonly category: FileCategory;
  readonly status: "uploading" | "ready" | "error";
  readonly errorMessage?: string;
  readonly previewUrl?: string;
  readonly dataUrl?: string;
  readonly extractedText?: string;
};

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export const SUPPORTED_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".csv",
  ".ppt",
  ".pptx",
  ".txt",
  ".json",
  ".md",
  ".markdown",
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
] as const;

export const ACCEPT_ATTRIBUTE = SUPPORTED_EXTENSIONS.join(",");

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const detectFileCategory = (name: string, type: string): FileCategory | null => {
  const extension = name.includes(".")
    ? `.${name.split(".").pop()?.toLowerCase()}`
    : "";

  if (extension === ".pdf" || type === "application/pdf") return "pdf";
  if (
    extension === ".docx" ||
    type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  )
    return "docx";
  if (extension === ".doc" || type === "application/msword") return "doc";
  if (
    extension === ".xlsx" ||
    type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  )
    return "xlsx";
  if (extension === ".xls" || type === "application/vnd.ms-excel") return "xls";
  if (extension === ".csv" || type === "text/csv") return "csv";
  if (
    extension === ".pptx" ||
    type === "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  )
    return "pptx";
  if (extension === ".ppt" || type === "application/vnd.ms-powerpoint") return "ppt";
  if (extension === ".json" || type === "application/json") return "json";
  if (
    extension === ".md" ||
    extension === ".markdown" ||
    type === "text/markdown" ||
    type === "text/x-markdown"
  )
    return "markdown";
  if (
    extension === ".jpg" ||
    extension === ".jpeg" ||
    extension === ".png" ||
    extension === ".webp" ||
    extension === ".gif" ||
    type.startsWith("image/")
  )
    return "image";
  if (extension === ".txt" || type === "text/plain") return "txt";

  return null;
};

export const getCategoryLabel = (category: FileCategory): string => {
  switch (category) {
    case "pdf":
      return "PDF";
    case "docx":
      return "DOCX";
    case "doc":
      return "DOC";
    case "xlsx":
      return "XLSX";
    case "xls":
      return "XLS";
    case "csv":
      return "CSV";
    case "pptx":
      return "PPTX";
    case "ppt":
      return "PPT";
    case "json":
      return "JSON";
    case "markdown":
      return "MD";
    case "txt":
      return "TXT";
    case "image":
      return "Image";
  }
};
