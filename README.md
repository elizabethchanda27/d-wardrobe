# D-Wardrobe

A minimalistic, trendy closet app: store clothing photos, favorite stores, clothes for others, mix-and-match outfits, and a Polaroid/photo-strip photobooth.

## Run locally

```bash
npm install
npm run dev
```

The app will open in your browser at **http://localhost:5180**. If it doesn’t, open that URL yourself.

**So you don’t have to type the URL each time:**
1. Run `npm run dev` from the project folder (e.g. in Cursor’s terminal or your own).
2. **Bookmark** `http://localhost:5180` in your browser. Whenever the dev server is running, click the bookmark to open the app.
3. To keep the server running, leave the terminal where you ran `npm run dev` open; close it when you’re done.

For camera and photo uploads, use **HTTPS** or **localhost**.

## Features

- **Closet** — Take or upload a photo of an item, pick a category, add an optional note. Items are stored as cutout-style cards. Categories: see [CLOSET_CATEGORIES.md](./CLOSET_CATEGORIES.md).
- **Favorites** — Save favorite stores and locations (name + address/area).
- **People** — Create a person (e.g. “Drew”), then add clothing items to their closet so you can track what you buy for them.
- **Mix & Match** — Select items from your main closet to plan an outfit and save it (with optional name and date).
- **Photobooth** — Use your camera to take a selfie with a **Polaroid**-style frame or a **photo strip** (4 frames). Download the image.

## Tech

- React 18 + TypeScript + Vite
- React Router
- Data stored in `localStorage` (no backend)

All of the features you asked for are implemented and realistic to use as described.
