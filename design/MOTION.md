# Motion

Written by the animation designer. Everything here is imported from `src/motion`. The props in this file will not change; the drawing behind them will get better.

The idea: **one marker, one paper.** The same red felt pen crosses out a task, crosses out the day, and writes "Done for today!". Nothing else in the app calls for attention. Sheets and buttons move quickly and quietly.

## The X on a day
```tsx
<Canvas>
  ...paper and numbers...
  <MarkerCross x={cellX} y={cellY} width={cellW} height={cellH} seed={dayNumber} />
  <MarkerCross ... play onDone={() => {}} />   // only today, only right after the last task
</Canvas>
```
- Give it the calendar square. Most ends stop just inside the corner; about one in five shoots over the line (up to 20 % of the square), so do not clip the square.
- `seed`: any whole number that is always the same for that day, e.g. `daysBetween('2020-01-01', day)`. Neighbouring numbers look different.
- Draw it **after** the paper and the number, in the same Canvas: the ink multiplies, so the number stays readable.
- Keep the same React `key` when `play` goes from true to false. `play` draws once each time it becomes true.
- Taking it back: just remove it.
- `PencilMark` has the same props without `play`: a quiet pencil tick in the lower part of the square for a "some" day.

## The line through a task
```tsx
<View>
  <Text onTextLayout={e => setLines(e.nativeEvent.lines.map(l => ({ x: l.x, y: l.y + l.height * 0.54, width: l.width })))}>{title}</Text>
  <TaskStrike width={w} height={h} lines={lines} seed={n} done={done} color={theme.ink} />
</View>
```
- It lies over the text (position absolute at the top left of its parent) and never takes touches. `y` of a line is the middle of the small letters.
- `done` false to true draws it; true to false takes it away quickly. If it is already done when it first appears, there is no movement.
- onTextLayout does not exist on web; there, use one line with the text's width.

## Done for today!
```tsx
<DoneToday visible={todayIsDone} streak={streak} day={day} captionStyle={...} color={theme.ink} />
```
- A normal View, in the flow of the page, about 235 x 74 dp (with 16 or more days in a row 235 x 101; with large system text up to 1.25 times bigger). It must lie on paper, not on the wall. The days in a row are counted in marker marks, five by five, up to 30; the last mark is today's. The small line under it says "7 days in a row", or "Day 1 is finished". It is not a modal and blocks nothing.
- Set `visible` at the same time as the X starts. It waits for the X by itself. (`delay={0}` if you set it from the X's `onDone`.)
- If `visible` is already true when it first appears, it is simply there.
- It takes no space when `visible` is false. Give it a fixed place so the tasks do not jump.

## Turning the month page
The page is given as a drawing; motion moves it.
```tsx
<Canvas style={{ width: W, height: H }}>
  ...wall, backing board...
  <Group transform={[{ translateX: sheetX }, { translateY: sheetY }]}>
    <PageTurn page={monthIndex} width={sheetW} height={sheetH} version={version} paper={theme.paper}
      renderPage={i => <MonthSheet index={i} plan={plan} fonts={fonts} width={sheetW} height={sheetH} />}>
      {playing && <MarkerCross ... play />}
    </PageTurn>
  </Group>
  ...wire binding, drawn last so it stays on top of the turning sheet...
</Canvas>
```
- `page`: whole number, e.g. `year * 12 + month`. Change it, and the sheet turns: a bigger number lifts the sheet up and over the wire, a smaller number brings it back down. Tapping quickly is fine; it hurries through the pages in between.
- `renderPage(i)` must draw the **whole** sheet, opaque, from (0,0) to (width,height), with Skia elements. It is also drawn outside your Canvas to take a picture of it, so it must not read React context or load fonts itself: give it everything by props.
- `version`: a string that changes when any page would look different (`done` changed, size changed). Not on every render.
- At rest the page is your own live drawing, so it is always sharp and correct. While turning, a picture of it is used.
- `children` are drawn on the top page at rest and are hidden while turning.
- Do not draw the wire inside `renderPage`.
- Leave room in the Canvas: about 25 dp at the sides and 40 to 64 dp above the wire. The sheet comes towards the viewer and goes up over the wire (`above`, default 64). Where the Canvas ends, it is cut.
- Holes and cut corners in the sheet picture (clear pixels) stay clear while it turns.

## Sound and touch
```tsx
const feel = useFeel(plan.sound);
feel.stroke();  // when a task is crossed
feel.cross();   // when the X starts (call it in the same moment as play)
feel.undo();    // when something is taken back: touch only, no sound
feel.page();    // when the month changes
```
When the last task is crossed: `stroke()` now, then after `STRIKE_MS` start the X and call `cross()`.
Sound off = no sound, touch stays. Nothing here stops the person's music.

## Times
All in `src/motion/timing.ts`: a task line 240 ms, the X 615 ms, the writing about 1.1 s and then one mark, a page about 540 ms.

## "Remove animations"
Every part reads the phone's setting itself and shows its last state at once. `onDone` still comes. Touch and sound stay.

## How it is made (for whoever changes it)
- `ink.ts`: one shader works out the ink for each pixel from the way of the pen. It gives colour with alpha, so blend mode multiply is right on paper and also on an empty canvas. A finished X is kept as a small picture; only the X being drawn runs the shader.
- `MarkerLine.tsx` + `lettering.ts`: the same shader, bent along the lines of the letters.
- `usePageTurn.tsx`: a bent net of points with a picture of the page on it, driven by one number (5.3 = page 5 is 30 % over). So it can change its mind at any moment.
- No `pow()` of a number that can be negative in any shader: it is undefined on phone graphics chips.
- On web, Skia shows our numbers as Display P3, so the red looks stronger there than on the phone. `labs/MotionLab.tsx` turns that off; judge colour there.
- Lab: `/lab.html?e=motion&v=` page, close, film, strikes, sfilm, turn, tfilm, done, dfilm, drest.
- Sounds: `node assets/sounds/make-sounds.mjs --check`.
