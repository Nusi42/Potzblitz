// Paints how bright each pixel is, as `thumb` gives it, in the colour of a part.
import { rgbOf } from "../kit/print/colour.ts";

export function paint(canvas: HTMLCanvasElement, light: Uint8Array | undefined): void {
  const context = canvas.getContext("2d");
  if (!context || !light) return;
  const { width, height } = canvas;
  const rgb = rgbOf(getComputedStyle(document.body).getPropertyValue("--part").trim());
  const image = context.createImageData(width, height);
  light.forEach((v, p) => {
    if (v === 0) return;
    for (let k = 0; k < 3; k++) image.data[4 * p + k] = ((rgb[k] ?? 0) * v) / 235;
    image.data[4 * p + 3] = 255;
  });
  context.putImageData(image, 0, 0);
}
