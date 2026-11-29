// Animated profile header: gradient sky, rotating "I build …" words, a polaroid, a forest and seasonal effects.
import { readFileSync } from "node:fs";
import {
  FONT,
  esc,
  fontFaces,
  measure,
  palette as c,
  round,
  seeded,
  svgDoc,
} from "./common.js";

const W = 830;
const H = 320;

// ---- scenery -------------------------------------------------------------

function trees(r, base, hMin, hMax, wMin, wMax) {
  let x = -20;
  let d = "";
  while (x < W + 20) {
    const w = wMin + r() * (wMax - wMin);
    const h = hMin + r() * (hMax - hMin);
    const cx = x + w / 2;
    d += `M${round(x)} ${base}L${round(cx)} ${round(base - h)}L${round(x + w)} ${base}Z`;
    d += `M${round(x + w * 0.12)} ${round(base - h * 0.38)}L${round(cx)} ${round(base - h)}L${round(x + w * 0.88)} ${round(base - h * 0.38)}Z`;
    x += w * (0.45 + r() * 0.4);
  }
  return `${d}M0 ${base}H${W}V${H}H0Z`;
}

function forest() {
  const r = seeded(7);
  return `<path d="${trees(r, 300, 38, 84, 22, 40)}" fill="${c.purple800}" opacity="0.9"/>
<path d="${trees(r, 314, 22, 60, 20, 34)}" fill="${c.bg}"/>`;
}

function ground(season) {
  if (season === "none") return "";
  const r = seeded(11 + season.length);
  const base = H;
  if (season === "winter") {
    let back = `M0 ${base}V${base - 18}`;
    for (let x = 0; x < W; x += 70)
      back += ` Q${x + 35} ${round(base - 26 + r() * 8)} ${x + 70} ${round(base - 16 - r() * 4)}`;
    let front = `M0 ${base}V${base - 9}`;
    for (let x = 0; x < W; x += 50)
      front += ` Q${x + 25} ${round(base - 15 + r() * 5)} ${x + 50} ${round(base - 8 - r() * 3)}`;
    let sparkles = "";
    for (let i = 0; i < 40; i++)
      sparkles += `<circle cx="${round(r() * W)}" cy="${round(base - 3 - r() * 14)}" r="${round(0.6 + r() * 0.8)}" fill="#fff"/>`;
    return `<path d="${back}V${base}Z" fill="#cdd8f6"/><path d="${front}V${base}Z" fill="#f4f7ff"/>${sparkles}`;
  }
  if (season === "autumn") {
    const leaf = "M0 -4.5C-3 -2.2 -3 2.2 0 4.5C3 2.2 3 -2.2 0 -4.5Z";
    const colors = [
      "#ffb020",
      "#ff7a3d",
      "#d2553c",
      "#ffd166",
      "#c97b2a",
      "#a8432f",
    ];
    let g = `<rect x="0" y="${base - 4}" width="${W}" height="4" fill="#3a2418"/>`;
    for (const cx of [60, 210, 380, 540, 700, 800]) {
      const w = 70 + r() * 40;
      const h = 14 + r() * 8;
      for (let i = 0; i < 45; i++) {
        const t = r() * Math.PI;
        const rr = Math.sqrt(r());
        g += `<path d="${leaf}" transform="translate(${round(cx + Math.cos(t) * (w / 2) * rr)} ${round(base - Math.sin(t) * h * rr)}) rotate(${Math.floor(r() * 360)}) scale(${round(0.9 + r() * 0.6, 2)})" fill="${colors[Math.floor(r() * colors.length)]}"/>`;
      }
    }
    return g;
  }
  if (season === "spring") {
    const colors = [
      "#ff4d6d",
      "#ff8fab",
      "#ffd166",
      "#9b59f0",
      "#ff7a3d",
      "#ffffff",
    ];
    let g = `<rect x="0" y="${base - 4}" width="${W}" height="4" fill="#2f6b45"/>`;
    for (let x = 4; x < W; x += 7 + r() * 8) {
      const top = base - (18 + r() * 14);
      const xx = round(x);
      g += `<path d="M${xx} ${base} Q${round(x + r() * 4 - 2)} ${round(top + 12)} ${xx} ${round(top + 4)}" stroke="#3e9a66" stroke-width="1.4" fill="none"/>`;
      g += `<path d="M${round(x - 4)} ${round(top + 5)} L${round(x - 4)} ${round(top)} L${round(x - 2)} ${round(top + 2.5)} L${xx} ${round(top - 0.8)} L${round(x + 2)} ${round(top + 2.5)} L${round(x + 4)} ${round(top)} L${round(x + 4)} ${round(top + 5)} Q${xx} ${round(top + 9.5)} ${round(x - 4)} ${round(top + 5)}Z" fill="${colors[Math.floor(r() * colors.length)]}"/>`;
    }
    return g;
  }
  // summer: grass and daisies
  const greens = ["#2f7d4f", "#3e9a66", "#4fb477", "#2a6b44"];
  let g = "";
  for (let x = 0; x < W; x += 3.5) {
    const h = 8 + r() * 16;
    const lean = r() * 10 - 5;
    g += `<path d="M${round(x - 1.1)} ${base} Q${round(x + lean / 2)} ${round(base - h / 2)} ${round(x + lean)} ${round(base - h)} Q${round(x + lean / 2 + 0.7)} ${round(base - h / 2)} ${round(x + 1.1)} ${base}Z" fill="${greens[Math.floor(r() * greens.length)]}"/>`;
  }
  for (let i = 0; i < 18; i++) {
    let petals = "";
    for (let a = 0; a < 360; a += 45)
      petals += `<ellipse cy="-2.2" rx="1.1" ry="2" transform="rotate(${a})" fill="#fff"/>`;
    g += `<g transform="translate(${round(10 + r() * (W - 20))} ${round(base - 10 - r() * 8)})">${petals}<circle r="1.3" fill="#ffd166"/></g>`;
  }
  return g;
}

const GLOW = {
  winter: ["rgba(173,216,255,0.28)", "72%", "8%"],
  spring: ["rgba(123,216,143,0.22)", "25%", "95%"],
  summer: ["rgba(255,209,102,0.24)", "75%", "12%"],
  autumn: ["rgba(255,122,61,0.24)", "72%", "12%"],
};

function particles(season) {
  if (season === "none") return "";
  const r = seeded(4219 + season.length * 131);
  let out = "";
  if (season === "summer") {
    for (let i = 0; i < 26; i++) {
      out += `<circle class="fly fly${1 + (i % 3)}" cx="${round(r() * W)}" cy="${round(30 + r() * 230)}" r="${round(1.6 + r() * 1.6)}" fill="#fff6a8" filter="url(#glow)" style="animation-duration:${round(5 + r() * 7)}s,${round(1.6 + r() * 2.4)}s;animation-delay:-${round(r() * 10)}s,-${round(r() * 3)}s"/>`;
    }
    return out;
  }
  if (season === "spring") {
    const wings = [
      ["#ff8fab", "#ff5fa2"],
      ["#ffd166", "#ffb020"],
      ["#4cc9f0", "#3a86ff"],
      ["#c4a3f8", "#9059ff"],
      ["#ffffff", "#e4e2ea"],
    ];
    for (let i = 0; i < 6; i++) {
      const [a, b] = wings[i % wings.length];
      const x = round(i % 2 ? 380 + r() * 380 : 20 + r() * 360);
      const y = round(40 + r() * 170);
      const s = round(0.8 + r() * 0.4, 2);
      out += `<g transform="translate(${x} ${y}) scale(${s})"><g class="bfly bfly${1 + (i % 2)}" style="animation-duration:${round(7 + r() * 6)}s;animation-delay:-${round(r() * 8)}s">
<g class="wing"><path d="M20 15C12 1 1 3 3 12C1 20 10 27 20 16Z" fill="${a}"/><path d="M20 15C28 1 39 3 37 12C39 20 30 27 20 16Z" fill="${b}"/></g>
<rect x="19" y="8" width="2" height="15" rx="1" fill="#2a1d00"/></g></g>`;
    }
    return out;
  }
  const winter = season === "winter";
  const colors = ["#ffb020", "#ff7a3d", "#d2553c", "#ffd166", "#c97b2a"];
  const count = winter ? 55 : 18;
  for (let i = 0; i < count; i++) {
    const x = round(r() * W);
    const duration = winter ? 7 + r() * 7 : 6 + r() * 5;
    const style = `animation-duration:${round(duration)}s;animation-delay:-${round(r() * duration)}s`;
    if (winter) {
      out += `<circle class="drop f${1 + (i % 3)}" cx="${x}" cy="-10" r="${round(1.2 + r() * 2.2)}" fill="#fff" opacity="${round(0.45 + r() * 0.5, 2)}" style="${style}"/>`;
    } else {
      const s = round(0.6 + r() * 0.5, 2);
      out += `<g transform="translate(${x} -16)"><g class="drop f${1 + (i % 3)}" style="${style}"><path transform="scale(${s})" d="M12 2C6.5 6 4 11.5 6 17.5c1.8 2.2 3.8 3.4 6 4.5 2.2-1.1 4.2-2.3 6-4.5C20 11.5 17.5 6 12 2z" fill="${colors[i % colors.length]}"/></g></g>`;
    }
  }
  return out;
}

// ---- header --------------------------------------------------------------

export function header({ season, site }) {
  const content = { header: site.header };
  const photo = readFileSync(
    new URL("../../assets/images/stijn-polaroid.jpg", import.meta.url),
  ).toString("base64");
  const words = content.header.words;
  const cycle = words.length * 2.4;
  // Keyframes depend on the number of words: each word owns one slot of the cycle (100% / words).
  // It fades in during the first 15% of its slot and is fully gone at the end of it, so two words never overlap.
  const slot = 100 / words.length;
  const pct = (fraction) => `${round(slot * fraction, 3)}%`;
  const wordKeyframes = `@keyframes word{0%{opacity:0;transform:translateY(10px)}${pct(0.15)},${pct(0.82)}{opacity:1;transform:translateY(0)}${pct(1)},100%{opacity:0;transform:translateY(-8px)}}`;
  const wordMax = 520;

  const wordEls = words
    .map((word, i) => {
      const width = measure(`${word}_`, 46, "bricolage-800", -0.045);
      const size = round(Math.min(46, (46 * wordMax) / width));
      return `<text class="word" x="40" y="212" font-size="${size}" style="animation-delay:${round(i * 2.4)}s${i === 0 ? "" : ";opacity:0"}">${esc(word)}<tspan class="caret" fill="${c.text}">_</tspan></text>`;
    })
    .join("\n");

  const chipWidth = Math.min(
    130,
    round(measure(content.header.chip, 12, "inter-600") + 22),
  );
  const pill = content.header.pill;
  const pillW = round(measure(pill, 11.5, "jetbrains-mono-500") + 26);
  // "none": between seasons, so no glow, ground or particles
  const [glow, gx, gy] = GLOW[season] ?? ["rgba(0,0,0,0)", "50%", "50%"];

  const style = `${fontFaces("display", "mono", "bodyBold")}
.title{font-family:${FONT.display};font-weight:800;fill:${c.text};letter-spacing:-0.045em}
.word{font-family:${FONT.display};font-weight:800;fill:url(#wordGrad);letter-spacing:-0.045em;animation:word ${cycle}s ease-in-out infinite both}
.caret{animation:blink 1s steps(1) infinite}
.pill{font-family:${FONT.mono};font-size:11.5px;fill:${c.purple200}}
.chip{font-family:${FONT.bodyBold};font-size:12px;font-weight:600}
.float{animation:float 6s ease-in-out infinite}
.blob{animation:pulse 9s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.drop{animation-timing-function:linear;animation-iteration-count:infinite;transform-box:fill-box;transform-origin:center}
.f1{animation-name:fall1}.f2{animation-name:fall2}.f3{animation-name:fall3}
.fly{animation-timing-function:ease-in-out,ease-in-out;animation-iteration-count:infinite,infinite;animation-direction:alternate,alternate}
.fly1{animation-name:wander1,glow}.fly2{animation-name:wander2,glow}.fly3{animation-name:wander3,glow}
.bfly{animation-timing-function:ease-in-out;animation-iteration-count:infinite;animation-direction:alternate}
.bfly1{animation-name:flutter1}.bfly2{animation-name:flutter2}
.wing{transform-box:view-box;transform-origin:20px 15px;animation:flap .22s ease-in-out infinite alternate}
${wordKeyframes}
@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
@keyframes fall1{from{transform:translate(0,0) rotate(0)}50%{transform:translate(24px,170px) rotate(180deg)}to{transform:translate(-8px,350px) rotate(360deg)}}
@keyframes fall2{from{transform:translate(0,0) rotate(0)}50%{transform:translate(-30px,170px) rotate(-160deg)}to{transform:translate(12px,350px) rotate(-320deg)}}
@keyframes fall3{from{transform:translate(0,0) rotate(20deg)}33%{transform:translate(18px,115px) rotate(200deg)}66%{transform:translate(-18px,232px) rotate(380deg)}to{transform:translate(6px,350px) rotate(560deg)}}
@keyframes wander1{to{transform:translate(36px,-24px)}}
@keyframes wander2{to{transform:translate(-30px,-36px)}}
@keyframes wander3{to{transform:translate(24px,30px)}}
@keyframes glow{from{opacity:.1}to{opacity:1}}
@keyframes flutter1{0%{transform:translate(0,0) rotate(-8deg)}25%{transform:translate(90px,-40px) rotate(8deg)}50%{transform:translate(170px,10px) rotate(-6deg)}75%{transform:translate(110px,50px) rotate(10deg)}100%{transform:translate(220px,-20px) rotate(0)}}
@keyframes flutter2{0%{transform:translate(0,0) rotate(8deg)}25%{transform:translate(-80px,40px) rotate(-8deg)}50%{transform:translate(-170px,-20px) rotate(6deg)}75%{transform:translate(-90px,-50px) rotate(-10deg)}100%{transform:translate(-210px,20px) rotate(0)}}
@keyframes flap{to{transform:scaleX(.25)}}`;

  const defs = `
<clipPath id="clip"><rect width="${W}" height="${H}" rx="18"/></clipPath>
<linearGradient id="sky" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${c.purple800}"/><stop offset="0.5" stop-color="#1a1326"/><stop offset="0.92" stop-color="${c.bg}"/></linearGradient>
<radialGradient id="pinkGlow" cx="0.86" cy="0.12" r="0.45"><stop offset="0" stop-color="${c.pink}" stop-opacity="0.34"/><stop offset="1" stop-color="${c.pink}" stop-opacity="0"/></radialGradient>
<radialGradient id="blueGlow" cx="0.05" cy="0.9" r="0.5"><stop offset="0" stop-color="${c.blueDeep}" stop-opacity="0.32"/><stop offset="1" stop-color="${c.blueDeep}" stop-opacity="0"/></radialGradient>
<radialGradient id="seasonGlow" cx="${gx}" cy="${gy}" r="0.55"><stop offset="0" stop-color="${glow}"/><stop offset="1" stop-color="rgba(0,0,0,0)"/></radialGradient>
<linearGradient id="wordGrad" gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="560" y2="0"><stop offset="0" stop-color="${c.purple400}"/><stop offset="0.55" stop-color="${c.pink}"/><stop offset="1" stop-color="${c.yellow}"/></linearGradient>
<linearGradient id="blobGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.pink}"/><stop offset="1" stop-color="${c.purple500}"/></linearGradient>
<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30"/></filter>
<filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="12" stdDeviation="12" flood-color="#000" flood-opacity="0.45"/></filter>
<clipPath id="photoClip"><rect x="12" y="12" width="126" height="126" rx="2"/></clipPath>`;

  const body = `<g clip-path="url(#clip)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect width="${W}" height="${H}" fill="url(#pinkGlow)"/>
<rect width="${W}" height="${H}" fill="url(#blueGlow)"/>
<rect width="${W}" height="${H}" fill="url(#seasonGlow)"/>
<ellipse class="blob" cx="760" cy="40" rx="150" ry="130" fill="url(#blobGrad)" opacity="0.32" filter="url(#blur)"/>
<circle cx="-30" cy="300" r="90" fill="none" stroke="${c.blue}" stroke-opacity="0.4" stroke-width="2"/>
<rect class="float" x="560" y="46" width="20" height="20" rx="6" fill="${c.yellow}" transform="rotate(12 570 56)"/>
<circle class="float" cx="600" cy="150" r="7" fill="${c.blue}" style="animation-delay:-2s"/>

<g transform="rotate(-2 ${40 + pillW / 2} 44)">
  <rect x="40" y="31" width="${pillW}" height="26" rx="13" fill="${c.surface}" stroke="#ffffff" stroke-opacity="0.12"/>
  <text class="pill" x="53" y="48">${esc(pill)}</text>
</g>
<text class="title" x="40" y="112" font-size="46">${esc(content.header.hey)}</text>
<text class="title" x="40" y="162" font-size="46">${esc(content.header.build)}</text>
${wordEls}

${forest()}

<g transform="translate(640 28) rotate(-4 75 95)" filter="url(#shadow)">
  <rect width="150" height="186" rx="4" fill="${c.text}"/>
  <image href="data:image/jpeg;base64,${photo}" x="12" y="12" width="126" height="126" clip-path="url(#photoClip)" preserveAspectRatio="xMidYMid slice"/>
  <g transform="translate(${round(75 - chipWidth / 2)} 150) rotate(-2 ${round(chipWidth / 2)} 12)">
    <rect width="${chipWidth}" height="24" rx="8" fill="${c.yellow}"/>
    <text class="chip" x="11" y="16" fill="#2a1d00">${esc(content.header.chip)}</text>
  </g>
  <rect x="45" y="-9" width="60" height="18" fill="${c.yellow}" fill-opacity="0.82" transform="rotate(3 75 0)"/>
</g>

${ground(season)}
${particles(season)}
</g>`;

  return svgDoc({
    width: W,
    height: H,
    title: `${content.header.hey} ${content.header.build} ${words.join(", ")}.`,
    style,
    defs,
    body,
  });
}
