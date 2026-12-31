// The catalogue as pictures to choose from.
import { CATALOGUE, KINDS, type Kind, type Style } from "../engine/catalogue.ts";
import { THUMB } from "../engine/thumb.ts";
import { h } from "../kit/ui/dom.ts";
import { oneStop } from "../kit/ui/onestop.ts";
import { t } from "./lang.ts";
import { KIND } from "./names.ts";
import { paint, type Painted } from "./paint.ts";

export function gallery(o: {
  chosen: () => string;
  choose: (style: Style) => void;
  thumbs: (from: number, to: number) => Promise<Painted[]>;
  /** Stands beside the kinds. */
  beside: HTMLElement;
}) {
  const kinds = h(
    "select",
    { "aria-label": t("Kind of design") },
    h("option", { value: "" }, `${t("All designs")} (${CATALOGUE.length})`),
    ...KINDS.map((k) => h("option", { value: k }, KIND[k])),
  );
  const drawn: Painted[] = [];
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
  const show = (i: number) => {
    const canvas = cards[i]?.canvas;
    if (canvas) paint(canvas, drawn[i]);
  };
  kinds.addEventListener("change", () => {
    const kind = kinds.value as Kind | "";
    for (const { style, card } of cards) card.hidden = kind !== "" && style.kind !== kind;
  });
  const strip = h(
    "div",
    { class: "cards", role: "group", "aria-label": t("Design") },
    ...cards.map((c) => c.card),
  );
  oneStop(strip, "button");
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
        show(from + i);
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
        show(i);
      });
    },
    show: () => {
      for (const { style, card } of cards)
        card.setAttribute("aria-pressed", String(style.name === o.chosen()));
    },
  };
}
