// Finds the GitHub tokens to use. Only fine-grained personal access tokens are intended here.
//
// Every variable whose name starts with PROFILE_TOKEN_ is used, e.g.
//   PROFILE_TOKEN_PERSONAL  → resource owner: you             (your own repositories)
//   PROFILE_TOKEN_NIXS      → resource owner: the organisation (its repositories)
// A fine-grained token only covers one owner, so add one per user/organisation you contribute to.
// Each token needs read access to Metadata and Contents (Pull requests and Issues optional) for "All repositories".
//
// Optional: PROFILE_OWNER_<NAME> = the login of the token's organisation (e.g. PROFILE_OWNER_NIXS=nixs-entertainment),
// as a repository variable or secret, or in .env.local. Only needed when the organisation can't be detected.
//
// Sources, in order:
//   1. PROFILE_SECRETS: JSON with all repository secrets (the workflow passes ${{ toJSON(secrets) }}),
//      so a new PROFILE_TOKEN_* secret is picked up without editing the workflow;
//   2. environment variables named PROFILE_TOKEN_* (locally: .env.local);
//   3. GITHUB_TOKEN as a last resort (public data only).

const PREFIX = "PROFILE_TOKEN_";

/** A setting from env, PROFILE_VARS (repository variables) or PROFILE_SECRETS, in that order. */
export function setting(key, env = process.env) {
  if (env[key]) return env[key];
  for (const source of [env.PROFILE_VARS, env.PROFILE_SECRETS]) {
    try {
      const value = source && JSON.parse(source)[key];
      if (value) return value;
    } catch {}
  }
  return null;
}

/** Organisation login configured for a token (PROFILE_OWNER_<NAME>). */
export function ownerFor(tokenName, env = process.env) {
  return setting(`PROFILE_OWNER_${tokenName.replace(PREFIX, "")}`, env);
}

export function findTokens(env = process.env) {
  const found = new Map(); // name → value

  if (env.PROFILE_SECRETS) {
    try {
      for (const [name, value] of Object.entries(
        JSON.parse(env.PROFILE_SECRETS),
      )) {
        if (name.startsWith(PREFIX) && value) found.set(name, value);
      }
    } catch {
      console.warn(
        "::warning::PROFILE_SECRETS is not valid JSON; ignoring it.",
      );
    }
  }
  for (const [name, value] of Object.entries(env)) {
    if (name.startsWith(PREFIX) && value && !found.has(name))
      found.set(name, value);
  }

  const tokens = [...found]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => ({ name, value }));
  if (!tokens.length && env.GITHUB_TOKEN)
    tokens.push({ name: "GITHUB_TOKEN", value: env.GITHUB_TOKEN });
  return tokens;
}
