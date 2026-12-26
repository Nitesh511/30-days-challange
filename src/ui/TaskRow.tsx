import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Icon } from '../icons';
import { cleanTitle, MAX_TITLE, type Task } from '../logic/plan.ts';
import { TaskStrike } from '../motion';
import { space, TOUCH, type as scale, type Theme } from '../theme.ts';
import { Press } from './Press.tsx';
import { previewScale, Txt } from './Txt.tsx';

export type Input = ComponentRef<typeof TextInput>;
type Line = { x: number; y: number; width: number };
const BOX = 20, GAP = 14, TEXT_X = BOX + GAP;
export const ROW = 52;
const seedOf = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);

/** One line on the pad. Tap the words to cross them off. The small pencil lets you rewrite or delete. */
export function TaskRow({ task, done, later, t, onToggle, onEdit }: {
  task: Task; done: boolean; t: Theme;
  /** Added after today was finished: it can not be crossed yet. */
  later?: boolean;
  onToggle: () => void; onEdit?: () => void;
}) {
  const [lines, setLines] = useState<Line[]>([]), [size, setSize] = useState({ width: 0, height: 0 });
  const { fontScale } = useWindowDimensions(), k = Platform.OS === 'web' ? previewScale() : fontScale; // the box stays level with the first line
  const text = useRef<ComponentRef<typeof Text>>(null);
  useEffect(() => { // the browser preview has no onTextLayout
    if (Platform.OS !== 'web' || !size.width) return;
    const node = text.current as unknown as HTMLElement, range = document.createRange(), top = node.getBoundingClientRect();
    range.selectNodeContents(node);
    setLines([...range.getClientRects()].map(r => ({ x: r.x - top.x, y: r.y - top.y + r.height * 0.5, width: r.width })));
  }, [size, task.title]);
  // One stroke of the marker goes through the box and on through the words.
  const strokes = lines.map((l, i) => (i ? { ...l, x: l.x + TEXT_X } : { ...l, x: 0, width: l.x + l.width + TEXT_X }));
  return (
    <View style={styles.row}>
      <Press tint={t.print} disabled={later} accessibilityRole="checkbox" accessibilityLabel={later ? `${task.title}, starts tomorrow` : task.title}
        accessibilityState={{ checked: done, disabled: !!later }} aria-checked={done} onPress={onToggle} style={styles.main}>
        <View onLayout={e => setSize(e.nativeEvent.layout)} style={styles.words}>
          <View style={[styles.box, { borderColor: later ? t.rule : t.printSoft, marginTop: (scale.task.lineHeight * k - BOX) / 2 }]} />
          <View style={{ flex: 1 }}>
            <Txt ref={text} kind="task" color={done || later ? t.printSoft : t.pen}
              onTextLayout={Platform.OS === 'web' ? undefined : e => setLines(e.nativeEvent.lines.map(l => ({ x: l.x, y: l.y + l.height * 0.5, width: l.width })))}>
              {task.title}
            </Txt>
            {later && <Txt kind="small" color={t.printSoft}>Starts tomorrow</Txt>}
          </View>
          <TaskStrike width={size.width} height={size.height} lines={strokes} seed={seedOf(task.id)} done={done} color={t.markerFlat} />
        </View>
      </Press>
      {onEdit && (
        <Press tint={t.print} borderless accessibilityLabel={`Change ${task.title}`} onPress={onEdit} style={styles.side}>
          <Icon name="edit" size={18} color={t.printSoft} />
        </Press>
      )}
    </View>
  );
}

/** Writing on a line of the pad: a new task, or an old one again. */
export function WriteRow({ start = '', label, placeholder, t, focus, keep, onSave, onClose, onDelete, onFocusAt }: {
  start?: string; label: string; placeholder?: string; t: Theme; focus: boolean;
  /** Stay open after saving, for the next one. */
  keep?: boolean;
  /** false = it could not be saved. The words stay where they are. */
  onSave: (title: string) => boolean; onClose: () => void; onDelete?: () => void; onFocusAt: (input: Input) => void;
}) {
  const [words, setWords] = useState(start), input = useRef<Input>(null), handled = useRef(false);
  const save = () => {
    const title = cleanTitle(words);
    if (!title || title === start) return true;
    const ok = onSave(title);
    if (ok && keep) setWords('');
    return ok;
  };
  return (
    <View style={styles.row}>
      <View style={[styles.main, styles.words, { alignItems: 'center', paddingVertical: 0 }]}>
        {!onDelete && <View style={[styles.box, { borderColor: t.printSoft, marginTop: 0 }]} />}
        <TextInput
          ref={input} value={words} onChangeText={setWords} autoFocus={focus} maxLength={MAX_TITLE} accessibilityLabel={label}
          placeholder={placeholder} placeholderTextColor={t.printSoft} cursorColor={t.pen} selectionColor={t.pen + '55'} underlineColorAndroid="transparent"
          returnKeyType="done" submitBehavior="submit" {...(Platform.OS === 'web' ? { blurOnSubmit: false } : null)}
          onFocus={() => { handled.current = false; if (input.current) onFocusAt(input.current); }}
          onSubmitEditing={() => { if (!(keep && cleanTitle(words) && save())) input.current?.blur(); }}
          onBlur={() => { if (!handled.current && save()) onClose(); }}
          style={[scale.task, { lineHeight: undefined, fontSize: scale.task.fontSize * previewScale(), color: t.pen, flex: 1, minWidth: 0, minHeight: TOUCH, padding: 0 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
        />
      </View>
      {onDelete && (
        <Press tint={t.print} borderless accessibilityLabel={`Delete ${start}`} onPressIn={() => { handled.current = true; }} onPress={onDelete} style={styles.side}>
          <Icon name="trash" size={20} color={t.print} />
        </Press>
      )}
      <Press tint={t.print} borderless accessibilityLabel="Save" onPress={() => (keep && cleanTitle(words) ? save() : input.current?.blur())} style={styles.side}>
        <Icon name="check" size={22} color={t.spot} />
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: ROW },
  main: { flex: 1, minHeight: ROW, paddingVertical: space.m },
  words: { flexDirection: 'row' },
  box: { width: BOX, height: BOX, borderWidth: 1.4, borderRadius: 1.5, marginRight: GAP },
  side: { width: TOUCH, alignItems: 'center' },
});
