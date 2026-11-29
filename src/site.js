// Loads the profile content from the website's JSON endpoint.
// The last good copy is kept in data/site.json, so a website outage never breaks the README.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const CACHE = new URL("../data/site.json", import.meta.url);
const SCHEMA = 1;

function validate(site, origin) {
  const missing = [
    "person",
    "header",
    "intro",
    "now",
    "tools",
    "projects",
  ].filter((key) => !(key in site));
  if (site.schema !== SCHEMA || missing.length) {
    throw new Error(
      `${origin} is not a schema ${SCHEMA} profile document${missing.length ? ` (missing: ${missing.join(", ")})` : ""}`,
    );
  }
  return site;
}

/** @param {{ source: string, file?: string }} options  `file` reads a local JSON instead (e.g. the website's dist/api/profile.json). */
export async function loadSite({ source, file, useCache = true }) {
  if (file) return validate(JSON.parse(readFileSync(file, "utf8")), file);

  // A custom source (e.g. the local dev server): no fallback to, and no update of, the cached copy.
  if (!useCache) {
    try {
      const res = await fetch(source, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return validate(await res.json(), source);
    } catch (error) {
      throw new Error(
        `Could not load ${source} (${error.message}). Is the website running (npm start in stijndev.github.io)?`,
      );
    }
  }

  try {
    const res = await fetch(source, {
      signal: AbortSignal.timeout(15000),
      headers: { "User-Agent": "profile-readme" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const site = validate(await res.json(), source);
    // Cache without the timestamp, so an unchanged website doesn't cause a commit.
    const { generatedAt, ...stable } = site;
    writeFileSync(CACHE, `${JSON.stringify(stable, null, 2)}\n`);
    return site;
  } catch (error) {
    if (!existsSync(CACHE))
      throw new Error(
        `Could not load ${source} (${error.message}) and there is no cached copy yet.`,
      );
    console.warn(
      `::warning::Could not load ${source} (${error.message}); using the cached copy in data/site.json.`,
    );
    return validate(JSON.parse(readFileSync(CACHE, "utf8")), "data/site.json");
  }
}
