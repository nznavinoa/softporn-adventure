# Softporn Adventure

The original 1981 Apple II sources and disk image by Chuck Benton stay in this repository, unchanged.

`index.html` is a browser remake. The engine keeps the 1981 map, items, prices, score, and puzzle gates. A model may describe rooms and conversation, and the game remains playable when generation is off.

Open `index.html` through a local server, confirm you are 18 or older, and type commands. `HELP`, `HINT`, `JOURNAL`, `SAVE`, and `UNDO` are available. `softporn.html` is the earlier 2025 page.

```bash
python3 -m http.server 8765 --bind 127.0.0.1
node tests/engine.test.mjs
```
