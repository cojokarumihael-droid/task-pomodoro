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
  if(icon) setIcon(b,icon);
  b.onclick=click;
  return b;
}
function labels(p) {
  const lang=p.s.language;
  const formatter=opts=>new Intl.DateTimeFormat(lang,{calendar:'gregory',...opts});
  const short=formatter({month:'short',day:'numeric'}), full=formatter({dateStyle:'medium'});
  const month=formatter({month:'long',year:'numeric'}), time=formatter({timeStyle:'short'});
  const weekday=formatter({weekday:'short'}), tiny=formatter({month:'short'});
  const date=p.journal.date;
  const minutes=new Intl.NumberFormat(lang,{style:'unit',unit:'minute',unitDisplay:'short'});
  const hours=new Intl.NumberFormat(lang,{style:'unit',unit:'hour',unitDisplay:'short'});
  return {
    short:d=>short.format(date(d)),full:d=>full.format(date(d)),month:d=>month.format(date(d)),
    weekday:d=>weekday.format(date(d)),tiny:d=>tiny.format(date(d)),time:t=>time.format(t),
    duration:m=>m<60?minutes.format(m):hours.format(Math.floor(m/60))+(m%60?' '+minutes.format(m%60):'')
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
  el(bar,'total',f.duration(data.minutes));
  const count=el(bar,'count');
  p.themes.tomato(count);
  el(count,'value',data.rows.length+(period==='day'?' / '+goal:'')+' '+p.t('Помодоро'));
  if(period==='day') {
    const track=el(box,'goal',null,'progress');
    track.max=goal;
    track.value=Math.min(data.rows.length,goal);
    track.setAttribute('aria-label',p.t('Цель на день'));
  }
}
function list(box,p,f,data,history=false) {
  const items=history?data.rows:data.tasks;
  const area=el(box,'list');
  if(!items.length) return el(area,'empty',p.t('Нет завершённых интервалов'));
  let n=0;
  function page() {
    const end=Math.min(n+20,items.length);
    for(;n<end;n++) {
      const row=items[n];
      if(history && (!n || items[n-1].day!==row.day)) el(area,'day',f.full(row.day));
      const line=el(area,'line');
      el(line,'stamp',history?f.time(row.end):'×'+row.count);
      const label=el(line,'title',row.title?p.title(row):p.t('Без задачи'));
      if(row.path) {
        label.title=row.path;
        el(label,'source',row.path.split('/').pop().replace(/\.md$/i,''));
      }
      el(line,'length',f.duration(row.minutes));
    }
    if(n<items.length) {
      const more=button(area,p.t('Показать ещё'),()=>{more.remove();page();});
    }
  }
  page();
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
    list(box,p,f,data,history);
  }
  modal.onOpen=()=>{p.reports.add(draw);draw();};
  modal.onClose=()=>{p.reports.delete(draw);p.statsModal=null;};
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
module.exports={open,register};
