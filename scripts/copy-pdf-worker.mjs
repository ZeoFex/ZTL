// Copies the PDF.js worker into public/ so the classroom can show PDFs.
// Runs on install and before builds; the copy is not committed.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs");
const target = join(root, "public/pdf.worker.min.mjs");

if (!existsSync(source)) {
  console.warn("[pdf-worker] pdfjs-dist is not installed; PDFs will not show in class.");
} else {
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}
