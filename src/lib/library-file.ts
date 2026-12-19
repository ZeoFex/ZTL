import { readFile } from "fs/promises";
import path from "path";

/** Read a library PDF from local uploads or from Cloudinary, never handing the URL to the browser. */
export async function loadLibraryFile(fileUrl: string): Promise<Uint8Array | null> {
  if (fileUrl.startsWith("/uploads/")) {
    const root = path.join(process.cwd(), "public", "uploads");
    const file = path.join(process.cwd(), "public", path.normalize(fileUrl));
    if (!file.startsWith(root + path.sep)) return null;
    const body = await readFile(file).catch(() => null);
    return body ? new Uint8Array(body) : null;
  }
  let url: URL;
  try {
    url = new URL(fileUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com") return null;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return null;
  return new Uint8Array(await res.arrayBuffer());
}
