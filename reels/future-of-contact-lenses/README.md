# The Future of Contact Lenses: 2027 Edition

A 45-second 9:16 reel for Dr. Belkis Perez, OD (Doral, Florida). `index.html` is self-contained: open it in a browser with WebGL and it plays.

## Playing and recording

| Control | Key | What it does |
|---|---|---|
| Replay | R | Starts again from 0:00 |
| Play / Pause | Space | |
| Sound | M | Browsers block sound until the first tap |
| Recording mode | H | Hides every control. Esc brings them back. |

Open `index.html?record` to start without controls. The controls always sit below the 9:16 picture, never on it.

## Changing it

```
npm install
python3 make_audio.py   # score + narration -> audio/mix.mp3 and mix.wav (needs numpy, scipy, ffmpeg)
node build.mjs          # bundles everything -> index.html
node render.mjs         # 1350 frames -> future-of-contact-lenses.mp4 (needs playwright, ffmpeg)
node render.mjs --mux   # keeps the last picture, replaces only the sound
```

- `src/index.template.html`: on-screen copy and its timings (`data-in="in,out"`, in seconds)
- `src/reel.js`: scenes, cameras, timeline, player
- `src/shaders.js`: lens, eye, cornea map, light
- `src/plates.js`: phone, monitor and Miami skyline
- `audio/voN.mp3`: narration, one clip per scene. A missing clip is left open in the mix.
- `audio/music.mp3`, `audio/voice.mp3`: separate stems

## Brand
Colours come from the supplied logo: warm black, metallic gold, ivory and bronze.
- `brand/logo-original.png`: the logo as supplied
- `brand/clean_logo.py`: removes cut-out residue and writes `logo.png`, `logo-full.webp` (closing card) and `logo-mark.webp` (corner mark)
