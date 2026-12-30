// What is designed. The engine knows nothing of the page.

export interface Design {
  /** In mm. */
  width: number;
  depth: number;
  height: number;
}
export const DEFAULTS: Design = { width: 40, depth: 30, height: 20 };
export const LIMITS: Record<keyof Design, readonly [min: number, max: number]> = {
  width: [1, 500],
  depth: [1, 500],
  height: [1, 500],
};

/** A design from anywhere, such as a file: what is missing or no number is as usual. */
export function toDesign(from: unknown): Design {
  const raw = (typeof from === "object" && from !== null ? from : {}) as Record<string, unknown>;
  const number = (key: keyof Design) => {
    const v = raw[key];
    const [min, max] = LIMITS[key];
    return typeof v === "number" && Number.isFinite(v)
      ? Math.min(max, Math.max(min, v))
      : DEFAULTS[key];
  };
  return { width: number("width"), depth: number("depth"), height: number("height") };
}
