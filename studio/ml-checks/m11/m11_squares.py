# M1.1 figure: least squares = smallest total area of the squares built on the residuals.
# Data: Lennard-Jones argon (eps/kB = 119.8 K, sigma = 3.405 A), meV, rounded to 0.001.
from manim import *
from theme import *
import numpy as np

R = np.array([3.6, 3.7, 3.8, 3.9, 4.0]); Y = np.array([-8.398, -9.847, -10.311, -10.189, -9.734])
BEST = np.array([-10.32351, -3.014, 31.38571])              # a0, a1, a2 in x = r - 3.8
BAD = np.array([Y.mean(), 0.0, 0.0]); OVER = np.array([-10.6, -3.0, 70.0])

class Squares(Scene):
    def construct(self):
        X0, Y0 = 3.5, -10.8                    # plot in shifted units so the axes sit bottom-left
        ax = Axes(x_range=[0, 0.6, 0.1], y_range=[0, 3, 0.5], x_length=7.2, y_length=5.4, tips=False,
                  axis_config={'color': MUTED}).shift(LEFT * 1.6 + DOWN * 0.2)
        P = lambda r, e: ax.c2p(r - X0, e - Y0)
        ticks = VGroup(*[Text(f'{X0 + 0.1 * k:.1f}', font_size=20, color=MUTED).next_to(ax.c2p(0.1 * k, 0), DOWN, buff=0.15) for k in range(7)],
                       *[Text(f'{Y0 + 0.5 * k:.1f}', font_size=20, color=MUTED).next_to(ax.c2p(0, 0.5 * k), LEFT, buff=0.15) for k in range(7)])
        xl = Text('r (Å)', font_size=22, color=MUTED).next_to(ax.x_axis, DOWN, buff=0.55)
        yl = Text('E (meV)', font_size=22, color=MUTED).next_to(ax.y_axis, UP, buff=0.15)
        t = ValueTracker(0)
        def coef():
            s = t.get_value()
            return BAD + (OVER - BAD) * min(s, 1) if s <= 1 else OVER + (BEST - OVER) * (s - 1)
        def f(r, c): x = r - 3.8; return c[0] + c[1] * x + c[2] * x * x
        def curve_fn():
            c = coef(); rs = np.linspace(3.5, 4.1, 601); ok = rs[(f(rs, c) >= Y0) & (f(rs, c) <= Y0 + 3)]
            return ax.plot(lambda u: f(u + X0, c) - Y0, x_range=[ok.min() - X0, ok.max() - X0], color=CYAN, stroke_width=5)
        curve = always_redraw(curve_fn)
        def squares():
            c = coef(); g = VGroup()
            for r, y in zip(R, Y):
                p, q = P(r, y), P(r, f(r, c)); side = abs(p[1] - q[1])
                if side < 1e-3: continue
                sq = Square(side, stroke_color=AMBER, stroke_width=2, fill_color=AMBER, fill_opacity=0.28)
                sq.move_to([p[0] + side / 2, (p[1] + q[1]) / 2, 0]); g.add(sq)
            return g
        sqs = always_redraw(squares)
        dots = VGroup(*[Dot(P(r, y), radius=0.08, color=INK) for r, y in zip(R, Y)])
        val = always_redraw(lambda: VGroup(
            Text('sum of squares', font_size=26, color=MUTED),
            Text(f'{float(((Y - f(R, coef())) ** 2).sum()):.3f}', font_size=48, color=AMBER),
            Text('meV²', font_size=24, color=MUTED)).arrange(DOWN, buff=0.15).to_edge(RIGHT, buff=0.7).shift(UP * 0.6))
        title = Text('Least squares: make the yellow area as small as possible', font_size=28, color=INK).to_edge(UP, buff=0.35)
        self.add(ax, ticks, xl, yl, title, sqs, curve, dots, val)
        self.wait(0.6)
        self.play(t.animate.set_value(1), run_time=2.2, rate_func=smooth)
        self.play(t.animate.set_value(2), run_time=2.2, rate_func=smooth)
        best = Text('best fit: 0.043 meV²', font_size=26, color=GREEN).next_to(val, DOWN, buff=0.5)
        self.play(FadeIn(best), run_time=0.5); self.wait(1.6)
