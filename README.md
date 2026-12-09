# Adam Elmekadem — Portfolio

Next.js 16 (static export), Tailwind CSS 4, GSAP, Framer Motion, Three.js, Supabase (guestbook). Hosted on Netlify: every push to `main` rebuilds the site.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static site in out/
```

`.env.local` needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## How projects get on the site

The Work list and the `/work/<slug>` case studies come from two files, merged in `src/lib/projects-data.ts`:

| File | Who writes it | Shown |
| --- | --- | --- |
| `src/data/projects.json` | You (hand-written case studies) | First, in file order |
| `src/data/projects.auto.json` | The **Sync projects** workflow | After, newest push first |

### Automatic: push to GitHub, deploy on Netlify, done

`.github/workflows/sync-projects.yml` runs every hour (and on demand from the Actions tab). It runs `scripts/sync-projects.mjs`, which:

1. Lists every public, non-fork, non-archived repo of `Adam-Elmekadem`.
2. Finds each repo's live site, in this order: the Netlify API (when the `NETLIFY_AUTH_TOKEN` secret is set), the repo's **Website** field, the `sites` map in `portfolio.config.json`, then the first `https://*.netlify.app` link in its README.
3. Keeps the repos that have a live site or the `portfolio` topic. It skips repos listed in `exclude`, repos with the `no-portfolio` topic, and repos a hand-written card already covers (same `repo`, slug or live host).
4. Builds the card from GitHub: title from the repo name, description, year, tech tags from `package.json` / `composer.json` / languages / topics, and the story from the README's first paragraphs.
5. Screenshots new or updated live sites with Playwright into `public/projects/auto/<slug>/` (`scripts/screenshot-projects.mjs`).
6. Commits the changes, which makes Netlify rebuild the portfolio.

So a new project shows up within the hour once it is public on GitHub and deployed on Netlify.

### One-time setup for full Netlify discovery

Without a token the sync still works through the Website field, the config map and README links. With one, it maps every Netlify site to its repo by itself:

1. Create a token at <https://app.netlify.com/user/applications#personal-access-tokens>.
2. Add it as the `NETLIFY_AUTH_TOKEN` secret at <https://github.com/Adam-Elmekadem/AE-Portfolio/settings/secrets/actions/new>.

### Optional: shape a card from the project's own repo

Add `portfolio.json` at the root of any project repo. Every field is optional and wins over what the sync guessed:

```json
{
  "title": "Kout Rebelle",
  "category": "Front End / Next.js",
  "description": "One sentence for the Work list.",
  "tags": ["Next.js", "Tailwind CSS"],
  "accentColor": "#B18CFF",
  "coverImage": "https://…/cover.jpg",
  "images": ["https://…/1.jpg", "https://…/2.jpg"],
  "story": { "headline": "…", "paragraphs": ["…"] },
  "whyBuilt": { "headline": "…", "paragraphs": ["…"] },
  "hidden": false
}
```

Use `"hidden": true` or the `no-portfolio` topic to keep a repo off the site.

### Promote a project to a hand-written case study

Copy its entry from `projects.auto.json` into `projects.json`, keep the `repo` field, and edit freely. The sync then leaves it alone.

### Run the sync locally

```bash
GITHUB_TOKEN=$(gh auth token) node scripts/sync-projects.mjs --dry            # print, write nothing
GITHUB_TOKEN=$(gh auth token) node scripts/sync-projects.mjs --only kout-rebelle
```
