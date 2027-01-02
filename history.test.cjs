const assert=require('node:assert/strict');
const test=require('node:test');
const Module=require('node:module');

class Element {
  constructor(tag='div') {
    this.tag=tag;
    this.children=[];
    this.ownerDocument={createElement:tag=>new Element(tag)};
    this.style={};
    this.dataset={};
    this.className='';
    this.classList={add:name=>{this.className+=' '+name;}};
  }
  get valueAsNumber() {return Number(this.value);}
  setAttribute(name,value) {this[name]=value;}
  appendChild(child) {this.children.push(child);child.parentElement=this;}
  replaceChildren() {this.children=[];}
  find(test) {
    if(test(this)) return this;
    for(const child of this.children) {
      const found=child.find(test);
      if(found) return found;
    }
  }
}
class Modal {
  constructor(app) {
    app.modals.push(this);
    this.titleEl=new Element('h1');
    this.contentEl=new Element();
  }
  open() {this.onOpen();}
  close() {this.onClose();}
}

process.env.TZ='America/New_York';
const load=Module._load;
let journal,stats;
try {
  Module._load=(id,...args)=>id==='obsidian'?{
    Modal,MarkdownRenderChild:class {},setIcon(){}
  }:load.call(Module,id,...args);
  journal=require('./journal');
  stats=require('./stats');
} finally {
  Module._load=load;
}

const {streaks,historyCsv,editedRecord,historyChange}=stats;
const now=new Date('2026-03-10T12:00:00').getTime();
const fields={day:'2026-03-07',time:'19:06:35',seconds:95,partial:false,tasks:[]};
const record=(values={},original)=>editedRecord(journal,{...fields,...values},original,now);

test('Current streak includes today or yesterday and best spans the full history',()=>{
  const days=new Map([
    ['2026-03-10',1],['2026-03-09',0],['2026-03-08',3],['2026-03-07',1],
    ['2026-03-06',2],['2026-03-05',1],['2026-03-11',1]
  ]);
  assert.deepEqual(streaks(days,'2026-03-10',journal.shift),{current:1,best:4});
  assert.deepEqual(streaks(days,'2026-03-09',journal.shift),{current:4,best:4});
  assert.deepEqual(streaks(days,'2026-03-13',journal.shift),{current:0,best:4});
  assert.deepEqual(streaks(new Map(),'2026-03-10',journal.shift),{current:0,best:0});
});

test('Partial history contributes seconds without completing a focus day',()=>{
  const complete=record();
  const partial=record({day:'2026-03-08',time:'03:00:00',seconds:23,partial:true});
  const report=journal.summary([complete,partial],'2026-03-08','week');
  assert.equal(report.rows.length,2);
  assert.equal(report.count,1);
  assert.equal(report.seconds,118);
  assert.deepEqual([...report.days],[['2026-03-07',1]]);
});

test('History CSV preserves exact seconds, quoting, multiple tasks and partial status',()=>{
  const row=record({partial:true,tasks:[
    {title:' =FORMULA("x")',path:'Projects/"Q".md'},
    {title:'第一行,\nsecond line',path:'@someone.md'}
  ]});
  const older={day:row.day,end:row.end,minutes:12,title:'普通',path:'\t=path'};
  assert.equal(historyCsv([row,older]),
    '\uFEFF"Date","End time","Duration (seconds)","Tasks","Note paths","Status"\r\n'+
    '"2026-03-07","19:06:35","95","\'=FORMULA(""x"")\n第一行,\nsecond line","Projects/""Q"".md\n@someone.md","Partial"\r\n'+
    '"2026-03-07","19:06:35","720","普通","\'\t=path","Completed"\r\n');
});

test('Manual and edited entries retain task metadata and support second precision',()=>{
  const tasks=[{title:'  First  ',path:'Tasks.md',plan:5,duration:1500},
    {title:' Second ',path:'Other.md',plan:3}, {title:' ',path:'Removed.md'}];
  const original=record({tasks,partial:true});
  original.end+=934;
  const edited=record({tasks:original.tasks,seconds:104,partial:false},original);
  assert.equal(edited.end,original.end);
  assert.equal(edited.seconds,104);
  assert.equal(edited.minutes,104/60);
  assert.equal(edited.title,'First');
  assert.equal(edited.path,'Tasks.md');
  assert.deepEqual(edited.tasks,[{title:'First',path:'Tasks.md',plan:5,duration:1500},
    {title:'Second',path:'Other.md',plan:3}]);
  assert.equal(edited.partial,false);
});

test('Session input rejects future times, DST gaps, invalid dates and durations',()=>{
  assert.equal(record({day:'2026-02-29'}),null);
  assert.equal(record({day:'2026-03-08',time:'02:05:00'}),null);
  assert.equal(record({day:'2026-03-10',time:'12:00:01'}),null);
  assert.equal(record({time:'24:00:00'}),null);
  assert.equal(record({time:'15:21'}).end,new Date('2026-03-07T15:21:00').getTime());
  for(const seconds of [0,-1,1.5,NaN,86401]) assert.equal(record({seconds}),null);
  assert.equal(record({seconds:86400}).seconds,86400);
});

test('Add, move and delete report which days require synchronization',()=>{
  const first=record(), second=record({day:'2026-03-08',time:'15:00:00'});
  const rows=[first];
  assert.deepEqual(historyChange(rows,null,second),{rows:[first,second],days:[second.day]});
  assert.deepEqual(historyChange(rows,first,second),{rows:[second],days:[first.day,second.day]});
  assert.deepEqual(historyChange(rows,first,null),{rows:[],days:[first.day]});
  assert.equal(historyChange(rows,{...first},second),null);
  assert.deepEqual(rows,[first]);
});

test('History forms update live embeds and preserve history when saving fails',async()=>{
  const reports=new Set(), calls=[], app={modals:[]};
  const plugin={app,reports,journal,t:key=>key,title:task=>task.title,
    themes:{tomato(){}},s:{language:'en',journal:{goal:8},history:[record()],minutes:[25]},
    registerInterval(){},
    registerMarkdownCodeBlockProcessor(_name,process){this.embed=process;},
    async replaceHistory(rows,days) {
      calls.push(days);
      if(this.failSave) return false;
      this.s.history=rows;
      for(const draw of reports) draw();
      return true;
    }
  };
  const previousWindow=global.window;
  try {
    global.window={setInterval(){}};
    stats.register(plugin);
  } finally {
    global.window=previousWindow;
  }
  const display=new Element(), reportDay=fields.day;
  plugin.embed('date: '+reportDay,display,{sourcePath:'Tasks.md',addChild:child=>child.onload()});
  const findClass=(node,name)=>node.find(el=>el.className.split(' ').includes('tpj-'+name));
  const findButton=(modal,label)=>modal.contentEl.find(el=>el.tag==='button' && el['aria-label']===label);
  const submit=dialog=>dialog.contentEl.find(el=>el.tag==='form').onsubmit({preventDefault(){}});
  assert.equal(findClass(display,'value').textContent,'1 / 8 Помодоро');

  stats.open(plugin,reportDay);
  const statsModal=app.modals[0];
  findButton(statsModal,'История').onclick();
  findButton(statsModal,'Добавить интервал').onclick();
  const add=app.modals.at(-1);
  add.contentEl.find(el=>el.type==='text').value='Manual';
  await submit(add);
  assert.equal(findClass(display,'value').textContent,'2 / 8 Помодоро');
  assert.ok(display.find(el=>el.textContent==='Manual'));

  const manualLine=statsModal.contentEl.find(el=>el.className.includes('tpj-history-line') &&
    el.find(child=>child.textContent==='Manual'));
  manualLine.find(el=>el['aria-label']==='Редактировать интервал').onclick();
  const edit=app.modals.at(-1);
  edit.contentEl.find(el=>el.type==='date').value='2026-03-08';
  edit.contentEl.find(el=>el.type==='checkbox').checked=true;
  plugin.failSave=true;
  await submit(edit);
  assert.ok(findClass(edit.contentEl,'form-error').textContent);
  assert.equal(findClass(display,'value').textContent,'2 / 8 Помодоро');
  plugin.failSave=false;
  await submit(edit);
  assert.equal(findClass(display,'value').textContent,'1 / 8 Помодоро');
  assert.equal(plugin.s.history[1].partial,true);

  findButton(statsModal,'Удалить интервал').onclick();
  const remove=app.modals.at(-1);
  assert.equal(plugin.s.history.length,2);
  await submit(remove);
  assert.equal(plugin.s.history.length,1);
  assert.deepEqual(calls,[[reportDay],[reportDay,'2026-03-08'],[reportDay,'2026-03-08'],['2026-03-08']]);
  statsModal.close();
  assert.equal(reports.size,1);
});
