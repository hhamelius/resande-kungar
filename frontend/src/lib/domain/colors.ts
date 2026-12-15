import type { Ruler } from "../api/client";

/**
 * One colour family per dynasty (Sverker green, Erik red, Folkung blue, others brown/grey),
 * and one shade per ruler within the family. Mid tones that work in both light and dark mode.
 * The family is picked from the start of the dynasty name, as in the prototype.
 */
const COLOR_FAMILIES = {
  sverker: ["#2f9e5b", "#7cb342", "#138a8a"],
  erik: ["#d64532", "#e8893a", "#b23a6e"],
  folkung: ["#2f6fdc", "#6a4fc9", "#1f9bd1", "#1a3f8f", "#9c4fc9"],
  other: ["#9a7b2f", "#7a7a7a"],
} as const;

type ColorFamily = keyof typeof COLOR_FAMILIES;

function colorFamily(dynastyName: string | undefined): ColorFamily {
  if (dynastyName?.startsWith("Sverker")) return "sverker";
  if (dynastyName?.startsWith("Erik")) return "erik";
  if (dynastyName?.startsWith("Folkung")) return "folkung";
  return "other";
}

/** Colour per ruler id. Rulers in the same family get shades in the order they are given. */
export function rulerColors(rulers: Ruler[]): Map<string, string> {
  const nextShade = new Map<ColorFamily, number>();
  const colors = new Map<string, string>();
  for (const ruler of rulers) {
    const family = colorFamily(ruler.dynasty?.name);
    const shade = nextShade.get(family) ?? 0;
    nextShade.set(family, shade + 1);
    const palette = COLOR_FAMILIES[family];
    colors.set(ruler.id, palette[shade % palette.length]!);
  }
  return colors;
}
