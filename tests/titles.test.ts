import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanTitle, MAX_TITLE } from '../src/logic/plan.ts';

const letters = (s: string) => [...new (Intl as any).Segmenter('ne', { granularity: 'grapheme' }).segment(s)].map((x: any) => x.segment as string);
/** Moves the cut over every place in the unit; what is left must be whole letters as a reader sees them. */
function cuts(unit: string) {
  for (let i = 0; i < 20; i++) {
    const text = 'x'.repeat(i) + unit.repeat(80), got = cleanTitle(text), all = letters(text), n = letters(got).length;
    assert.ok(got.length > 0 && [...got].length <= MAX_TITLE);
    assert.equal(got, all.slice(0, n).join(''), `cut after ${i}: …${JSON.stringify(got.slice(-8))}`);
    assert.ok([...got].length + [...all[n]].length > MAX_TITLE, 'not cut more than needed');
  }
}
for (const [name, unit] of Object.entries({ family: '👨‍👩‍👧‍👦', 'skin tone': '💪🏽', flags: '🇳🇵', 'two flags': '🇳🇵🇮🇳', heart: '❤️', keycap: '1️⃣', 'runner with skin and sex': '🏃🏽‍♀️', 'England flag': '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'accent as its own character': 'e\u0301', 'Nepali vowel signs': 'की', 'Nepali with nasal': 'हाँ' }))
  test('cut at 60: ' + name, () => cuts(unit));
test('exactly 60 stays whole', () => { for (const s of ['x'.repeat(60), '🇳🇵'.repeat(30), 'की'.repeat(30)]) assert.equal(cleanTitle(s), s); });

// ---- confirmed bug ----
for (const unit of ['क्ष', 'स्त्री', 'ज्ञान']) test('BUG 13: cut at 60 must not split a joined Nepali letter: ' + unit, () => cuts(unit));
