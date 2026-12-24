# 🔨 Build it for Real

Swipe tiles, one for each game, and a page for every project. `tools/build-real.js` makes the pages.

| To change… | Edit |
|---|---|
| A project's name, things to gather or steps | `CRAFTS` in `apps/<id>/extras/index.html` |
| Its times, who does what, talk, safety, picture prompts | `projects.js` |
| The look or the moving parts | `style.css`, `site.js` |

```bash
node tools/build-real.js /tmp/build-real                    # the pages
node tools/build-real.js --prompts /tmp/prompts.html        # AI picture prompts with copy buttons
python3 tools/build-real-pictures.py                        # bring in pictures from incoming/
```

## 📷 Pictures

Save them in `incoming/ai/` or `incoming/photo/` under the name the prompt page shows, then run the last command. A photo
replaces an AI picture, and an AI picture replaces a drawing. AI pictures are labelled. The published copies carry no location
or other hidden details. Keep children's faces out of the photos: this repository is public.
