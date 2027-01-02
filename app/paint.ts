// Paints how bright each pixel is, as `thumb` gives it, in the colour of the pot, or each in
// that of its own part.
import { rgbOf } from "../kit/print/colour.ts";

const DARKEST = 95;
/** A picture of a lamp is for choosing a shape, so none is darker than this, whatever its filament. */
const DARKEST_LIT = 150;
/** What is around a lamp that is on, as in the view, and the colour of its light. */
const NIGHT = [16, 17, 20] as const;
const WARM = [1, 0.9, 0.72] as const;

/** For something on the wall without a filament of its own: it is seen as a shade. */
export function shadeOn(ground: string): { shade: number[]; dark: boolean } {
  const back = rgbOf(ground);
  const dark = Math.max(...back) < 110;
  return { shade: back.map((v) => (dark ? v + 90 : v * 0.55)), dark };
}

export interface Painted {
  light: Uint8Array;
  /** Which of the colours each pixel has; without them all have that of the pot. */
  which?: Uint8Array;
  colours?: string[];
  /** A lamp that is on: it is drawn in the dark. */
  lit?: boolean;
}

/** How a colour is drawn: nothing would be seen of something black. */
export function inkOf(colour: string, { lit = false, several = false } = {}): number[] {
  const own = rgbOf(colour);
  const least = lit ? DARKEST_LIT : several ? DARKEST / 2 : DARKEST;
  const lift = Math.max(0, least - Math.max(...own));
  return own.map((v, k) => (v + lift) * (lit ? (WARM[k] ?? 1) : 1));
}

export function paint(canvas: HTMLCanvasElement, picture: Painted | undefined): void {
  const context = canvas.getContext("2d");
  if (!context || !picture) return;
  const { light, which, colours, lit = false } = picture;
  const { width, height } = canvas;
  const pot = getComputedStyle(document.body).getPropertyValue("--part").trim();
  const several = colours !== undefined;
  const all = (colours ?? [pot]).map((colour) => inkOf(colour, { lit, several }));
  const image = context.createImageData(width, height);
  light.forEach((v, p) => {
    if (v === 0 && !lit) return;
    const rgb = all[which?.[p] ?? 0] ?? [];
    for (let k = 0; k < 3; k++)
      image.data[4 * p + k] = lit
        ? (NIGHT[k] ?? 0) + ((rgb[k] ?? 0) * v) / 235
        : ((rgb[k] ?? 0) * v) / 235;
    image.data[4 * p + 3] = 255;
  });
  context.putImageData(image, 0, 0);
}
