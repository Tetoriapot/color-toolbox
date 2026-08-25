'use client';

import { useRef } from 'react';
import { bestTextColor, formatHex, formatRgb } from './color-utils';
import { COLOR_ROLE_LABELS, type ColorRole, type StoredColor } from './project-data';

type SemanticColorRowProps = {
  item: StoredColor;
  index: number;
  onPatch: (id: string, patch: Partial<Pick<StoredColor, 'name' | 'role' | 'note' | 'locked'>>, label: string) => void;
  onDraft: (id: string, patch: Partial<Pick<StoredColor, 'name' | 'note'>>) => void;
  onCommitDraft: (id: string, before: Partial<Pick<StoredColor, 'name' | 'note'>>, after: Partial<Pick<StoredColor, 'name' | 'note'>>, label: string) => void;
};

export default function SemanticColorRow({ item, index, onPatch, onDraft, onCommitDraft }: SemanticColorRowProps) {
  const nameStartRef = useRef(item.name);
  const noteStartRef = useRef(item.note);

  return (
    <article className={item.locked ? 'semantic-color-row is-locked' : 'semantic-color-row'}>
      <div className="semantic-row-identity">
        <span className="semantic-row-swatch" style={{ backgroundColor: formatRgb(item.color, true), color: bestTextColor(item.color) }}>{index + 1}</span>
        <div><code>{formatHex(item.color)}</code><small>{item.locked ? '固定中' : '編集可能'}</small></div>
      </div>
      <label><span>色の名前</span><input value={item.name} maxLength={60} placeholder="例：ブランドブルー" onFocus={() => { nameStartRef.current = item.name; }} onChange={(event) => onDraft(item.id, { name: event.target.value })} onBlur={(event) => onCommitDraft(item.id, { name: nameStartRef.current }, { name: event.currentTarget.value.trim().slice(0, 60) }, '色の名前を変更')} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>
      <label><span>用途・役割</span><select value={item.role} onChange={(event) => onPatch(item.id, { role: event.target.value as ColorRole }, '色の役割を変更')}>{Object.entries(COLOR_ROLE_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
      <label className="semantic-note-field"><span>メモ</span><input value={item.note} maxLength={240} placeholder="使用箇所や注意点" onFocus={() => { noteStartRef.current = item.note; }} onChange={(event) => onDraft(item.id, { note: event.target.value })} onBlur={(event) => onCommitDraft(item.id, { note: noteStartRef.current }, { note: event.currentTarget.value.trim().slice(0, 240) }, '色のメモを変更')} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} /></label>
      <button className="semantic-lock-button" type="button" aria-pressed={item.locked} onClick={() => onPatch(item.id, { locked: !item.locked }, item.locked ? '色の固定を解除' : '色を固定')}><span aria-hidden="true">{item.locked ? '🔒' : '🔓'}</span>{item.locked ? '固定を解除' : '固定する'}</button>
    </article>
  );
}
