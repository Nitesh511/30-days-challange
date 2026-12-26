/** All times in milliseconds. One place, so picture, sound and touch stay together. */
export const CROSS = { first: 270, lift: 95, second: 250, settle: 260 };
/** From the first ink to the end of the second stroke. */
export const CROSS_MS = CROSS.first + CROSS.lift + CROSS.second;
/** One line of a task. More lines are drawn one after another, a little faster. */
export const STRIKE_MS = 240;
export const STRIKE_UNDO_MS = 120;
export const DONE_MS = 1050;
export const PAGE_MS = 540;
