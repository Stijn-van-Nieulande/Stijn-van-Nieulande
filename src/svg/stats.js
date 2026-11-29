// "GitHub, in numbers": totals, streaks and most used languages on one card.
import {
  FONT,
  esc,
  fontFaces,
  formatNumber,
  measure,
  palette as c,
  round,
  svgDoc,
} from "./common.js";

const W = 830;
const H = 250;

const ICONS = {
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  commit: "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM2 12h6M16 12h6",
  pr: "M6 3a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM6 7v10M6 17a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM18 17a2 2 0 1 0 0 4a2 2 0 1 0 0-4zM18 17V9a3 3 0 0 0-3-3h-4M13 4l-2 2 2 2",
  issue: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 8v5M12 16v.5",
  review:
    "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  sprout:
    "M12 21v-8M12 13C12 8 8 6 4 6c0 4 3 7 8 7zM12 11c0-4 3-6 7-6 0 4-3 6-7 6z",
};

const shortDate = (iso) =>
  iso
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(new Date(iso))
    : "";

export function stats({ data }) {
  const rows = [
    ["commit", `Commits in ${data.year}`, data.commitsThisYear],
    ["pr", "Pull requests", data.prs],
    ["review", "Code reviews", data.reviews],
    ["sprout", "Contributions, all time", data.contributionsTotal],
    [
      "lock",
      "…in private repositories",
      data.privateContributions,
      `${round(data.privateShare * 100, 0)}%`,
    ],
  ];
  const statRows = rows
    .map(([icon, label, value, extra], i) => {
      const y = 92 + i * 30;
      return `<g transform="translate(32 ${y - 15})"><svg width="18" height="18" viewBox="0 0 24 24"><path d="${ICONS[icon]}" fill="none" stroke="${c.purple200}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></g>
<text class="label" x="60" y="${y}">${esc(label)}</text>
<text class="value" x="300" y="${y}" text-anchor="end">${extra ? `<tspan class="pct">${extra}  </tspan>` : ""}${formatNumber(value)}</text>`;
    })
    .join("\n");

  // streak ring
  const cx = 420;
  const cy = 120;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const progress = data.longestStreak.days
    ? Math.min(1, data.currentStreak.days / data.longestStreak.days)
    : 0;
  const dash = round(circumference * progress);
  const current = data.currentStreak;
  const longest = data.longestStreak;
  const currentRange = !current.days
    ? "starts with the next commit"
    : current.start === current.end
      ? shortDate(current.start)
      : `${shortDate(current.start)} – ${shortDate(current.end)}`;

  // languages
  const langs = data.languages.slice(0, 6);
  const barX = 530;
  const barW = 268;
  let offset = 0;
  const bar = langs
    .map((l) => {
      const w = round(barW * l.share);
      const seg = `<rect x="${round(barX + offset)}" y="78" width="${Math.max(w, 1)}" height="10" fill="${l.color}"/>`;
      offset += w;
      return seg;
    })
    .join("");
  const legend = langs
    .map((l, i) => {
      const x = barX + (i % 2) * 140;
      const y = 120 + Math.floor(i / 2) * 30;
      return `<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="${l.color}"/>
<text class="label" x="${x + 16}" y="${y}">${esc(l.name)} <tspan class="pct">${round(l.share * 100)}%</tspan></text>`;
    })
    .join("\n");

  const style = `${fontFaces("display", "body", "bodyBold", "mono")}
.h{font-family:${FONT.display};font-weight:800;font-size:22px;fill:${c.text};letter-spacing:-0.02em}
.eyebrow{font-family:${FONT.mono};font-size:11px;fill:${c.purple200}}
.label{font-family:${FONT.body};font-size:13.5px;fill:${c.muted}}
.value{font-family:${FONT.bodyBold};font-weight:600;font-size:15px;fill:${c.text}}
.pct{fill:${c.muted2};font-family:${FONT.mono};font-size:11.5px}
.big{font-family:${FONT.display};font-weight:800;font-size:38px;fill:${c.text}}
.small{font-family:${FONT.body};font-size:12px;fill:${c.muted2}}
.ringlabel{font-family:${FONT.bodyBold};font-weight:600;font-size:13px;fill:${c.yellow}}
.ring{animation:fill 1.6s cubic-bezier(.2,.8,.2,1) both}
@keyframes fill{from{stroke-dasharray:0 ${round(circumference)}}}`;

  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#24202f"/><stop offset="1" stop-color="#1a1920"/></linearGradient>
<linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c.pink}"/><stop offset="1" stop-color="${c.yellow}"/></linearGradient>
<clipPath id="barClip"><rect x="${barX}" y="78" width="${barW}" height="10" rx="5"/></clipPath>`;

  const body = `<rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="18" fill="url(#bg)" stroke="#ffffff" stroke-opacity="0.08" stroke-width="1.5"/>
<text class="eyebrow" x="32" y="38">github, in numbers</text>
<text class="h" x="32" y="62">${esc(data.name)}</text>
${statRows}

<line x1="335" y1="36" x2="335" y2="${H - 32}" stroke="#ffffff" stroke-opacity="0.08"/>
<text class="eyebrow" x="${cx}" y="38" text-anchor="middle">streaks</text>
<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#ffffff" stroke-opacity="0.08" stroke-width="8"/>
<circle class="ring" cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="url(#ringGrad)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${dash} ${round(circumference)}" transform="rotate(-90 ${cx} ${cy})"/>
<text class="big" x="${cx}" y="${cy + 13}" text-anchor="middle">${current.days}</text>
<text class="ringlabel" x="${cx}" y="${cy + radius + 28}" text-anchor="middle">Current streak</text>
<text class="small" x="${cx}" y="${cy + radius + 45}" text-anchor="middle">${esc(currentRange)}</text>
<text class="small" x="${cx}" y="${H - 20}" text-anchor="middle">Longest: ${longest.days} days${longest.days ? ` (${esc(shortDate(longest.start))} – ${esc(shortDate(longest.end))})` : ""}</text>

<line x1="505" y1="36" x2="505" y2="${H - 32}" stroke="#ffffff" stroke-opacity="0.08"/>
<text class="eyebrow" x="${barX}" y="38">most used languages</text>
<text class="small" x="${barX}" y="62">by commits, across ${data.repoCount} repositories (${data.privateRepoCount} private)</text>
<g clip-path="url(#barClip)"><rect x="${barX}" y="78" width="${barW}" height="10" fill="#ffffff" fill-opacity="0.08"/>${bar}</g>
${legend}`;

  return svgDoc({
    width: W,
    height: H,
    title: `GitHub stats for ${data.name}: ${data.contributionsTotal} contributions (${data.privateContributions} private), ${data.commitsThisYear} commits in ${data.year}, current streak ${current.days} days, top language ${langs[0]?.name ?? "n/a"}.`,
    style,
    defs,
    body,
  });
}
