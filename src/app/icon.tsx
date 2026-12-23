import { ImageResponse } from "next/og";
import { ztlMarkSvgString } from "@/components/brand/ztl-mark";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Browser tab icon: the ZTL cap on a white tile, so it shows on dark tabs too. */
export default function Icon() {
  const svg = ztlMarkSvgString({ background: "#FFFFFF", pad: 4 });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" width={64} height={64} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />
      </div>
    ),
    { ...size }
  );
}
