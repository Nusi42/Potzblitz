// The catalogue as pictures to choose from: the pots, or the lamps while a light is inside.
import { KINDS } from "../engine/catalogue.ts";
import { lamps, pots, type Choosable } from "../engine/lamps.ts";
import { THUMB } from "../engine/thumb.ts";
import { h } from "../kit/ui/dom.ts";
import { oneStop } from "../kit/ui/onestop.ts";
import { t } from "./lang.ts";
import { KIND } from "./names.ts";
import { paint, type Painted } from "./paint.ts";

interface Asked {
  choose: (style: Choosable) => void;
  thumbs: (light: boolean, which: number[]) => Promise<Painted[]>;
}

/** So many pictures are drawn before it is looked again which are wanted most. */
const SOME = 6;

/** The kinds to choose from, and the designs of the chosen one. */
function shelf(light: boolean, o: Asked) {
  const styles = light ? lamps() : pots();
  const entries = (all: readonly Choosable["kind"][]) =>
    all
      .filter((kind) => styles.some((s) => s.kind === kind))
      .map((kind) => h("option", { value: kind }, KIND[kind]));
  const own = styles.filter((s) => s.kind === "lamp").length;
  const kinds = h(
    "select",
    { "aria-label": t("Kind of design") },
    h("option", { value: "" }, `${t("All designs")} (${styles.length})`),
    ...(light
      ? [
          h("option", { value: "lamp" }, `${KIND.lamp} (${own})`),
          h("optgroup", { label: t("Pots with a light inside") }, ...entries(KINDS)),
        ]
      : entries(KINDS)),
  );
  const drawn: (Painted | undefined)[] = [];
  const cards = styles.map((style) => {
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
    if (!canvas || !drawn[i]) return;
    canvas.classList.add("drawn");
    paint(canvas, drawn[i]);
  };
  kinds.addEventListener("change", () => {
    const kind = kinds.value;
    for (const { style, card } of cards) card.hidden = kind !== "" && style.kind !== kind;
    strip.scrollTo(0, 0);
  });
  const strip = h(
    "div",
    { class: "cards", role: "group", "aria-label": t("Design") },
    ...cards.map((c) => c.card),
  );
  oneStop(strip, "button");
  /** Those to draw next: what is in sight, then others of the chosen kind, then the rest. */
  const wanted = (): number[] => {
    const seen = strip.getBoundingClientRect();
    const rank = ({ card }: (typeof cards)[number]) => {
      if (card.hidden) return 2;
      const own = card.getBoundingClientRect();
      const inSight =
        own.bottom > seen.top &&
        own.top < seen.bottom &&
        own.right > seen.left &&
        own.left < seen.right;
      return inSight ? 0 : 1;
    };
    return cards
      .flatMap((card, i) => (drawn[i] ? [] : [{ i, rank: rank(card) }]))
      .sort((a, b) => a.rank - b.rank || a.i - b.i)
      .slice(0, SOME)
      .map(({ i }) => i);
  };
  /** Draws some of those that have no picture yet; false if all have one. */
  const some = async (): Promise<boolean> => {
    const which = wanted();
    if (which.length === 0) return false;
    const made = await o.thumbs(light, which);
    which.forEach((i, k) => {
      drawn[i] = made[k];
      show(i);
    });
    return made.length > 0;
  };
  return {
    light,
    kinds,
    strip,
    cards,
    some,
    repaint: () => {
      cards.forEach((_, i) => {
        show(i);
      });
    },
  };
}

export function gallery(
  o: Asked & {
    /** Whether a light is inside, and so the lamps are there to choose from. */
    light: () => boolean;
    chosen: () => string;
    /** Runs what may fail, such as the drawing of the pictures. */
    act: (work: () => Promise<void>) => void;
    /** Stands beside the kinds. */
    beside: HTMLElement;
  },
) {
  const top = h("div", { class: "kinds" });
  const element = h("div", { class: "gallery" }, top);
  const made = new Map<boolean, ReturnType<typeof shelf>>();
  let shelved: ReturnType<typeof shelf> | undefined;
  let begun = false;
  let drawing = false;
  /** Draws what is missing on the shelf that is shown, and goes on with another once that is. */
  const draw = async () => {
    if (!begun || drawing) return;
    drawing = true;
    try {
      while (await shelved?.some());
    } finally {
      drawing = false;
    }
  };
  const now = () => {
    const light = o.light();
    if (shelved?.light === light) return shelved;
    const next = made.get(light) ?? shelf(light, o);
    made.set(light, next);
    shelved = next;
    top.replaceChildren(next.kinds, o.beside);
    element.replaceChildren(top, next.strip);
    o.act(draw);
    return next;
  };
  /** Brings the chosen one into sight, and moves nothing but the cards. */
  const reveal = () => {
    const { cards, strip } = now();
    const card = cards.find((c) => c.style.name === o.chosen())?.card;
    if (!card) return;
    const [a, b] = [card.getBoundingClientRect(), strip.getBoundingClientRect()];
    strip.scrollBy(
      a.left + a.width / 2 - b.left - b.width / 2,
      a.top + a.height / 2 - b.top - b.height / 2,
    );
  };
  return {
    element,
    reveal,
    /** Begins to draw the pictures. */
    load: () => {
      begun = true;
      now();
      o.act(draw);
    },
    repaint: () => {
      for (const one of made.values()) one.repaint();
    },
    show: () => {
      const before = shelved;
      for (const { style, card } of now().cards)
        card.setAttribute("aria-pressed", String(style.name === o.chosen()));
      if (before && before !== shelved) reveal();
    },
  };
}
