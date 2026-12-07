#!/bin/sh
# Fallback master for ffmpeg 6.x: two-pass loudnorm to -14 LUFS / -1.2 dBTP, light grain, audio trimmed to the picture.
set -e
cd "$(dirname "$0")"
M=$(ffmpeg -hide_banner -i out/mix.wav -af loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json -f null - 2>&1 | python3 -c '
import json,sys
t=sys.stdin.read(); d=json.loads(t[t.index("{"):t.rindex("}")+1])
print("measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:measured_thresh={input_thresh}:offset={target_offset}".format(**d))')
ffmpeg -y -loglevel error -i out/video.mp4 -i out/mix.wav -filter_complex "[1:a]loudnorm=I=-14:TP=-1.2:LRA=11:$M:linear=true,aresample=48000,apad,atrim=0:15[a];[0:v]noise=alls=3:allf=t[v]" \
  -map "[v]" -map "[a]" -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -c:a aac -b:a 192k -t 15 waiting-weather.mp4
