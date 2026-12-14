# Yakmon promo video (1920x1080, 30 fps, ~51 s)

Deterministic renderer: `index.html` + `main.js` (director, 3D captions, end card) + `world.js` (Three.js scenes) + `core.js` (timing/caption helpers).

```
npm install
python3 -m http.server 8765 &        # serve this folder
node render.js /path/to/frames 3       # render every frame (Playwright + SwiftShader WebGL)
python3 mix.py                         # voice + SFX mix -> audio/mix.wav  (add "music" for the optional music bed)
ffmpeg -framerate 30 -i /path/to/frames/f%05d.jpg -i audio/mix.wav -c:v libx264 -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest yakmon_promo.mp4
```

Audio: voiceover, SFX and music were generated with ElevenLabs. `vo2.wav` is the voiceover at 1.1x speed and `words2.json` holds its word timings, which drive all the captions.
