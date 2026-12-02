# Hanzi Ink — learn Chinese characters

A static website for learning the 1,000 most frequent Chinese characters (English UI, with Sino-Vietnamese / Hán Việt readings).

🌐 **Live site: [minhhoang2007.github.io/hanzi](https://minhhoang2007.github.io/hanzi/)**

- **Welcome** — where characters come from (oracle bone → simplified) and the Six Writings (六书).
- **Characters** — 1,000 characters ordered by frequency, in levels of 100: stroke animation, write-it quiz, pinyin, Hán Việt, traditional form, how it's built, common words.
- **Look-alikes** — characters that are another character plus a stroke (木本末未, 日目白自, 己已巳, 鸟乌…).
- **Grammar** — 16 short lessons with examples and special cases.
- **Review** — flashcards; progress is saved in the browser.

No build step: open `index.html` through any static server (`python3 -m http.server`), or GitHub Pages.

## Data
- Frequency: computed from the BLCU corpus word list.
- Definitions: [CC-CEDICT](https://cc-cedict.org) (CC BY-SA 4.0).
- Strokes & etymology: [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) via [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) (Arphic Public License / LGPL).
- Hán Việt: public Hán Việt list cross-checked with Thiều Chửu's dictionary, then hand-reviewed.
- Stroke animation: [Hanzi Writer](https://hanziwriter.org) (MIT).
