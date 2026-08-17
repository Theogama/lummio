import {
  type FileAttachment,
  type FileCategory,
  detectFileCategory,
  formatFileSize,
  MAX_FILE_SIZE_BYTES,
} from "../file-types";
import { extractDocxContent } from "./docx-extractor";
import { extractPdfContent } from "./pdf-extractor";
import { extractPptxContent } from "./pptx-extractor";
import { extractJsonContent, extractTextContent } from "./text-extractor";
import { extractXlsxContent, parseCsvText } from "./xlsx-extractor";
import { fileToDataUrl } from "./image-extractor";

export const processUploadFile = async (
  file: File,
  id = `file-${crypto.randomUUID()}`,
): Promise<FileAttachment> => {
  const category = detectFileCategory(file.name, file.type);

  if (!category) {
    return {
      id,
      name: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
      category: "unknown" as FileCategory,
      status: "error",
      errorMessage: `Unsupported file format. Supported: PDF, DOC/DOCX, XLS/XLSX, CSV, PPT/PPTX, TXT, JSON, MD, JPG, PNG, WEBP, GIF`,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      id,
      name: file.name,
      size: file.size,
      type: file.type,
      category,
      status: "error",
      errorMessage: `File is too large (${formatFileSize(file.size)}). Max allowed is ${formatFileSize(MAX_FILE_SIZE_BYTES)}.`,
    };
  }

  try {
    if (category === "image") {
      const dataUrl = await fileToDataUrl(file);
      return {
        id,
        name: file.name,
        size: file.size,
        type: file.type || "image/png",
        category,
        status: "ready",
        previewUrl: dataUrl,
        dataUrl,
        extractedText: `[Image: ${file.name} (${formatFileSize(file.size)})]`,
      };
    }

    let extractedText = "";

    switch (category) {
      case "pdf":
        extractedText = await extractPdfContent(file);
        break;
      case "docx":
        extractedText = await extractDocxContent(file, false);
        break;
      case "doc":
        extractedText = await extractDocxContent(file, true);
        break;
      case "xlsx":
        extractedText = await extractXlsxContent(file);
        break;
      case "xls":
        // For XLS, try XLSX or binary fallback
        extractedText = await extractXlsxContent(file);
        break;
      case "csv":
        extractedText = parseCsvText(await extractTextContent(file));
        break;
      case "pptx":
        extractedText = await extractPptxContent(file, false);
        break;
      case "ppt":
        extractedText = await extractPptxContent(file, true);
        break;
      case "json":
        extractedText = await extractJsonContent(file);
        break;
      case "markdown":
      case "txt":
      default:
        extractedText = await extractTextContent(file);
        break;
    }

    return {
      id,
      name: file.name,
      size: file.size,
      type: file.type || "text/plain",
      category,
      status: "ready",
      extractedText,
    };
  } catch (error) {
    return {
      id,
      name: file.name,
      size: file.size,
      type: file.type,
      category,
      status: "error",
      errorMessage:
        error instanceof Error
          ? `Processing failed: ${error.message}`
          : "Processing failed for this file.",
    };
  }
};
