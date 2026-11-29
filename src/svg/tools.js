// Tilted, endlessly scrolling strip of tools, with a handwritten note — like the one on stijn.dev.
import {
  FONT,
  esc,
  fontFaces,
  measure,
  palette as c,
  round,
  svgDoc,
} from "./common.js";

const W = 830;
const H = 130;
const SIZE = 20;
const GAP = 22; // space between a label and the diamond, and between the diamond and the next label

export function tools({ site }) {
  const items = site.tools;
  let x = 0;
  let row = "";
  for (const name of items) {
    const w = measure(name, SIZE, "bricolage-800", -0.01);
    row += `<text x="${round(x)}" y="0">${esc(name)}</text>`;
    x += w + GAP;
    row += `<rect x="${round(x - 4)}" y="-11" width="8" height="8" rx="2" transform="rotate(45 ${round(x)} -7)"/>`;
    x += GAP;
  }
  const rowWidth = round(x);
  const duration = round(rowWidth / 28); // ~28px per second

  const note = site.toolsNote;
  const noteW = measure(note, 22, "caveat-700");

  const style = `${fontFaces("display", "hand")}
.strip text{font-family:${FONT.display};font-weight:800;font-size:${SIZE}px;fill:#fff;letter-spacing:-0.01em}
.strip rect{fill:#fff}
.scroll{animation:scroll ${duration}s linear infinite}
.hand{font-family:${FONT.hand};font-weight:700;font-size:22px;fill:${c.yellow}}
@keyframes scroll{to{transform:translateX(-${rowWidth}px)}}`;

  const defs = `<linearGradient id="band" x1="0" x2="1" y1="0" y2="0">
<stop offset="0" stop-color="${c.purple700}"/><stop offset="0.35" stop-color="#c2337a"/><stop offset="0.65" stop-color="${c.purple600}"/><stop offset="1" stop-color="#2f6fd6"/></linearGradient>
<clipPath id="bandClip"><rect x="-20" y="14" width="${W + 40}" height="50"/></clipPath>`;

  const noteX = W - noteW - 20;
  const body = `<g transform="rotate(-1.4 ${W / 2} 40)">
  <rect x="-20" y="14" width="${W + 40}" height="50" fill="url(#band)"/>
  <g clip-path="url(#bandClip)"><g class="strip" transform="translate(0 46)"><g class="scroll">${row}<g transform="translate(${rowWidth} 0)">${row}</g></g></g></g>
</g>
<g transform="rotate(-3 ${noteX} 100)">
  <path d="M${round(noteX - 20)} 112 C${round(noteX - 38)} 110 ${round(noteX - 50)} 98 ${round(noteX - 54)} 76" fill="none" stroke="${c.yellow}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M${round(noteX - 60)} 83 L${round(noteX - 54)} 74 L${round(noteX - 46)} 81" fill="none" stroke="${c.yellow}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <text class="hand" x="${round(noteX)}" y="114">${esc(note)}</text>
</g>`;

  return svgDoc({
    width: W,
    height: H,
    title: `Tools and tech I've worked with: ${items.join(", ")}`,
    style,
    defs,
    body,
  });
}
