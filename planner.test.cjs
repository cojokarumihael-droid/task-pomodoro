'use strict';

const assert=require('node:assert/strict');
const test=require('node:test');
const Module=require('node:module');
const {taskAt,tasksInNote,locateTask}=require('./tasks.js');
const originalLoad=Module._load;
let planner;
try {
  Module._load=(name,...args)=>name==='obsidian'?{}:originalLoad(name,...args);
  planner=require('./planner.js');
} finally {
  Module._load=originalLoad;
}

test('Read task plans and overrides in seconds while preserving each source task',()=>{
  const path='Tasks.md';
  const lines=[
    '- [ ] Outline [pomo:: 3] [duration:: 15:00]',
    '- [ ] Draft 🍅 4 [duration:: 00:45]',
    '- [ ] Revise [pomo:: 0] [duration:: 02:65]',
    '- [ ] Review <!-- [pomo:: 5] --> %% [duration:: 10:00] %%',
    '- [x] Outline [pomo:: 3] [duration:: 15:00]'
  ];
  const content=lines.join('\n');
  const items=tasksInNote(content,path);
  assert.deepEqual(items.map(task=>[task.title,task.plan,task.duration]),[
    ['Outline',3,900],['Draft',4,45],['Revise',undefined,undefined],['Review',undefined,undefined]
  ]);
  assert.equal(items[1].text,lines[1].slice(6));
  assert.deepEqual(taskAt(content,path,0),items[0]);
  const done=locateTask(lines[4],items[0]);
  assert.equal(done.raw,lines[4]);
  assert.equal(done.done,true);
  assert.equal(done.duration,900);
});

test('Restore strongly identified tasks, maintain queue order and advance one task',()=>{
  const [a,b,c]=tasksInNote('- [ ] A [pomo:: 2]\n- [ ] B 🍅 1\n- [ ] C','Tasks.md');
  const state={
    active:true,task:a,
    ...planner.restore({active:true,task:a,pending:[b,null,c,b,{...c,line:-1}],extraTasks:[a,c,c]})
  };
  assert.deepEqual(state.pending,[b,c]);
  assert.deepEqual(state.extraTasks,[c]);
  assert.deepEqual(planner.restore({pending:[b],extraTasks:[c]}),{pending:[b],extraTasks:[]});
  let checked=0;
  assert.equal(planner.advance({s:state,checkPinned:()=>++checked}),true);
  assert.deepEqual(state.task,b);
  assert.deepEqual(state.pending,[c]);
  assert.deepEqual(state.extraTasks,[]);
  assert.equal(checked,1);
});

test('Count each credited task once and apportion actual seconds, including partial work',()=>{
  const a={path:'A.md',title:'Shared title'};
  const b={path:'B.md',title:'Shared title'};
  const totals=planner.actuals([
    {...a,minutes:25},
    {...a,seconds:61,tasks:[a,a,b]},
    {...b,seconds:15,partial:true,tasks:[b]},
    {seconds:120,title:'',path:''}
  ]);
  assert.deepEqual(totals.get(JSON.stringify([a.path,a.title])),{sessions:2,completed:2,seconds:1531});
  assert.deepEqual(totals.get(JSON.stringify([b.path,b.title])),{sessions:2,completed:1,seconds:45});
});

test('Pick open tasks from dated notes, due dates, scheduled dates and Dataview date fields',async()=>{
  const day='2026-12-25', paths=[day,'Projects','Undated','Live'].map(name=>name+'.md');
  const files=paths.map(path=>({path,basename:path.slice(0,-3),extension:'md'}));
  const values=[
    '- [ ] Daily',
    '- [ ] Due 📅 2026-12-25\n- [ ] Scheduled ⏳ 2026-12-25\n- [ ] Dataview [date:: 2026-12-25]\n- [x] Done 📅 2026-12-25\n- [ ] Added ➕ 2026-12-25\n- [ ] Other ⏳ 2026-12-30',
    '# No tasks',
    '- [ ] Old'
  ];
  const reads=[];
  const app={
    vault:{
      getMarkdownFiles:()=>files,
      cachedRead:async file=>{
        reads.push(file.path);
        return values[paths.indexOf(file.path)];
      }
    },
    metadataCache:{getFileCache:file=>file.path===paths[1]?{listItems:[{task:' '}]}:{}},
    workspace:{getLeavesOfType:()=>[]}
  };
  const p={app,s:{},tasksInNote,view:()=>({
    file:files[3],getMode:()=>'source',
    editor:{getValue:()=>'- [ ] Unsaved [due:: 2026-12-25]\n- [ ] Hidden %% 📅 2026-12-25 %%'}
  })};
  const items=await planner.todayTasks(p,day,()=>true);
  assert.deepEqual(items.map(task=>task.title),['Daily','Due','Scheduled','Dataview','Unsaved']);
  assert.deepEqual(reads,[paths[0],paths[1]]);
});

test('Discard Today results if the user switches tabs while reading vault notes',async()=>{
  const file={path:'2026-12-25.md',basename:'2026-12-25'};
  let release, current=true;
  const p={s:{},tasksInNote,app:{
    vault:{getMarkdownFiles:()=>[file],cachedRead:()=>new Promise(resolve=>{release=resolve;})},
    workspace:{}
  }};
  const scan=planner.todayTasks(p,'2026-12-25',()=>current);
  current=false;
  release('- [ ] Outdated');
  assert.deepEqual(await scan,[]);
});
