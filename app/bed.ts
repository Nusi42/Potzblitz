// The user's printer and its bed. They belong to the user, not to a design, so they are
// kept apart from it.
import { bedOf, printerOf, type Bed } from "../kit/print/printers.ts";
import { keep, keptJson } from "../kit/work/store.ts";

const STORED = "Potzblitz.bed";
/** The sides a bed can have, in mm. */
export const BED_LIMITS = [80, 1000] as const;

/** Until a printer is chosen: what fits on it fits on most. */
let chosen = read(keptJson(STORED));

function read(from: unknown): Bed & { printer: string } {
  const raw = (typeof from === "object" && from !== null ? from : {}) as Record<string, unknown>;
  const side = (v: unknown) =>
    typeof v === "number" && v >= BED_LIMITS[0] && v <= BED_LIMITS[1] ? v : 220;
  return {
    bedWidth: side(raw.bedWidth),
    bedDepth: side(raw.bedDepth),
    printer: typeof raw.printer === "string" ? raw.printer : "",
  };
}

export const bed = (): Bed => chosen;
/** The name of the printer; empty when the bed is not that of one in the list. */
export const printer = (): string => printerOf(chosen);

export function choosePrinter(name: string): void {
  chosen = { ...chosen, ...bedOf(name), printer: name };
  keep(STORED, JSON.stringify(chosen));
}
export function changeBed(part: Partial<Bed>): void {
  chosen = { ...chosen, ...part };
  keep(STORED, JSON.stringify(chosen));
}
