#!/usr/bin/env node
/**
 * Finds Adam's deployed GitHub projects and writes them to
 * src/data/projects.auto.json, which the site merges with the
 * hand-written projects in src/data/projects.json.
 *
 * Sources, all optional except GitHub:
 *   GITHUB_TOKEN        GitHub API (the Actions token is enough for public repos)
 *   NETLIFY_AUTH_TOKEN  Netlify API: maps every Netlify site to its GitHub repo
 *
 * A repo can shape its own card with a `portfolio.json` (or `.portfolio.json`)
 * file at its root. Every field is optional:
 *   { "title", "category", "description", "tags", "year", "live", "color",
 *     "accentColor", "coverImage", "images", "story", "whyBuilt",
 *     "collaborators", "hidden" }
 *
 * Usage: node scripts/sync-projects.mjs [--only repoA,repoB] [--dry]
 */
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONFIG = JSON.parse(await readFile(path.join(ROOT, "portfolio.config.json"), "utf8"));
const OUT_FILE = path.join(ROOT, "src/data/projects.auto.json");
const CURATED_FILE = path.join(ROOT, "src/data/projects.json");
const PENDING_FILE = path.join(ROOT, ".sync/pending-shots.json");
const SHOTS_DIR = "projects/auto"; // under public/

const args = process.argv.slice(2);
const ONLY = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;
const DRY = args.includes("--dry");

const GH = "https://api.github.com";
const ghHeaders = {
  Accept: "application/vnd.github+json",
  "User-Agent": "portfolio-sync",
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

async function gh(url, { raw = false, optional = false } = {}) {
  const res = await fetch(url.startsWith("http") ? url : GH + url, {
    headers: raw ? { ...ghHeaders, Accept: "application/vnd.github.raw" } : ghHeaders,
  });
  if (optional && res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status} on ${url}: ${(await res.text()).slice(0, 200)}`);
  return raw ? res.text() : res.json();
}

async function listRepos() {
  if (ONLY) return Promise.all(ONLY.map((n) => gh(`/repos/${CONFIG.owner}/${n}`)));
  const repos = [];
  for (let page = 1; page < 20; page++) {
    const batch = await gh(`/users/${CONFIG.owner}/repos?per_page=100&page=${page}&sort=pushed`);
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

/** Netlify sites keyed by "owner/repo" (lowercase). Empty without a token. */
async function netlifySites() {
  const token = process.env.NETLIFY_AUTH_TOKEN;
  if (!token) {
    console.log("· No NETLIFY_AUTH_TOKEN: using repo Website fields, config and README links for live URLs.");
    return new Map();
  }
  const map = new Map();
  for (let page = 1; page < 20; page++) {
    const res = await fetch(`https://api.netlify.com/api/v1/sites?filter=all&per_page=100&page=${page}`, {
      headers: { Authorization: `Bearer ${token}`, "User-Agent": "portfolio-sync" },
    });
    if (!res.ok) {
      // A wrong or expired token must not stop the sync: fall back to the other sources.
      console.warn(`! Netlify API answered ${res.status}; is the secret a Netlify personal access token? Continuing without it.`);
      return map;
    }
    const sites = await res.json();
    for (const s of sites) {
      const repoUrl = s.build_settings?.repo_url ?? "";
      const m = repoUrl.match(/github\.com[/:]([^/]+\/[^/.]+)/i);
      if (!m) continue;
      const key = m[1].toLowerCase();
      const prev = map.get(key);
      const at = s.published_deploy?.published_at ?? s.updated_at ?? "";
      if (!prev || at > prev.at) {
        map.set(key, {
          url: (s.custom_domain ? `https://${s.custom_domain}` : s.ssl_url || s.url)?.replace(/\/$/, ""),
          screenshot: s.screenshot_url || null,
          at,
        });
      }
    }
    if (sites.length < 100) break;
  }
  console.log(`· Netlify: ${map.size} sites linked to GitHub repos.`);
  return map;
}

/* ── Text helpers ─────────────────────────────────────────── */

const SKIP_HEADINGS = /^(run|install|setup|getting started|development|scripts|usage|license|contributing|deploy|publishing|build|env|environment|tech|stack|credits|todo|brand files|demo)/i;

function readmeParagraphs(md) {
  if (!md) return [];
  const out = [];
  let skipping = false;
  const blocks = md
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/```[\s\S]*?```/g, "")
    .split(/\n\s*\n/);
  for (const block of blocks) {
    const b = block.trim();
    const heading = b.match(/^#{1,6}\s+(.*)/);
    if (heading) {
      skipping = SKIP_HEADINGS.test(heading[1].trim());
      continue;
    }
    if (skipping || /^[-*|>!<\d]/.test(b) || b.startsWith("[![")) continue;
    const text = b
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text.length >= 60) out.push(text);
    if (out.length === 3) break;
  }
  return out;
}

const titleCase = (name) =>
  name
    .replace(/[-_]+/g, " ")
    .replace(/\b(website|web|app|front ?end|backend)\b$/i, "")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const slugify = (s) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");

const PALETTE = [
  ["#0B0F24", "#7C8CFF"],
  ["#120B24", "#B18CFF"],
  ["#071A1F", "#4FD1C5"],
  ["#1F0B16", "#FF6FA8"],
  ["#0D1F0D", "#C8FF2E"],
  ["#1F170B", "#FFC14D"],
  ["#0B1A24", "#5CC8FF"],
];
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const LANG_LABEL = { TypeScript: "TypeScript", JavaScript: "JavaScript", PHP: "PHP", Python: "Python", Dart: "Flutter", Kotlin: "Kotlin", Swift: "Swift" };
const DEP_LABEL = [
  ["next", "Next.js"], ["react-native", "React Native"], ["expo", "Expo"], ["react", "React"],
  ["vue", "Vue"], ["nuxt", "Nuxt"], ["svelte", "Svelte"], ["astro", "Astro"], ["tailwindcss", "Tailwind CSS"],
  ["gsap", "GSAP"], ["motion", "Motion"], ["framer-motion", "Framer Motion"], ["three", "Three.js"],
  ["@supabase/supabase-js", "Supabase"], ["firebase", "Firebase"], ["express", "Express"], ["electron", "Electron"],
];

function categoryFor(tags, hasBackend) {
  const t = new Set(tags);
  if (t.has("React Native") || t.has("Expo") || t.has("Flutter")) return "Mobile / " + (t.has("Expo") ? "Expo" : [...t][0]);
  if (t.has("Laravel")) return "Full Stack / Laravel";
  const fw = ["Next.js", "React", "Vue", "Nuxt", "Svelte", "Astro"].find((x) => t.has(x));
  if (hasBackend) return `Full Stack / ${fw ?? tags[0] ?? "Web"}`;
  return `Front End / ${fw ?? tags[0] ?? "Web"}`;
}

const exists = (p) => access(p).then(() => true, () => false);

/* ── Main ─────────────────────────────────────────────────── */

const curated = JSON.parse(await readFile(CURATED_FILE, "utf8"));
const curatedRepos = new Set(curated.map((p) => p.repo?.toLowerCase()).filter(Boolean));
const curatedHosts = new Set(curated.map((p) => p.live && new URL(p.live).host).filter(Boolean));
const previous = await readFile(OUT_FILE, "utf8").then(JSON.parse, () => []);
const prevByRepo = new Map(previous.map((p) => [p.repo.toLowerCase(), p]));

const [repos, sites] = await Promise.all([listRepos(), netlifySites()]);
const exclude = new Set(CONFIG.exclude.map((s) => s.toLowerCase()));
const configSites = Object.fromEntries(Object.entries(CONFIG.sites ?? {}).map(([k, v]) => [k.toLowerCase(), v]));

const projects = [];
const pendingShots = [];

for (const r of repos) {
  const key = r.full_name.toLowerCase();
  const topics = r.topics ?? [];
  if (r.private || r.fork || r.archived) continue;
  if (exclude.has(r.name.toLowerCase())) continue;
  if (topics.some((t) => CONFIG.excludeTopics.includes(t))) continue;
  if (curatedRepos.has(key)) continue; // a hand-written card already covers it

  const override =
    (await gh(`/repos/${r.full_name}/contents/portfolio.json`, { raw: true, optional: true })) ??
    (await gh(`/repos/${r.full_name}/contents/.portfolio.json`, { raw: true, optional: true }));
  const o = override ? JSON.parse(override) : {};
  if (o.hidden) continue;

  const readme = await gh(`/repos/${r.full_name}/readme`, { raw: true, optional: true });
  const readmeLive = readme?.match(/https:\/\/[a-z0-9-]+\.netlify\.app\b/i)?.[0];
  const site = sites.get(key);
  const live = (o.live ?? site?.url ?? r.homepage ?? configSites[r.name.toLowerCase()] ?? readmeLive ?? "").replace(/\/$/, "") || undefined;

  const wanted = topics.includes(CONFIG.includeTopic) || Boolean(o.title) || Boolean(live);
  if (!wanted) continue;
  if (live && curatedHosts.has(new URL(live).host)) continue;

  // Tech tags: package.json deps, then languages, then topics.
  const pkgRaw = await gh(`/repos/${r.full_name}/contents/package.json`, { raw: true, optional: true });
  const composer = await gh(`/repos/${r.full_name}/contents/composer.json`, { raw: true, optional: true });
  const deps = pkgRaw ? (() => { try { const p = JSON.parse(pkgRaw); return { ...p.dependencies, ...p.devDependencies }; } catch { return {}; } })() : {};
  const langs = Object.keys((await gh(`/repos/${r.full_name}/languages`)) ?? {});
  const tags = [];
  if (composer?.includes("laravel/framework")) tags.push("Laravel");
  for (const [dep, label] of DEP_LABEL) if (deps[dep] && !tags.includes(label)) tags.push(label);
  for (const l of langs.slice(0, 3)) { const label = LANG_LABEL[l] ?? l; if (!tags.includes(label) && !["CSS", "HTML", "SCSS"].includes(l)) tags.push(label); }
  if (live?.includes("netlify.app") || site) tags.push("Netlify");
  for (const t of topics) if (t !== CONFIG.includeTopic && !tags.some((x) => x.toLowerCase() === t)) tags.push(t);
  const hasBackend = Boolean(deps.express || deps["@supabase/supabase-js"] || deps.firebase || composer);

  const slug = slugify(o.slug ?? r.name);
  const title = o.title ?? titleCase(r.name);
  const description = o.description ?? r.description ?? `${title}, built and deployed by Adam Elmekadem.`;
  const paragraphs = readmeParagraphs(readme);
  const [color, accentColor] = PALETTE[hash(r.name) % PALETTE.length];

  // Images: the repo's own list, else our screenshots of the live site.
  const prev = prevByRepo.get(key);
  const shotDir = `/${SHOTS_DIR}/${slug}`;
  const shotsOnDisk = await exists(path.join(ROOT, "public", shotDir, "cover.jpg"));
  let images = o.images;
  let coverImage = o.coverImage ?? o.images?.[0];
  if (!images && live) {
    const stale = !shotsOnDisk || !prev || prev.pushedAt !== r.pushed_at;
    if (stale) pendingShots.push({ slug, url: live, dir: shotDir });
    if (shotsOnDisk && prev?.images?.length) {
      images = prev.images;
      coverImage = prev.coverImage;
    } else {
      // Until screenshots are taken, fall back to Netlify's own or GitHub's card.
      coverImage = site?.screenshot ?? `https://opengraph.githubassets.com/1/${r.full_name}`;
      images = [coverImage];
    }
  }
  images ??= [`https://opengraph.githubassets.com/1/${r.full_name}`];
  coverImage ??= images[0];

  projects.push({
    id: "",
    slug,
    title,
    category: o.category ?? categoryFor(tags, hasBackend),
    year: String(o.year ?? new Date(r.created_at).getFullYear()),
    description,
    tags: (o.tags ?? tags).slice(0, 8),
    color: o.color ?? color,
    accentColor: o.accentColor ?? accentColor,
    ...(live ? { live } : {}),
    github: r.html_url,
    repo: r.full_name,
    source: "auto",
    pushedAt: r.pushed_at,
    coverImage,
    images,
    story: o.story ?? (paragraphs.length ? { headline: description, paragraphs } : null),
    whyBuilt: o.whyBuilt ?? null,
    collaborators: o.collaborators ?? [{ name: "Adam Elmekadem", role: "Design & Development" }],
  });
  console.log(`+ ${r.full_name}${live ? ` → ${live}` : ""}`);
}

projects.sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));

if (DRY) {
  console.log(JSON.stringify({ projects, pendingShots }, null, 2));
} else {
  await writeFile(OUT_FILE, JSON.stringify(projects, null, 2) + "\n");
  await mkdir(path.dirname(PENDING_FILE), { recursive: true });
  await writeFile(PENDING_FILE, JSON.stringify(pendingShots, null, 2));
  console.log(`✓ ${projects.length} auto projects, ${pendingShots.length} need screenshots.`);
  if (process.env.GITHUB_OUTPUT) {
    await writeFile(process.env.GITHUB_OUTPUT, `shots=${pendingShots.length > 0}\n`, { flag: "a" });
  }
}
