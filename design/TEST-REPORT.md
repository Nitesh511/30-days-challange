# Test report

## Stage 2: the whole app in the browser (26 December 2026)

Bugs 8 to 13 are mended. Run: `node tests/app/run.mjs 01 02 ...`. Pictures: `.look/tester/`.
Done and looked at: finishing a day, both kinds of Undo, older days, midnight with the app open, day 30 and 31, renaming and Nepali, 12 tasks, fast taps, 320 wide in the dark, first open with animations removed, a phone that refuses reminders (not looked at, checks only). No console errors. One warning, from Reanimated, that shows only in development with animations removed.

Second run, same day: bugs 14 (double tap on today opened the day sheet), 15 (Undo of a delete ended when another task was crossed) and 16 ("The list is full" was below the screen) are mended. Jobs 11, 12, 13, 15 and all sizes from 320 to 480, light and dark, pass.

| No | Weight | Steps | Expected | Actual | Where |
|---|---|---|---|---|---|
| 17 | Low | Saved plan is unreadable text, open the app | One sentence that the old calendar could not be read | It looks like a new app, with no word. The text is kept as `plan-broken`, but the person cannot know | `usePlan.ts`, `load` |
| 18 | Browser preview only | Add a task with Enter | Writing line stays open | It closes. The web version ignores `submitBehavior` and only knows `blurOnSubmit` | `TaskRow.tsx`, line 82 |

Because of 18, a 13th task typed into an open line has not been tried here.
Not a fault: at 320 wide a square is 41 wide; the brief asks for 44 from 360 up.
Not possible here: real keyboard composing, system Back, TalkBack, large text, notifications, frame rate.

## Stage 1, second round: after the fixes and decisions A to K (26 December 2026)

103 tests, 94 pass, 9 fail (the 6 bugs below). Bugs 0 to 7 are mended. Decisions A to K are now real tests, except G and J, which stay as they were. The app itself has still not been run.
"A task added and deleted on the same day leaves no trace" was not a bug: it is decision B. The test now says so.

| No | Weight | Steps | Expected | Actual |
|---|---|---|---|---|
| 8 | High | Running plan, day 11. Open the app once with the clock far back (flat battery, 2020), then the clock is put right | Day 11 | `settle` moved day 1 and all tasks to 2020 and the store saves it: "30 days over". X's of tasks deleted earlier are gone (8b). Before `settle` this healed by itself |
| 9 | Medium | Clock 60 days ahead, delete a task, put the clock right | Task is gone | It is off the list but counts for 60 days, so crossing the whole list gives no X. `settle` does not look at `until` |
| 10 | Medium | Cross all, delete one, then undo the day or uncross it in the day sheet | List crossed = X | The deleted task counts today, unseen, so the list alone cannot finish the day |
| 11 | Medium | 12 tasks, delete one, add one, Undo, close and open the app | 13 tasks, or Undo refused | `readPlan` drops the 13th task and its crosses |
| 12 | Low | Clock 60 days ahead, cross the day, put it right | That day comes up open | It comes up already crossed: `settle` leaves crosses on future days |
| 13 | Low | Long Nepali title, cut at 60 inside a joined letter | Whole letter | "क्ष" ends as "क्" |

Ideas. 8: a clock ahead and a clock gone back look the same in the plan, so do not settle when today is before the app's build date, and do not save a settled plan until the person changes something. 9 and 10: today, a deleted task counts only when it is crossed. 13: do not cut straight after U+094D.

## Stage 1, first round (all bugs in this part are mended)

Run: `node --test "tests/*.test.ts"` (under 2 seconds, 9 time zones side by side).
Tested: `src/logic/dates.ts`, `src/logic/plan.ts`, `src/reminder/schedule.ts`. `src/store/usePlan.ts` was only read. The app itself, a phone and notifications have not been tested.
To see if the tests notice mistakes, 15 faults were planted one at a time in a copy. 14 were caught; the missed one (day 1 moving when a task is added later) now has a test and is caught too.

### Confirmed bugs (each has a failing test)
| No | Weight | Steps | Expected | Actual |
|---|---|---|---|---|
| 0 | High | `npm test` | Tests run | "Cannot find module tests": Node 24 does not take a folder. Use `node --test "tests/*.test.ts"` |
| 4 | Medium | Phone clock 60 days ahead, add a task, put the clock right, add a task again | Tomorrow is day 2 | Stays "Day 1" for 60 days. `addTask` keeps a `startDay` that is in the future |
| 2 | Low | Add a title of only invisible characters (U+200B, U+2060), for example by pasting | Not added | A task with no words |
| 1 | Low | Saved data has two tasks with one id | One is dropped or gets a new id | Both stay; one tap crosses both, delete removes both |
| 7 | Low | Saved `until` is broken (`2026-12-2`) | Task stays deleted | Deleted task is back today and on every day since |
| 5 | Low | `removeTask` again, later, for a task already deleted | Nothing changes | It comes back on the days between, so old crossed days open again. Only matters if an older day's sheet offers Delete |
| 3 | Low | Saved list of 20,000 tasks | Cut to 12 a day | All 20,000 shown |
| 6 | Low | Long title with family emoji cut at 60 | Whole emoji | Ends with a broken emoji |

### Works as written, would feel wrong (decision for the project manager)
Decided since; see BRIEF.md.
- **A.** Finish today, then add a task: the X goes away and the streak drops by one. Idea: when today is already crossed, the new task starts tomorrow.
- **B.** Cross your only task, then delete it: today's X goes away, and tomorrow the streak is 0. Idea: a task crossed today counts until the end of today.
- **C.** Delete the last open task: today becomes finished. At least do not play "Done for today!" for a delete.
- **D.** Delete the first task on day 1 (typing mistake), add another 5 days later: it says day 6. Idea: when no day is crossed and no task is left, start again with the next task.
- **E.** Fly west or move the clock back past day 1: the list is empty. Deleting then also removes later crosses of that task.
- **F.** Undo gives back the whole old plan (`onRestore`), so a cross made between Delete and Undo is lost. Seen in the contract, not run; stage 2 job 04 checks it.
- **G.** At 00:10 yesterday is "missed" and the streak shows 0, though the person is still in the same evening. It comes back when they cross yesterday.
- **H.** Day 30 forgotten, "Start the next 30 days" pressed next morning: "older days since day 1" now shuts out day 30. Idea: allow any day that had tasks.
- **I.** `addTask` says nothing when the list is full (12). The screen must tell the person and keep their words.
- **J.** Rename also changes the name on older days ("Walk" to "Run" rewrites history).
- **K.** Reminders stop after day 30, so nobody is told to start again.

### What holds
Every date from 1999 to 2101, month lengths, leap years, weekdays; midnight in 9 zones for 3 years, with Nepal and clock changes; delete and Undo; streak with today open, missed, part, rest and early days; day 1, 30, 31 and starting again; clock moved back; cut-off text at every length; wrong types in every field; `__proto__` and similar keys; Nepali and emoji titles; 20 years of crosses.

