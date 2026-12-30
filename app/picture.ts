// Pictures between a file, the design that keeps them, and the pixels the engine reads.
import type { Pixels } from "../kit/print/picture.ts";

/** The longer side of a picture as it is kept, in pixels. */
const SIDE = 600;

/** A file as a small picture for the design. */
export async function readPicture(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    // A drawing may name no size.
    const [wide, high] = [image.naturalWidth || SIDE, image.naturalHeight || SIDE];
    const scale = SIDE / Math.max(wide, high);
    const by = file.type === "image/svg+xml" ? scale : Math.min(1, scale);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(wide * by));
    canvas.height = Math.max(1, Math.round(high * by));
    const to = canvas.getContext("2d");
    if (!to) throw new Error("no canvas");
    to.imageSmoothingQuality = "high";
    to.drawImage(image, 0, 0, canvas.width, canvas.height);
    // A photo is many times smaller as WebP, where the browser can write it.
    const webp = canvas.toDataURL("image/webp", 0.9);
    const png = canvas.toDataURL("image/png");
    return png.length > 150_000 && webp.startsWith("data:image/webp") ? webp : png;
  } catch {
    throw new Error("The browser cannot read this picture.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The pixels of a kept picture; works in a worker. */
export async function pixelsOf(kept: string): Promise<Pixels> {
  const image = await createImageBitmap(await (await fetch(kept)).blob());
  const to = new OffscreenCanvas(image.width, image.height).getContext("2d");
  if (!to) throw new Error("no canvas");
  to.drawImage(image, 0, 0);
  return to.getImageData(0, 0, image.width, image.height);
}
