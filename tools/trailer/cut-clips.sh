#!/bin/sh
# Cuts the seconds of real play the trailer shows out of the recordings made by
# record-clips.cjs (in /tmp/trailer-clips/). Each play shot is 6 beats (3.9 s); 4.2 s is cut.
# To use other seconds: change a start time here, run this, render again.
set -e
cd "$(dirname "$0")"
mkdir -p public/clips
cut() { ffmpeg -y -v error -ss "$2" -i "/tmp/trailer-clips/$1.mp4" -t 4.2 -an -r 30 -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p -movflags +faststart "public/clips/$3.mp4"; }
cut riverboat        17.4 riverboat        # a new hand is dealt, then a raise
cut last-hand        13.2 last-hand        # the draw: a card thrown away
cut desert-classic   12.4 desert-classic   # the flop, with the Professor's tell showing
cut last-table-hint  10.3 last-table       # Mei Lin's hint comes up
ls -la public/clips
