// Paints how bright each pixel is, as `thumb` gives it, in the colour of a part.
import { rgbOf } from "../kit/print/colour.ts";

const DARKEST = 95;

export function paint(canvas: HTMLCanvasElement, light: Uint8Array | undefined): void {
  const context = canvas.getContext("2d");
  if (!context || !light) return;
  const { width, height } = canvas;
  const own = rgbOf(getComputedStyle(document.body).getPropertyValue("--part").trim());
  // Of something black nothing would be seen.
  const lift = Math.max(0, DARKEST - Math.max(...own));
  const rgb = own.map((v) => v + lift);
  const image = context.createImageData(width, height);
  light.forEach((v, p) => {
    if (v === 0) return;
    for (let k = 0; k < 3; k++) image.data[4 * p + k] = ((rgb[k] ?? 0) * v) / 235;
    image.data[4 * p + 3] = 255;
  });
  context.putImageData(image, 0, 0);
}
