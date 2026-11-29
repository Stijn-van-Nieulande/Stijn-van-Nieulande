// "My year as a skyline": the last 53 weeks of contributions as a city at night.
// Every building is one week (taller = busier); lit windows stand for contributions, private ones included.
import {
  FONT,
  esc,
  fontFaces,
  formatNumber,
  palette as c,
  round,
  seeded,
  svgDoc,
} from "./common.js";

const W = 830;
const H = 292;
const GROUND = 250;
const MAX_HEIGHT = 146;
const WINDOW = { w: 2.6, h: 3.2, gapX: 1.8, gapY: 2.6 };

const BODY = ["#2a1450", "#241a3d", "#31205a", "#1f1a35"];
const LIGHTS = [c.yellow, c.yellow, c.yellow, "#ffe7a3", c.pink, c.blue];

function building(x, width, height, total, max, r, isTallest, isCurrent) {
  const top = GROUND - height;
  const fill = BODY[Math.floor(r() * BODY.length)];
  let shape = `<rect x="${round(x)}" y="${round(top)}" width="${round(width)}" height="${round(height)}" fill="${fill}"/>`;

  // roof details
  const roll = r();
  if (isTallest) {
    shape += `<rect x="${round(x + width / 2 - 0.6)}" y="${round(top - 14)}" width="1.2" height="14" fill="${fill}"/>`;
    shape += `<circle class="beacon" cx="${round(x + width / 2)}" cy="${round(top - 15)}" r="1.8" fill="${c.pink}"/>`;
  } else if (roll < 0.3 && height > 40) {
    shape += `<rect x="${round(x + width * 0.2)}" y="${round(top - 6)}" width="${round(width * 0.6)}" height="6" fill="${fill}"/>`;
  } else if (roll < 0.45 && height > 30) {
    shape += `<path d="M${round(x)} ${round(top)}L${round(x + width / 2)} ${round(top - 7)}L${round(x + width)} ${round(top)}Z" fill="${fill}"/>`;
  }

  // window grid
  const cols = Math.max(1, Math.floor((width - 2) / (WINDOW.w + WINDOW.gapX)));
  const rows = Math.max(0, Math.floor((height - 6) / (WINDOW.h + WINDOW.gapY)));
  const offsetX =
    x + (width - (cols * (WINDOW.w + WINDOW.gapX) - WINDOW.gapX)) / 2;
  const slots = [];
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) slots.push([col, row]);
  // the busier the week, the more lights are on
  const lit = new Set();
  const want =
    total > 0
      ? Math.max(
          1,
          Math.round(slots.length * (0.12 + 0.83 * Math.sqrt(total / max))),
        )
      : 0;
  while (lit.size < want) lit.add(Math.floor(r() * slots.length));

  let windows = "";
  slots.forEach(([col, row], i) => {
    const wx = round(offsetX + col * (WINDOW.w + WINDOW.gapX));
    const wy = round(top + 4 + row * (WINDOW.h + WINDOW.gapY));
    if (lit.has(i)) {
      const flicker =
        r() < 0.06
          ? ` class="flicker" style="animation-delay:-${round(r() * 6)}s"`
          : "";
      windows += `<rect${flicker} x="${wx}" y="${wy}" width="${WINDOW.w}" height="${WINDOW.h}" fill="${LIGHTS[Math.floor(r() * LIGHTS.length)]}"/>`;
    } else {
      windows += `<rect x="${wx}" y="${wy}" width="${WINDOW.w}" height="${WINDOW.h}" fill="#ffffff" fill-opacity="0.05"/>`;
    }
  });

  const outline = isCurrent
    ? `<rect x="${round(x - 1.5)}" y="${round(top - 1.5)}" width="${round(width + 3)}" height="${round(height + 1.5)}" fill="none" stroke="${c.yellow}" stroke-width="1" stroke-dasharray="2 2"/>`
    : "";
  return `${shape}<g class="windows">${windows}</g>${outline}`;
}

export function skyline({ data }) {
  const weeks = data.weeks.slice(-53);
  const max = Math.max(1, ...weeks.map((w) => w.total));
  const tallestIndex = weeks.findIndex((w) => w.total === max);
  const left = 30;
  const slot = (W - left * 2) / weeks.length;
  const r = seeded(77);

  let city = "";
  let months = "";
  let lastMonth = -1;
  let lastTop = GROUND;
  weeks.forEach((week, i) => {
    const width = round(slot * (0.78 + r() * 0.16));
    const x = left + slot * i + (slot - width) / 2;
    const height =
      week.total > 0
        ? 18 + Math.sqrt(week.total / max) * (MAX_HEIGHT - 18)
        : 8 + r() * 6;
    const isCurrent = i === weeks.length - 1;
    if (isCurrent) lastTop = GROUND - height;
    city += `<g class="rise" style="animation-delay:${round(i * 0.022, 3)}s"><title>Week of ${esc(week.start)}: ${week.total} contributions</title>${building(x, width, height, week.total, max, r, i === tallestIndex, isCurrent)}</g>`;

    const date = new Date(`${week.start}T12:00:00Z`);
    const month = date.getUTCMonth();
    if (month !== lastMonth && i < weeks.length - 2) {
      if (lastMonth !== -1 || date.getUTCDate() <= 7) {
        months += `<text class="month" x="${round(left + slot * i)}" y="${GROUND + 22}">${new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(date)}</text>`;
      }
      lastMonth = month;
    }
  });

  // stars in the sky
  let stars = "";
  for (let i = 0; i < 46; i++) {
    const twinkle =
      r() < 0.35
        ? ` class="twinkle" style="animation-delay:-${round(r() * 4)}s"`
        : "";
    stars += `<circle${twinkle} cx="${round(r() * W)}" cy="${round(14 + r() * 86)}" r="${round(0.5 + r() * 0.9)}" fill="#fff" fill-opacity="${round(0.35 + r() * 0.5, 2)}"/>`;
  }

  const lastX = left + slot * (weeks.length - 1) + slot / 2;
  const style = `${fontFaces("display", "body", "mono")}
.h{font-family:${FONT.display};font-weight:800;font-size:22px;fill:${c.text};letter-spacing:-0.02em}
.eyebrow{font-family:${FONT.mono};font-size:11px;fill:${c.purple200}}
.sub{font-family:${FONT.body};font-size:13px;fill:${c.muted}}
.month{font-family:${FONT.mono};font-size:10px;fill:${c.muted2}}
.tag{font-family:${FONT.mono};font-size:9.5px;fill:${c.yellow}}
.rise{transform-box:fill-box;transform-origin:50% 100%;animation:rise .9s cubic-bezier(.2,1.2,.4,1) both}
.windows{animation:on 1.2s ease-out both;animation-delay:inherit}
.flicker{animation:flicker 6s steps(1) infinite}
.twinkle{animation:twinkle 4s ease-in-out infinite}
.beacon{animation:twinkle 1.6s ease-in-out infinite}
@keyframes rise{from{transform:scaleY(0)}}
@keyframes on{from{opacity:0}}
@keyframes flicker{0%,100%{opacity:1}47%{opacity:.15}52%{opacity:1}80%{opacity:.4}83%{opacity:1}}
@keyframes twinkle{0%,100%{opacity:.2}50%{opacity:1}}`;

  const defs = `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f0b1c"/><stop offset="0.55" stop-color="${c.purple900}"/><stop offset="1" stop-color="#3a1d5e"/></linearGradient>
<linearGradient id="street" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2236"/><stop offset="1" stop-color="${c.bg}"/></linearGradient>
<radialGradient id="haze" cx="0.5" cy="1" r="0.7"><stop offset="0" stop-color="${c.pink}" stop-opacity="0.22"/><stop offset="1" stop-color="${c.pink}" stop-opacity="0"/></radialGradient>
<clipPath id="card"><rect width="${W}" height="${H}" rx="18"/></clipPath>`;

  const body = `<g clip-path="url(#card)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect y="${GROUND - 160}" width="${W}" height="200" fill="url(#haze)"/>
${stars}
<circle cx="${W - 58}" cy="48" r="15" fill="#fff4d6" opacity="0.9"/><circle cx="${W - 51}" cy="43" r="14" fill="#0f0b1c"/>
<text class="eyebrow" x="30" y="38">my year as a skyline</text>
<text class="h" x="30" y="62">${formatNumber(data.contributionsLastYear)} contributions in the last year</text>
<text class="sub" x="30" y="82">Every building is a week: the busier it was, the taller it stands and the more lights are on. Private work included.</text>
${city}
<text class="tag" x="${round(lastX + 4)}" y="${round(lastTop - 12)}" text-anchor="end">this week</text><line x1="${round(lastX)}" y1="${round(lastTop - 9)}" x2="${round(lastX)}" y2="${round(lastTop - 3)}" stroke="${c.yellow}" stroke-width="1"/>
<rect y="${GROUND}" width="${W}" height="${H - GROUND}" fill="url(#street)"/>
<line x1="0" y1="${GROUND + 0.5}" x2="${W}" y2="${GROUND + 0.5}" stroke="${c.purple400}" stroke-opacity="0.5"/>
${months}
</g>
<rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="18" fill="none" stroke="#ffffff" stroke-opacity="0.08" stroke-width="1.5"/>`;

  return svgDoc({
    width: W,
    height: H,
    title: `${data.contributionsLastYear} contributions in the last year, drawn as a city skyline with one building per week.`,
    style,
    defs,
    body,
  });
}
