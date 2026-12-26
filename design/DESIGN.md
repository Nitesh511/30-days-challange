# 30 Days: design

## Direction
**A kitchen wall in the evening.** A lamp up and to the left. On the wall hangs a wire-bound paper calendar. Under it is a small pad with today's jobs. A red marker does the rest. The screen is that piece of wall; there is no app chrome around it.

## Why this is not a default look
- Colour comes from things, not from a palette: blue-green distemper wall, neutral white paper, black and blue print, one red marker. The wall is the opposite of the red on purpose, so a crossed day is the loudest thing on the screen.
- **Red belongs to the marker.** Sundays are printed in blue, delete is not red, a missed day is plain paper.
- Type is what a jobbing printer had in the drawer: a Clarendon for the month and the numbers (Besley), Franklin Gothic for small text (Libre Franklin). What a person wrote is written with a pen (Kalam).
- Numbers about the plan are not in a stat card. The streak is a tally, as people count on a wall.
- Month buttons are the two small months that printed calendars carry in the corners.
- Today is ringed with blue pen, because that is what a person does.

## Light
One lamp, up and to the left (`light` in `src/theme.ts`). Every object has a tight contact shadow and a wide soft one, down and to the right. Loops, holes, the nail and the curled corner are all lit from there.
Dark = the lamp is low. The same paper, dimmed and a little warm (`lamp`, multiplied), on the same wall in shadow. Never black paper.

## Surfaces
| What | Is | Colours |
|---|---|---|
| Background | wall | `wall*`, words on it `onWall` |
| Calendar, task pad, bottom sheets | paper | `paper*`, `print`, `printSoft`, `rule` |
| Main button | printed block | `spot`, `onSpot` |
| Undo message | dark slip | `slip*` |

Paper corners are cut (radius 2). No glass, no gradients as decoration, no cards inside cards.

## Type
Calendar print has a fixed size, it is the picture, and every square has a spoken label. All other text follows the phone: title 22/28, tasks in pen 20/28 (Kalam, also has Nepali letters), rows 18/24, body 16/22, small 14/20. Nothing under 14 except calendar print. What the app says is printed; what the person wrote is in blue pen.

## Touch
Tap areas 48 dp or more. A calendar square is the whole square (at least 44 dp wide on a 360 dp phone).

## How it is drawn
`src/calendar/draw.ts` makes pictures once (wall, sheets behind, one page per month, wire, task pad, bottom sheet) and keeps them. Only the X, the page turn and the task lines move. The task pad comes in pieces of 640 dp, so no surface passes a phone's texture limit.
All months share one page size; 4, 5 or 6 weeks change the height of the squares.
