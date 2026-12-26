# 30 Days

A small Android app that helps you do the same daily tasks for 30 days. Tap a task to cross it off. When the last one is done, a red marker crosses out today on a paper wall calendar.

| Day 12 | Done for today | Dark |
|---|---|---|
| <img src="design/pictures/day-12.png" width="240" alt="A paper calendar with red crosses, and three tasks below it"> | <img src="design/pictures/android-done.png" width="240" alt="Today is crossed out and the app says Done for today"> | <img src="design/pictures/dark.png" width="240" alt="The same calendar in a dark room"> |

## What it does

- Add, rename and delete daily tasks, with Undo.
- Shows the day number (1 to 30) and how many days in a row you finished.
- Opens an older day, if you forgot to cross something off.
- Reminds you in the evening, if you turn the reminder on.
- Works in light and dark, and with "Remove animations" on.
- Works without internet. There is no account, and your tasks stay on your phone.

## Run it

You need Node.js. For the phone app you also need the Android SDK.

```bash
npm ci
npm run web        # look at it in a browser
npm run android    # build and open it on a phone or emulator
npm test           # tests for dates, streaks, reminders and Undo
npm run typecheck
```

## Where things are

| Folder | What is in it |
|---|---|
| `src/logic` | The rules: days, tasks, streak, Undo |
| `src/calendar` | The paper calendar, drawn with Skia |
| `src/motion` | The marker strokes and sounds |
| `src/screens`, `src/ui` | The screen, the sheets and the buttons |
| `src/reminder`, `src/store` | The evening reminder, and saving on the phone |
| `labs` | Small test pages for each part |
| `tests` | Automatic tests and a check list |
| `design` | Notes about the look, the icons and the motion |

Built with Expo, React Native, TypeScript, Skia and Reanimated. The fonts Besley, Kalam and Libre Franklin are under the SIL Open Font License; see `assets/fonts`.
