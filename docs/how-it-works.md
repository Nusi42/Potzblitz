# How it works

## One surface

A pot is a function (`engine/surface.ts`): how far the wall is from the middle at each
angle and height. It is the product of what is chosen:

- the **outline**, nine radii from the foot to the rim, joined by a curve or by edges,
- the **section** seen from above, which may fade towards the foot or the rim,
- the **twist**, and the **rim**, which goes up and down,
- the **pattern** (`engine/textures.ts`), 0 to 1 at each place, times its depth. The two with
  facets are flat triangles between corners on the surface instead.

So everything goes with everything. What cannot be made this way is a wall with holes
through it, a handle or a spout.

`engine/catalogue.ts` holds the designs to begin with. They are only data.

## A solid of it

`engine/shell.ts` lays rings of corners up the outside, over the rim and down the inside, so
the mesh is closed. The pattern is only on the outside. The hollow stays as far from every
place of the outside as the wall is thick, in corners and folds too; where the wall leans,
more is taken sideways, at most 2.5 times as much.

In vase mode there is no hollow: the slicer draws the one wall.

## Pictures and text

The kit turns both into flat outlines. `engine/marks.ts` makes them solid, cuts them into small
triangles and bends them: across becomes the angle, up the height, and thickness the distance
from the wall without its pattern. So they follow every outline, section and twist, and never
go around further than once. Raised ones stand out above the pattern and reach 0.5 mm into the
wall. Engraved and flush ones leave at least 0.8 mm of it.

What has a colour of its own is cut out of the pot and becomes a part with the same zero point.
In the ZIP it is an STL of its own, to be loaded together with the pot as one object. A picture
is kept in the design, at most 600 pixels wide or high.

## Watering

`engine/build.ts` cuts and adds with Manifold. With a reservoir there are five parts:

| Part     | What it does                                                           |
| -------- | ---------------------------------------------------------------------- |
| Pot      | Is closed and holds the water, with an overflow hole if wanted         |
| Stand    | A ring on the pot's floor, as high as the water                        |
| Insert   | Holds the plant and stands on the ring, with a tube to fill in water   |
| Wick cup | Hangs in the insert's floor; its soil draws water up. Or cords do that |
| Dipstick | Goes into the tube, with a notch for every centimetre                  |

The insert is round and as wide as the narrowest place above it allows, less 0.4 mm on each
side. Narrow vases, very low pots and pots with a flat back take none.

**None of these fits, nor how tight the walls are, has been tried in print yet.**

## The file

**Save** writes the design as JSON with `format: 1`. What is missing or out of range is
replaced when a file is opened.
