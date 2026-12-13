/**
 * Hand a chart file to the user. Phones get the share sheet (with "Save
 * Image") when the browser can share files; everything else gets a download.
 * Returns false when the user dismissed the share sheet.
 */
export async function saveChartFile(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return false;
      }
      // Fall through to a plain download if sharing is refused.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const link = document.createElement("a");
    link.download = file.name;
    link.href = url;
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  return true;
}
