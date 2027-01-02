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
const defaults={goal:8,format:'YYYY-MM-DD',folder:'',sync:false,minutesKey:'work-time',countKey:'pomodoros',hours:false,log:false,heading:'Pomodoro',create:false,template:'- {start}–{end} · {task} ({duration})'};
const safeKey=k=>typeof k==='string' && /^[\p{L}\d_][\p{L}\d _-]{0,63}$/u.test(k)
  && !Object.hasOwn(Object.prototype,k) && !['prototype','tags','aliases','cssclasses','position'].includes(k.toLowerCase());

function valid(j) {
  return (!j.log || (j.log===true && typeof j.create==='boolean' && typeof j.heading==='string' && /^[^#<>\r\n]{1,100}$/.test(j.heading) && j.heading.trim() && typeof j.template==='string' && /^[^<>\r\n]{1,240}$/.test(j.template) && j.template.trim())) && Number.isInteger(j.goal) && j.goal>0 && j.goal<=100 &&
    typeof j.format==='string' && j.format.length<=60 && /YYYY/.test(j.format) &&
    /M/.test(j.format) && /D/.test(j.format) && !/[\\/:*?"<>|]/.test(j.format) &&
    typeof j.folder==='string' && !/(^|\/)\.{1,2}(\/|$)|[\\:*?"<>|]/.test(j.folder) &&
    typeof j.hours==='boolean' && typeof j.sync==='boolean' &&
    safeKey(j.minutesKey) && safeKey(j.countKey) && j.minutesKey.toLowerCase()!==j.countKey.toLowerCase();
}
function load(data) {
  const j={...defaults,...data?.journal};
  const history=Array.isArray(data?.history) ? data.history.filter(r=>r && validDay(r.day) &&
    Number.isSafeInteger(r.end) && r.end>0 && Number.isFinite(r.minutes) && r.minutes>0 && r.minutes<=1440 &&
    typeof r.title==='string' && typeof r.path==='string') : [];
  for(const row of history) {
    row.seconds=Math.max(1,Math.round(row.minutes*60));
    if(!Array.isArray(row.tasks) || row.tasks.some(t=>!t || typeof t.title!=='string' || typeof t.path!=='string')) delete row.tasks;
  }
  return {journal:valid(j)?j:{...defaults},history};
}

function record(s,end,ms=s.total,partial=false) {
  const day=dayAt(end);
  const tasks=[s.credit||s.task,...(s.extraTasks||[])].filter(Boolean)
    .map(({title,path,plan,duration})=>({title,path,plan,duration}));
  const seconds=Math.min(86400,Math.max(1,Math.floor(ms/1000)));
  s.history.push({day,end,start:s.focusStart||end-seconds*1000,seconds,minutes:seconds/60,partial,tasks,title:tasks[0]?.title||'',path:tasks[0]?.path||''});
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
  let seconds=0,count=0;
  for(const item of history) {
    if(!item.partial) days.set(item.day,(days.get(item.day)||0)+1);
    if(item.day<start || item.day>end) continue;
    rows.push(item);
    const length=item.seconds??Math.round(item.minutes*60);
    seconds+=length;
    if(!item.partial) count++;
    const group=item.tasks?.length?
      [...new Map(item.tasks.map(t=>[JSON.stringify([t.path,t.title]),t])).values()]:[item];
    group.forEach(({title,path,plan,duration},i)=>{
      const id=JSON.stringify([path,title]);
      if(!tasks.has(id)) tasks.set(id,{title,path,count:0,seconds:0,minutes:0});
      const task=tasks.get(id);
      task.seconds+=Math.floor(length/group.length)+(i<length%group.length?1:0);
      task.minutes=task.seconds/60;
      if(plan) task.plan=plan;
      if(duration) task.duration=duration;
      if(!item.partial) task.count++;
    });
  }
  return {start,end,rows:rows.sort((a,b)=>b.end-a.end),days,minutes:seconds/60,seconds,count,
    tasks:[...tasks.values()].sort((a,b)=>b.seconds-a.seconds)};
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

const wall=ms=>{const d=new Date(ms);return pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());};
const clock=n=>pad(Math.floor(n/60))+':'+pad(n%60);
function updateLog(body,j,report,free,previous) {
  const eol=body.includes('\r\n')?'\r\n':'\n';
  const lines=body.split(eol);
  const begin='<!-- task-pomodoro:start -->',end='<!-- task-pomodoro:end -->';
  const headers=[],starts=[],ends=[];
  let fence='',yaml=lines[0].replace(/^\uFEFF/,'').trim()==='---',comment=false;
  lines.forEach((line,i)=>{
    if(yaml) {if(i && /^(---|\.\.\.)\s*$/.test(line)) yaml=false;return;}
    if(starts.length>ends.length && line!==begin && line!==end) return;
    const run=line.match(/^ {0,3}(\x60{3,}|~{3,})/);
    if(fence){if(run && run[1].startsWith(fence) && line.trim()===run[1]) fence='';return;}
    if(comment){if(line.includes('-->')) comment=false;return;}
    if(run){fence=run[1];return;}
    if(line===begin) {starts.push(i);return;}
    if(line===end) {ends.push(i);return;}
    if(line.includes('<!--') && !line.includes('-->')) comment=true;
    const h=line.match(/^ {0,3}#{1,6}\s+(.+?)\s*$/);
    if(h && h[1]===j.heading) headers.push(i);
  });
  if((previous && !starts.length) || headers.length>1 || starts.length!==ends.length || starts.length>1 || yaml || fence || comment) throw Error();
  const records=report.rows.slice().reverse().map(r=>{
    const sec=r.seconds??Math.round(r.minutes*60);
    const task=(r.tasks?.length?r.tasks:[r]).map(t=>t.title||free).join(' / ').replace(/[\r\n<>]/g,' ');
    const fields={start:wall(r.start||r.end-sec*1000),end:wall(r.end),task,duration:clock(sec),date:r.day};
    return j.template.replace(/\{(start|end|task|duration|date)\}/g,(_,name)=>fields[name]);
  });
  const block=[begin,...records,end].join(eol);
  if(starts.length){
    const from=starts[0],to=ends[0];
    const current=lines.slice(from,to+1).join(eol);
    if(from>=to || (previous!==current && current!==block)) throw Error();
    lines.splice(from,to-from+1);
  }
  if(records.length) {
    const header=headers[0]-(starts[0]<headers[0]?ends[0]-starts[0]+1:0);
    if(header>=0) lines.splice(header+1,0,block);
    else if(j.create) lines.push('','## '+j.heading,block,'');
    else throw Error();
  }
  return {body:lines.join(eol),receipt:records.length?block:''};
}

// Scope writes to an existing, unique file, only after explicit opt-in.
// Keep a receipt for each managed field so a user's manual edits take priority.
async function sync(p,day) {
  const s=p.s, j=s.journal;
  if((!j.sync && !j.log) || p.disposed) return;
  try {
    const report=summary(s.history,day,'day');
    const {rows,minutes,count}=report;
    const name=moment(date(day)).format(j.format);
    if(noteDay(name+'.md',j.format)!==day) throw Error();
    const prefix=j.folder ? j.folder+'/' : '';
    const matches=p.app.vault.getMarkdownFiles().filter(f=>f.basename===name && f.path.startsWith(prefix));
    if(matches.length!==1 || !(matches[0] instanceof TFile)) throw Error();
    const file=matches[0];
    if(j.sync && (rows.length || s.receipts[file.path])) {
    const values={[j.minutesKey]:j.hours ? Math.round(minutes/60*100)/100 : Math.round(minutes*100)/100,[j.countKey]:count};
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
    }
    if(j.log && (rows.length || s.logs[file.path])) {
      let receipt;
      await p.app.vault.process(file,body=>{
        if(p.disposed || j!==s.journal) throw Error();
        const result=updateLog(body,j,report,p.t('Без задачи'),s.logs[file.path]);
        receipt=result.receipt;
        return result.body;
      });
      s.logs[file.path]=receipt;
      p.persist();
    }
  } catch {
    new Notice('Task Pomodoro · '+day+' · '+p.t('Проверьте имя заметки, папку и значения свойств.'),9000);
  }
}
module.exports={updateLog,validDay,load,valid,record,summary,block,sync,dayAt,date,shift,monday,range};
