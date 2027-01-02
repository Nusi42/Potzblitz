# How it works

## One surface

A pot is a function (`engine/surface.ts`): how far the wall is from the middle at each
angle and height. It is the product of what is chosen:

- the **outline**, nine radii from the foot to the rim, joined by a curve or by edges,
- the **section** seen from above, which may fade towards the foot or the rim,
- the **twist**, and the **rim**, which goes up and down,
- the **pattern** (`engine/textures.ts`), 0 to 1 at each place, times its depth. The two with
  facets are flat triangles between corners on the surface instead.

So everything goes with everything. What cannot be made this way is a handle or a spout.
A **plain foot** leaves the pattern out below; it comes out above by 45°. Its border may be slanted,
the pattern may be below it instead of above, and it may go only part of the way around. Where it
is not, **another pattern** can be.

A pot that **leans** is made upright and bent when it is done (`aside`): each height moves aside as a
whole, never by more than 45°. The foot stays where it is, so a saucer fits. What has to go in from
above, or through the wall, needs an upright pot, so leaning is for closed ones and those with a saucer.

On a long **box** places are counted along the wall and not by their angle, so a pattern is as wide
on the long sides as on the short ones (`Surface.turned`, and `back` for the other way).

`engine/catalogue.ts` holds the designs to begin with. They are only data.

## Drawn patterns

The pattern "My own" is a list of strokes on one tile (`engine/drawing.ts`), in thousandths of its
width: brush, spray and eraser, each in a filament counted on from that of the pattern. A tile is a
picture of 176 × 176 places for each filament, and holds how much of a stroke is there. What leaves it comes in on the
other side, as far as it is repeated there. It goes all around in rows that may be moved on, in one row, in one column,
only once, or **diagonally**: then the tile is turned as a whole, by the angle at which the garlands meet
themselves again behind the pot.

`engine/drawings.ts` holds the strokes of the designs of this kind. `app/drawn.ts` is the canvas.

## A solid of it

`engine/shell.ts` lays rings of corners up the outside, over the rim and down the inside, so
the mesh is closed. The pattern is only on the outside. The hollow stays as far from every
place of the outside as the wall is thick, in corners and folds too; where the wall leans,
more is taken sideways, at most 2.5 times as much.

In vase mode there is no hollow: the slicer draws the one wall.

## Other forms

A pot is open at the top, in its wall, or at the ends of arms. What a form rules out is left out when it is built and
kept in the design (`settled`), so it is back when the pot is open at the top again.

**In the wall** (`engine/window.ts`): the outline is drawn in to a round roof, at most 60 % of the height. The hollow below it ends in a
cone that leans out by at most 60°, so the roof prints without supports. The opening is cut from the front to the middle
when everything else is done; what is on the wall there goes with it. It stays above the water, and the pot holds
as much as there is room below it.

**Two to six arms** (`engine/arms.ts`): each is a pot of its own without a floor, as high as the arm is long, with its pattern,
colours and marks. Then it is bent by a quarter circle towards the middle. All begin in the middle between them, where the pattern does not
fade. Three tenths of the radius are cut off below for it to stand on. Where the hollow lies flat its ceiling is made 35° steep, which
makes the wall thicker there. An arm ends at least 5 mm above the bend. The floor reaches 0.3 mm into
the wall, and colours are cut out after bending, as what is bent by itself does not quite meet its neighbour. More than two
arms go straight on for a while before they bend, so that neighbours are as far apart as two are. They reach into each other in
the middle: the hollow and the colours of each end where the next begins, and the hollow is cut out of all walls.

**Arches** (`engine/arches.ts`) are openings from the rim down. The pot that stands inside is seen through them, and may
rise above the rim; it is closed, or has holes where the pot around it has some.

## Lamps

With `light` a design is a shade to put over an LED light. `settled` leaves out what is for plants (watering, legs, other
pots, a roof or arms) and gives it a wall of its own, `lightWall`, so a pot is what it was once the light is off.
`shell` lays the inside down to the foot and joins it to the outside there: a wall without a floor, as high as the pot.
It keeps its distance from the lines between the corners outside, not only from the corners, as a wall of 1.2 mm would else be thin in folds.

Where the pattern stands out, the wall is thicker, and so darker in the light. Where it is deep that would be nearly black:
then the inside **follows the pattern**, and the wall is equally thick everywhere: by itself where the pattern is deeper than 2.5 mm,
or as the user says (`lightEven`). What is engraved into such a wall, grooves for filament, the skin behind openings and the
root of a raised text are measured
from its real face and never reach what is behind it (`behindFace` in `engine/shell.ts`). What is wide only at its
rim has its outline **turned over** (`lightTurned`); faces, texts and drawings stay upright. A **notch** at the foot lets
the cable out. It goes through what has a colour of its own, too, and openings begin above it. In vase mode there is none.

`engine/lamps.ts` holds ten designs that are only lamps, and what each pot of the catalogue needs to be one: whether it is turned
over, how wide a light fits with 10 mm of air around it, and whether it has to be larger. All but those with arms, with a roof and the joined ones can.
Patterns that are a picture, such as stars or a face, become 2 mm deep at most, to be seen as a shadow.

`Built.lamp` says how much room there is for the light in the lowest 30 mm, how wide the opening at the top is, and where the light is;
`hintsOf` in `engine/lamp.ts` what does not go well with it. **No lamp was printed yet**: the wall, the air around the
light and the least opening at the top, 30 mm, are guesses. As long as nobody has said how wide the light is, the page tells how
wide it can be; only for a width of the user's own it says that it does not fit. In vase mode the wall is equally thick everywhere,
so a pattern casts no shadow, and the page says so.

On the page the switch **Light inside** is above all groups. What is put away keeps its settings. Size and depth become those
that the design has as a lamp in the catalogue, if they still are what it has as a pot; what the user has set stays (`withLight` in
`engine/lamps.ts`). The same happens the other way around. Where the catalogue alone would not lead back, the design keeps what
it was (`lightBefore`), so the pot comes back as it was, also from a file. It also says whether the user has set the width of the light and the wall
(`lightWideSet`, `lightWallSet`): those stay when another design is chosen, all others go with the one that brought them. Every part of the page asks for the `settled` design, so pictures, drawings and
the wall laid flat show what is made; the outline is shown as the lamp stands and written back the other way. A file from
before there were lamps gets what its design of the catalogue needs to be one (`app/design-file.ts`). The catalogue then
holds the lamps: those that are only lamps, then the pots as lamps by their kinds.

**Light on** draws the light from `Built.lamp` through the wall, as thick as it is at each place, in the colour of its
filament (`kit/view`); `kit/print/film.ts` says how much gets through. How bright that looks is a guess, too: it shows where a
lamp is lighter and darker, not how it lights a room. The small pictures of lamps are lit in the same way without a graphics
card, by how far it is through the solid. They are for choosing a shape, so a dark filament is drawn lighter there than it is. Not on the print beds and not cut open.

Where the rim goes up and down, the lines of the wall below it do so, too. A lamp keeps its thickness there (`shell`
looks at how each side of a fold runs and, if the inside follows the pattern, above and below each place); a pot keeps the
slightly thinner wall it always had, as saved ones give the same solid. In the sharpest folds of a few
designs, such as Lotus and Artichoke, a wall of 1.2 mm is still only about 0.5 mm thick.

## Openings and grooves

`engine/openings.ts` draws one opening for each place in the rows, as wide as the wall is
there, moves its edges in by half a bar and bends it through the wall. So bars are about equally
wide everywhere. **Cells** are what is nearest to each of some strewn points, less half a bar, with
round corners. Openings can stop where the pattern does. They begin above the water, keep away from the holes to hang the pot by,
and leave the wall closed behind a picture or a text. Unless it has a tray to drain into or a
reservoir with an insert, an open pot comes with a closed **inner pot**.

They can get **narrower towards the soil**: each keeps its size at the outside and shrinks towards its middle within the wall, so
soil stays in and nothing hangs over. From the top down to a height that one chooses a **skin** can close them behind. It is 1.6 mm
thick, or what a thin wall leaves beside grooves of 0.8 mm, so it takes a wall of 1.6 mm. An opening whose middle is
above that height is closed, all others go through; where none does, no inner pot is needed.

Grooves are rings of 1.86 mm, a little narrower where filament of 1.75 mm is pressed in. They
leave at least 0.8 mm of wall, so it takes a wall of 1.8 mm.

## Pictures and text

The kit turns both into flat outlines. `engine/marks.ts` makes them solid, cuts them into small
triangles and bends them: across becomes the angle, up the height, and thickness the distance
from the wall without its pattern. So they follow every outline, section and twist, and never
go around further than once. Raised ones stand out above the pattern and reach 0.5 mm into the
wall. Engraved and flush ones leave at least 0.8 mm of it.

What has a colour of its own is cut out of the pot and becomes a part with the same zero point.
A picture is kept in the design, at most 600 pixels wide or high. One that is damaged is left out with a note, and the rest
is built.

`app/flat.ts` draws the wall laid flat, with both on it, to drag them to their place and pull them to their size. The worker gives
their outlines with each build (`flatOf`), and `placed` says where they lie, the same as for the pot. While one is pulled only the
drawing follows, the pot when it is let go.
Of a low pot it shows only a part of the way around, to be high enough for a finger; the wall is pushed aside, and moves along
where something is dragged to its end. A new picture or text is looked at from the front once.
It begins raised, in the filament that differs most from what it lies on, and so does a pattern that is drawn. Where the
user has said that the printer does not change filaments, or there is no filament left that it does not lie on, it is as the pot. One press
puts the whole pot into one filament (`plainly` in `engine/uses.ts`); what was flush is then engraved or stands out.

## Watering

`engine/build.ts` cuts and adds with Manifold. With a reservoir there are six parts:

| Part     | What it does                                                           |
| -------- | ---------------------------------------------------------------------- |
| Pot      | Is closed and holds the water, with an overflow hole if wanted         |
| Stand    | A ring on the pot's floor, as high as the water                        |
| Insert   | Holds the plant and stands on the ring, with a tube to fill in water   |
| Wick cup | Hangs in the insert's floor; its soil draws water up. Or cords do that |
| Float    | A closed, hollow box that swims in a gap of the ring                   |
| Stem     | Stands in the float and comes up through the tube                      |

The insert is round and as wide as the narrowest place above it allows, less 0.4 mm on each
side. Narrow vases, very low pots and pots with a flat back take none.

Every part also knows its place in the finished pot, which the page shows as **Assembled**. The
tests put all designs together with every watering and make sure that no two parts share space.

The **float** (`engine/float.ts`) has walls of two lines and nothing inside, and is as high as it has to be to stay 2.5 mm
above the water with its stem, calculated for the heaviest usual filament. With 30 mm of water it lies 7 to 10 mm deep and
rises by 16 to 20 mm. The stem has two plates, with the outline of a drop for empty and a filled one for full: the lower end of each is level with the
top of the tube when the float stands on the floor and when the reservoir is full. With less than about 15 mm of water it would hardly move, and is left out. In a test print it swam, and rose and sank freely in the gap of the ring, with a tube of paper for that of the insert; whether it stays dry inside for long is not known yet. Or it is a box
to **fill** (`floatOf`): printed on its roof and open below for cork or closed-cell foam, which stays in by itself as it pushes
upwards. It swims even if it leaks, but is heavier. Its lid is a part of its own that may be left out.

In a test print, ring and insert of a small pot went in and out easily. The pot and the trays held water, printed in PLA on one printer.

Other ways, in `engine/extras.ts`:

- **Hidden tray**: the foot of the pot itself. The seam rises by 45° from a round plug to the
  outside, so both parts print without supports. Three lugs go down through gates; 40° further
  the pattern lines up and it is shut. Lugs and their ways are a thread, 1 mm lower over these 40°: turning pulls the pot
  onto the slanted seam, which holds it in the middle. Shut, 0.1 mm of play is left, which a few degrees more take away.
  In a test print with 0.6 mm it held but rattled; like this it gets tight and is firm. The plug begins above the water.
- **Wrap-around tray**: as wide at each height as the widest place of the pot below it, cut off
  above. The pattern of the pot can go on around it.
  Its edge is slanted, straight, in waves or a zigzag, and it can get wider upwards, leaning out by at most 45°.
  A pot that is closed or has a reservoir can have it, too (`cover`): then no water goes into it but what the overflow lets
  out. Designs that have it keep it with another watering. Joined pots have trays cut like themselves instead.
- **Cup at the foot** (`engine/moat.ts`): one piece with the pot, both on the same floor. It is a pot of its own, as wide at each height
  as the one inside takes with at least 5 mm of room, and its lip is 1 mm outside of the widest place above, as far as it
  gets there leaning out by 45°. Around the floor are slots with a roof for the water. With legs its floor is 6 mm thicker; a
  pot for the wall gets one that is flat behind, where the pot itself is the back of the cup: up to 3 mm above its rim nothing
  is cut into it there. There it ends 3 mm below the hole for the screw. It is at least 8 mm deep and twice as high as its floor is thick, and reaches 0.3 mm into the pot, so that both are one. It has the filament of the pot, and no other pots can join.
- **A saucer below a hanging pot** has a hole in its rim for each cord. **On the wall** it has a flat back that goes up behind
  the pot and hangs on the same screw.
- **Holes for cords** (`engine/holes.ts`): three to five, as wide and as far below the rim as wanted, but never so close to it that less
  than 4 mm are left above. They can have a thicker ring inside the wall, which begins by 45°; an insert is narrower there.
- **Legs** go with square pegs into a saucer with a floor of 8 mm. Where there is none, they
  bring one. A peg has 0.1 mm of play on each side and a ridge in its middle that is pressed in by 0.15 mm; the hole is
  wider in the first layers. In a test print, plain pegs with 0.4 mm of play fell out, and these hold.
- **Little feet** are a part of the pot, or of the saucer or tray below it, which leaves the pot its way out.
  They end inside the wall. A design with feet brings them, and the next one takes them away.
- **Glass tubes**: the pot is full, with holes down to the floor.

## The piece of wood

`engine/stump.ts` makes a stand for whatever it is given, a pot with its saucer or cup too. It is cut into slices of 1 mm to
find how far out it reaches in each direction; going up, the room in the wood never gets narrower, so the pot goes in from
above. The edge of its foot lies on a ledge of 6 mm, below which the wood gets wider by 45°. Gaps from above and arches from below
part it into staves and feet, and leave 8 mm between them. Nothing says how much it carries.

## Whether it stands

`engine/tipping.ts` finds the middle of what the parts weigh, empty and filled, and how far it is from the edge of the area
that all feet span. So it knows by how many degrees the pot can be tilted before it falls. Below 10° the page warns; every design of the
catalogue bears 12°, which a test checks. What grows in it is not counted.

## What it carries

`engine/strength.ts` says for a pot that hangs, is on the wall or on legs what it weighs full of wet soil, up to which weight
it is likely safe, and from where it may break. **It is a calculation; nothing was loaded until it broke.** A pot that
stands on the ground is not looked at: soil presses on its wall with a small part of what plastic can take.

The highest stress for each kg comes from the shape: beside the holes for cords or the screw, measured in the finished pot, with three times
as much at their edge; in the emptiest cut through the wall, which openings make weak; where the weight in front of a wall pulls at the screw's
head; and in the pegs and feet of legs. Two cords, however many there are, or two legs, may have it all. Only the two outer lines of a wall count in full.

What plastic takes across its layers is 31 MPa for PLA and ASA and 23 MPa for PETG, in Bambu Lab's data sheets for PLA Basic, ASA and
PETG HF. The rest is assumed, on the careful side, as we found no measured numbers that fit:

- a usual print reaches **half** of a data sheet;
- of that, **0.4** (PLA) or **0.5** (PETG, ASA) is left under a load that never goes;
- from there on it **may break**; **a third** of it is called likely safe;
- wet soil weighs 1.2 kg for each litre, and more than 20 kg is never called safe.

What it does not know: a poor print, a fall, a storm, a bad screw or cord, years of sun, and heat. Plastic that gets soft holds nothing,
whatever the numbers say, so the page warns of PLA in the sun.

## Pots that join

`engine/group.ts` puts up to eight pots around a round one, evenly or, if there are two, left and right. Each is like the
one in the middle, narrower, with patterns of the same size. What is within the middle pot and 0.4 mm around it is
cut away, and between two neighbours the plane halfway. The hollow is cut the same way, a wall further in,
so **every pot is closed by itself** and no seam has to hold water. That is how a group can be larger than the print bed;
one large pot of glued pieces would hold water only as long as its seams do.

Dovetails on the middle pot, 14 mm high, slide into slots in the others from above: the cut therefore never gets
narrower going up. They sit where the pot is widest, begin by 45°, and have 0.1 mm of play on each side. In a fit test,
printed in PLA on one printer, a dovetail went all the way down at every value: at 0.05 with a slight drag of the layers and no wobble,
at 0.1 smoothly with a trace of it, and from 0.15 on it was loose. The usual value is 0.1 since two dovetails have to go in at once. It is a
setting that stays with the user from design to design, since printers differ. The first layers, which are pressed wide, stay 0.3 mm further away. The wall is thicker around the
slots, inside. Tests put groups together, lift them, pull them, and make sure that no slot goes through.
In a test print of three pots, on trays and with a reservoir, the middle one went all the way down into both others, and nothing wobbled.

`engine/fittest.ts` makes a small print to find the clearance: one dovetail, and its slot with five clearances
around the one that is set, each written on its piece. Both come from the function that makes those of the pots,
stand on the bed the same way, and have the same wall around the slot.

How the others are watered is a setting of its own (`aroundWater`): closed, on trays, with a reservoir, or like the one in
the middle. Files from before it existed have them closed. `engine/trays.ts` makes both:

- **Trays**: the lowest 11 to 20 mm of a pot become the tray. Beside another pot it is cut like the pot, so the group fits together as
  before; on its free side it stands out, or closes around the pot if the one in the middle has a wrap-around tray. The pot gets a
  floor above it, with holes, and stands on posts and on the wall of the tray. No hole is above a post. The dovetails stay above the trays.
- **Reservoir**: an insert that has, at each height, the shape that passes every narrower place of the hollow above it, less the play.
  It stands on a ring of the shape of the foot, has a tube to fill in water, two holes for cords and more to drain. Each has a float of its own.

The one in the middle may have any shape from above, the others are round. Each is cut to how far the middle one reaches in
its direction at every height, bulges below included and without what bends inwards, so around a box or a heart no two are the
same. What keeps others away (another place, legs, openings, a cup at the foot, vase mode) is told in the notes.

## Surprise

`engine/surprise.ts` takes body, section, rim, pattern and openings from different designs of the
catalogue. Of up to twelve such mixes it takes the first that hardly leans out, or else the best. With a light inside it mixes
the lamps, with patterns of 2 mm at most and without arches, and prefers one that has room for its light.

## Export

`engine/files.ts` writes one 3MF: the pot with what has a colour of its own is one object, every
other part another one beside it. `engine/filaments.ts`
holds the user's filaments and which part is printed in which; they keep their numbers in the file.
A picture is split into these filaments, or into colours of its own, which come after them.
The parts lie on as few beds of the chosen printer as they need (`kit/print/plates.ts`); a switch in the
menu gives each filament a bed of its own, for printers that do not change it by themselves. Each
bed is a 3MF of its own, several in a ZIP. As STL, several parts come as a ZIP, and those of a picture are loaded together with the pot as one
object. An OBJ holds all parts by their names, without colours. A file is called as the user says, or else after the chosen
design.

`app/design-file.ts` writes and reads the design file, which the browser keeps, too: the program, the number
of the format, the version, and every setting. Files of others and of a newer format are refused, and what
a file has and this version does not know is told. What is missing is as usual. That files stay readable is
the rule in `kit/docs/working-rules.md`: `tests/saved/` holds files as each version wrote them, and
`tests/promised.json` every choice and limit that a file may have. Neither loses anything after a release.

Bambu Studio reads the parts, their names and the numbers of their filaments; from the command
line it took its own colours instead of those in the file. That is why a part's name says its
colour. A file with a coloured picture also looked right in its window. Its "Load project"
leaves a file of several filaments with one, as was seen with the same writer in another
program; "Import" keeps them, and the page says so once such a file is saved. **Other
slicers have not been tried yet.**

The printer and its bed (`UserBed` of the kit) belong to the user, not to a design: they are kept apart
from it, and lie in the menu. The page warns when a part does not fit on the bed. The menu also has the unit: lengths are shown and
typed in millimetres or inches, what a pot holds is told in millilitres or fluid ounces, and a design and its files always
hold millimetres. The last group of the settings, **Printing**, says which printer it is for and leads to it.

Weight, time and cost are rough: `engine/takes.ts` counts what is just below
every surface as full and the rest as 15 % infill, and in vase mode one line around and a thin floor.
Each print bed adds its time to heat up.
Compared with Bambu Studio on ten pots that the numbers were not taken from, for an X1C with its standard settings, the weight was
within 3 % and the time within 35 %, mostly less.

`app/arranged.ts` places the parts for the view: put together, or on the print beds, in
the same places as in the 3MF (`laidOut`). The worker gives the corners of each part their light (`forView`), which
splits them at the edges: files are built anew. The view draws layers of 0.2 mm, upright as they are
printed, and lying in the stem of the float, which is printed flat. **Cut open** takes the front half away;
not on the print bed, and not in vase mode, whose solid has no hollow until the slicer makes one. A click on a part leads to
its settings (`reveal` of the kit).

The pictures of patterns, sections, rims and openings (`app/tiles.ts`) are the pot of now, each with
one of the values. They are drawn without a graphics card in a worker of their own, only while
their group is open, and anew when the pot has changed.

Places on the pot can have filaments of their own (`engine/zones.ts`): what stands out of the pattern, the
rim, the foot, the inside, and stripes. Each is cut out of the finished pot, in this order, and becomes a
body that lies in the rest without a gap. How often a printer with one nozzle changes the filament is counted layer
by layer (`filamentChanges` of the kit). A pattern can also lie **flush** in the wall: then it does not stand out, and its places are
cut 0.8 mm deep and filled. A drawing and terrazzo take several filaments.

The small pictures of the catalogue are not cut: `painted` tells for each pixel which filament is
there, and a test compares it with what is cut.

A design of the catalogue may bring its filaments (`app/wear.ts`), which its small picture shows. It does so only while the user has
not chosen any of their own; otherwise only those that are missing are added. A drawing of the user is never lost to a design.

Who begins gets a light pot on a dark page and a dark one on a light page, with the other as the second filament
(`usualOn`). As long as nobody has touched them, they go with the page, at the next visit, too, and that is no step
to undo; whether somebody has is kept beside the work. A reset and deleting the last filament bring them back. What was in
a filament that is deleted is as the pot: a flush text is engraved, a flush pattern stands out, stripes are left out
(`engine/uses.ts` says where a design names filaments, the rules are in the kit). An opened file keeps its own; what a file means that names
none is `FILAMENTS`, and stays.

A filament is matt, slightly glossy, silk or translucent. That is only for the view, not for the files; matt is the usual.

A filament that changes its colour along the spool shows in bands (`kit/print/spool.ts`): what each part takes is spread
over its layers by their outlines, floors and infill, all that lies on a print bed takes from the spool layer by layer, and the
next bed goes on where the one before ended. The colour changes within a layer, too: once around the outside of a wall it is only what the
outermost line takes, a few centimetres of filament, and on a floor all that the layer takes, across its lines. What is purged when the printer changes to such a filament counts, too. Where on the spool a print begins nobody knows, so the bands may be moved in reality.

A setting that is used or pointed at shows a small drawing of what it does (`app/figures.ts`): a number
is measured in the pot as it is, and what changes the shape is shown before and now.

While a slider moves, the worker finishes what it does and then takes the newest design, so that
the picture follows.

## The file

**Save** writes the design as JSON with `format: 1`. What is missing or out of range is
replaced when a file is opened.
