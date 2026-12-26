// Use local calendar days. Never parse an ISO day as a UTC timestamp.
const {TFile, Notice, moment} = require('obsidian');
const pad=n=>String(n).padStart(2,'0');
const key=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const dayAt=ms=>key(new Date(ms));
const date=day=>new Date(day+'T12:00:00');
const shift=(day,n)=>{
  const d=date(day);
  d.setDate(d.getDate()+n);
  return key(d);
};
const validDay=day=>typeof day==='string' && /^\d{4}-\d\d-\d\d$/.test(day) && dayAt(date(day))===day;
const monday=day=>shift(day,-((date(day).getDay()+6)%7));
const defaults={goal:8,format:'YYYY-MM-DD',folder:'',sync:false,minutesKey:'work-time',countKey:'pomodoros',hours:false};
const safeKey=k=>typeof k==='string' && /^[\p{L}\d_][\p{L}\d _-]{0,63}$/u.test(k)
  && !Object.hasOwn(Object.prototype,k) && !['prototype','tags','aliases','cssclasses','position'].includes(k.toLowerCase());

function valid(j) {
  return Number.isInteger(j.goal) && j.goal>0 && j.goal<=100 &&
    typeof j.format==='string' && j.format.length<=60 && /YYYY/.test(j.format) &&
    /M/.test(j.format) && /D/.test(j.format) && !/[\\/:*?"<>|]/.test(j.format) &&
    typeof j.folder==='string' && !/(^|\/)\.{1,2}(\/|$)|[\\:*?"<>|]/.test(j.folder) &&
    typeof j.hours==='boolean' && typeof j.sync==='boolean' &&
    safeKey(j.minutesKey) && safeKey(j.countKey) && j.minutesKey.toLowerCase()!==j.countKey.toLowerCase();
}
function load(data) {
  const j={...defaults,...data?.journal};
  const history=Array.isArray(data?.history) ? data.history.filter(r=>r && validDay(r.day) &&
    Number.isSafeInteger(r.end) && r.end>0 && Number.isInteger(r.minutes) && r.minutes>0 && r.minutes<=999 &&
    typeof r.title==='string' && typeof r.path==='string') : [];
  return {journal:valid(j)?j:{...defaults},history};
}

function record(s,end) {
  const day=dayAt(end);
  const task=s.task||s.credit;
  s.history.push({day,end,minutes:Math.round(s.total/60000),title:task?.title||'',path:task?.path||''});
  return day;
}

function range(day,period) {
  if(period==='week') return [monday(day),shift(monday(day),6)];
  if(period==='month') {
    const start=day.slice(0,8)+'01', d=date(start);
    d.setMonth(d.getMonth()+1,0);
    return [start,key(d)];
  }
  return [day,day];
}
function summary(history,day,period) {
  const [start,end]=range(day,period);
  const rows=[],tasks=new Map(),days=new Map();
  let minutes=0;
  for(const item of history) {
    days.set(item.day,(days.get(item.day)||0)+1);
    if(item.day<start || item.day>end) continue;
    rows.push(item);
    minutes+=item.minutes;
    const id=JSON.stringify([item.path,item.title]);
    if(!tasks.has(id)) tasks.set(id,{title:item.title,path:item.path,count:0,minutes:0});
    const task=tasks.get(id);
    task.minutes+=item.minutes;
    task.count++;
  }
  return {start,end,rows:rows.sort((a,b)=>b.end-a.end),days,minutes,
    tasks:[...tasks.values()].sort((a,b)=>b.minutes-a.minutes)};
}
function noteDay(path,format) {
  const name=path.split('/').pop().replace(/\.md$/i,'');
  if(validDay(name)) return name;
  const parsed=moment(name,format,true);
  return parsed.isValid()?key(parsed.toDate()):null;
}
function block(source,path,format) {
  const options={};
  for(const line of source.split(/\r?\n/)) {
    if(!line.trim()) continue;
    const match=line.match(/^\s*(period|date)\s*:\s*(\S+)\s*$/);
    if(!match) return null;
    options[match[1]]=match[2];
  }
  const period=options.period||'day';
  if(!['today','day','week','month'].includes(period)) return null;
  let day=dayAt(Date.now());
  if(options.date && options.date!=='today' && options.date!=='note') day=options.date;
  else if(options.date==='note' || (!options.date && period!=='today')) {
    day=noteDay(path,format) || (options.date==='note'?null:day);
  }
  return validDay(day)?{day,period:period==='today'?'day':period}:null;
}

// Scope writes to an existing, unique file, only after explicit opt-in.
// Keep a receipt for each managed field so a user's manual edits take priority.
async function sync(p,day) {
  const s=p.s, j=s.journal;
  if(!j.sync || p.disposed) return;
  try {
    const {rows,minutes}=summary(s.history,day,'day');
    if(!rows.length) return;
    const name=moment(date(day)).format(j.format);
    if(noteDay(name+'.md',j.format)!==day) throw Error();
    const prefix=j.folder ? j.folder+'/' : '';
    const matches=p.app.vault.getMarkdownFiles().filter(f=>f.basename===name && f.path.startsWith(prefix));
    if(matches.length!==1 || !(matches[0] instanceof TFile)) throw Error();
    const file=matches[0];
    const values={[j.minutesKey]:j.hours ? Math.round(minutes/60*100)/100 : minutes,[j.countKey]:rows.length};
    const old=s.receipts[file.path]||{};
    await p.app.fileManager.processFrontMatter(file,fm=>{
      if(p.disposed || j!==s.journal) throw Error();
      for(const field of Object.keys(values)) {
        const value=fm[field];
        if(Object.hasOwn(old,field)) {
          if(value!==old[field] && value!==values[field]) throw Error();
        } else if(value!=null && value!=='' && value!==values[field]) throw Error();
      }
      Object.assign(fm,values);
    });
    s.receipts[file.path]=values;
    p.persist();
  } catch {
    new Notice('Task Pomodoro · '+day+' · '+p.t('Проверьте имя заметки, папку и значения свойств.'),9000);
  }
}
module.exports={load,valid,record,summary,block,sync,dayAt,date,shift,monday,range};
