// Generates the profile images and README.
//   npm run build                 → real data (PROFILE_TOKEN_* tokens, see tokens.js), content from the website
//   npm run preview               → sample GitHub data, content from the website            (into preview/)
//   npm run preview:local         → sample GitHub data, content from the dev server (:8080)  (into preview/)
//   npm run preview:real          → real GitHub data (token from .env.local), content from the website (into preview/)
//   npm run preview:real-local    → real GitHub data, content from the dev server (:8080)    (into preview/)
//   .\preview.ps1                 → same, on Windows; asks for the token if it isn't set (see the script)
// Options:
//   --mock                        sample GitHub data instead of the API
//   --site=path/to/profile.json   read the website content from a local file (e.g. the website's dist/api/profile.json)
//   --source=URL                  read the website content from another URL, e.g. the local dev server
//                                 (npm run preview:local); doesn't touch the cached copy in data/site.json
//   --season=winter|spring|summer|autumn|none
//   --out=DIR                     write README.md and the images to DIR (default: the repository itself)
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import config from "./config.js";
import { fetchGitHubData } from "./github.js";
import { findTokens } from "./tokens.js";
import { mockGitHubData } from "./mock.js";
import { readme } from "./readme.js";
import { SEASONS, seasonOf } from "./season.js";
import { loadSite } from "./site.js";
import { header } from "./svg/header.js";
import { skyline } from "./svg/skyline.js";
import { stats } from "./svg/stats.js";
import { tools } from "./svg/tools.js";

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [key, ...rest] = arg.replace(/^--/, "").split("=");
    return [key, rest.length ? rest.join("=") : true]; // only split on the first "=" (URLs may contain more)
  }),
);

// All PROFILE_TOKEN_* tokens (fine-grained, one per owner), see tokens.js.
const tokens = findTokens();
if (!args.mock && !tokens.length) {
  console.error(
    "No GitHub token found. Set one or more PROFILE_TOKEN_* variables (fine-grained tokens), e.g. in .env.local, or use --mock to preview with sample data.",
  );
  process.exit(1);
}

const customSource = typeof args.source === "string" ? args.source : undefined;
const site = await loadSite({
  source: customSource ?? config.source,
  file: typeof args.site === "string" ? args.site : undefined,
  useCache: !customSource,
}).catch((error) => {
  console.error(error.message);
  process.exit(1);
});
const season = SEASONS.includes(args.season)
  ? args.season
  : seasonOf(new Date(), site.seasonWindows);
const data = args.mock
  ? mockGitHubData()
  : await fetchGitHubData(config.login, tokens).catch((error) => {
      const hint = /\b401\b/.test(error.message)
        ? "\nA token was rejected: check your PROFILE_TOKEN_* values (fine-grained tokens that haven't expired)."
        : "";
      console.error(`${error.message.split("\n")[0].slice(0, 300)}${hint}`);
      process.exit(1);
    });

// --out=DIR writes README.md + assets/generated/ into DIR instead of the repository root (used by the previews,
// so they never touch the committed files). The README uses relative image paths, so it works in either place.
const root =
  typeof args.out === "string"
    ? pathToFileURL(`${resolve(args.out)}/`)
    : new URL("../", import.meta.url);
const out = new URL("assets/generated/", root);
mkdirSync(out, { recursive: true });
const shown = (url) => relative(process.cwd(), fileURLToPath(url)) || ".";
const files = {
  "header.svg": header({ season, site }),
  "tools.svg": tools({ site }),
  "stats.svg": stats({ data }),
  "skyline.svg": skyline({ data }),
};
for (const [name, svg] of Object.entries(files)) {
  writeFileSync(new URL(name, out), svg);
  console.log(
    `wrote ${shown(new URL(name, out))} (${(svg.length / 1024).toFixed(1)} kB)`,
  );
}

// A short content hash per image URL makes GitHub's image cache pick up new versions,
// without changing the README (and creating a commit) when nothing changed.
const versions = Object.fromEntries(
  Object.entries(files).map(([name, svg]) => [
    name,
    createHash("sha1").update(svg).digest("hex").slice(0, 8),
  ]),
);
writeFileSync(new URL("README.md", root), readme({ site, season, versions }));
console.log(
  `wrote ${shown(new URL("README.md", root))} (season: ${season}${args.mock ? ", sample data" : ", real GitHub data"})`,
);
