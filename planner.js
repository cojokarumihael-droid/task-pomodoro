const {Modal,moment,setIcon}=require('obsidian');

const positiveInt=n=>Number.isSafeInteger(n) && n>0;
const taskKey=task=>JSON.stringify([task.path,task.line,task.text]);
const historyKey=task=>JSON.stringify([task.path,task.title]);

function pin(task) {
  if(typeof task?.path!=='string' || !task.path ||
    !Number.isSafeInteger(task.line) || task.line<0 ||
    typeof task.text!=='string' || !task.text ||
    typeof task.title!=='string' || !task.title) return null;
  const {path,line,text,title,plan,duration,duplicate}=task;
  return {path,line,text,title,...(positiveInt(plan) && {plan}),
    ...(positiveInt(duration) && {duration}),...(duplicate===true && {duplicate:true})};
}

function pins(tasks) {
  const seen=new Set(), result=[];
  if(!Array.isArray(tasks)) return result;
  for(const entry of tasks) {
    const task=pin(entry);
    if(!task) continue;
    const key=taskKey(task);
    if(seen.has(key)) continue;
    seen.add(key);
    result.push(task);
  }
  return result;
}

function restore(data) {
  const task=pin(data?.task);
  return {pending:pins(data?.pending),extraTasks:data?.active
    ? pins(data.extraTasks).filter(item=>!task || taskKey(item)!==taskKey(task)) : []};
}

function advance(p) {
  const task=p.s.pending?.shift();
  if(!task) return false;
  p.s.task=task;
  p.s.extraTasks=[];
  p.checkPinned?.(0);
  return true;
}

function actuals(history) {
  const totals=new Map();
  for(const row of history || []) {
    const recorded=Array.isArray(row.tasks) && row.tasks.length ? row.tasks : [row];
    const keys=new Set(recorded.filter(task=>task?.path && task?.title).map(historyKey));
    if(!keys.size) continue;
    const seconds=Number.isFinite(row.seconds)?row.seconds:Math.round(row.minutes*60);
    if(!Number.isFinite(seconds) || seconds<0) continue;
    let remainder=seconds%keys.size;
    for(const key of keys) {
      const task=totals.get(key) || {sessions:0,completed:0,seconds:0};
      ++task.sessions;
      if(!row.partial) ++task.completed;
      task.seconds+=Math.floor(seconds/keys.size)+(remainder-- > 0?1:0);
      totals.set(key,task);
    }
  }
  return totals;
}

function dateMatches(text,day) {
  const visible=text.replace(/<!--.*?(?:-->|$)|%%.*?(?:%%|$)|`+[^`]+`+/g,' ');
  const dates=visible.matchAll(/(?:📅|⏳)\uFE0F?\s*(\d{4}-\d\d-\d\d)(?!\d)|[\[(](?:date|due|scheduled)::\s*(\d{4}-\d\d-\d\d)\s*[\])]/giu);
  return Array.from(dates,match=>match[1] || match[2]).includes(day);
}

function noteMatches(p,file,cache,day) {
  const name=file.basename || file.path.split('/').pop().replace(/\.md$/i,'');
  if(name===day || cache?.frontmatter?.date===day) return true;
  const format=p.s.journal?.format;
  return !!(format && moment && moment(name,format,true).format('YYYY-MM-DD')===day);
}

async function readTasks(p,file,editor) {
  try {
    const content=editor ? editor.getValue() : await p.app.vault.cachedRead(file);
    if(typeof content!=='string') return [];
    const tasks=p.tasksInNote(content,file.path), counts=new Map();
    for(const task of tasks) counts.set(task.text,(counts.get(task.text) || 0)+1);
    for(const task of tasks) if(counts.get(task.text)>1) task.duplicate=true;
    return tasks;
  } catch {
    return [];
  }
}

async function todayTasks(p,day,current) {
  const {vault,metadataCache,workspace}=p.app;
  const files=vault.getMarkdownFiles();
  const editors=new Map();
  const active=p.view?.();
  for(const view of [active,...(workspace.getLeavesOfType?.('markdown') || []).map(leaf=>leaf.view)]) {
    if(view?.file && view.getMode?.()==='source' && view.editor && !editors.has(view.file.path))
      editors.set(view.file.path,view.editor);
  }
  const results=[];
  for(let i=0;i<files.length && current();i+=8) {
    const batch=await Promise.all(files.slice(i,i+8).map(async file=>{
      const cache=metadataCache?.getFileCache?.(file);
      const dated=noteMatches(p,file,cache,day);
      const editor=editors.get(file.path);
      if(!editor && !dated && cache && !cache.listItems?.some(item=>item.task===' ')) return [];
      const tasks=await readTasks(p,file,editor);
      return dated?tasks:tasks.filter(task=>dateMatches(task.text,day));
    }));
    if(current()) for(const tasks of batch) results.push(...tasks);
  }
  return current()?results:[];
}

function element(parent,tag,cls,label) {
  const node=parent.ownerDocument.createElement(tag);
  node.className='tpp-'+cls;
  if(label!=null) node.textContent=label;
  parent.appendChild(node);
  return node;
}

function button(parent,cls,label, action,icon) {
  const node=element(parent,'button',cls,icon?null:label);
  node.type='button';
  if(icon) {
    node.title=label;
    node.setAttribute('aria-label',label);
    setIcon(node,icon);
  }
  node.onclick=action;
  return node;
}

function clock(seconds) {
  const rounded=Math.round(seconds);
  return Math.floor(rounded/60)+':'+String(rounded%60).padStart(2,'0');
}

function taskDetails(parent,p,task,totals) {
  const name=element(parent,'span','task-title',p.title(task));
  name.dir='auto';
  const source=element(parent,'span','task-source',task.path);
  source.dir='auto';
  const {completed,seconds}=totals.get(historyKey(task)) || {completed:0,seconds:0};
  const details=element(parent,'span','task-details');
  const count=task.plan?completed+' / '+task.plan:completed;
  const pomodoros=element(details,'span','value',count+' '+p.t('Помодоро'));
  pomodoros.dir='auto';
  if(task.plan || task.duration) {
    const length=task.duration || (p.s.minutes[0]*60+(p.s.seconds?.[0] || 0));
    const planned=clock((task.plan || 1)*length);
    const time=element(details,'span','times');
    const estimate=element(time,'span','value',p.t('План')+' '+planned);
    estimate.dir='auto';
    const elapsed=element(time,'span','value',p.t('Факт')+' '+clock(seconds));
    elapsed.dir='auto';
  } else if(seconds) {
    const elapsed=element(details,'span','value',p.t('Факт')+' '+clock(seconds));
    elapsed.dir='auto';
  }
  if(task.plan) {
    const progress=element(parent,'progress','progress');
    progress.value=completed;
    progress.max=task.plan;
    progress.setAttribute('aria-label',p.t('Прогресс задачи')+' · '+p.title(task));
  }
}

class Planner extends (Modal || class {}) {
  constructor(p) {
    super(p.app);
    this.p=p;
    this.tab='note';
    this.selected=new Map();
    this.items=[];
    this.revision=0;
  }
  onOpen() {
    const p=this.p, root=this.contentEl;
    root.replaceChildren();
    this.panel=element(root,'section','panel');
    this.panel.lang=p.s.language;
    this.panel.dir=p.s.language==='ar'?'rtl':'ltr';
    element(this.panel,'h2','heading',p.t('Планирование задач'));
    this.session=element(this.panel,'section','section');
    this.queue=element(this.panel,'section','section');
    const section=element(this.panel,'section','section');
    const tabs=element(section,'div','tabs');
    this.noteTab=button(tabs,'tab',p.t('Текущая заметка'),()=>this.load('note'));
    this.todayTab=button(tabs,'tab',p.t('Сегодня'),()=>this.load('today'));
    const reload=button(tabs,'icon',p.t('Обновить список'),()=>this.load(this.tab),'refresh-cw');
    reload.classList.add('tpp-reload');
    this.list=element(section,'div','list');
    this.list.setAttribute('aria-busy','false');
    this.actions=element(section,'div','actions');
    this.startButton=button(this.actions,'start',p.t('Начать фокус'),()=>{
      if(!p.s.active && this.selected.size && p.choosePlan([...this.selected.values()])!==false) this.close();
    });
    this.addButton=button(this.actions,'add',p.t('Добавить в очередь'),()=>this.add());
    this.sync();
    void this.load('note');
  }
  onClose() {
    ++this.revision;
    this.panel=null;
    this.contentEl.replaceChildren();
    if(this.p.plannerModal===this) this.p.plannerModal=null;
  }
  async load(tab) {
    const p=this.p, revision=++this.revision;
    const isCurrent=()=>revision===this.revision && !!this.panel && !p.disposed;
    this.tab=tab;
    this.selected.clear();
    this.items=[];
    this.noteTab.setAttribute('aria-pressed',String(tab==='note'));
    this.todayTab.setAttribute('aria-pressed',String(tab==='today'));
    this.list.replaceChildren();
    this.list.setAttribute('aria-busy','true');
    element(this.list,'div','status',p.t('Загрузка задач…')).setAttribute('role','status');
    this.syncActions();
    const file=tab==='note'?p.view?.()?.file:null;
    try {
      const items=tab==='today'
        ? await todayTasks(p,p.journal.dayAt(Date.now()),isCurrent)
        : file?.extension==='md' ? await readTasks(p,file,p.taskEditor?.(file)) : [];
      if(!isCurrent()) return;
      this.items=items;
      this.drawList();
    } catch (error) {
      if(!isCurrent()) return;
      this.list.replaceChildren();
      element(this.list,'div','status',p.t('Не удалось загрузить задачи')).setAttribute('role','status');
      console.error('Task Pomodoro',error);
    } finally {
      if(isCurrent()) this.list.setAttribute('aria-busy','false');
    }
  }
  drawList() {
    const p=this.p;
    this.list.replaceChildren();
    if(!this.items.length) element(this.list,'div','status',p.t('Нет открытых задач'));
    for(const task of this.items) {
      const row=element(this.list,'label','choice');
      const input=element(row,'input','checkbox');
      input.type='checkbox';
      const key=taskKey(task);
      input.checked=this.selected.has(key);
      input.onchange=()=>{
        if(input.checked) this.selected.set(key,task);
        else this.selected.delete(key);
        this.syncActions();
      };
      taskDetails(element(row,'span','body'),p,task,this.totals);
    }
  }
  sync() {
    if(!this.panel) return;
    const p=this.p, s=p.s;
    const stamp=JSON.stringify([s.active,s.task,s.extraTasks,s.pending,s.history?.length,s.history?.at(-1)?.end]);
    if(stamp===this.stamp && this.rows===s.history) return;
    const changedHistory=this.history!==s.history?.length || this.rows!==s.history;
    this.rows=s.history;
    this.stamp=stamp;
    this.history=s.history?.length;
    this.totals=actuals(s.history);
    this.session.replaceChildren();
    const activeTasks=[s.task,...(s.extraTasks || [])].filter(Boolean);
    if(activeTasks.length) {
      element(this.session,'h3','subheading',p.t('Текущие задачи'));
      for(const task of activeTasks) {
        taskDetails(element(this.session,'div','body'),p,task,this.totals);
      }
    }
    this.drawQueue();
    this.syncActions();
    if(changedHistory && this.items.length) this.drawList();
  }
  syncActions() {
    const {pending,active}=this.p.s;
    const queued=new Set(pending.map(taskKey));
    this.startButton.disabled=active || !this.selected.size;
    this.addButton.disabled=![...this.selected.keys()].some(key=>!queued.has(key));
  }
  add() {
    const p=this.p;
    p.s.pending=pins([...p.s.pending,...this.selected.values()]);
    this.selected.clear();
    this.drawList();
    p.change();
    this.sync();
    this.syncActions();
  }
  drawQueue() {
    const p=this.p, {active,pending}=p.s;
    this.queue.replaceChildren();
    const heading=element(this.queue,'div','section-heading');
    element(heading,'h3','subheading',p.t('Очередь задач'));
    if(!pending.length) {
      element(this.queue,'div','status',p.t('Очередь пуста'));
      return;
    }
    const next=button(heading,'next',p.t('Начать следующую'),()=>{
      if(p.s.active) return;
      const task=p.s.pending.shift();
      if(!task) return;
      if(p.choosePlan([task])===false) p.s.pending.unshift(task);
      else this.close();
    });
    next.disabled=active;
    const list=element(this.queue,'ol','queue-list');
    pending.forEach((task,i)=>{
      const row=element(list,'li','queue-row');
      taskDetails(element(row,'div','body'),p,task,this.totals);
      const controls=element(row,'div','queue-controls');
      const edit=direction=>{
        const index=p.s.pending.indexOf(task), position=index+direction;
        if(index<0 || (direction && (position<0 || position>=p.s.pending.length))) return;
        p.s.pending.splice(index,1);
        if(direction) p.s.pending.splice(position,0,task);
        p.change();
        this.sync();
        const target=this.queue.querySelectorAll('.tpp-queue-row')[Math.min(position,p.s.pending.length-1)];
        (target?.querySelector('button:not(:disabled)') || this.noteTab).focus();
      };
      button(controls,'icon',p.t('Выше'),()=>edit(-1),'arrow-up').disabled=i===0;
      button(controls,'icon',p.t('Ниже'),()=>edit(1),'arrow-down').disabled=i===pending.length-1;
      button(controls,'icon',p.t('Убрать из очереди'),()=>edit(0),'x');
    });
  }
}

function mount(p,root) {
  if(!Modal || p.disposed) return;
  p.plannerModal?.sync();
  const label=p.t('Планирование задач');
  const control=button(root,'widget-button',null,()=>{
    if(p.plannerModal) return;
    p.plannerModal=new Planner(p);
    p.plannerModal.open();
  });
  const icon=element(control,'span','widget-icon');
  icon.setAttribute('aria-hidden','true');
  setIcon(icon,'list-todo');
  element(control,'span','widget-text',label);
  if(p.s.pending?.length) element(control,'span','widget-count',p.s.pending.length);
  control.setAttribute('aria-haspopup','dialog');
}

module.exports={mount,restore,advance,actuals,dateMatches,todayTasks};
