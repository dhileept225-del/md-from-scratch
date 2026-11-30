# Manim scenes for MD from Scratch

Manim Community 0.22.1 (pip `manim`; needs libpango1.0-dev, libcairo2-dev, LaTeX, ffmpeg).
`from theme import *` gives the site background, colours (INK, MUTED, CYAN, AMBER, CORAL, GREEN, VIOLET) and the Inter font.

- Preview: `manim -ql scene.py Name`  ·  still: `manim -s -qh scene.py Name`  ·  final: `manim -qh --fps 30 scene.py Name`
- Square lesson-video size: call `square()` at the top of the scene file.
- Copy finished files to mdfs/public/videos (mp4) or mdfs/public/img (png).
- GIF: render mp4 (`manim -qm scene.py Name`), then `./gif.sh in.mp4 out.gif 600 15` (palette-optimised, ~10x smaller than manim --format gif). Keep under ~1 MB.
- Current rule (Nov 2026): ML section uses Manim for still pictures and GIFs only; videos come later.
