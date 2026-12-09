import curatedJson from "@/data/projects.json";
import autoJson from "@/data/projects.auto.json";

export interface Collaborator {
  name: string;
  role: string;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  category: string;
  year: string;
  description: string;
  tags: string[];
  color: string;
  accentColor: string;
  live?: string;
  /** Public source code, shown as a "Code" link */
  github?: string;
  /** "owner/name" of the GitHub repo, used by the sync to avoid duplicates */
  repo?: string;
  /** "auto" when scripts/sync-projects.mjs wrote the card */
  source?: "auto" | "curated";
  images: string[];
  coverImage: string;
  story: {
    headline: string;
    paragraphs: string[];
  };
  whyBuilt?: {
    headline: string;
    paragraphs: string[];
  } | null;
  collaborators: Collaborator[];
}

type RawProject = Omit<Project, "story" | "source"> & {
  story?: Project["story"] | null;
  source?: string;
};

/**
 * Hand-written cards (src/data/projects.json) come first, in file order.
 * Cards found on GitHub/Netlify (src/data/projects.auto.json, written by
 * the "Sync projects" workflow) follow, newest push first.
 */
const curated = (curatedJson as RawProject[]).map((p) => ({ ...p, source: "curated" as const }));
const covered = new Set(curated.flatMap((p) => [p.slug, p.repo?.toLowerCase()]).filter(Boolean));
const auto = (autoJson as RawProject[])
  .filter((p) => !covered.has(p.slug) && !covered.has(p.repo?.toLowerCase()))
  .map((p) => ({ ...p, source: "auto" as const }));

export const projects: Project[] = [...curated, ...auto].map((p, i) => ({
  ...p,
  id: String(i + 1).padStart(2, "0"),
  story:
    p.story && p.story.paragraphs.length
      ? p.story
      : { headline: p.description, paragraphs: [p.description] },
  github: p.github ?? (p.repo ? `https://github.com/${p.repo}` : undefined),
}));

const years = projects.map((p) => Number(p.year)).filter(Number.isFinite);
/** First and latest project year, for section labels */
export const projectYears = { from: Math.min(...years), to: Math.max(...years) };
