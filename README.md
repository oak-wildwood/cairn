# Cairn

Internal README for the Cairn codebase: a browser-only radial map for Internal
Family Systems (IFS) parts work, with Self fixed at the centre and parts placed
around it in role-based sectors. The repository is private and proprietary; this
file is for whoever works on it, not for users.

## Where it runs

| | |
| --- | --- |
| Production | <https://unblended.app> and <https://ifspartsmap.com> |
| Hosting | Vercel, project `cairn` in the `oak-coopers-projects` team |
| Production deploys | Every push to `main`, via Vercel's GitHub integration |
| Previews | Every pull request branch gets its own Vercel preview URL |

Both domains were bought through Vercel and use Vercel's nameservers, so DNS needs
no manual records. One domain should be primary and the other a 308 redirect to it:
saved maps live in the browser's `localStorage`, which is per origin, so two
domains serving the app separately would give each person two unrelated maps.

`*.vercel.app` URLs, production included, sit behind Vercel Authentication. Only
the custom domains are public.

## Getting started

Requires Node 18+.

```sh
npm install
npm start
```

This opens a local dev server (Vite prints the URL, typically
`http://localhost:5173`).

| Command | What it does |
| --- | --- |
| `npm start` / `npm run dev` | Local dev server with hot reload |
| `npm run build` | Production build, output to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run check` | Type-check the whole project (`svelte-check`) |
| `npm test` | Run the unit tests (`vitest`) |
| `npm run test:mutation` | Mutation-test the unit suite (StrykerJS); report in `reports/mutation/` |

`npm run check` (0 errors, 0 warnings), `npm test` and `npm run build` must all pass
before merge; `ci.yml` enforces them on every pull request. Vercel builds but runs
none of these checks.

## Stack

- **Svelte 5** (runes) for UI and state, in **TypeScript**
- **Vite** for the dev server and build
- **D3** (`d3-shape`, `d3-scale` only) as a geometry library. No `d3-selection` or
  DOM binding; Svelte owns the DOM entirely
- No component library and no CSS framework: the diagram's look (SVG filters,
  gradients, hand-tuned curves) is a settled design in `src/lib/theme.ts`

## Data & privacy

Everything runs client-side and there is no backend. Maps are stored in the
browser's `localStorage` only, and the app makes no network calls. That is a hard
rule, not a current limitation. Example data in the repo (part names like "The
Fixer" or "The Kid") is generic placeholder content, never anyone's real
information.

## Where to read next

- [`PLAN.md`](./PLAN.md): the specification, data model, layout maths and milestones
- [`AGENTS.md`](./AGENTS.md): hard rules, invariants and testing rules for anyone
  (human or agent) changing the code
- [`tools/README.md`](./tools/README.md): how the logo sizes are regenerated

## License

Proprietary. Copyright (c) 2026 Oak Wildwood, all rights reserved — see [`LICENSE`](./LICENSE).
