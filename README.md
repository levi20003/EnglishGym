# English Gym

An English practice app for Hungarian speakers. The interface and the explanations are in Hungarian (English can be chosen); the material to learn is in English.

It comes in two forms, built from the same source:

| | Installed app (Windows, Android) | Claude version (claude.ai artifact) |
|---|---|---|
| Flashcards, quizzes, mistake review, daily plan, progress | yes | yes |
| Grammar, reading and listening tests | yes | yes |
| Listening and shadowing with a generated voice | with the device's own voice | with Claude's voice |
| Speech recognition | Android only | in Chrome, Edge and the Claude desktop app |
| Writing coach, conversation partner, writing and speaking tests, new questions made by AI | no, links to the Claude version | yes |

There is no AI key in the installed app on purpose: a key in a file that anyone can download is public.

## What is where
- `source/`: the source of the app, the Windows and Android shells, and the tests.
- `index.html`, `sw.js`, `manifest.json`, icons in the top folder: the **older web version of 19 November 2026**. It is kept as it was, because a web address may still serve it. It is not built from the present `source/`.
- Branch `updates`: the signed update files of the installed apps. **Never rename this repository, make it private or remove that branch**: installed apps look for updates there and accept only files signed with the owner's key.

## How learning is measured
- A mistake counts as fixed only after 3 different questions on the same rule, on at least 2 days, and one of them is the question that was missed.
- Word recall counts only the first try of a word each day.
- A level changes only through a test, never through streaks, minutes or badges. Results are estimates, not a certificate.
- Answers are shown in a new random order every time.
- Voices are generated and labelled so. The match score in shadowing says which words speech recognition understood; it does not judge pronunciation.

## Progress
Progress is saved on the device (`localStorage`, key `english-gym-v1`). The Claude version also saves it to the person's own Claude account. Profile has export and import, which can join two copies. Sign-in for the installed apps is written but switched off until an account service is set in `source/app/config.json`.

Rules for changes, so that nobody loses progress:
- The saved format stays `v: 2`. Older versions erase history when they see another number.
- Ids of cards and questions never change; the first 60 cards keep their order.
- Every new saved field needs a rule in `mergeStates` (`src/logic4.js`), and a long list also a place in `splitState` and `PART_KEYS`.

## Building
```
cd source
sh build.sh          # english-gym.html, the Claude version
sh build-pwa.sh      # pwa/dist, the page inside the installed apps
sh app/windows/build.sh                                     # Go, ImageMagick, NSIS
EG_KEYSTORE=… EG_KEYPASS=… sh app/android/build.sh          # Ubuntu's Android tools
```
The keys are not in this repository and must never be: it is public.

## Testing
```
npm install -g playwright && npx playwright install chromium
sh source/test/all.sh
```
This builds the app and runs all suites except `account.smoke.js`, which needs a local account service (`source/app/TESTING.md`). GitHub runs the same on every push. `EG_DAY=3 node source/test/hungarian.smoke.js` runs a suite as if it were three days later.

New interface texts go into `source/src/lang/hu.js`; `test/i18n.test.js` lists the ones that are missing. Every practice question needs a rule in `source/src/content5.js`, and every rule at least three questions.

## Fonts
Bricolage Grotesque, Inter and JetBrains Mono, under the SIL Open Font License.
