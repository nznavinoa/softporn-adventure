# Softporn Adventure

The original 1981 Apple II sources and disk image by Chuck Benton stay in this repository, unchanged.

`public/index.html` is a browser remake. The engine keeps the 1981 map, items, prices, score, clues, consent, and puzzle gates. Grok (xAI) may describe rooms and answer talk. Every room visit asks for a new picture. Authored fallbacks keep the text game playable when Grok is unavailable.

The published host serves the files in `public/` and sends `/api` requests to `server.mjs`. Serve the remake locally with the Node server so the browser talks to those routes and never sees an API key:

```bash
export XAI_API_KEY=your-key-here
npm start
node tests/engine.test.mjs
```

The required secret name is `XAI_API_KEY`. Set it in the environment of the machine that runs `server.mjs`. Do not put the key in the repository or in client-side code. Without that variable, `/api/generation` reports Grok as unavailable, the remake uses the authored text, and each room still requests a picture.

Open `http://127.0.0.1:8765`, confirm you are 18 or older, and type commands. `HELP`, `HINT`, `JOURNAL`, `SAVE`, and `UNDO` are available. `softporn.html` is the earlier 2025 page.
