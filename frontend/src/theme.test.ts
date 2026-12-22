/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Read from disk: the test config empties CSS imports.
const css = readFileSync("src/index.css", "utf8");
const [light, dark] = [...css.matchAll(/:root\s*\{([^}]*)\}/g)].map(
  ([, body]) =>
    Object.fromEntries(
      [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
        name,
        value,
      ]),
    ),
);

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two #rrggbb colours. */
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const TEXT = ["ink", "ink-2", "muted", "accent", "good", "bad"];
const BACKGROUNDS = ["page", "surface", "surface-2"];
const PAIRS = [
  ...TEXT.flatMap((text) => BACKGROUNDS.map((bg) => [text, bg])),
  ["ink", "accent-soft"],
  ["accent", "accent-soft"],
  ["bad", "bad-soft"],
  ["warn-ink", "warn-soft"],
];

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme", (_, theme) => {
  it.each(PAIRS)("%s on %s is readable", (text, background) => {
    expect(contrast(theme[text], theme[background])).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it.each(["accent-fill", "accent-fill-hover"])(
    "white on %s is readable",
    (fill) => {
      expect(contrast("#ffffff", theme[fill])).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("shows the border of the controls", () => {
    expect(contrast(theme.control, theme.surface)).toBeGreaterThanOrEqual(3);
  });
});

it("defines the same variables in both themes", () => {
  expect(Object.keys(dark)).toEqual(Object.keys(light));
});
