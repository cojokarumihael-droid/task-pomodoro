const assert = require('node:assert/strict');
const Module = require('node:module');
const load = Module._load;
let now = 100000;
Date.now = () => now;
global.window = {setInterval(){},setTimeout,clearTimeout};
global.document = {};
class Stub {}
Module._load = function (id,...args) {
  if (id==='obsidian') return {Plugin:Stub,PluginSettingTab:Stub,Notice:Stub,MarkdownView:Stub};
  return load.call(this,id,...args);
};
const Plugin = require(require('node:path').resolve(process.argv[2]||'task-pomodoro','main.js'));
Module._load = load;
const delay = () => new Promise(resolve => setTimeout(resolve,10));
async function create(initial) {
  const p = new Plugin();
  p.scheduleTick = () => {};
  const ctx = {data:initial, reads:0, rings:0, events:{}};
  const on = (name,fn) => {ctx.events[name] = fn;};
  for (const fn of ['registerEvent','registerDomEvent','registerInterval','addCommand','addRibbonIcon','addSettingTab']) p[fn] = () => {};
  p.createWidget = () => ({draw(){},paint(){},expand(){},closeList(){},openList(){},destroy(){}});
  p.ring = async () => { ctx.rings++; };
  p.loadData = () => ctx.data;
  p.saveData = d => {ctx.data = d;};
  p.app = {
    vault:{on, cachedRead:file => {ctx.reads++; return file.body;}},
    workspace:{on,onLayoutReady:fn=>fn(),getActiveViewOfType:()=>ctx.view}
  };
  ctx.open = (path,body,mode='source') => {
    ctx.view = path ? {file:{path,extension:'md',body}, getMode:()=>mode, editor:{getValue(){ctx.reads++;return body;}}} : null;
    ctx.events['file-open']?.(ctx.view?.file);
    ctx.events['active-leaf-change']?.();
  };
  ctx.open('A.md','- [x] Done\n- [ ] Первая [date:: 2025-01-01] <!-- weekly:abc -->\n- [ ] Вторая');
  await p.onload();
  return {p,ctx};
}

function testReadingReplacement() {
  const {cleanTitle}=require('./tasks');
  const handlers={};
  const section={querySelector:()=>true,querySelectorAll:()=>rows};
  const row=()=>({
    dataset:{task:''},parentElement:section,closest:()=>null,
    classList:{contains:()=>false},querySelector:()=>null
  });
  let rows=[row(),row()];
  const path='Tasks.md';
  const view={file:{path},getMode:()=>'preview',contentEl:{contains:()=>true}};
  const plugin={
    s:{active:false},view:()=>view,
    items:[3,4].map(line=>({path,line,title:'Same task'})),
    registerEditorExtension(){},
    registerDomEvent(target,event,fn){handlers[event]=fn;},
    registerMarkdownPostProcessor(fn){handlers.post=fn;}
  };
  let quick;
  Module._load=(id,...args)=>{
    if (id==='obsidian') return {};
    if (id==='@codemirror/view') return {EditorView:{domEventHandlers:()=>({})}};
    return load.call(Module,id,...args);
  };
  try { quick=new (require('./quick-start'))(plugin,cleanTitle); }
  finally { Module._load=load; }
  handlers.post(section,{sourcePath:path,getSectionInfo:()=>({lineStart:3,lineEnd:4})});
  // Tasks re-renders both list items. No metadata cache is ready at this point.
  rows=[row(),row()];
  const shown=[];
  quick.show=(el,line)=>shown.push(line);
  const hover=()=>handlers.mouseover({target:{closest:()=>rows[1]}});
  hover();
  assert.deepEqual(shown,[4]);
  rows[1].dataset.task='x';
  hover();
  rows[1].dataset.task='';
  plugin.s.active=true;
  hover();
  assert.deepEqual(shown,[4]);
  console.log('PASS: reading view retains the correct duplicate after Tasks replaces the list');
}

async function testLocal170() {
  const {p,ctx}=await create({version:5,sound:'pulse',language:'ru'});
  const minute=60000;
  assert.equal(p.s.breakSound,'same');
  assert.deepEqual(p.s.presets,[]);
  assert.equal(p.canExtend(),false);
  const first=p.items[0], second=p.items[1];
  p.startTask(first,'- [x] Already done');
  assert.equal(p.s.active,false);
  p.startTask(first,ctx.view.editor.getValue());
  assert.equal(p.s.task.title,'Первая');
  assert.equal(p.s.started,now);
  p.startTask(second);
  assert.equal(p.s.task.title,'Первая');
  now+=12500;
  p.extend();
  assert.equal(p.left(now),30*minute-12500);
  const readCount=ctx.reads;
  ctx.open('Other.md','- [ ] Other task');
  p.toggle();
  now+=minute;
  p.extend();
  assert.equal(p.left(now),35*minute-12500);
  assert.equal(p.s.started,0);
  assert.equal(ctx.reads,readCount);
  assert.deepEqual(p.s.minutes,[25,5,15]);
  assert.equal(p.configure({...p.s,breakSound:'invalid'}),false);
  assert.equal(p.configure({...p.s,presets:[[1,0,3]]}),false);
  assert.equal(p.configure({...p.s,minutes:[50,10,30],presets:[[31,7,17]],breakSound:'glass',autoMode:true}),true);
  await p.queue;
  const {p:q}=await create(ctx.data);
  assert.equal(q.s.task.text,first.text);
  assert.deepEqual(q.s.presets,[[31,7,17]]);
  assert.equal(q.left(now),35*minute-12500);
  const played=[];
  delete q.ring;
  q.player.play=async id=>played.push(id);
  q.toggle();
  now+=q.left(now);q.tick();
  assert.equal(q.s.phase,1);
  assert.equal(q.left(now),10*minute);
  q.extend();
  assert.equal(q.left(now),15*minute);
  now+=15*minute;q.tick();
  assert.equal(q.left(now),50*minute);
  assert.deepEqual(played,['pulse','glass']);
  q.configure({...q.s,sound:'off',breakSound:'rise'});
  now+=50*minute;q.extend(); // Already finished. Do not extend the next phase.
  assert.equal(q.left(now),10*minute);
  now+=10*minute;q.tick();
  assert.deepEqual(played,['pulse','glass','rise']);
  q.configure({...q.s,sound:'drop',breakSound:'same'});
  await q.ring(true);
  assert.equal(played.at(-1),'drop');
  q.s.phase=2;
  q.s.count=4;
  q.reset(2);
  q.toggle();
  now+=30*minute;q.tick();
  assert.equal(q.s.phase,0);
  assert.equal(q.s.count,0);
  assert.equal(played.length,5);
  console.log('PASS: hovered task, stale line, +5 while running/paused, presets, migration and alert routing');
}

async function testAutoMode() {
  const {p,ctx}=await create({version:4,minutes:[2,1,3]});
  const minute=60000;
  assert.equal(p.s.autoMode,false);
  const setAuto=autoMode=>p.configure({...p.s,autoMode});
  assert.equal(setAuto('false'),false);
  assert.equal(setAuto(true),true);
  assert.equal(p.s.started,0);
  p.select(p.items[0]);
  const task=p.s.task;
  assert.equal(p.s.started,0);
  p.toggle();
  for(let i=1;i<=4;i++){
    now+=p.left(now)+250;
    p.tick();p.tick();
    assert.equal(p.s.phase,i===4?2:1);
    assert.equal(p.s.count,i);
    assert.equal(p.left(now),(i===4?3:1)*minute-250);
    assert.equal(p.s.started,now-250);
    now+=p.left(now);
    p.tick();
    assert.equal(p.s.phase,0);
    assert.equal(p.s.started,now);
    assert.equal(p.s.task,task);
    assert.equal(ctx.rings,2*i);
  }
  assert.equal(p.s.count,0);
  now+=5000;
  p.toggle();
  now+=3600000;
  p.tick();
  assert.equal(p.left(now),115000);
  assert.equal(p.s.started,0);
  await p.queue;
  const {p:q}=await create(ctx.data);
  assert.equal(q.s.autoMode,true);
  assert.equal(q.s.started,0);
  assert.deepEqual(q.s.task,task);
  q.toggle();
  now+=115000;
  q.tick();
  assert.equal(q.s.phase,1);
  q.skip();
  assert.equal(q.s.started,now);
  await p.finish();
  p.toggle();
  await p.queue;
  // Miss several complete cycles and two boundaries during sleep.
  now+=(14*100+3)*minute+400;
  const {p:r,ctx:after}=await create(ctx.data);
  assert.equal(r.s.phase,0);
  assert.equal(r.s.count,1);
  assert.equal(r.s.task,null);
  assert.equal(r.left(now),2*minute-400);
  assert.equal(after.rings,1);
  assert.equal(r.configure({...r.s,autoMode:false}),true);
  now+=r.left(now);
  r.tick();
  assert.equal(r.s.phase,1);
  assert.equal(r.s.started,0);
  assert.equal(r.configure({...r.s,autoMode:true}),true);
  assert.equal(r.s.started,0);
  console.log('PASS: automatic cycle, pause, skip, delayed ticks, restore and mode switch');
}

async function testPreferences() {
  const {p,ctx} = await create();
  for (const code of ['ru','en','es','fr','de','pt','zh','ja','hi','ar']) {
    assert.ok(p.languages[code],code);
  }
  assert.equal(p.s.language,'en');
  assert.equal(p.t('Пауза'),'Pause');
  assert.equal(p.t('Начать'),'Start');
  for (const language of [undefined,'xx','constructor',...Object.keys(p.languages)]) {
    const {p:loaded} = await create({version:4,language});
    assert.equal(loaded.s.language,Object.hasOwn(p.languages,language) ? language : 'en');
    if (language==='ru') assert.equal(loaded.t('Пауза'),'Пауза');
    loaded.onunload();
  }
  assert.equal(p.s.theme,'Sprout');
  assert.equal(p.s.animations,true);
  assert.equal(p.configure({...p.s,theme:'missing'}),false);
  assert.equal(p.configure({...p.s,animations:1}),false);
  assert.equal(p.s.volume,65);
  assert.equal(p.s.customName,'');
  assert.equal(p.sounds.length,5);
  assert.equal(p.s.sound,p.sounds[0].id);
  assert.equal(new Set(p.sounds.map(sound=>sound.id)).size,5);
  for (const {id,name,src} of p.sounds) {
    assert.equal(typeof id,'string');
    assert.ok(id && id!=='off');
    assert.ok(typeof name==='string' && name.trim());
    assert.match(src,/^data:audio\/[^,]+,.+/);
  }

  const english = {minutes:[25,5,15],language:'en',sound:'off',volume:35};
  const initial = structuredClone(p.s);
  for (const bad of [
    {language:'xx'},{language:''},{language:'constructor'},
    {sound:'missing-sound'},{sound:''},{volume:-1},{volume:101},
    {volume:NaN},{volume:'35'},{minutes:[25,0,15]}
  ]) {
    assert.equal(p.configure({...english,...bad}),false);
    assert.deepEqual(p.s,initial);
  }
  assert.equal(p.configure(english),true);
  assert.match(p.t('Пауза'),/^pause$/i);
  await p.queue;
  assert.equal(ctx.data.language,'en');
  assert.equal(ctx.data.volume,35);
  assert.equal(ctx.data.sound,'off');
  p.select(p.items[0]);
  p.toggle();
  const start = now;
  now += 60000;
  const spanish = {theme:'Tide',animations:false,minutes:[20,4,10],language:'es',sound:p.sounds[4].id,volume:80};
  assert.equal(p.configure(spanish),true);
  assert.match(p.t('Пауза'),/^pausa(r)?$/i);
  assert.equal(p.s.started,start);
  assert.equal(p.left(now),24*60000);
  assert.equal(ctx.rings,0);
  await p.queue;
  p.onunload();
  now += 1500;
  const {p:q,ctx:after} = await create(ctx.data);
  for (const [key,value] of Object.entries(spanish)) assert.deepEqual(q.s[key],value);
  assert.match(q.t('Пауза'),/^pausa(r)?$/i);
  assert.equal(q.s.task.title,'Первая');
  assert.equal(q.s.started,start);
  assert.equal(q.left(now),24*60000-1500);
  assert.equal(after.rings,0);
  now += q.left(now);
  q.tick(); q.tick();
  assert.equal(after.rings,1);
  assert.equal(q.s.total,4*60000);
  q.toggle();
  now += 4*60000;
  q.tick(); q.tick();
  assert.equal(after.rings,2);
  assert.equal(q.s.total,20*60000);
  console.log('PASS: languages, audio choices, configuration, recovery and one alert per phase');
}

async function testMinutes() {
  const {p,ctx} = await create();
  const minute = 60000;
  assert.equal(p.setMinutes([1,180,15]),true);
  await p.queue;
  assert.deepEqual(ctx.data.minutes,[1,180,15]);
  assert.equal(p.s.task,null);
  p.select(p.items[0]);
  assert.equal(p.s.total,minute);
  assert.equal(p.setMinutes([30,6,20]),true);
  assert.equal(p.s.total,30*minute);
  assert.equal(p.s.saved,30*minute);
  const ready = structuredClone(p.s);
  for (const invalid of [null,[],[15,5],[15,5,10,1],[0,5,10],[15,181,10],
    [15,5,1.5],['15',5,10],[15,NaN,10],[15,5,Infinity]]) {
    assert.equal(p.setMinutes(invalid),false);
    assert.deepEqual(p.s,ready);
  }
  p.toggle();
  const started = p.s.started;
  now += 2*minute;
  assert.equal(p.setMinutes([10,3,12]),true);
  assert.equal(p.s.started,started);
  assert.equal(p.s.total,30*minute);
  assert.equal(p.left(now),28*minute);
  p.toggle();
  assert.equal(p.setMinutes([40,7,18]),true);
  now += minute;
  assert.equal(p.s.started,0);
  assert.equal(p.s.total,30*minute);
  assert.equal(p.left(now),28*minute);
  await p.queue;
  const {p:restored} = await create(ctx.data);
  assert.deepEqual(restored.s.minutes,[40,7,18]);
  assert.deepEqual(restored.s.task,ready.task);
  assert.equal(restored.left(now),28*minute);
  for (let i=1;i<=4;i++) {
    restored.toggle();
    now += restored.s.saved;
    restored.tick();
    assert.equal(restored.s.total,(i===4 ? 18 : 7)*minute);
    restored.skip();
    assert.equal(restored.s.total,40*minute);
  }
  console.log('PASS: duration validation, idle, running, paused, reload, custom work and breaks');
}

async function testFreeTimer() {
  const minute = 60000;
  let {p,ctx} = await create();
  assert.equal(p.s.task,null);
  assert.equal(p.s.total,25*minute);
  assert.equal(p.s.saved,p.s.total);
  ctx.open('Empty.md','Нет задач');
  await delay();
  assert.deepEqual(p.items,[]);
  assert.equal(p.setMinutes([20,4,12]),true);
  assert.equal(p.s.total,20*minute);
  assert.equal(p.s.saved,p.s.total);
  let reads = ctx.reads, tab = 0;
  const switchTab = async () => {
    ++tab;
    ctx.open('Note'+tab+'.md','- [ ] Задача '+tab,tab%2 ? 'preview' : 'source');
    await delay();
    ctx.events['editor-change'](ctx.view.editor,ctx.view);
    ctx.events.modify(ctx.view.file);
    assert.equal(ctx.reads,reads);
    assert.equal(p.s.task,null);
  };
  const reload = async () => {
    await p.queue;
    p.onunload();
    ({p,ctx} = await create(ctx.data));
    reads = 0;
    assert.equal(ctx.reads,0);
    assert.equal(p.s.task,null);
  };
  p.toggle();
  assert.equal(p.s.started,now);
  now += minute;
  await switchTab();
  assert.equal(p.setMinutes([24,6,14]),true);
  await reload();
  now += minute;
  assert.equal(p.left(now),18*minute);
  p.toggle();
  assert.equal(p.setMinutes([30,7,16]),true);
  await switchTab();
  await reload();
  now += minute;
  assert.equal(p.s.started,0);
  assert.equal(p.left(now),18*minute);
  assert.deepEqual(p.s.minutes,[30,7,16]);
  for (let i=1;i<=4;i++) {
    p.toggle();
    now += p.s.saved;
    p.tick();
    assert.equal(p.s.phase,i===4 ? 2 : 1);
    assert.equal(p.s.count,i);
    assert.equal(p.s.total,(i===4 ? 16 : 7)*minute);
    await switchTab();
    if (i===4) {
      await reload();
      assert.equal(p.s.phase,2);
      assert.equal(p.s.count,4);
    }
    p.toggle();
    await switchTab();
    now += p.s.total;
    p.tick();
    assert.equal(p.s.phase,0);
    assert.equal(p.s.total,30*minute);
    assert.equal(p.s.started,0);
  }
  assert.equal(p.s.count,0);
  await switchTab();
  await new Promise(resolve => setTimeout(resolve,200));
  assert.equal(ctx.reads,0);
  await p.finish();
  assert.equal(p.s.task,null);
  assert.equal(p.s.started,0);
  assert.equal(p.s.total,30*minute);
  assert.equal(p.s.saved,p.s.total);
  assert.deepEqual(p.items.map(t=>t.title),['Задача '+tab]);
  p.select(p.items[0]);
  assert.equal(p.s.task.path,'Note'+tab+'.md');
  console.log('PASS: free timer, settings, reload, tab switches, breaks, finish and select');
}

async function test190() {
  const {p,ctx}=await create({minutes:[0,0,0],seconds:[3,2,4],cycle:2,autoMode:true});
  assert.equal(p.s.total,3000);
  const tasks=p.tasksInNote('- [ ] First [duration:: 00:05] 🍅 3\n- [ ] Second\n- [ ] Next [duration:: 00:07]','A.md');
  p.s.pending.push(tasks[2]);
  assert.ok(p.choosePlan(tasks.slice(0,2)));
  assert.equal(p.s.total,5000);
  now+=2000;p.toggle();await p.queue;
  const {p:q}=await create(ctx.data);
  assert.equal(q.s.extraTasks.length,1);
  assert.equal(q.s.pending.length,1);
  q.toggle();now+=3000;q.tick();
  assert.equal(q.s.task.title,'Next');
  assert.equal(q.s.phase,1);
  const day=q.s.history[0].day;
  const summary=q.journal.summary(q.s.history,day,'day');
  assert.deepEqual(summary.tasks.map(t=>t.seconds),[3,2]);
  assert.equal(summary.count,1);
  now+=2000;q.tick();
  assert.equal(q.s.total,7000);
  now+=7000;q.tick();
  assert.equal(q.s.phase,2);
  now+=4000;q.tick();
  assert.equal(q.s.count,0);
  now+=2500;q.saveEarly();
  assert.equal(q.s.history.at(-1).partial,true);
  const partial=q.journal.summary(q.s.history,day,'day');
  assert.equal(partial.seconds,14);
  assert.equal(partial.days.get(day),2);
  assert.equal(partial.count,2);
  q.toggle();now+=1200;await q.finish();
  assert.equal(q.s.history.length,3);
  assert.equal(q.s.active,false);
  const {p:r,ctx:rc}=await create({minutes:[0,0,0],seconds:[2,3,4],cycle:1,overtime:true});
  r.toggle();now+=3500;r.tick();r.toggle();
  assert.equal(r.overMs(),1500);assert.equal(rc.rings,1);
  await r.queue;
  const {p:s}=await create(rc.data);
  now+=10000;
  assert.equal(s.overMs(),1500);
  s.toggle();now+=2500;s.endOvertime();s.endOvertime();
  assert.equal(s.s.history.length,1);
  assert.equal(s.s.history[0].seconds,6);
  assert.equal(s.s.phase,2);
  const j={...q.s.journal,log:true,create:true};
  const source='---\r\ntitle: Test\r\n---\r\n~~~\r\n## Pomodoro\r\n~~~\r\nPrivate';
  const write=(body,prev,report=partial)=>q.journal.updateLog(body,j,report,'Free',prev);
  const first=write(source);
  assert.ok(first.body.startsWith(source));
  assert.equal(write(first.body,first.receipt).body,first.body);
  assert.throws(()=>write(first.body.replace('First','Manual'),first.receipt));
  assert.throws(()=>write(source,first.receipt));
  assert.throws(()=>write('## Pomodoro\n## Pomodoro'));
  assert.throws(()=>q.journal.updateLog(source,{...j,create:false},partial,'',null));
  const empty=write(first.body,first.receipt,{rows:[]});
  assert.equal(empty.receipt,'');
  assert.ok(empty.body.includes('Private')&&!empty.body.includes('task-pomodoro:start'));
  for(const instance of [p,q,r,s]) instance.onunload();
  console.log('PASS: precise timers, resumed plan, splits, queue, long break, partial, discard, overtime and journal protection');
}

(async () => {
  await test190();
  testReadingReplacement();
  await testLocal170();
  await testAutoMode();
  await testPreferences();
  await testMinutes();
  await testFreeTimer();
  const {p,ctx} = await create();
  assert.deepEqual(p.items.map(t=>t.title),['Первая','Вторая']);
  ctx.open('B.md','- [x] Done');
  await delay();
  assert.deepEqual(p.items,[]);
  ctx.open(null);
  await delay();
  assert.deepEqual(p.items,[]);
  ctx.open('C.md','- [ ] Основная','preview');
  await delay();
  assert.equal(p.items[0].title,'Основная');
  p.select(p.items[0]);
  const before = ctx.reads;
  const switchTab = async () => {
    ctx.open('Other.md','- [ ] Чужая задача');
    ctx.events['editor-change'](ctx.view.editor,ctx.view);
    ctx.events.modify(ctx.view.file);
    await delay();
    assert.equal(p.s.task.path,'C.md');
    assert.equal(ctx.reads,before);
    assert.equal(p.items.length,0);
  };
  await switchTab();
  p.toggle(); now += 12345;
  await switchTab();
  assert.equal(p.left(now),1487655);
  p.toggle(); now += 60000;
  await switchTab();
  assert.equal(p.left(now),1487655);
  p.toggle(); await p.queue; now += 1000;
  const restored = await create(ctx.data);
  assert.equal(restored.ctx.reads,0);
  assert.equal(restored.p.left(now),1486655);
  assert.equal(restored.p.s.task.path,'C.md');
  for (let i=1;i<=4;i++) {
    if (!p.s.started) p.toggle();
    now += 1600000; p.tick(); p.tick();
    assert.equal(p.s.count,i);
    assert.equal(p.s.total,i===4 ? 900000 : 300000);
    assert.equal(p.s.started,0);
    p.toggle();
    await switchTab();
    now += 900000; p.tick();
    assert.equal(p.s.phase,0);
  }
  assert.equal(p.s.count,0);
  await p.finish();
  assert.equal(p.items[0].title,'Чужая задача');
  // Resolve a preview read after another note was opened and pinned.
  let done;
  ctx.open('Slow.md',new Promise(resolve => {done=resolve;}),'preview');
  await delay();
  ctx.open('Fast.md','- [ ] Новая');
  await delay();
  p.select(p.items[0]);
  p.toggle();
  done('- [ ] Запоздалая');
  await delay();
  assert.equal(p.s.task.path,'Fast.md');
  assert.deepEqual(p.items,[]);
  assert.ok(p.s.started);
  ctx.events.rename({path:'Renamed.md'},'Fast.md');
  assert.equal(p.s.task.path,'Renamed.md');
  const older = {task:{path:'old.md',text:'Старая [priority:: plan]',line:0},saved:67890,total:1500000,started:0,phase:0,count:0};
  const old = await create(older);
  assert.equal(old.p.s.task.title,'Старая');
  assert.equal(old.p.left(now),67890);
  assert.equal(old.ctx.reads,0);
  const idle = await create({...older,saved:1500000});
  assert.equal(idle.p.s.task,null);
  assert.equal(idle.p.items.length,2);
  console.log('PASS: active note, empty state, preview, pin, pause, restore, cycle, stale reads, rename, v1 upgrade');
})();
