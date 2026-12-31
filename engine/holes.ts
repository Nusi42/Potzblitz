// What a pot hangs by: holes for cords, or for the head of a screw and its neck.
import type { Manifold, ManifoldToplevel as Kernel } from "manifold-3d";
import type { Design } from "./design.ts";

type Hung = Pick<Design, "hangCount" | "hangHole" | "hangBelow" | "height">;
/** How far below the rim the holes are: what is above them has to hold, too. */
export const cordsBelow = (d: Hung): number =>
  Math.max(d.hangHole / 2 + 4, Math.min(d.hangBelow, 0.5 * d.height));
/** Where they are around the pot, in turns from the back. */
export const cordsAt = ({ hangCount: n }: Pick<Hung, "hangCount">): number[] =>
  Array.from({ length: n }, (_, i) => (i + 0.5) / n);

/** The thicker place around a hole: how far beyond it, and how much it stands out inside. */
export const RING = { wide: 5, thick: 2.5 };
/**
 * A thicker place inside of the wall around each hole. It gets wider towards the wall by 45°, which
 * prints without supports. `full` is the pot without its hollow, `top` the lowest place of its rim.
 */
export function rings(
  kernel: Kernel,
  d: Hung & Pick<Design, "diameter" | "wall">,
  { pot, full, top }: { pot: Manifold; full: Manifold; top: number },
): Manifold {
  const { Manifold } = kernel;
  const z = top - cordsBelow(d);
  const r = d.hangHole / 2 + RING.wide;
  const cut = pot.slice(z);
  const all = cordsAt(d).map((turn) => {
    // How far the inside of the wall is from the middle there.
    const strip = new kernel.CrossSection([
      [
        [-0.5, 0],
        [0.5, 0],
        [0.5, d.diameter],
        [-0.5, d.diameter],
      ],
    ]);
    const inside = cut
      .rotate(-360 * turn)
      .intersect(strip)
      .bounds().min[1];
    return Manifold.cylinder(RING.thick, r, r + RING.thick, 48)
      .add(
        Manifold.cylinder(d.wall, r + RING.thick, r + RING.thick, 48).translate([
          0,
          0,
          RING.thick - 0.01,
        ]),
      )
      .rotate([-90, 0, 0])
      .translate([0, inside - RING.thick, z])
      .rotate([0, 0, 360 * turn]);
  });
  return Manifold.union(all)
    .intersect(full)
    .trimByPlane([0, 0, -1], -(top - 0.4));
}

/** For a screw: how wide its head and its neck are, how far below the rim, and how it slides. */
export const HOOK = { head: 4.5, neck: 2.3, below: 22, up: 6, step: 1.4 };
