// When the header shows a season. The table normally comes from the website (seasonWindows in
// https://stijn.dev/api/profile.json, defined in the website's src/_data/site.js); this copy is only a fallback.
// Outside these windows there are no seasonal effects ("none").
export const SEASONS = ["winter", "spring", "summer", "autumn", "none"];

export const DEFAULT_WINDOWS = [
  { season: "winter", from: "12-15", to: "03-05" }, // snow
  { season: "spring", from: "03-25", to: "05-15" }, // tulips and butterflies
  { season: "summer", from: "06-10", to: "08-25" }, // fireflies
  { season: "autumn", from: "09-25", to: "11-20" }, // falling leaves
];

/** The season for a date in the Netherlands, or "none" between the windows. */
export function seasonOf(date = new Date(), windows = DEFAULT_WINDOWS) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Amsterdam",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const day = `${parts.find((p) => p.type === "month").value}-${parts.find((p) => p.type === "day").value}`;
  const match = windows.find(({ from, to }) =>
    from <= to ? day >= from && day <= to : day >= from || day <= to,
  );
  return match ? match.season : "none";
}
