import { ImageResponse } from "next/og";
import { ztlMarkSvgString } from "@/components/brand/ztl-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home-screen icon: full white square (the phone rounds the corners). */
export default function AppleIcon() {
  const svg = ztlMarkSvgString({ pad: 14 });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFFFFF" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" width={180} height={180} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />
      </div>
    ),
    { ...size }
  );
}
