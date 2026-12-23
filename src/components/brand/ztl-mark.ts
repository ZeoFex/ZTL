/**
 * Shapes of the ZTL mark (viewBox 0 0 64 68). Used by the Logo component,
 * the favicon and the Apple touch icon so they always match.
 */
export const ZTL_MARK = {
  viewBox: "0 0 64 68",
  ink: "#161616",
  blue: "#0071E3",
  /** Top of the cap (mortarboard). */
  board: "M32 10 L60 23 L32 36 L4 23 Z",
  /** Band of the cap under the board. */
  crown: "M15 29 V41 Q32 51 49 41 V29 L32 37 Z",
  /** The Z cut out of the board. */
  z: "M23 18 H41 L23 28 H41",
  zWidth: 3.6,
  cord: "M57 24.5 V38",
  tassel: { cx: 57, cy: 40.5, r: 3.6 },
  wave1: "M20 54 Q32 62 44 54",
  wave2: "M14 59 Q32 70 50 59",
} as const;

/** Standalone SVG text, with the Z drawn in `cutColor` (for tiles and files). */
export function ztlMarkSvgString(options: { ink?: string; cutColor?: string; background?: string; pad?: number } = {}) {
  const ink = options.ink ?? ZTL_MARK.ink;
  const cut = options.cutColor ?? "#FFFFFF";
  const pad = options.pad ?? 0;
  // Square canvas so icons are not stretched; the mark sits in the middle.
  const side = 68 + pad * 2;
  const w = side;
  const h = side;
  const dx = (side - 64) / 2;
  const dy = pad;
  const bg = options.background
    ? `<rect width="${w}" height="${h}" rx="${Math.round(w * 0.22)}" fill="${options.background}"/>`
    : "";
  const m = ZTL_MARK;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${bg}<g transform="translate(${dx} ${dy})"><path d="${m.board}" fill="${ink}"/><path d="${m.crown}" fill="${ink}"/><path d="${m.z}" fill="none" stroke="${cut}" stroke-width="${m.zWidth}" stroke-linecap="round" stroke-linejoin="round"/><path d="${m.cord}" stroke="${m.blue}" stroke-width="3.2" stroke-linecap="round" fill="none"/><circle cx="${m.tassel.cx}" cy="${m.tassel.cy}" r="${m.tassel.r}" fill="${m.blue}"/><path d="${m.wave1}" fill="none" stroke="${m.blue}" stroke-width="4" stroke-linecap="round"/><path d="${m.wave2}" fill="none" stroke="${m.blue}" stroke-width="4" stroke-linecap="round" opacity="0.55"/></g></svg>`;
}
