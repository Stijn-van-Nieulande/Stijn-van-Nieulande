// Made-up data with the same shape as fetchGitHubData(), for previewing without a token (`npm run preview`).
import { streaks, toWeeks } from "./github.js";
import { seeded } from "./svg/common.js";

export function mockGitHubData(now = new Date()) {
  const r = seeded(2024);
  const days = [];
  for (let i = 400; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const weekday = d.getUTCDay();
    const busy = weekday > 0 && weekday < 6 ? 0.85 : 0.25;
    days.push({
      date: d.toISOString().slice(0, 10),
      count: r() < busy ? Math.floor(r() * 12) + 1 : 0,
    });
  }
  const { current, longest } = streaks(days, now.toISOString().slice(0, 10));
  const lastYear = days.slice(-365).reduce((s, d) => s + d.count, 0);
  return {
    login: "Stijn-van-Nieulande",
    name: "Stijn van Nieulande",
    year: now.getUTCFullYear(),
    commitsThisYear: 1184,
    contributionsThisYear: 1630,
    prs: 412,
    reviews: 268,
    issues: 37,
    contributionsTotal: 6420,
    contributionsLastYear: lastYear,
    privateContributions: 5170,
    privateShare: 5170 / 6420,
    repoCount: 31,
    privateRepoCount: 24,
    currentStreak: current,
    longestStreak: longest,
    languages: [
      { name: "Dart", color: "#00B4AB", share: 0.41 },
      { name: "Java", color: "#b07219", share: 0.24 },
      { name: "TypeScript", color: "#3178c6", share: 0.12 },
      { name: "PHP", color: "#4F5D95", share: 0.09 },
      { name: "Kotlin", color: "#A97BFF", share: 0.06 },
      { name: "CSS", color: "#663399", share: 0.04 },
    ],
    weeks: toWeeks(days.slice(-371)).slice(-53),
  };
}
