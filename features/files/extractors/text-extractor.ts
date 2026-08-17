export const extractTextContent = async (
  file: File | string,
): Promise<string> => {
  if (typeof file === "string") return file;
  return await file.text();
};

export const extractJsonContent = async (
  file: File | string,
): Promise<string> => {
  const text = typeof file === "string" ? file : await file.text();
  try {
    const parsed = JSON.parse(text);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return text;
  }
};
