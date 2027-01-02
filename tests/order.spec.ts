// A control changes only what lies below it, in pots that show different settings.
import { expect, test } from "@playwright/test";
import { orderFaults } from "../kit/testing/order.ts";
import { drop } from "../kit/testing/page.ts";
import { open } from "./page.ts";

// Small, as all is built anew more than 200 times.
const SIZE = { diameter: 60, height: 50 };
const text = { what: "Fern", look: "inlay" };
const WAYS: Record<string, object> = {
  "the usual pot": {},
  "a pot in one filament": { filaments: [{ name: "", colour: "#c4694a" }], texture: "ribs" },
  "a polygon on legs": { section: "polygon", legs: "splayed", water: "tray", rim: "waves" },
  "a hanging pot": { use: "hang", texture: "ribs", morph: "top", leaning: "lean" },
  "a pot on the wall with a text": { use: "wall", section: "box", text },
  "tubes and borders": { water: "tubes", rimZone: 0.2, footZone: 0.2, zoneEdge: "drips" },
  "openings in a wrap": { water: "wrap", open: "slots", openWithin: true, texture: "knit" },
  "funnels above a cup": {
    ...{ water: "moat", open: "rounds", openNarrow: 0.5, openSkin: 0.6, wall: 4 },
  },
  "a tray around a reservoir": {
    ...{ water: "cord", cover: true, wrapEdge: "waves", height: 80, reservoir: 20 },
  },
  "pots that join": { around: 3, aroundWater: "cord", section: "polygon" },
  "a roof over a tray": { form: "side", water: "tray", height: 90, texture: "ribs" },
  "three arms": {
    ...{ form: "arms", armCount: 3, diameter: 26, height: 80, rim: "waves", stripes: "rings" },
  },
  "arches in a piece of wood": { open: "arches", legs: "stump", innerUp: 10, legHeight: 20 },
  "a drawing and stripes": { texture: "drawn", stripes: "rings", inlaid: true },
  // What is for plants is there, but put away.
  "a lamp": {
    ...{ light: true, lightTurned: true, lightWide: 20, texture: "ribs", section: "star" },
    ...{ morph: "top", legs: "straight", water: "cup", open: "rounds", around: 2 },
  },
  "a lamp in vase mode": { light: true, solid: true, texture: "happy", stripes: "rings", text },
};

for (const [name, design] of Object.entries(WAYS))
  test(`nothing above a control changes: ${name}`, async ({ page }) => {
    // Arms are several pots to make and to bend each time.
    test.setTimeout("form" in design && design.form === "arms" ? 900_000 : 400_000);
    await open(page);
    const ready = page.locator('body[data-ready="true"]');
    const content = JSON.stringify({
      program: "Potsblitz",
      format: 1,
      version: "1.0.0",
      design: { ...SIZE, ...design },
    });
    await drop(page, { name: "a.json", content });
    await ready.waitFor({ timeout: 15_000 });
    await page.locator("#settings details").evaluateAll((all) => {
      for (const e of all) (e as HTMLDetailsElement).open = true;
    });
    // Which designs are shown, and the tools to draw with, set nothing of the pot.
    expect(
      await orderFaults(page, {
        panel: "#settings",
        except: ".kinds, .sketch",
        buttons: ".mixes button",
      }),
    ).toEqual([]);
  });
