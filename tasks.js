'use strict';

const comments = /<!--.*?(?:-->|$)|%%.*?(?:%%|$)/g;
const tomatoPlan = /🍅\uFE0F?\s*(\d+)(?![\d.,:]\d)(?=\s|$|[.,;!?()[\]])/gu;
const positiveInt = value => Number.isSafeInteger(value) && value > 0;

function planningFields(raw) {
  const visible = raw.replace(comments, ' ').replace(/`+[^`]+`+/g, ' ');
  const counts = visible.matchAll(/[\[(]pomo::\s*(\d+)\s*[\])]/gi);
  const emoji = visible.matchAll(tomatoPlan);
  const plan = Array.from([...counts, ...emoji], m => Number(m[1])).find(positiveInt);
  const durations = visible.matchAll(/[\[(]duration::\s*(\d+):([0-5]\d)\s*[\])]/gi);
  const duration = Array.from(durations, m => Number(m[1]) * 60 + Number(m[2])).find(n=>positiveInt(n) && n<=10800);
  return {...(plan && {plan}), ...(duration && {duration})};
}

// Only the presentation changes. The unmodified task text identifies its source.
function cleanTitle(raw) {
  return raw
    .replace(comments, ' ')
    .replace(/!?\[\[([^\[\]]+)\]\]/g, (_, link) => link.split('|').pop())
    .replace(/!?\[([^\[\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[[^\[\]:]+::[^\]]*\]|\([^():]+::[^)]*\)/g, ' ')
    .replace(tomatoPlan, ' ')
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

function* scanNote(content, path, lastLine = Infinity, includeDone = false) {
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
    const task = body.match(/^-[ \t]+\[([ xX])\][ \t]+(.*)$/);
    if (!task || (!includeDone && task[1]!==' ')) continue;
    const text = task[2].trim();
    if (!text) continue;
    const item={path, line, text, title: cleanTitle(text) || 'Задача без названия', ...planningFields(text)};
    if (includeDone) Object.assign(item,{raw, done:task[1]!==' ', ch:prefix.length+body.indexOf('[')+1});
    yield item;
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

// Keep metadata in the identity. Tasks can append a completion date or
// move a recurring task. A display title alone is never safe for a write.
function withoutCompletion(text) {
  return text.replace(/(?:✅\uFE0F?\s*\d{4}-\d\d-\d\d|[\[(]completion::\s*\d{4}-\d\d-\d\d[\])])/giu,'')
    .replace(/[ \t]+/g,' ').trim();
}
function identity(text) {
  return text.match(/<!--\s*weekly:([a-z0-9-]+)\s*-->/i)?.[0] ||
    text.match(/\^[a-zA-Z0-9-]+$/)?.[0];
}
function locateTask(content,pin) {
  const marker=identity(pin.text), original=withoutCompletion(pin.text);
  const matches=[];
  for(const item of scanNote(content,pin.path,Infinity,true)) {
    if(item.text===pin.text || (marker && identity(item.text)===marker) ||
      (item.done && withoutCompletion(item.text)===original)) {
      if(item.line===pin.line) return item;
      matches.push(item);
    }
  }
  return !pin.duplicate && matches.length===1 ? matches[0] : null;
}

// Tasks supplies its own done date, status and recurrence rules if enabled.
// Never apply a result that would remove the original task or leave it open.
function completionEdit(item,api) {
  if(item.done) return null;
  const {raw,ch,path,line}=item;
  if(api?.executeToggleTaskDoneCommand) {
    const updated=api.executeToggleTaskDoneCommand(raw,path);
    if(typeof updated!=='string' || !updated.split(/\r?\n/).some(s=>/^(?:[ \t]*>)*[ \t]*-[ \t]+\[[xX]\][ \t]+/.test(s))) {
      throw new Error('Unsupported task completion');
    }
    return {line,from:0,to:raw.length,text:updated.replace(/\r\n/g,'\n')};
  }
  return {line,from:ch,to:ch+1,text:'x'};
}
function applyEdit(content,edit) {
  const eol=content.match(/\r\n?|\n/g) || [];
  const lines=content.split(/\r\n?|\n/);
  const raw=lines[edit.line];
  const offset=edit.line===0 && raw.startsWith('\uFEFF')?1:0;
  const replacement=edit.text.replace(/\n/g,eol[edit.line]||eol[0]||'\n');
  lines[edit.line]=raw.slice(0,offset+edit.from)+replacement+raw.slice(offset+edit.to);
  return lines.map((s,i)=>s+(eol[i]||'')).join('');
}

module.exports={cleanTitle,taskAt,tasksInNote,locateTask,completionEdit,applyEdit};
