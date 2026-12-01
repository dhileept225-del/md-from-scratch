# MD from Scratch look for Manim scenes: dark navy background, site accent colours.
from manim import config, ManimColor
BG, INK, MUTED = ManimColor('#06101F'), ManimColor('#F2F5FA'), ManimColor('#8FA3C7')
CYAN, AMBER, CORAL, GREEN, VIOLET = (ManimColor(c) for c in ('#38E1FF', '#FFC24B', '#FF6B6B', '#7EE787', '#B79CFF'))
config.background_color = BG
from manim import Text, MarkupText, Paragraph
for T in (Text, MarkupText, Paragraph):
    T.set_default(font='Inter')
# Sizes for the site: square 1080x1080 like the lesson videos, or 16:9 for page figures.
def square(): config.pixel_width = config.pixel_height = 1080; config.frame_width = config.frame_height = 8.0
