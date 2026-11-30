#!/bin/sh
# usage: ./gif.sh in.mp4 out.gif [width=600] [fps=15]  -> small looping GIF with an optimised palette
W=${3:-600}; F=${4:-15}
ffmpeg -y -loglevel error -i "$1" -vf "fps=$F,scale=$W:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" -loop 0 "$2.tmp.gif" && mv "$2.tmp.gif" "$2"
