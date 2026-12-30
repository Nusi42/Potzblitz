// The catalogue as pictures to choose from.
import { CATALOGUE, KINDS, type Kind, type Style } from "../engine/catalogue.ts";
import { THUMB } from "../engine/thumb.ts";
import { rgbOf } from "../kit/print/colour.ts";
import { h } from "../kit/ui/dom.ts";
import { t } from "./lang.ts";
import { KIND } from "./names.ts";

export function gallery(o: {
  chosen: () => string;
  choose: (style: Style) => void;
  thumbs: (from: number, to: number) => Promise<Uint8Array[]>;
  /** Stands beside the kinds. */
  beside: HTMLElement;
}) {
  const kinds = h(
    "select",
    { "aria-label": t("Kind of design") },
    h("option", { value: "" }, `${t("All designs")} (${CATALOGUE.length})`),
    ...KINDS.map((k) => h("option", { value: k }, KIND[k])),
  );
  const drawn: Uint8Array[] = [];
  const cards = CATALOGUE.map((style) => {
    const canvas = h("canvas", { width: THUMB, height: THUMB });
    // A name of its own, the same in every language.
    const card = h(
      "button",
      { type: "button", class: "card", "data-name": style.name, translate: "no" },
      canvas,
      h("span", {}, style.name),
    );
    card.addEventListener("click", () => {
      o.choose(style);
    });
    return { style, canvas, card };
  });
  const paint = (i: number) => {
    const context = cards[i]?.canvas.getContext("2d");
    const light = drawn[i];
    if (!context || !light) return;
    const rgb = rgbOf(getComputedStyle(document.body).getPropertyValue("--part").trim());
    const image = context.createImageData(THUMB, THUMB);
    light.forEach((v, p) => {
      if (v === 0) return;
      for (let k = 0; k < 3; k++) image.data[4 * p + k] = ((rgb[k] ?? 0) * v) / 235;
      image.data[4 * p + 3] = 255;
    });
    context.putImageData(image, 0, 0);
  };
  kinds.addEventListener("change", () => {
    const kind = kinds.value as Kind | "";
    for (const { style, card } of cards) card.hidden = kind !== "" && style.kind !== kind;
  });
  const strip = h("div", { class: "cards" }, ...cards.map((c) => c.card));
  const element = h(
    "div",
    { class: "gallery" },
    h("div", { class: "kinds" }, kinds, o.beside),
    strip,
  );
  const load = async () => {
    for (let from = 0; from < CATALOGUE.length; from += 6) {
      const some = await o.thumbs(from, from + 6);
      some.forEach((light, i) => {
        drawn[from + i] = light;
        paint(from + i);
      });
    }
  };
  return {
    element,
    load,
    /** Brings the chosen one into sight, and moves nothing but the cards. */
    reveal: () => {
      const card = cards.find((c) => c.style.name === o.chosen())?.card;
      if (!card) return;
      const [a, b] = [card.getBoundingClientRect(), strip.getBoundingClientRect()];
      strip.scrollBy(
        a.left + a.width / 2 - b.left - b.width / 2,
        a.top + a.height / 2 - b.top - b.height / 2,
      );
    },
    repaint: () => {
      cards.forEach((_, i) => {
        paint(i);
      });
    },
    show: () => {
      for (const { style, card } of cards)
        card.setAttribute("aria-pressed", String(style.name === o.chosen()));
    },
  };
}
