# willowpichardo.com

My portfolio site: projects, research, teaching and writing. Plain HTML, CSS and a little JavaScript, hosted on GitHub Pages. No build step.

## What goes where

| Path | What it is |
| --- | --- |
| `index.html` | Personal home page: a plain list of everything |
| `professional.html` | Professional home page. A separate file: change one and the other stays as it was |
| `about.html` | Full bio |
| `project-*.html` | Project write-ups, personal copy |
| `professional-*.html` | The same projects, professional copy. Separate files: fix a number in one and you must fix it in the other |
| `writing-*.html` | Poems, stories, essays, lab reports |
| `styles.css`, `app.js` | Styles, plus the theme switch and contact form |
| `site.js` | Professional or personal version. Send professors to `willowpichardo.com/?site=professional` |
| `mp3/` | Songs for the home page player. Drop MP3s in; see `mp3/README.txt` |
| `radio.js`, `radio.html`, `playlist.json` | The player, its pop-out window, and the song list GitHub fills in |
| `visitors.js` | Visitor counter in the home page footer. The number is stored by [Abacus](https://abacus.jasoncameron.dev) |
| `mood/` | Phone app that adds a line to `mood.txt`. Open `willowpichardo.com/mood/` and add it to the home screen |
| `.github/` | The evening reminder for the mood app. It needs the `MOOD_PUSH` secret |
| `img/`, `fonts/` | Pictures, video and self-hosted fonts |
| `_drafts/` | Unfinished pages. GitHub Pages does not publish this folder |
| `SiO2Report.pdf`, the `.pptx`, `OxideThickness.py` | Downloads, kept at the top level so existing links still work |
| `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` | The bone in the browser tab |
| `code/` | Code that project pages offer for download |
| `tool-mfb-calculator.html`, `mfb.js` | The MFB filter calculator. One page serves both versions of the site |
| `project-clean-lab.html` | Lab safety story. Personal site only, no professional copy |
| `teaching-starlab.html` | High school planetarium shows. One page serves both versions of the site |
| `mood.txt`, `mood.js` | The mood meter on the home page. Edit `mood.txt` to change the mood; the file explains how |
| `Willow_Pichardo_Resume.pdf` | Resume, linked from the professional home page. Contact details are removed on purpose: this repo is public, history included |
| `CNAME` | Custom domain. Do not delete |

The thickness software lives in [FilmThickness](https://github.com/Salix-Science/FilmThickness). `OxideThickness.py` here is the older version; no page links to it now.

## Publish a draft

1. Fill in every placeholder in the page.
2. Move it from `_drafts/` to the top level. Its links only work from there.
3. Add an `<li>` for it in `index.html`, and in `professional.html` if it belongs there. Newest goes first.
4. For a professional copy, duplicate the page as `professional-NAME.html`, put `data-copy="professional"` on its `<html>` tag, and put `data-professional-copy="professional-NAME.html"` on the personal one. Link it from `professional.html`.

## Before adding a video

Phone videos can carry GPS coordinates. Convert to MP4 and strip the metadata:

    ffmpeg -i clip.mov -map 0:v:0 -map 0:a:0? -map_metadata -1 -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart img/clip.mp4
