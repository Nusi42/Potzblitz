// Shows the pots of the about box's picture in the program's own 3D view.
import { SolidsView, type Shown } from "../../kit/view/solids.ts";

const canvas = document.querySelector("canvas");
if (canvas) {
  const viewer = new SolidsView(canvas, { turn: -0.35, tilt: 0.34 });
  Object.assign(globalThis, {
    showScene: (solids: Shown[]) => {
      viewer.plain = true;
      viewer.show(solids, { square: 10, layer: 0.2, beds: [], measured: "all" });
      // Only the pots, without lines on the ground, and as large as they fit.
      viewer["floor"] = undefined;
      viewer["zoom"] = 1.75;
    },
  });
}
