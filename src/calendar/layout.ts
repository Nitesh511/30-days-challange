import { daysInMonth, keyOf, weekday } from '../logic/dates.ts';

/** Sizes of the paper calendar in dp. Everything is measured from the top left corner of a page. */
export interface PageLayout {
  width: number; height: number;
  /** Middle of the row of punched holes. */
  holeY: number;
  /** Paper margin beside the grid. */
  margin: number;
  headY: number; headH: number; miniW: number;
  weekY: number;
  gridX: number; gridY: number; gridW: number; gridH: number; cellW: number;
}

const HEAD_Y = 15, HEAD_H = 57, WEEK_H = 18, BOTTOM = 13;

/** room: the most height the whole page may take. The page is always tall enough for six weeks of squares. */
export function pageLayout(width: number, room: number): PageLayout {
  const margin = width < 310 ? 7 : 9, gridW = width - margin * 2, cellW = gridW / 7;
  const gridY = HEAD_Y + HEAD_H + WEEK_H;
  const gridH = Math.round(Math.max(44 * 6, Math.min(room - gridY - BOTTOM, cellW * 6.1)));
  return {
    width, height: gridY + gridH + BOTTOM, holeY: 7.5, margin,
    headY: HEAD_Y, headH: HEAD_H, miniW: Math.min(62, width * 0.185), weekY: HEAD_Y + HEAD_H,
    gridX: margin, gridY, gridW, gridH, cellW,
  };
}

export interface Square { day: number; key: string; x: number; y: number; width: number; height: number; column: number }
export interface MonthLayout { year: number; month: number; rows: number; rowH: number; squares: Square[] }

/** 4, 5 or 6 rows share the same page, as in print: fewer weeks, taller squares. */
export function monthLayout(p: PageLayout, year: number, month: number): MonthLayout {
  const first = weekday(keyOf(year, month, 1)), days = daysInMonth(year, month);
  const rows = Math.ceil((first + days) / 7), rowH = p.gridH / rows;
  const squares = Array.from({ length: days }, (_, i) => {
    const n = first + i, column = n % 7;
    return { day: i + 1, key: keyOf(year, month, i + 1), column, x: p.gridX + column * p.cellW, y: p.gridY + Math.floor(n / 7) * rowH, width: p.cellW, height: rowH };
  });
  return { year, month, rows, rowH, squares };
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
