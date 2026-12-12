// Fetches everything the stats and skyline cards need from the GitHub GraphQL API.
//
// Works with several fine-grained tokens (see tokens.js): a fine-grained token only sees the repositories of its
// own resource owner, so every token is queried and the results are merged per repository.
// Private work is only ever shown as numbers: repository ids and names are used to combine the data, never output.
//
// Turn on "Include private contributions on my profile" in your GitHub settings: then private work counts in the
// totals for every token, and the per-owner tokens add the detail (which languages, how many repositories).

import { ownerFor, setting } from "./tokens.js";

const API = "https://api.github.com/graphql";

async function graphql(token, query, variables) {
  const res = await fetch(API, {
    method: "POST",
    headers: {
      Authorization: `bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-readme",
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    const body = await res.text();
    let message = body;
    try {
      message = JSON.parse(body).message ?? body;
    } catch {}
    throw new Error(`GitHub API ${res.status}: ${message}`);
  }
  const json = await res.json();
  if (json.errors?.length) {
    const message = `GitHub API: ${json.errors.map((e) => e.message).join("; ")}`;
    // Partial results (e.g. a repository the token can't read) are still useful.
    if (!json.data) throw new Error(message);
    console.warn(`::warning::${message}`);
  }
  return json.data;
}

const PROFILE = `
query($login: String!) {
  user(login: $login) { id name login createdAt }
}`;

const REPO_FIELDS = `
  repository {
    id
    isPrivate
    languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { totalSize edges { size node { name color } } }
  }
  contributions { totalCount }`;

const YEAR = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
      commitContributionsByRepository(maxRepositories: 100) { ${REPO_FIELDS} }
      pullRequestContributionsByRepository(maxRepositories: 100) { ${REPO_FIELDS} }
      pullRequestReviewContributionsByRepository(maxRepositories: 100) { ${REPO_FIELDS} }
      issueContributionsByRepository(maxRepositories: 100) { ${REPO_FIELDS} }
    }
  }
}`;

// Fallback for private repositories: contributionsCollection doesn't always list them per repository for
// fine-grained tokens (it then only reports them as an anonymous count). So also list the private repositories
// the token can read and count my commits on their default branch.
const PRIVATE_REPOS_TEMPLATE = `
query($uid: ID!, $after: String, $since: GitTimestamp!) {
  viewer {
    repositories(
      first: 50, after: $after, privacy: PRIVATE,
      affiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER],
      ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
    ) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id
        isPrivate
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { totalSize edges { size node { name color } } }
        defaultBranchRef { target { ... on Commit { all: history(author: { id: $uid }) { totalCount } year: history(author: { id: $uid }, since: $since) { totalCount } } } }
        __BRANCHES__
      }
    }
  }
}`;

// Extra branches to count besides the default one (if they exist), e.g. PROFILE_BRANCHES=dev,develop,staging.
// Per repository the branch with the most of my commits counts; adding them up would count merged commits twice.
const BRANCHES = (setting("PROFILE_BRANCHES") || "dev,develop,development")
  .split(",")
  .map((b) => b.trim())
  .filter((b) => /^[\w./-]+$/.test(b));
const BRANCH_FIELDS = BRANCHES.map(
  (b, i) =>
    `b${i}: ref(qualifiedName: ${JSON.stringify(`refs/heads/${b}`)}) { target { ... on Commit { all: history(author: { id: $uid }) { totalCount } year: history(author: { id: $uid }, since: $since) { totalCount } } } }`,
).join("\n        ");

const SINCE = new Date(
  Date.UTC(new Date().getUTCFullYear(), 0, 1),
).toISOString();

const PRIVATE_REPOS = PRIVATE_REPOS_TEMPLATE.replace(
  "__BRANCHES__",
  BRANCH_FIELDS,
);

const ORG_REPOS = PRIVATE_REPOS.replace(
  "$since: GitTimestamp!",
  "$since: GitTimestamp!, $org: String!",
)
  .replace("viewer {", "organization(login: $org) {")
  .replace(/affiliations: \[[^\]]*\],\s*ownerAffiliations: \[[^\]]*\]/, "");

async function rest(token, path) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Authorization: `bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "profile-readme",
    },
  });
  if (!res.ok)
    throw new Error(
      `GitHub API ${res.status}: ${(await res.text()).slice(0, 200)}`,
    );
  return res.json();
}

/** Owners (organisations) of the private repositories a token can reach, according to the REST API. */
async function restOwners(token) {
  const owners = new Map(); // login → private repository count
  for (let page = 1; page <= 20; page++) {
    const list = await rest(
      token.value,
      `/user/repos?visibility=private&per_page=100&page=${page}`,
    );
    for (const repo of list) {
      if (repo.owner?.type === "Organization")
        owners.set(repo.owner.login, (owners.get(repo.owner.login) ?? 0) + 1);
    }
    if (list.length < 100) break;
  }
  return owners;
}

async function scanPrivateRepos(token, uid) {
  let found = await scanConnection(
    token,
    uid,
    PRIVATE_REPOS,
    {},
    (d) => d.viewer.repositories,
  );
  if (found.length) return found;

  // An organisation token sometimes sees nothing through viewer.repositories: ask the organisation itself.
  // The organisation comes from PROFILE_OWNER_<NAME> (e.g. PROFILE_OWNER_NIXS=nixs-entertainment), or from REST.
  const configured = ownerFor(token.name);
  let orgs = configured ? [configured] : [];
  if (!orgs.length) {
    try {
      const owners = await restOwners(token);
      console.log(
        `${token.name}: REST API lists private repositories of ${owners.size} organisation(s)`,
      );
      orgs = [...owners.keys()];
    } catch (error) {
      console.warn(`::warning::${token.name} (REST): ${error.message}`);
    }
  }
  for (const org of orgs) {
    try {
      found = found.concat(
        await scanConnection(
          token,
          uid,
          ORG_REPOS,
          { org },
          (d) => d.organization?.repositories,
        ),
      );
    } catch (error) {
      console.warn(
        `::warning::${token.name} (organisation ${configured ? org : "from REST"}): ${error.message}`,
      );
    }
  }
  return found;
}

async function scanConnection(token, uid, query, vars, pick) {
  const found = [];
  let after = null;
  for (let page = 0; page < 40; page++) {
    const conn = pick(
      await graphql(token.value, query, { uid, after, since: SINCE, ...vars }),
    );
    if (!conn) break;
    for (const repo of conn.nodes ?? []) {
      if (!repo) continue;
      const refs = [
        repo.defaultBranchRef,
        ...BRANCHES.map((_, i) => repo[`b${i}`]),
      ];
      found.push({
        id: repo.id,
        isPrivate: repo.isPrivate,
        languages: repo.languages,
        commits: Math.max(...refs.map((r) => r?.target?.all?.totalCount ?? 0)),
        commitsThisYear: Math.max(
          ...refs.map((r) => r?.target?.year?.totalCount ?? 0),
        ),
      });
    }
    if (!conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  return found;
}

/** Streaks from { date, count } days sorted ascending. No contributions *yet* today doesn't break the streak. */
export function streaks(days, today = new Date().toISOString().slice(0, 10)) {
  let longest = { days: 0, start: null, end: null };
  let run = { days: 0, start: null, end: null };
  for (const day of days) {
    if (day.count > 0) {
      run = run.days
        ? { ...run, days: run.days + 1, end: day.date }
        : { days: 1, start: day.date, end: day.date };
      if (run.days > longest.days) longest = { ...run };
    } else if (day.date !== today) {
      run = { days: 0, start: null, end: null };
    }
  }
  return { current: run, longest };
}

/** Group days into weeks starting on Sunday, like GitHub's own calendar. */
export function toWeeks(days) {
  const weeks = [];
  for (const day of days) {
    const weekday = new Date(`${day.date}T12:00:00Z`).getUTCDay();
    if (weekday === 0 || !weeks.length)
      weeks.push({ start: day.date, total: 0 });
    weeks.at(-1).total += day.count;
  }
  return weeks;
}

const CATEGORIES = [
  "commitContributionsByRepository",
  "pullRequestContributionsByRepository",
  "pullRequestReviewContributionsByRepository",
  "issueContributionsByRepository",
];

/** @param {{ name: string, value: string }[]} tokens */
export async function fetchGitHubData(login, tokens) {
  if (!tokens.length) throw new Error("No GitHub token available.");

  // Profile: the first token that works.
  let user = null;
  const working = [];
  for (const token of tokens) {
    try {
      const data = await graphql(token.value, PROFILE, { login });
      if (!data.user) throw new Error(`User ${login} not found`);
      user ??= data.user;
      working.push(token);
    } catch (error) {
      console.warn(`::warning::${token.name}: ${error.message}`);
    }
  }
  if (!user)
    throw new Error(
      tokens.length === 1
        ? `${tokens[0].name}: no access`
        : "None of the tokens worked.",
    );
  console.log(`Using ${working.map((t) => t.name).join(", ")}`);

  const now = new Date();
  const firstYear = new Date(user.createdAt).getUTCFullYear();
  // Per token: which private repositories with my contributions it can see (for the log, never output).
  const visibility = new Map(
    working.map((t) => [
      t.name,
      { privateRepos: new Set(), privateContributions: 0 },
    ]),
  );
  const totals = {
    contributionsThisYear: 0,
    contributions: 0,
    prs: 0,
    reviews: 0,
    issues: 0,
    commitsThisYear: 0,
    private: 0,
  };
  const repos = new Map(); // repository id → { isPrivate, languages, commits }
  const days = [];

  for (let year = firstYear; year <= now.getUTCFullYear(); year++) {
    const from = new Date(Date.UTC(year, 0, 1)).toISOString();
    const to =
      year === now.getUTCFullYear()
        ? now.toISOString()
        : new Date(Date.UTC(year, 11, 31, 23, 59, 59)).toISOString();

    // Ask every token; each one sees the private repositories of its own owner.
    const collections = [];
    for (const token of working) {
      try {
        const col = (await graphql(token.value, YEAR, { login, from, to })).user
          .contributionsCollection;
        collections.push(col);
        const stats = visibility.get(token.name);
        for (const category of CATEGORIES) {
          for (const { repository, contributions } of col[category] ?? []) {
            if (repository.isPrivate) {
              stats.privateRepos.add(repository.id);
              stats.privateContributions += contributions.totalCount;
            }
          }
        }
      } catch (error) {
        console.warn(`::warning::${token.name} (${year}): ${error.message}`);
      }
    }
    if (!collections.length)
      throw new Error(`Could not load the contributions for ${year}.`);

    // Totals and the calendar: take the token that sees the most (they only differ in what's visible).
    const best = collections.reduce((a, b) =>
      b.contributionCalendar.totalContributions >
      a.contributionCalendar.totalContributions
        ? b
        : a,
    );
    const yearTotal = best.contributionCalendar.totalContributions;
    totals.contributions += yearTotal;
    totals.prs += Math.max(
      ...collections.map((c) => c.totalPullRequestContributions),
    );
    totals.reviews += Math.max(
      ...collections.map((c) => c.totalPullRequestReviewContributions),
    );
    totals.issues += Math.max(
      ...collections.map((c) => c.totalIssueContributions),
    );
    if (year === now.getUTCFullYear()) {
      totals.contributionsThisYear = yearTotal;
      totals.commitsThisYear = Math.max(
        ...collections.map((c) => c.totalCommitContributions),
      );
    }
    for (const week of best.contributionCalendar.weeks) {
      for (const d of week.contributionDays)
        days.push({ date: d.date, count: d.contributionCount });
    }

    // Merge the per-repository lists of all tokens (the same repository can show up in more than one).
    const seen = new Map(); // `${category}:${id}` → { isPrivate, count }
    for (const col of collections) {
      for (const category of CATEGORIES) {
        for (const { repository, contributions } of col[category] ?? []) {
          seen.set(`${category}:${repository.id}`, {
            isPrivate: repository.isPrivate,
            count: contributions.totalCount,
          });
          if (category === CATEGORIES[0]) {
            const entry = repos.get(repository.id) ?? {
              isPrivate: repository.isPrivate,
              languages: repository.languages,
              commits: 0,
              commitsThisYear: 0,
              years: new Set(),
            };
            if (!entry.years.has(year)) {
              entry.years.add(year);
              entry.commits += contributions.totalCount;
              if (year === now.getUTCFullYear())
                entry.commitsThisYear = contributions.totalCount;
            }
            repos.set(repository.id, entry);
          }
        }
      }
    }

    // Private = everything that isn't in a public repository. Public repositories are visible to every token,
    // so this works even for private work no token can see in detail.
    const publicCount = [...seen.values()]
      .filter((r) => !r.isPrivate)
      .reduce((sum, r) => sum + r.count, 0);
    totals.private += Math.max(0, yearTotal - publicCount);
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  // Private repositories each token can read, with my commits on the default branch.
  let scannedCommits = 0;
  for (const token of working) {
    const stats = visibility.get(token.name);
    let scanned = [];
    try {
      scanned = await scanPrivateRepos(token, user.id);
    } catch (error) {
      console.warn(
        `::warning::${token.name} (private repositories): ${error.message}`,
      );
    }
    const mine = scanned.filter((r) => r.commits > 0);
    const commits = mine.reduce((sum, r) => sum + r.commits, 0);
    scannedCommits += commits;
    console.log(
      `${token.name}: contributions list shows ${stats.privateRepos.size} private repositories (${stats.privateContributions} contributions); ` +
        `can read ${scanned.length} private repositories, ${mine.length} with your commits (${commits} commits on the default or ${BRANCHES.join("/")} branch)`,
    );
    for (const repo of mine) {
      const entry = repos.get(repo.id);
      if (!entry)
        repos.set(repo.id, {
          isPrivate: true,
          languages: repo.languages,
          commits: repo.commits,
          commitsThisYear: repo.commitsThisYear,
          years: new Set(),
        });
      else {
        // Contribution counts vs. counted on the branches: the same commits, so take the larger.
        entry.commits = Math.max(entry.commits, repo.commits);
        entry.commitsThisYear = Math.max(
          entry.commitsThisYear,
          repo.commitsThisYear,
        );
      }
    }
  }
  const detailed = Math.max(
    0,
    ...[...visibility.values()].map((v) => v.privateContributions),
  );
  if (
    totals.private > 0 &&
    detailed < totals.private * 0.5 &&
    scannedCommits === 0
  ) {
    console.warn(
      `::warning::None of the tokens can read the private repositories behind ${totals.private} private contributions, ` +
        "so their languages are missing. For an organisation token: check that an organisation owner approved it " +
        "(organisation settings → Personal access tokens → Active tokens / Pending requests), that it has read access " +
        "to Contents, and try setting PROFILE_OWNER_<NAME> to the organisation's login.",
    );
  }

  // Languages, weighted by how many commits I made in each repository.
  const languageWeight = new Map();
  for (const repo of repos.values()) {
    const size = repo.languages?.totalSize || 1;
    for (const { size: langSize, node } of repo.languages?.edges ?? []) {
      const entry = languageWeight.get(node.name) ?? {
        name: node.name,
        color: node.color ?? "#9b59f0",
        weight: 0,
      };
      entry.weight += repo.commits * (langSize / size);
      languageWeight.set(node.name, entry);
    }
  }
  const totalWeight =
    [...languageWeight.values()].reduce((sum, l) => sum + l.weight, 0) || 1;
  const languages = [...languageWeight.values()]
    .sort((a, b) => b.weight - a.weight)
    .map((l) => ({
      name: l.name,
      color: l.color,
      share: l.weight / totalWeight,
    }));

  const { current, longest } = streaks(days);
  const repoList = [...repos.values()];
  // Commits this year: public ones from the contributions, private ones counted on the branches.
  totals.commitsThisYear = Math.max(
    totals.commitsThisYear,
    repoList.reduce((sum, r) => sum + (r.commitsThisYear ?? 0), 0),
  );

  return {
    login: user.login,
    name: user.name || user.login,
    year: now.getUTCFullYear(),
    commitsThisYear: totals.commitsThisYear,
    contributionsThisYear: totals.contributionsThisYear,
    prs: totals.prs,
    reviews: totals.reviews,
    issues: totals.issues,
    contributionsTotal: totals.contributions,
    contributionsLastYear: days
      .slice(-365)
      .reduce((sum, d) => sum + d.count, 0),
    privateContributions: totals.private,
    privateShare: totals.contributions
      ? Math.min(1, totals.private / totals.contributions)
      : 0,
    repoCount: repoList.length,
    privateRepoCount: repoList.filter((r) => r.isPrivate).length,
    currentStreak: current,
    longestStreak: longest,
    languages,
    weeks: toWeeks(days.slice(-371)).slice(-53),
  };
}
