'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {cleanTitle, tasksInNote, taskAt} = require('./tasks.js');
const path = 'Проекты/План.md';

test('Clean Dataview fields and a weekly calendar ID without changing the source identity', () => {
  const title = 'Подготовить план проекта';
  const text = title + ' [date:: 2025-01-01] [priority:: plan] <!-- weekly:00000000-0000-4000-8000-000000000001 -->';
  const note = '# План\r\n\t- [ ] ' + text + '\r\n';
  const expected = {path, line: 1, text, title};
  assert.deepEqual(tasksInNote(note, path), [expected]);
  assert.deepEqual(taskAt(note, path, 1), expected);
});

test('Ignore front matter, fences, comments, closed and custom-status tasks', () => {
  const note = [
    '\uFEFF---', '- [ ] yaml', '---',
    '%%', '- [ ] hidden', '%%',
    '<!-- test', '- [ ] hidden', '-->',
    '  - [x] done', '- [X] done', '- [>] deferred', '- [ ]   ',
    '````markdown', '- [ ] example', '```', '- [ ] still code', '````',
    '> ~~~md', '> - [ ] example', '> ~~~',
    '- ```markdown', '  - [ ] example', '  ```',
    'обычный текст - [ ] фрагмент', '  - [ ] Первый', '> > - [ ] Второй',
  ].join('\n');
  assert.deepEqual(tasksInNote(note, path).map(t => t.title), ['Первый', 'Второй']);
  for (let i = 0; i < 25; ++i) assert.equal(taskAt(note, path, i), null);
  assert.equal(taskAt(note, path, 26).title, 'Второй');
});

test('Duplicate titles remain individually addressable by line', () => {
  const note = '- [ ] Звонок\n- [ ] Звонок\n';
  assert.deepEqual(tasksInNote(note, path).map(t => t.line), [0, 1]);
  assert.equal(taskAt(note, path, 1).line, 1);
  assert.equal(taskAt(note, path, 2), null);
  assert.equal(taskAt(note, path, -1), null);
  assert.deepEqual(tasksInNote('', path), []);
});

test('Keep visible link labels, emoji and literal brackets, drop task metadata', () => {
  assert.equal(cleanTitle('📕 **Читать** [[Книги/Мир|Мир]] [глава](ref) 🔺 📅 2026-02-01 ^block-3'), '📕 Читать Мир глава');
  assert.equal(cleanTitle('Открыть [черновик] (owner:: [[Аня]]) %% internal %%'), 'Открыть [черновик]');
  assert.equal(cleanTitle('Проверить foo_bar и [[Заметка]]'), 'Проверить foo_bar и Заметка');
});

test('Unclosed quote-local fence does not leak into the note', () => {
  const note = '> ```md\n> - [ ] Не видно\n- [ ] Видно';
  assert.deepEqual(tasksInNote(note, path).map(t => t.title), ['Видно']);
});
