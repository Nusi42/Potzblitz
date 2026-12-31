// Paints how bright each pixel is, as `thumb` gives it, in the colour of the pot, or each in
// that of its own part.
import { rgbOf } from "../kit/print/colour.ts";

const DARKEST = 95;

export interface Painted {
  light: Uint8Array;
  /** Which of the colours each pixel has; without them all have that of the pot. */
  which?: Uint8Array;
  colours?: string[];
}

export function paint(canvas: HTMLCanvasElement, picture: Painted | undefined): void {
  const context = canvas.getContext("2d");
  if (!context || !picture) return;
  const { light, which, colours } = picture;
  const { width, height } = canvas;
  const pot = getComputedStyle(document.body).getPropertyValue("--part").trim();
  const all = (colours ?? [pot]).map((colour) => {
    const own = rgbOf(colour);
    // Of something black nothing would be seen.
    const lift = Math.max(0, (colours ? DARKEST / 2 : DARKEST) - Math.max(...own));
    return own.map((v) => v + lift);
  });
  const image = context.createImageData(width, height);
  light.forEach((v, p) => {
    if (v === 0) return;
    const rgb = all[which?.[p] ?? 0] ?? [];
    for (let k = 0; k < 3; k++) image.data[4 * p + k] = ((rgb[k] ?? 0) * v) / 235;
    image.data[4 * p + 3] = 255;
  });
  context.putImageData(image, 0, 0);
}
