const {Modal,MarkdownRenderChild,setIcon}=require('obsidian');

function el(parent,cls,text,tag='div') {
  const node=parent.ownerDocument.createElement(tag);
  node.className='tpj-'+cls;
  if(text!=null) node.textContent=text;
  parent.appendChild(node);
  return node;
}
function button(parent,label,click,icon,cls='button') {
  const b=el(parent,cls,icon?null:label,'button');
  b.type='button';
  b.setAttribute('aria-label',label);
  if(icon) {
    setIcon(b,icon);
    b.title=label;
  }
  b.onclick=click;
  return b;
}
function labels(p) {
  const lang=p.s.language;
  const formatter=opts=>new Intl.DateTimeFormat(lang,{calendar:'gregory',...opts});
  const short=formatter({month:'short',day:'numeric'}), full=formatter({dateStyle:'medium'});
  const month=formatter({month:'long',year:'numeric'}), time=formatter({timeStyle:'medium'});
  const weekday=formatter({weekday:'short'}), tiny=formatter({month:'short'});
  const date=p.journal.date;
  const minutes=new Intl.NumberFormat(lang,{style:'unit',unit:'minute',unitDisplay:'short'});
  const hours=new Intl.NumberFormat(lang,{style:'unit',unit:'hour',unitDisplay:'short'});
  const seconds=new Intl.NumberFormat(lang,{style:'unit',unit:'second',unitDisplay:'short'});
  const days=new Intl.NumberFormat(lang,{style:'unit',unit:'day',unitDisplay:'short'});
  return {
    short:d=>short.format(date(d)),full:d=>full.format(date(d)),month:d=>month.format(date(d)),
    weekday:d=>weekday.format(date(d)),tiny:d=>tiny.format(date(d)),time:t=>time.format(t),
    days:n=>days.format(n),
    duration:n=>{
      const total=Math.round(n), h=Math.floor(total/3600), m=Math.floor(total/60)%60, s=total%60;
      return [h && hours.format(h),m && minutes.format(m),(s || !total) && seconds.format(s)].filter(Boolean).join(' ');
    }
  };
}
function caption(f,data,period) {
  if(period==='month') return f.month(data.start);
  if(period==='week') return f.short(data.start)+' – '+f.full(data.end);
  return f.full(data.start);
}
function surface(root,p) {
  root.replaceChildren();
  const box=el(root,'report');
  box.lang=p.s.language;
  box.dir=p.s.language==='ar'?'rtl':'ltr';
  return box;
}
function totals(box,p,f,data,period) {
  const bar=el(box,'totals');
  const goal=p.s.journal.goal;
  el(bar,'total',f.duration(rowSeconds(data)));
  const count=el(bar,'count');
  p.themes.tomato(count);
  el(count,'value',data.count+(period==='day'?' / '+goal:'')+' '+p.t('Помодоро'));
  if(period==='day') {
    const track=el(box,'goal',null,'progress');
    track.max=goal;
    track.value=Math.min(data.count,goal);
    track.setAttribute('aria-label',p.t('Цель на день'));
  }
}
function taskLabel(node,p,task) {
  const label=el(node,'title',task.title?p.title(task):p.t('Без задачи'));
  if(task.path) {
    label.title=task.path;
    el(label,'source',task.path.split('/').pop().replace(/\.md$/i,''));
  }
}
function list(box,p,f,data,actions) {
  const items=actions?data.rows:data.tasks;
  const area=el(box,'list');
  if(!items.length) return el(area,'empty',p.t('Нет записей о фокусе'));
  let n=0;
  function page() {
    const end=Math.min(n+20,items.length);
    for(;n<end;n++) {
      const row=items[n];
      if(actions && (!n || items[n-1].day!==row.day)) el(area,'day',f.full(row.day));
      const line=el(area,actions?'line tpj-history-line':'line');
      const stamp=el(line,'stamp',actions?f.time(row.end):'×'+row.count);
      if(actions && row.partial) el(stamp,'partial',p.t('Частичный'));
      const titles=el(line,'titles');
      for(const task of actions?recordTasks(row):[row]) taskLabel(titles,p,task);
      const end=el(line,'record-end');
      el(end,'length',f.duration(rowSeconds(row)));
      if(actions) {
        const controls=el(end,'record-controls');
        button(controls,p.t('Редактировать интервал'),()=>actions.edit(row),'pencil','history-icon');
        button(controls,p.t('Удалить интервал'),()=>actions.remove(row),'trash-2','history-icon');
      }
    }
    if(n<items.length) {
      const more=button(area,p.t('Показать ещё'),()=>{more.remove();page();});
    }
  }
  page();
}

const rowSeconds=row=>row.seconds ?? Math.round(row.minutes*60);
const recordTasks=row=>row.tasks?.length?row.tasks:[{title:row.title,path:row.path}];
const pad=n=>String(n).padStart(2,'0');
function localTime(end) {
  const date=new Date(end);
  return [date.getHours(),date.getMinutes(),date.getSeconds()].map(pad).join(':');
}
function streaks(days,today,shift) {
  const active=[...days].filter(([day,count])=>count>0 && day<=today).map(([day])=>day).sort();
  let best=0,run=0,previous;
  for(const day of active) {
    run=previous===shift(day,-1)?run+1:1;
    best=Math.max(best,run);
    previous=day;
  }
  return {current:previous===today || previous===shift(today,-1)?run:0,best};
}
function showStreaks(box,p,f,data,today) {
  const {current,best}=streaks(data.days,today,p.journal.shift);
  const strip=el(box,'streaks');
  for(const [name,n] of [['Текущая серия',current],['Лучшая серия',best]]) {
    const item=el(strip,'streak');
    el(item,'streak-title',p.t(name));
    el(item,'streak-value',f.days(n));
  }
}
function csvCell(value) {
  const raw=String(value);
  // Spreadsheet apps can evaluate formulas from quoted cells as well.
  const safe=/^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(raw)?"'"+raw:raw;
  return '"'+safe.replace(/"/g,'""')+'"';
}
function historyCsv(rows) {
  const lines=[['Date','End time','Duration (seconds)','Tasks','Note paths','Status']];
  for(const row of rows) {
    const tasks=recordTasks(row);
    lines.push([row.day,localTime(row.end),rowSeconds(row),tasks.map(t=>t.title).join('\n'),
      tasks.map(t=>t.path).join('\n'),row.partial?'Partial':'Completed']);
  }
  return '\uFEFF'+lines.map(line=>line.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
function downloadCsv(box,data) {
  const doc=box.ownerDocument,win=doc.defaultView;
  const url=win.URL.createObjectURL(new win.Blob([historyCsv(data.rows)],{type:'text/csv;charset=utf-8'}));
  const link=el(box,'download',null,'a');
  link.hidden=true;
  link.href=url;
  link.download='pomodoro-'+data.start+(data.end===data.start?'':'_'+data.end)+'.csv';
  try {link.click();}
  finally {
    link.remove();
    win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);
  }
}
function editedRecord(journal,fields,original,now) {
  const {day,seconds,partial}=fields;
  const time=/^\d\d:\d\d$/.test(fields.time)?fields.time+':00':fields.time;
  if(!journal.validDay(day) || !/^\d\d:\d\d:\d\d$/.test(time) ||
    !Number.isSafeInteger(seconds) || seconds<1 ||
    (seconds>86400 && (!original || seconds!==rowSeconds(original)))) return null;
  let end=new Date(day+'T'+time).getTime();
  if(original && day===original.day && time===localTime(original.end)) end=original.end;
  if(!Number.isFinite(end) || end<=0 || (end>now && end!==original?.end) ||
    journal.dayAt(end)!==day || localTime(end)!==time) return null;
  const tasks=fields.tasks.map(task=>({...task,title:task.title.trim()})).filter(task=>task.title);
  const start=original?.start && original.end===end && rowSeconds(original)===seconds?original.start:end-seconds*1000;
  return {day,end,start,minutes:seconds/60,seconds,title:tasks[0]?.title||'',path:tasks[0]?.path||'',partial,tasks};
}
function historyChange(rows,oldRow,newRow) {
  if(!oldRow) return {rows:[...rows,newRow],days:[newRow.day]};
  const index=rows.indexOf(oldRow);
  if(index<0) return null;
  const next=rows.slice();
  next.splice(index,1,...(newRow?[newRow]:[]));
  return {rows:next,days:newRow && newRow.day!==oldRow.day?[oldRow.day,newRow.day]:[oldRow.day]};
}
function formField(parent,name,type,value,attrs={}) {
  const label=el(parent,'form-field',name,'label');
  const input=el(label,'form-input',null,'input');
  input.type=type;
  for(const [key,value] of Object.entries(attrs)) input.setAttribute(key,value);
  input.value=value;
  return input;
}
function historyDialog(p,dialog,selectedDay,original,remove,onSave) {
  const t=k=>p.t(k), now=Date.now();
  dialog.titleEl.textContent=t(remove?'Удалить интервал':original?'Редактировать интервал':'Добавить интервал');
  const box=surface(dialog.contentEl,p);
  box.classList.add('tpj-history-editor');
  const form=el(box,'history-form',null,'form');
  let read;
  if(remove) {
    const f=labels(p);
    el(form,'delete-prompt',t('Удалить эту запись из истории?'),'p');
    el(form,'delete-detail',[f.full(original.day),f.time(original.end),f.duration(rowSeconds(original))].join(' · '));
    for(const task of recordTasks(original)) taskLabel(form,p,task);
    read=()=>null;
  } else {
    const duration=original?rowSeconds(original):p.s.minutes[0]*60+(p.s.seconds?.[0]||0);
    const grid=el(form,'form-grid');
    const day=formField(grid,t('Дата'),'date',original?.day||selectedDay,{required:'',max:p.journal.dayAt(now)});
    const time=formField(grid,t('Время окончания'),'time',localTime(original?.end||now),{required:'',step:'1'});
    const minutes=formField(grid,t('Длительность (мин)'),'number',Math.floor(duration/60),
      {required:'',min:'0',max:Math.max(1440,Math.floor(duration/60)),step:'1',inputmode:'numeric'});
    const seconds=formField(grid,t('Секунды'),'number',duration%60,
      {required:'',min:'0',max:'59',step:'1',inputmode:'numeric'});
    const tasks=el(form,'form-tasks');
    const taskInputs=(original?recordTasks(original):[{title:'',path:''}]).map(task=>{
      const input=formField(tasks,t('Название задачи'),'text',task.title);
      input.placeholder=t('Без задачи');
      if(task.path) {
        const path=el(input.parentElement,'source',task.path);
        path.title=task.path;
      }
      return ()=>({...task,title:input.value});
    });
    const option=el(form,'form-option',null,'label');
    const partial=el(option,'form-check',null,'input');
    partial.type='checkbox';
    partial.checked=!!original?.partial;
    el(option,'option-name',t('Частичный интервал'),'span');
    read=()=>editedRecord(p.journal,{day:day.value,time:time.value,
      seconds:minutes.valueAsNumber*60+seconds.valueAsNumber,tasks:taskInputs.map(get=>get()),
      partial:partial.checked},original,Date.now());
  }
  const error=el(form,'form-error');
  error.setAttribute('role','alert');
  const actions=el(form,'form-actions');
  button(actions,t('Отмена'),()=>dialog.close());
  const submit=el(actions,remove?'form-remove':'form-save',t(remove?'Удалить':'Сохранить'),'button');
  submit.type='submit';
  form.onsubmit=async event=>{
    event.preventDefault();
    if(submit.disabled || p.disposed) return;
    const row=read();
    if(!row && !remove) {
      error.textContent=t('Проверьте дату, время и длительность до 24 часов.');
      return;
    }
    const change=historyChange(p.s.history,original,row);
    if(!change) {
      error.textContent=t('Запись уже изменилась. Откройте её снова.');
      return;
    }
    error.textContent='';
    submit.disabled=true;
    try {
      if(await p.replaceHistory(change.rows,change.days)===false) {
        error.textContent=t('Не удалось сохранить историю.');
        submit.disabled=false;
        return;
      }
      if(!p.disposed) onSave(row);
      dialog.close();
    } catch (reason) {
      console.error('Task Pomodoro',reason);
      error.textContent=t('Не удалось сохранить историю.');
      submit.disabled=false;
    }
  };
}

// Index quarters continuously so a single step also works across New Year.
function quarterOf(day) {
  return Number(day.slice(0,4))*4+Math.floor((Number(day.slice(5,7))-1)/3);
}
function quarterStart(index) {
  return String(Math.floor(index/4)).padStart(4,'0')+'-'+String(index%4*3+1).padStart(2,'0')+'-01';
}
function heatmap(box,p,f,data,day,quarter,move,pick) {
  const {monday,shift,dayAt}=p.journal;
  const today=dayAt(Date.now()),goal=p.s.journal.goal;
  const first=quarterStart(quarter),after=quarterStart(quarter+1),start=monday(first);
  const rtl=box.dir==='rtl';
  const top=el(box,'maphead');
  el(top,'heading',p.t('Тепловая карта'));
  const nav=el(top,'quarters');
  const prev=button(nav,p.t('Предыдущий квартал'),()=>move(-1),rtl?'chevron-right':'chevron-left','qprev');
  prev.disabled=quarter<=4;
  const number=p.s.language==='ru'?['I','II','III','IV'][quarter%4]:String(quarter%4+1);
  const title=el(nav,'quarter',p.t('{n} квартал').replace('{n}',number)+' '+first.slice(0,4));
  title.setAttribute('aria-live','polite');
  const next=button(nav,p.t('Следующий квартал'),()=>move(1),rtl?'chevron-left':'chevron-right','qnext');
  next.disabled=quarter>=quarterOf(today);

  // A quarter takes 13 or 14 Monday-based weeks. Keep both layouts aligned.
  const grid=el(box,'grid');
  grid.dir='ltr';
  function at(node,x,y) {
    node.style.gridColumn=String(x);
    node.style.gridRow=String(y);
  }
  for(const i of [0,2,4,6]) at(el(grid,'axis',f.weekday(shift(start,i))),1,i+2);
  const foot=el(box,'mapfoot');
  const info=el(foot,'info');
  const cells=new Map();
  const hint=d=>f.full(d)+' · '+(data.days.get(d)||0)+' '+p.t('Помодоро');
  const focusDay=day>=first && day<after && day<=today?day:first;
  let count=0;
  for(let i=0;i<98;i++) {
    const d=shift(start,i);
    if(d<first) continue;
    if(d>=after) break;
    const x=Math.floor(i/7)+2,n=data.days.get(d)||0;
    count+=n;
    if(d.endsWith('-01')) {
      const label=el(grid,'axis',f.tiny(d));
      at(label,x,1);
      label.style.gridColumnEnd='span 4';
    }
    const b=button(grid,hint(d),()=>pick(d),null,'cell');
    b.textContent='';
    at(b,x,2+i%7);
    b.dataset.level=String(Math.min(4,Math.ceil(n*4/goal)));
    b.setAttribute('aria-pressed',String(d===day));
    b.disabled=d>today;
    if(!b.disabled && d>=data.start && d<=data.end) b.classList.add('tpj-in-range');
    b.tabIndex=d===focusDay?0:-1;
    b.onmouseenter=b.onfocus=()=>{info.textContent=hint(d);};
    b.onkeydown=e=>{
      const delta={ArrowUp:-1,ArrowDown:1,ArrowLeft:-7,ArrowRight:7}[e.key];
      if(!delta) return;
      e.preventDefault();
      cells.get(shift(d,delta))?.focus();
    };
    cells.set(d,b);
  }
  const reset=()=>{info.textContent=f.short(first)+' – '+f.short(shift(after,-1))+' · '+count+' '+p.t('Помодоро');};
  grid.onmouseleave=grid.onfocusout=reset;
  reset();
  const legend=el(foot,'legend');
  el(legend,'axis','0');
  for(let i=0;i<=4;i++) el(legend,'cell').dataset.level=String(i);
  el(legend,'axis',goal+'+');
}
function open(p,initial,span='day') {
  p.statsModal?.close();
  const {dayAt,shift,summary}=p.journal;
  let day=initial||dayAt(Date.now()),period=span,history=false;
  let quarter=quarterOf(day);
  const modal=new Modal(p.app);
  p.statsModal=modal;
  let editor;
  function showEditor(row,remove=false) {
    editor?.close();
    const dialog=new Modal(p.app);
    editor=dialog;
    dialog.onClose=()=>{if(editor===dialog) editor=null;};
    dialog.onOpen=()=>historyDialog(p,dialog,day,row,remove,saved=>{
      if(!saved || editor!==dialog) return;
      const [start,end]=p.journal.range(day,period);
      if(saved.day>=start && saved.day<=end) return;
      day=saved.day;
      quarter=quarterOf(day);
      draw();
    });
    dialog.open();
  }
  function draw() {
    const today=dayAt(Date.now()), f=labels(p), t=k=>p.t(k);
    modal.titleEl.textContent=t('Статистика');
    const box=surface(modal.contentEl,p);
    const data=summary(p.s.history,day,period);
    const periods=el(box,'tabs');
    for(const [id,title] of [['day','День'],['week','Неделя'],['month','Месяц']]) {
      const btn=button(periods,t(title),()=>{period=id;draw();});
      btn.setAttribute('aria-pressed',String(period===id));
    }
    button(periods,t('Сегодня'),()=>{day=today;quarter=quarterOf(day);period='day';draw();},null,'today');
    const nav=el(box,'nav');
    const change=by=>{
      const target=by<0?shift(data.start,-1):shift(data.end,1);
      day=target>today?today:target;
      draw();
    };
    const rtl=box.dir==='rtl';
    button(nav,t('Назад'),()=>change(-1),rtl?'chevron-right':'chevron-left');
    const picker=el(nav,'picker',caption(f,data,period),'label');
    const input=el(picker,'date',null,'input');
    input.type='date';input.value=day;input.max=today;
    input.setAttribute('aria-label',caption(f,data,period));
    input.onchange=()=>{if(input.value && input.validity.valid){day=input.value;quarter=quarterOf(day);draw();}};
    input.onclick=()=>{if(input.showPicker) try {input.showPicker();} catch {}};
    button(nav,t('Вперёд'),()=>change(1),rtl?'chevron-left':'chevron-right').disabled=data.end>=today;
    totals(box,p,f,data,period);
    showStreaks(box,p,f,data,today);
    heatmap(box,p,f,data,day,quarter,by=>{
      quarter+=by;
      draw();
      const direction=by<0?'.tpj-qprev':'.tpj-qnext';
      const target=modal.contentEl.querySelector(direction+':enabled') ||
        modal.contentEl.querySelector('.tpj-quarters button:enabled');
      target?.focus({preventScroll:true});
    },d=>{
      day=d;period='day';history=true;draw();
      modal.contentEl.querySelector('.tpj-cell[aria-pressed=true]')?.focus({preventScroll:true});
    });
    const tabs=el(box,'tabs');
    for(const [value,name] of [[false,'Задачи'],[true,'История']]) {
      button(tabs,t(name),()=>{history=value;draw();}).setAttribute('aria-pressed',String(history===value));
    }
    const actions=el(tabs,'history-actions');
    if(history) button(actions,t('Добавить интервал'),()=>showEditor(null),null,'history-add');
    button(actions,t('Экспорт CSV'),()=>downloadCsv(box,data),null,'history-export');
    list(box,p,f,data,history?{edit:showEditor,remove:row=>showEditor(row,true)}:null);
  }
  modal.onOpen=()=>{p.reports.add(draw);draw();};
  modal.onClose=()=>{
    editor?.close();
    p.reports.delete(draw);
    if(p.statsModal===modal) p.statsModal=null;
  };
  modal.open();
}
function register(p) {
  p.registerMarkdownCodeBlockProcessor?.('pomodoro',(source,root,ctx)=>{
    const draw=()=>{
      if(p.disposed) return;
      const box=surface(root,p);
      box.classList.add('tpj-embed');
      const config=p.journal.block(source,ctx.sourcePath,p.s.journal.format);
      if(!config) return el(box,'empty',p.t('Проверьте дату и период'));
      const {day,period}=config, f=labels(p);
      const data=p.journal.summary(p.s.history,day,period);
      const head=el(box,'nav');
      el(head,'heading',caption(f,data,period));
      button(head,p.t('Статистика'),()=>open(p,day,period),'bar-chart-3');
      totals(box,p,f,data,period);
      list(box,p,f,data);
    };
    ctx.addChild(new class extends MarkdownRenderChild {
      onload(){p.reports.add(draw);draw();}
      onunload(){p.reports.delete(draw);}
    }(root));
  });
  let day=p.journal.dayAt(Date.now());
  p.registerInterval(window.setInterval(()=>{
    if(!p.reports.size) return;
    const current=p.journal.dayAt(Date.now());
    if(day!==current) {day=current;p.refreshReports();}
  },60000));
}
module.exports={open,register,streaks,historyCsv,editedRecord,historyChange};
