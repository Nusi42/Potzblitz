// What only this page draws small: the choices that a picture tells better than a word.
import { iconSet } from "../kit/ui/icons.ts";

/** A piece of the wall, and a pot from the side. */
const WALL = "M4 4h16v16H4Z";
const POT = "M5 3h14l-2 18H7Z";
const COLUMN = "M8 3h8v18H8Z";
const dots = (...at: [number, number][]) =>
  at.map(([x, y]) => `M${x - 2} ${y - 2}h4v4h-4Z`).join("");
const THREE = [6, 12, 18] as const;

export const icons = iconSet({
  link: {
    d: "M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1",
  },
  dice: {
    d: "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8.5 8.5v.01M15.5 8.5v.01M12 12v.01M8.5 15.5v.01M15.5 15.5v.01",
  },
  // Where it is, from the side.
  "use-stand": { d: "M2 20h20", fill: "M5 6h14l-2 14H7Z" },
  "use-hang": { d: "M6 11l6-9 6 9", fill: "M5 11h14l-2 10H7Z" },
  "use-wall": { d: "M4 2v20", fill: "M5 7h14l-4 12H5Z" },
  "legs-none": { fill: "M5 5h14l-2 14H7Z" },
  "legs-straight": { d: "M8.5 12v10M15.5 12v10", fill: "M5 3h14l-1.5 10h-11Z" },
  "legs-splayed": { d: "M8.5 12L5 22M15.5 12L19 22", fill: "M5 3h14l-1.5 10h-11Z" },
  "legs-feet": {
    fill: "M5 4h14l-1.5 13h-11ZM6.5 18h4v1a2 2 0 0 1-4 0ZM13.5 18h4v1a2 2 0 0 1-4 0Z",
  },
  "legs-stump": {
    d: "M7 4h10",
    fill: "M4 22L6 8l2 3 2-4 2 5 2-6 2 4 2-2 2 14h-4l-2-4h-4l-2 4Z",
  },
  // Where it is open.
  "form-top": { d: "M5 4h14", fill: "M5 7h14l-2 14H7Z" },
  "form-side": {
    d: "M12 2c5 0 8 7 8 12a8 8 0 0 1-16 0c0-5 3-12 8-12ZM12 7c-2.500 0-4 3-4 5a4 4 0 0 0 8 0c0-2-1.500-5-4-5Z",
  },
  "form-arms": { fill: "M3 8h6v6a3 3 0 0 0 6 0V3h6v11a9 8 0 0 1-18 0Z" },
  "leaning-none": { d: COLUMN },
  "leaning-lean": { d: "M12 3h8l-8 18H4Z" },
  "leaning-bow": { d: "M5 21c7-5 7-13 0-18h8c7 5 7 13 0 18Z" },
  "leaning-sway": { d: "M8 21c-6-6 6-12 0-18h8c6 6-6 12 0 18Z" },
  // The part of the height that has the shape.
  "morph-all": { d: POT, fill: POT },
  "morph-top": { d: POT, fill: "M5 3h14l-.8 7H5.8Z" },
  "morph-bottom": { d: POT, fill: "M6.2 14h11.6L17 21H7Z" },
  "morph-middle": { d: POT, fill: "M5.6 8.5h12.8l-.8 7H6.4Z" },
  "stripes-none": { d: WALL },
  "stripes-rings": { d: WALL, fill: "M4 7h16v3.5H4ZM4 14h16v3.5H4Z" },
  "stripes-waves": {
    d: `${WALL}M4 9c2.7-4 5.3-4 8 0s5.3 4 8 0M4 15.5c2.7-4 5.3-4 8 0s5.3 4 8 0`,
  },
  "stripes-upright": { d: WALL, fill: "M7 4h3.5v16H7ZM14 4h3.5v16H14Z" },
  "stripes-checks": {
    d: WALL,
    fill: "M4 4h5.3v5.3H4ZM14.7 4H20v5.3h-5.3ZM9.3 9.3h5.4v5.4H9.3ZM4 14.7h5.3V20H4ZM14.7 14.7H20V20h-5.3Z",
  },
  // The rim's filament above, and how it ends.
  "zoneEdge-straight": { d: WALL, fill: "M4 4h16v8H4Z" },
  "zoneEdge-waves": { d: WALL, fill: "M4 4h16v5c-2 0-2 6-4 6s-2-6-4-6-2 6-4 6-2-6-4-6Z" },
  "zoneEdge-zigzag": { d: WALL, fill: "M4 4h16v5l-4 6-4-6-4 6-4-6Z" },
  "zoneEdge-drips": {
    d: WALL,
    fill: "M4 4h16v5h-1.5v3a1.5 1.5 0 0 1-3 0V9H14v6.5a1.5 1.5 0 0 1-3 0V9H9v2a1.5 1.5 0 0 1-3 0V9H4Z",
  },
  "zoneEdge-slant": { d: WALL, fill: "M4 4h16v3L4 16Z" },
  // What swims, with its stem, in the water.
  "floatOf-air": { d: "M12 2v8M4 10h16v8H4ZM2 15h2M20 15h2" },
  "floatOf-box": { d: "M12 2v8M4 18v-8h16v8M3 21h18M2 15h2M20 15h2", fill: "M7 13h10v5H7Z" },
  // A tray that wraps around the pot, and how it ends.
  "wrapEdge-slant": { d: POT, fill: "M4.500 15L19 7.500L17.500 21H6.500Z" },
  "wrapEdge-straight": { d: POT, fill: "M4.500 11h15L17.500 21h-11Z" },
  "wrapEdge-waves": {
    d: POT,
    fill: "M4.500 13c1.300-4 2.500-4 3.800-1s2.400 3 3.700 0 2.400-3 3.700 0 2.500 3 3.800-1L17.500 21h-11Z",
  },
  "wrapEdge-zigzag": {
    d: POT,
    fill: "M4.500 9.500l2.500 4 2.500-4 2.500 4 2.500-4 2.500 4 2.500-4L17.500 21h-11Z",
  },
  // The tiles on the wall.
  "repeat-all": {
    fill: dots(...THREE.flatMap((x) => THREE.map((y) => [x, y] as [number, number]))),
  },
  "repeat-diagonal": { fill: dots([6, 18], [12, 12], [18, 6]) },
  "repeat-around": { fill: dots([6, 12], [12, 12], [18, 12]) },
  "repeat-up": { fill: dots([12, 6], [12, 12], [12, 18]) },
  "repeat-once": { fill: dots([12, 12]) },
});
