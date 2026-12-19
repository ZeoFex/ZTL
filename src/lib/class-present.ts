import type { PresentKind } from "@/lib/class-activity";

/** What the Present space can show: PDFs (slides saved as PDF) and pictures. */
export function presentKind(material: { mimeType: string | null; fileName: string }): PresentKind | null {
  const type = (material.mimeType ?? "").split(";")[0].trim().toLowerCase();
  const name = material.fileName.toLowerCase();
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/.test(name)) return "image";
  return null;
}

export const PRESENT_UNSUPPORTED =
  "Only PDFs and pictures can be presented. Save slides or Word files as PDF first.";
