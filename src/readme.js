// Builds README.md from the website content. Images are relative paths, so GitHub serves them from this repository.
const badge = ({ label, logo, color, url }) => {
  const text = encodeURIComponent(
    label.replaceAll("-", "--").replaceAll("_", "__"),
  );
  const img = `<img src="https://img.shields.io/badge/${text}-${color}?style=for-the-badge${logo ? `&logo=${logo}` : ""}&logoColor=white" alt="${label}">`;
  return url ? `<a href="${url}">${img}</a>` : img;
};

/** Age on today's date in the Netherlands, from "YYYY-MM-DD". */
function ageOn(birthDate, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
  }).format(now);
  const [y, m, d] = today.split("-").map(Number);
  const [by, bm, bd] = birthDate.split("-").map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

const STATUS = {
  open: "open source",
  closed: "closed source",
  nda: "under NDA",
};

function project(p) {
  const name = p.url ? `[**${p.name}**](${p.url})` : `**${p.name}**`;
  const tags = p.tags.length
    ? ` <sub>${p.tags.map((t) => `\`${t}\``).join(" ")}</sub>`
    : "";
  return `- ${name} · <sub>${STATUS[p.status] ?? p.status}</sub><br>${p.description}${tags}`;
}

export function readme({ site, season, versions }) {
  // {age} in the website texts → current age (the README is regenerated daily, so it stays up to date).
  const age = site.person.birthDate
    ? String(ageOn(site.person.birthDate))
    : null;
  const fill = (text) =>
    age
      ? text.replaceAll("{age}", age)
      : text.replaceAll("{age}-year-old ", "");
  const v = (file) => `assets/generated/${file}?v=${versions[file]}`;
  const host = new URL(site.person.url).host;
  const links = [
    { label: host, color: "6c35d6", url: site.person.url },
    site.person.linkedin && {
      label: "LinkedIn",
      logo: "linkedin",
      color: "2a1450",
      url: site.person.linkedin,
    },
    // site.person.discord && {
    //   label: `Discord · ${site.person.discord}`,
    //   logo: "discord",
    //   color: "2a1450",
    //   url: null,
    // },
  ].filter(Boolean);

  return `<!-- This file is generated. Edit the content on the website (stijndev.github.io), not here. -->

<a href="${site.person.url}"><img src="${v("header.svg")}" width="100%" alt="${site.header.hey} ${site.header.build} ${site.header.words.join(", ")}."></a>

<p>
${links.map(badge).join("\n")}
</p>

${site.intro.map(fill).join("\n\n")}

**Lately I'm**

${site.now.map((item) => `- ${fill(item)}`).join("\n")}

<img src="${v("tools.svg")}" width="100%" alt="Tools and tech I've worked with: ${site.tools.join(", ")}">

### Things I've built

${site.projects.map(project).join("\n")}

<sub>[All ${site.projectsTotal} projects on ${host} →](${site.projectsUrl})</sub>

### GitHub, in numbers

<img src="${v("stats.svg")}" width="100%" alt="GitHub stats">

<img src="${v("skyline.svg")}" width="100%" alt="My contributions of the last year as a city skyline: one building per week">

<sub>Almost all of my work happens in private repositories, so those are counted too where possible, but without names. Everything above is redrawn daily by a GitHub Action.</sub>

---

<sub>Want to say hi? I'm <b>${site.person.discord}</b> on Discord. ${site.discordNote}</sub>
`;
}
