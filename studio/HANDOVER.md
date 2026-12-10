# Handover: how to continue MD from Scratch in a new chat

Paste this to start a new chat:

> Continue my MD from Scratch website. Clone github.com/dhileept225-del/md-from-scratch and read `studio/HANDOVER.md` and `studio/NOTES.md` first, then follow them.
> (Attach the ML plan PDF if working on the ML section.)

## Workflow (keep it)
- App: `mdfs/` (Vite + vanilla JS). Vercel deploys `main` automatically: https://md-from-scratch.vercel.app
- Every change: `git pull --rebase` → `npm run build` (in mdfs) → test with Playwright on a local server
  (`python3 studio/cleanserve.py mdfs/dist 4174`, then open http://localhost:4174/...), desktop 1280 px and phone 390 px,
  check no page errors and `scrollWidth` = viewport → commit (with the attribution lines) → push to main → add one line to `studio/NOTES.md`.
- New pages need a share image: `python3 mdfs/scripts/make-og.py` after a build, then build again.
- User preferences: lean, short answers; ask instead of assuming; small steps; he works from a phone and drives with "next".
- Privacy: never put his real research data, unpublished results or cluster paths on the site. Generic examples only
  (electrolyte example = generic LiTFSI in carbonate, never his own salts).

## Site sections and status (1 Dec 2026)
- **Lessons** (`mdfs/src/lessons/`, list in `mdfs/src/data/chapters.js`): chapters with a 60-s video each. Lesson 4.4 also has a
  second video at the bottom (`moreVideos` field): "SHAKE for 2 fs, HMR for 4 fs".
- **LAMMPS** (`mdfs/src/research/`): complete, 74 pages.
- **ML potentials from scratch** (`mdfs/src/ml/`, list in `index.js`, pages registered in `pages.js`; `ready: true` publishes a page).
  Done: M0.1 cost-ladder, M0.2 history, M0.3 invariances, M1.1 least-squares, M1.2 overfitting, M1.3 neuron, M1.4 backprop.
  **Next: M1.5 "Forces are the slope of the energy"** (plan row: F = −dE/dr of the trained network by the chain rule;
  check by finite difference; energy curve with its slope; PyTorch autograd). The full 42-page plan is the user's PDF (not in this public repo): ask him to attach it.
- **LinkedIn posts** written for lessons 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7. Next: 2.8 (Lab: packing and equilibrating a liquid). Dhileep wants plain explanations and analogies, not jargon. Style: hook line, "Lesson X.Y
  of MD from Scratch", short explanation, emoji bullets, link to the lesson page, "Next: …", hashtags.

## ML page format (follow exactly)
Module `{id, minutes, summary, learn[], simHint, idea, hand, algorithm, maths(), code:{note, src}, quiz[4], mount(root) -> cleanup}`;
any of hand/algorithm/maths/code may be omitted (tabs hide; one tab shows as a heading); optional `footnote` (small print at the bottom).
- Every number on a page is checked by hand in the Hand calculation tab, and the page's own code reproduces it (button `[data-k=hand]` → `.ml-hand-out`).
- Code tab scripts are actually run; their output is quoted in `code.note`. Scripts behind each page are in `studio/ml-checks/`.
- Dates/facts are checked against sources (arXiv/DOI) with web search; arXiv API and Crossref are blocked from the sandbox.
- Words: plain; the user disliked jargon such as "rung".

## Pictures and GIFs (Manim) — ML section: stills and GIFs only for now, videos later
- `pip install --break-system-packages manim` (needs `apt-get install libpango1.0-dev libcairo2-dev pkg-config`, LaTeX, ffmpeg).
- Theme and helpers: `mdfs/figs/theme.py` (site colours + Inter font), `mdfs/figs/gif.sh` (mp4 → small palette GIF; Manim's own GIF is ~10× bigger).
- Render: `manim -qm --fps 30 scene.py Name` → `./gif.sh <mp4> out.gif 720 15` → `mdfs/public/img/ml/<name>.gif`; keep < 1 MB.
  Insert with `<figure class="ml-fig"><img …><figcaption>…</figcaption></figure>`. Check frames before using (axis labels!).
- Sources: `mdfs/figs/m11_squares.py`, `mdfs/figs/m12_overfit.py`.

## Lesson videos (1080×1080, 60 s = 10 shots × 6 s, with music and sound)
- Engine in `studio/video/`: `npm install` there (three, esbuild, @fontsource). Each video = `src/<x>_main.js` + `build_<x>.mjs`.
- To make a new one, copy the closest existing `src/*_main.js` (e.g. `hm_main.js`, `sk_main.js`) and replace `drawShot`/`shotText`/sfx;
  copy a `build_*.mjs` and change the file names. `node build_<x>.mjs` → `<x>.html`.
- Check frames: `python3 tools/frames.py <html> <dir> t1,t2,…` (needs Chrome at /usr/bin/google-chrome; Playwright otherwise).
- Render: `python3 tools/render.py <html> <outdir>` → per-shot mp4 + audio.wav; concat with `-c copy`, mux audio, poster frame.
- Put the mp4 + jpg in `mdfs/public/videos/`; reference from the lesson's `video` (or `moreVideos`) field.
- Style: navy/cyan/coral/amber, ≤ 8 words per caption, end card "Follow for more / Thummuru Dhileep / Okayama University".
- Every number in a video comes from a real calculation (e.g. `studio/ml-checks/hmr/sim.py` for the HMR video).
- Labs can have a video too (`video` field in the lab file; shown beside the intro). First one: 2.7 lab-building (`src/lb_main.js`, numbers in `studio/ml-checks/video-lab-building/`).
- `studio/video/parts/` holds the shared pieces older videos were assembled from (were in /tmp).

## Environment notes
- Python ML stack used for checks: torch, mace-torch, pyscf, tblite, ase (pip). LAMMPS builds were in the old workspace only;
  rebuild from source if a LAMMPS page needs new numbers.
- Network: package registries and GitHub work; most other sites are blocked from the shell (use web search/fetch tools).
