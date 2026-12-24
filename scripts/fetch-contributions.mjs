// Fetches the last year of contributions for the profile owner and writes
// data/contributions.json for shelf.mjs. Runs daily in GitHub Actions.
// Env: GITHUB_TOKEN (the Actions token is enough), GH_LOGIN (profile owner).
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const login = process.env.GH_LOGIN || "Bambang-Saputra";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is not set");

const query = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-shelf" },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));

const LEVEL = { FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
// Only days with something on them, and no timestamp: the file changes when
// the shelf does, so quiet days make no commit.
const days = json.data.user.contributionsCollection.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays)
  .filter((d) => d.contributionCount > 0)
  .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] }));

const file = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "contributions.json");
writeFileSync(file, JSON.stringify({ login, days }, null, 1) + "\n");
console.log(`${login}: ${days.length} active days`);
