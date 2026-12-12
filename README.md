# JLPT 單字

JLPT 單字 is a daily Japanese vocabulary app for RayNeo iO glasses. It puts one JLPT word in front of your eyes, and you answer with your head: nod when you know it, tilt when you do not. Your phone is the remote for picking a level and watching the day's progress.

It is a [RayNeo rapp](https://open.rayneo.cn/portal/guide/index.html): a small TypeScript app that runs inside the RayNeo AI App, with one scene on the glasses and one on the phone.

## How a session works

1. On the phone, pick a level from N5 up to N1.
2. The glasses show the word, its reading, and a Traditional Chinese meaning, plus today's count.
3. Nod or look up when you have learnt the word. Tilt your head left or right to leave it for later.
4. Come back tomorrow. Words you marked learnt stay learnt. The daily count starts again.

The goal on screen is 10 words a day. You can keep going past 10. Those extra words are saved too.

| On the glasses | What it does |
| --- | --- |
| Nod or look up | Marks the word learnt. Today's count goes up, and the word leaves this level's deck. |
| Tilt left or tilt right | Skips the word. The next one appears. The remaining count stays the same. |

Hold the gesture briefly, then return to looking forward, before the next one counts. The glasses learn your resting pose from the first samples. If they never see head motion, the glasses say so.

When a level has no words left, both screens say that level is finished. Pick another level on the phone to continue.

The phone shows the level, today's `learnt / 10`, how many words are left in this level, how many are left overall, and the word currently on the glasses. It refreshes about once a second.

## The word list

The deck is the MIT-licensed [elzup/jlpt-word-list](https://github.com/elzup/jlpt-word-list). Meanings in this app are Traditional Chinese. The license notice is in `res/jlpt/LICENSE.txt`.

| Level | Words |
| --- | ---: |
| N5 | 718 |
| N4 | 668 |
| N3 | 2,139 |
| N2 | 1,748 |
| N1 | 2,699 |
| **Total** | **7,972** |

N1 is split across `n1-0.json` and `n1-1.json`. The other levels are one file each. `res/jlpt/levels.json` lists those files. Each row is `[word, reading, meaning]`.

A learnt word is remembered as its level plus its place in that list, for example `N5:12`. Keep the row order of a level as it is, so old progress still points at the same words.

## Language

The app follows the system language.

- `res/strings/zh-CN.json` is Simplified Chinese
- `res/strings/zh-HK.json` is Traditional Chinese
- `res/strings/en-US.json` is the fallback, and it currently uses the same Traditional Chinese text as `zh-HK.json`

Word meanings stay in Traditional Chinese in every language.

## Run it

You need Node.js `^22.18.0` or `>=24.11.0`, the RayNeo AI App with developer mode, and either the PC simulator or glasses on firmware 1.0.7.11 or newer. Head gestures need the glasses IMU or device motion. Setup details are in the [RayNeo rapp guide](https://open.rayneo.cn/portal/guide/index.html).

```bash
npm install
npm run dev
```

Pair the dev server from DevTool in the RayNeo AI App. To pack a local install:

```bash
npm run check
npm run build
```

`npm run build` writes a dev `.rpk` under `build/`. `npm run build:release` builds a release package.

The app id is `com.example.dailyjp`, version `0.7.1+10`. `manifest.json` asks for the `sensors` permission and keeps both scenes open the whole time the app is running.

## Project map

```
src/main.ts                Entry. Restores progress, then starts both scenes.
src/GlassesWordScene.ts    Glasses card and head input
src/PhoneLevelScene.ts     Phone level picker and progress
src/session.ts             Current word, level changes, learnt and skipped
src/progress.ts            Saved study record
src/words.ts               Deck loading
src/headMotion.ts          Pose and gesture detection
res/jlpt/                  Word files and their MIT license
res/strings/               Interface copy
res/app_icon.svg           App icon
```

Progress is stored on device under the key `study`: the learnt ids, the calendar day, today's learnt and skipped counts, and the selected level.
