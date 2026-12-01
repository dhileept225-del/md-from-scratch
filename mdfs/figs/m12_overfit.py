# M1.2 figure: degree 1 -> 8 polynomial fits to 9 noisy argon energies; train vs test RMS error.
from manim import *
from theme import *
import numpy as np, json
D = json.load(open(__file__.replace('m12_overfit.py', 'm12_data.json')))
RTR, YTR, RTE, YTE = (np.array(D[k]) for k in ('rtr', 'ytr', 'rte', 'yte'))
FITS = {d: np.polyfit(RTR - 3.9, YTR, d) for d in range(1, 9)}
ERR = {d: (np.sqrt(np.mean((np.polyval(FITS[d], RTR - 3.9) - YTR) ** 2)), np.sqrt(np.mean((np.polyval(FITS[d], RTE - 3.9) - YTE) ** 2))) for d in FITS}

class Overfit(Scene):
    def construct(self):
        L = Axes(x_range=[0, 1.0, 0.1], y_range=[0, 7, 1], x_length=6.0, y_length=4.6, tips=False, axis_config={'color': MUTED}).shift(LEFT * 3.3 + DOWN * 0.4)
        P = lambda r, e: L.c2p(r - 3.4, e + 12)
        lt = VGroup(*[Text(f'{3.5 + 0.2 * k:.1f}', font_size=18, color=MUTED).next_to(L.c2p(0.1 + 0.2 * k, 0), DOWN, buff=0.12) for k in range(5)],
                    *[Text(f'{-12 + k}', font_size=18, color=MUTED).next_to(L.c2p(0, k), LEFT, buff=0.12) for k in range(0, 8, 2)])
        Lx = Text('r (Å)', font_size=20, color=MUTED).next_to(L.x_axis, DOWN, buff=0.45); Ly = Text('E (meV)', font_size=20, color=MUTED).next_to(L.y_axis, UP, buff=0.12)
        R = Axes(x_range=[0, 9, 1], y_range=[0, 1.6, 0.4], x_length=4.6, y_length=4.6, tips=False, axis_config={'color': MUTED}).shift(RIGHT * 3.9 + DOWN * 0.4)
        rt = VGroup(*[Text(str(k), font_size=18, color=MUTED).next_to(R.c2p(k, 0), DOWN, buff=0.12) for k in range(1, 9)],
                    *[Text(f'{0.4 * k:.1f}', font_size=18, color=MUTED).next_to(R.c2p(0, 0.4 * k), LEFT, buff=0.12) for k in range(5)])
        Rx = Text('polynomial degree', font_size=20, color=MUTED).next_to(R.x_axis, DOWN, buff=0.45); Ry = Text('RMS error (meV)', font_size=20, color=MUTED).next_to(R.y_axis, UP, buff=0.12)
        tr = VGroup(*[Dot(P(r, y), radius=0.07, color=INK) for r, y in zip(RTR, YTR)])
        te = VGroup(*[Circle(0.09, color=CORAL, stroke_width=4).move_to(P(r, y)) for r, y in zip(RTE, YTE)])
        key = VGroup(VGroup(Dot(radius=0.07, color=INK), Text('training', font_size=20, color=INK)).arrange(RIGHT, buff=0.12),
                     VGroup(Circle(0.09, color=CORAL, stroke_width=4), Text('test (held out)', font_size=20, color=CORAL)).arrange(RIGHT, buff=0.12)).arrange(RIGHT, buff=0.5).next_to(L, UP, buff=0.35)
        title = Text('More parameters: training error falls, test error rises again', font_size=26, color=INK).to_edge(UP, buff=0.25)
        self.add(title, L, lt, Lx, Ly, R, rt, Rx, Ry, tr, te, key)
        def curve(d):
            a = FITS[d]; rs = np.linspace(3.47, 4.33, 300); ys = np.polyval(a, rs - 3.9); m = (ys > -12) & (ys < -5)
            return L.plot(lambda u: np.clip(np.polyval(a, u + 3.4 - 3.9), -12, -5) + 12, x_range=[rs[m].min() - 3.4, rs[m].max() - 3.4], color=CYAN, stroke_width=4)
        lab = lambda d: Text(f'degree {d}', font_size=28, color=CYAN).move_to(L.c2p(0.5, 6.3))
        c, l = curve(1), lab(1); self.play(Create(c), FadeIn(l), run_time=0.6)
        ptr, pte = [R.c2p(1, ERR[1][0])], [R.c2p(1, ERR[1][1])]
        dtr, dte = Dot(ptr[0], color=INK, radius=0.07), Dot(pte[0], color=CORAL, radius=0.07); self.add(dtr, dte)
        for d in range(2, 9):
            ntr, nte = R.c2p(d, ERR[d][0]), R.c2p(d, ERR[d][1])
            self.play(Transform(c, curve(d)), Transform(l, lab(d)),
                      Create(Line(ptr[-1], ntr, color=INK, stroke_width=3)), Create(Line(pte[-1], nte, color=CORAL, stroke_width=3)),
                      dtr.animate.move_to(ntr), dte.animate.move_to(nte), run_time=0.75)
            self.add(Dot(ptr[-1], color=INK, radius=0.05), Dot(pte[-1], color=CORAL, radius=0.05)); ptr.append(ntr); pte.append(nte)
            if d == 4: self.wait(0.6)
        best = VGroup(Text('best on test: degree 4', font_size=22, color=GREEN), Text('degree 8: zero training error', font_size=22, color=AMBER)).arrange(DOWN, aligned_edge=LEFT, buff=0.12).move_to(R.c2p(6.2, 1.3))
        self.play(FadeIn(best), Flash(R.c2p(4, ERR[4][1]), color=GREEN), run_time=0.8); self.wait(1.8)
