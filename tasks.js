'use strict';

// Only the presentation changes. The unmodified task text identifies its source.
function cleanTitle(raw) {
  return raw
    .replace(/<!--.*?(?:-->|$)|%%.*?(?:%%|$)/g, ' ')
    .replace(/!?\[\[([^\[\]]+)\]\]/g, (_, link) => link.split('|').pop())
    .replace(/!?\[([^\[\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[[^\[\]:]+::[^\]]*\]|\([^():]+::[^)]*\)/g, ' ')
    .replace(/(?:📅|⏳|🛫|➕|✅|❌|🗓)\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu, ' ')
    .replace(/(?:🔺|⏫|🔼|🔽|⏬|🔻)\uFE0F?/gu, ' ')
    .replace(/\s+\^[a-zA-Z0-9-]+\s*$/, '')
    .replace(/(\*\*|__|~~|`)(.+?)\1/g, '$2')
    .replace(/\s+/g, ' ')
    .trim();
}

// Track comments between lines, including comments after a visible task.
// Ignore comment delimiters inside inline code.
function nextComment(line, end) {
  if (!end && !line.includes('<!--') && !line.includes('%%')) return '';
  let from = 0;
  const marker = /<!--|%%|`+[^`]+`+/g;
  while (from < line.length) {
    if (end) {
      const close = line.indexOf(end, from);
      if (close < 0) return end;
      from = close + end.length;
      end = '';
    } else {
      marker.lastIndex = from;
      const match = marker.exec(line);
      if (!match) break;
      if (match[0] === '<!--') end = '-->';
      if (match[0] === '%%') end = '%%';
      from = marker.lastIndex;
    }
  }
  return end;
}

function* scanNote(content, path, lastLine = Infinity) {
  const lines = content.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  let yaml = /^---[ \t]*$/.test(lines[0]);
  let fence = null;
  let comment = '';
  for (let line = 0; line < lines.length && line <= lastLine; ++line) {
    const raw = lines[line];
    if (yaml) {
      if (line && /^(?:---|\.\.\.)[ \t]*$/.test(raw)) yaml = false;
      continue;
    }

    // Nested tasks and callouts may be indented or start with several ">".
    const prefix = raw.match(/^(?:[ \t]*>)*[ \t]*/)[0];
    const depth = prefix.split('>').length - 1;
    const body = raw.slice(prefix.length);
    if (fence && depth < fence.depth) fence = null;
    if (fence) {
      if (depth === fence.depth && fence.close.test(body)) fence = null;
      continue;
    }
    if (!comment) {
      const open = body.match(/^(?:[-+*]\s+|\d+[.)]\s+)?(`{3,}|~{3,})/);
      if (open) {
        const run = open[1];
        fence = {depth, close: new RegExp('^' + run[0] + '{' + run.length + ',}[ \\t]*$')};
        continue;
      }
    }
    const hidden = Boolean(comment);
    comment = nextComment(body, comment);
    if (hidden) continue;
    const task = body.match(/^-[ \t]+\[ \][ \t]+(.*)$/);
    if (!task) continue;
    const text = task[1].trim();
    if (text) yield {path, line, text, title: cleanTitle(text) || 'Задача без названия'};
  }
}

function tasksInNote(content, path) {
  return Array.from(scanNote(content, path));
}

function taskAt(content, path, line) {
  if (!Number.isInteger(line) || line < 0) return null;
  for (const task of scanNote(content, path, line)) {
    if (task.line === line) return task;
  }
  return null;
}

module.exports = {cleanTitle, taskAt, tasksInNote};
