# 🔨 Build it for Real

The pages in `build-it-for-real/` are made by `tools/build-it-for-real.js`. Don't edit them by hand.

| To change… | Edit |
|---|---|
| A project's name, things to gather or steps | `CRAFTS` in `apps/<id>/extras/index.html` |
| Its times, who does what, talk, safety, picture prompts | `projects.js` here |
| The look or the moving parts | `build-it-for-real/style.css`, `site.js` |

```bash
node tools/build-it-for-real.js                              # write the pages
node tools/build-it-for-real.js --prompts /tmp/prompts.html  # AI picture prompts with copy buttons
python3 tools/build-it-for-real-pictures.py                  # bring in pictures, then write the pages again
```

## 📷 Pictures

Save them in `incoming/ai/` or `incoming/photo/` (in this folder, never committed) under the name the prompt page shows, then
run the last command. A photo replaces an AI picture, and an AI picture replaces a drawing. AI pictures are labelled. The
published copies carry no location or other hidden details. Keep children's faces out of photos: this repository is public.
