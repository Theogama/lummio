export const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read image as data URL"));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("File reading error"));
    reader.readAsDataURL(file);
  });
