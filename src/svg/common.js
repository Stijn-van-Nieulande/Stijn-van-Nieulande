// Shared helpers for all generated SVGs: palette, fonts, text measuring, escaping and a seeded RNG.
import { readFileSync } from "node:fs";

const metrics = JSON.parse(
  readFileSync(new URL("./metrics.json", import.meta.url), "utf8"),
);

export const palette = {
  bg: "#121116",
  surface: "#1d1c23",
  text: "#f5f4f7",
  muted: "#bab7c3",
  muted2: "#a5a2af",
  purple900: "#1c1230",
  purple800: "#2a1450",
  purple700: "#5a2a9e",
  purple600: "#6c35d6",
  purple500: "#9059ff",
  purple400: "#9b59f0",
  purple200: "#c4a3f8",
  pink: "#ff5fa2",
  pinkDeep: "#d23c86",
  yellow: "#ffd166",
  blue: "#4cc9f0",
  blueDeep: "#3a86ff",
  green: "#7bd88f",
};

export const FONT = {
  display: "'SD Display', 'Segoe UI', Helvetica, Arial, sans-serif",
  body: "'SD Body', 'Segoe UI', Helvetica, Arial, sans-serif",
  bodyBold: "'SD Body Bold', 'Segoe UI', Helvetica, Arial, sans-serif",
  mono: "'SD Mono', Consolas, 'Courier New', monospace",
  hand: "'SD Hand', 'Comic Sans MS', cursive",
};

const FONT_FILES = {
  display: ["SD Display", "bricolage-800"],
  body: ["SD Body", "inter-400"],
  bodyBold: ["SD Body Bold", "inter-600"],
  mono: ["SD Mono", "jetbrains-mono-500"],
  hand: ["SD Hand", "caveat-700"],
};

/** @font-face rules with the (subset) fonts embedded, so the SVG looks the same everywhere. */
export function fontFaces(...keys) {
  return keys
    .map((key) => {
      const [family, file] = FONT_FILES[key];
      const data = readFileSync(
        new URL(`../../assets/fonts/${file}.woff2`, import.meta.url),
      ).toString("base64");
      return `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${data}) format('woff2');}`;
    })
    .join("");
}

/** Approximate rendered width of `text` at `size` px in one of the embedded fonts. */
export function measure(text, size, font = "inter-400", letterSpacing = 0) {
  const { widths, default: fallback } = metrics[font];
  let units = 0;
  for (const ch of text) units += widths[ch] ?? fallback;
  return (
    units * size + letterSpacing * size * Math.max(0, [...text].length - 1)
  );
}

export const esc = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const round = (v, digits = 1) =>
  Math.round(v * 10 ** digits) / 10 ** digits;

/** Deterministic pseudo-random numbers (same output every run for the same seed). */
export function seeded(seed) {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export const formatNumber = (n) => new Intl.NumberFormat("en-US").format(n);

/** Wrap content in a complete SVG document. */
export function svgDoc({ width, height, title, style = "", defs = "", body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title">
<title id="title">${esc(title)}</title>
<style>${style}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}</style>
<defs>${defs}</defs>
${body}
</svg>
`;
}

/** Background card with rounded corners. */
export const card = (width, height, fill, radius = 18) =>
  `<rect width="${width}" height="${height}" rx="${radius}" fill="${fill}"/>`;
