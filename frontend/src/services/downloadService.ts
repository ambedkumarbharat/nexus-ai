export type DownloadFormat = "md" | "txt";

export function downloadResponse(
  content: string,
  title: string,
  format: DownloadFormat = "md"
): void {
  if (!content.trim()) return;

  const safeTitle = title
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

  const filename =
    `${safeTitle || "nexus-response"}-${Date.now()}.${format}`;

  const mimeType =
    format === "md"
      ? "text/markdown;charset=utf-8"
      : "text/plain;charset=utf-8";

  const blob = new Blob([content], {
    type: mimeType,
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);

  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}