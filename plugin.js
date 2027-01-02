const {Plugin, Notice, Setting, PluginSettingTab, TFile, MarkdownView} = require('obsidian');
const {cleanTitle, taskAt, tasksInNote, locateTask, completionEdit, applyEdit} = require('./tasks');
const Widget = require('./widget');
const QuickStart = require('./quick-start');
const {languages,translate,defaultLanguage} = require('./i18n');
const {sounds,store,checkFile,Player,extensions} = require('./audio');
const renderSettings = require('./settings');
const themes = require('./themes');
const journal = require('./journal');
const stats = require('./stats');
const planner=require('./planner');
const ambient=require('./ambient');
const phases = ['Фокус', 'Перерыв', 'Длинный перерыв'];
const defaults = [25, 5, 15];
const validMinutes = n => Number.isInteger(n) && n >= 1 && n <= 180;
const validTriplet = a => Array.isArray(a) && a.length===3 && defaults.every((_,i)=>validMinutes(a[i]));
const validPresets = list => Array.isArray(list) && list.every(validTriplet);
const validVolume = n => Number.isInteger(n) && n >= 0 && n <= 100;
const validSound = (id,customId) => id==='off' || (id==='custom' && !!customId) || sounds.some(s=>s.id===id);

const validTime=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===3&&b.length===3&&
  defaults.every((_,i)=>Number.isInteger(a[i])&&a[i]>=0&&Number.isInteger(b[i])&&b[i]>=0&&b[i]<60&&
    a[i]*60+b[i]>0&&a[i]*60+b[i]<=10800);
const validCycle=n=>Number.isInteger(n)&&n>=1&&n<=16;
class Preferences extends PluginSettingTab {
  constructor(app, owner) {
    super(app, owner);
    this.ownerPlugin = owner;
  }
  display() {
    const p = this.ownerPlugin;
    this.hide();
    this.containerEl.empty();
    const parent = this.containerEl.createDiv({cls:'tpf-preferences'});
    this.dispose = p.renderSettings(parent,() => this.display());
    new Setting(this.containerEl).setName(p.t('Положение таймера')).addButton(b =>
      b.setButtonText(p.t('Вернуть в правый нижний угол')).onClick(() => p.show(true)));
  }
  hide() { this.dispose?.(); this.dispose = null; }
}

function restore(data, core) {
  const precise=validTime(data?.minutes,data?.seconds);
  const seconds=precise?[...data.seconds]:[0,0,0];
  const minutes = precise?[...data.minutes]:defaults.map((n,i) => validMinutes(data?.minutes?.[i]) ? data.minutes[i] : n);
  const total=core.interval(minutes[0],seconds[0]);
  const customId = typeof data?.customId==='string' ? data.customId : '';
  const customName = customId && typeof data?.customName==='string' ? data.customName : '';
  const language = typeof data?.language==='string' && Object.hasOwn(languages,data.language) ? data.language : defaultLanguage;
  const volume = validVolume(data?.volume) ? data.volume : 65;
  const sound = validSound(data?.sound,customId) ? data.sound : sounds[0].id;
  const theme = themes.names.includes(data?.theme) ? data.theme : 'Sprout';
  const breakSound = validSound(data?.breakSound,customId) ? data.breakSound : 'same';
  const presets = validPresets(data?.presets) ? data.presets.map(row=>[...row]) : [];
  const s = {version:8,seconds,cycle:validCycle(data?.cycle)?data.cycle:4,
    overtime:data?.overtime===true && !data?.autoMode,over:false,extraMs:0,
    logs:data?.logs && typeof data.logs==='object'?data.logs:{},
    ...planner.restore(data||{}),ambience:ambient.restore(data?.ambience),...journal.load(data),
    receipts:data?.receipts && typeof data.receipts==='object' && !Array.isArray(data.receipts)?data.receipts:{}, theme,animations:data?.animations!==false, minutes, presets, language,volume,sound,breakSound,customId,customName,autoMode:data?.autoMode===true,
    active:false, task:null, count:0, phase:0, started:0, saved:total, total};
  const t = data?.task;
  if (t && typeof t.text === 'string' && t.path) {
    // Version 1 persisted an idle choice even when the user never started work.
    if (!data.version && !data.started && !data.phase && !data.count && data.saved === data.total) return s;
    s.task = {...t, title:cleanTitle(t.text) || 'Задача без названия'};
  } else if (!data?.active) return s;
  // A session can be active without a task, including during pauses and breaks.
  s.active = true;
  s.phase = [0,1,2].includes(data.phase) ? data.phase : 0;
  s.count = Number.isInteger(data.count) ? Math.max(0,Math.min(s.cycle,data.count)) : 0;
  s.total = data.total > 0 ? data.total : core.interval(minutes[s.phase],seconds[s.phase]);
  if(!s.phase && Number.isSafeInteger(data.focusStart)) s.focusStart=data.focusStart;
  s.saved = data.saved > 0 ? Math.min(data.saved,s.total) : s.total;
  s.started = data.started > 0 ? data.started : 0;
  if(!s.phase && data.over===true) {
    s.over=true;s.saved=0;s.extraMs=Math.max(0,Number(data.extraMs)||0);
  }
  if(!s.task && !s.phase && (s.started || s.saved<s.total) &&
    typeof data.credit?.path==='string' && typeof data.credit.title==='string')
    s.credit={...data.credit};
  return s;
}

module.exports = class TaskPomodoro extends Plugin {
  async onload() {
    const bytes = Uint8Array.from(atob('__WASM__'), x => x.charCodeAt(0));
    this.core = (await WebAssembly.instantiate(bytes)).instance.exports;
    this.queue = Promise.resolve();
    this.s = restore(await this.loadData(),this.core);
    Object.assign(this,{planner,tasksInNote,taskAt});
    this.ambient=new ambient.Engine(store,()=>new Notice(this.t('Не удалось воспроизвести звук')));
    this.backgrounds=ambient.names;
    this.themes = themes;
    this.languages = languages;
    this.sounds = sounds;
    this.extensions = extensions;
    this.checkFile = checkFile;
    this.player = new Player();
    this.preview = new Player();
    this.items = [];
    this.note = '';
    this.request = 0;
    this.pinRevision=0;
    this.disposed = false;
    this.journalQueue=Promise.resolve();
    this.journal=journal;
    this.reports=new Set();
    stats.register(this);
    this.preferences = new Preferences(this.app,this);
    this.addSettingTab(this.preferences);
    this.addRibbonIcon('timer','Task Pomodoro', () => this.show());
    this.commandLabels = [];
    const command = (id,label,handlers) => {
      const registered = this.addCommand({id,name:this.t(label),...handlers});
      if (registered) this.commandLabels.push({registered,label});
    };
    command('statistics','Статистика',{callback:()=>this.openStats()});
    command('insert-report','Вставить статистику',{editorCallback:editor=>{
      const {line}=editor.getCursor();
      const ch=editor.getLine(line).length;
      const block=['```pomodoro','period: day','```',''].join('\n');
      editor.replaceRange((ch?'\n':'')+block,{line,ch});
    }});
    command('open','Показать таймер',{callback:() => this.show()});
    command('pick','Выбрать задачу',{callback:() => this.pick()});
    command('toggle','Старт или пауза',{callback:() => this.toggle()});
    command('extend','Добавить 5 минут',{checkCallback:checking=>{
      if (!this.canExtend()) return false;
      if (!checking) this.extend();
      return true;
    }});
    command('start-task','Начать задачу под курсором',{editorCallback:(editor,ctx)=>{
      if (this.s.active) return this.lockNotice();
      const task=ctx.file && taskAt(editor.getValue(),ctx.file.path,editor.getCursor().line);
      if (task) this.startTask(task);
      else new Notice(this.t('Поставьте курсор на строку «- [ ] Задача»'));
    }});
    command('cursor','Выбрать задачу под курсором',{editorCallback:(editor,ctx) => {
      if (this.s.active) return this.lockNotice();
      const t = ctx.file && taskAt(editor.getValue(), ctx.file.path, editor.getCursor().line);
      if (t) this.select(t);
      else new Notice(this.t('Поставьте курсор на строку «- [ ] Задача»'));
    }});
    const {workspace, vault} = this.app;
    if (this.registerEditorExtension) this.quickStart=new QuickStart(this,cleanTitle);
    this.registerEvent(workspace.on('editor-menu',(menu,editor,ctx)=>{
      if (this.s.active || !ctx.file) return;
      const task=taskAt(editor.getValue(),ctx.file.path,editor.getCursor().line);
      if (task) menu.addItem(item=>item.setIcon('play').setTitle(this.t('Начать задачу под курсором'))
        .onClick(()=>this.startTask(task,editor.getValue())));
    }));
    this.registerEvent(vault.on('rename', (file,old) => {
      const s=this.s;
      let changed=false;
      for(const task of [s.task,s.credit,...s.extraTasks,...s.pending]) {
        if(task && (task.path===old || task.path.startsWith(old+'/'))) {
          task.path=file.path+task.path.slice(old.length);
          changed=true;
        }
      }
      if(changed) {this.checkPinned();this.change();}
      if(!s.active) this.schedule();
    }));
    workspace.onLayoutReady(() => {
      if (this.disposed) return;
      this.widget = this.createWidget();
      this.registerDomEvent(window,'focus',() => {
        if (!this.s.active && !this.note) this.schedule();
      });
      for (const event of ['file-open','active-leaf-change']) {
        this.registerEvent(workspace.on(event, () => this.schedule()));
      }
      this.registerEvent(workspace.on('editor-change', (_editor,info) => {
        if (this.s.task && info?.file?.path===this.s.task.path) this.checkPinned();
        if (!this.s.active && info?.file?.path === this.view()?.file?.path) this.schedule(180);
      }));
      this.registerEvent(vault.on('modify', file => {
        if (this.s.task && file.path===this.s.task.path) this.checkPinned();
        if (!this.s.active && file === this.view()?.file) this.schedule(180);
      }));
      this.registerDomEvent(document,'visibilitychange',() => {
        this.widget.visibility();
        if (!document.hidden) this.tick();
      });
      this.tick();
      this.widget.draw();
      this.syncAudio();
      this.scheduleTick();
      if(this.s.task) this.checkPinned(0);
      if (!this.s.active) void this.refresh();
    });
  }
  openStats(day,period) { stats.open(this,day,period); }
  refreshReports() {
    for(const draw of this.reports) {
      try { draw(); } catch(error) { console.error('Task Pomodoro',error); }
    }
  }
  writeJournal(day) {
    if(!this.s.journal.sync && !this.s.journal.log) return;
    this.journalQueue=this.journalQueue.then(()=>journal.sync(this,day));
  }
  async replaceHistory(rows,days) {
    const original=this.s.history;
    const length=rows.length;
    this.s.history=rows;
    this.persist();
    if(await this.queue===false) {
      this.s.history=original.concat(rows.slice(length));
      this.persist();
      return false;
    }
    this.refreshReports();
    this.widget?.draw();
    for(const day of new Set(days)) this.writeJournal(day);
    return true;
  }
  syncAudio() {
    const s=this.s,a=s.ambience;
    if(!this.disposed && !this.ambient.preview)
      void this.ambient.play(s.started && (!s.phase || a.breaks)?a:{id:'off'});
  }
  createWidget() { return new Widget(this); }
  t(key,language=this.s.language) { return translate(language,key); }
  title(task) { return task.title==='Задача без названия' ? this.t(task.title) : task.title; }
  renderSettings(parent,close,onLanguage) { return renderSettings(parent,this,close,onLanguage); }
  onunload() {
    this.disposed = true;
    window.clearTimeout(this.pinTimer);
    this.statsModal?.close();
    this.plannerModal?.close();
    this.ambient.stop(true);
    this.reports.clear();
    this.quickStart?.hide();
    window.clearTimeout(this.clockTimer);
    this.invalidate();
    this.widget?.destroy();
    this.preferences?.hide();
    this.preview?.stop();
    this.player?.stop();
  }
  view() {
    const workspace = this.app.workspace;
    const active = workspace.getActiveViewOfType(MarkdownView);
    if (active) return active;
    // Settings and the sidebar can have focus while a note remains visible.
    // Only use the selected main tab, never another Markdown tab in the vault.
    const main = workspace.getMostRecentLeaf?.(workspace.rootSplit)?.view;
    return main instanceof MarkdownView ? main : null;
  }
  persist() {
    const snapshot = JSON.parse(JSON.stringify(this.s));
    this.queue = this.queue.then(() => this.saveData(snapshot))
      .catch(() => { new Notice(this.t('Не удалось сохранить таймер')); return false; });
  }
  change() {
    this.syncAudio();
    this.persist();
    this.widget?.draw();
    this.scheduleTick();
  }
  scheduleTick() {
    window.clearTimeout(this.clockTimer);
    if (this.disposed || !this.s.started) return;
    const left=this.left(Date.now());
    const delay=this.s.over ? 1000-this.overMs()%1000 : left ? (left-1)%1000+1 : 1;
    this.clockTimer=window.setTimeout(() => {
      this.tick();
      this.scheduleTick();
    },delay);
  }
  setMinutes(minutes) {
    const {language,sound,volume} = this.s;
    return this.configure({minutes,seconds:[0,0,0],language,sound,volume});
  }
  configure({minutes,seconds=this.s.seconds,cycle=this.s.cycle,overtime=this.s.overtime,ambience=this.s.ambience,language,sound,volume,journal:options=this.s.journal,breakSound=this.s.breakSound,presets=this.s.presets,autoMode=this.s.autoMode,theme=this.s.theme,animations=this.s.animations,customId=this.s.customId,customName=this.s.customName}) {
    if (!journal.valid(options)) return false;
    if (!themes.names.includes(theme) || typeof animations!=='boolean') return false;
    if (typeof autoMode!=='boolean') return false;
    if (!Object.hasOwn(languages,language) || !validVolume(volume) || !validSound(sound,customId)) return false;
    if (breakSound!=='same' && !validSound(breakSound,customId)) return false;
    if (!validCycle(cycle) || typeof overtime!=='boolean' || !validTime(minutes,seconds) || !validPresets(presets)) return false;
    const s = this.s;
    const updateReady = !s.started && s.saved === s.total && (s.minutes[s.phase] !== minutes[s.phase] || s.seconds[s.phase]!==seconds[s.phase]);
    if (s.sound!==sound || s.breakSound!==breakSound || s.volume!==volume || customId!==s.customId) this.player.stop();
    if (language !== s.language) {
      for (const {registered,label} of this.commandLabels) {
        const old = this.t(label);
        if (registered.name?.endsWith(old))
          registered.name = registered.name.slice(0,-old.length)+this.t(label,language);
      }
    }
    Object.assign(s,{seconds:[...seconds],cycle,overtime:overtime && !autoMode,ambience:ambient.restore(ambience),journal:options,language,sound,breakSound,presets:presets.map(row=>[...row]),volume,autoMode,theme,animations,customId,customName,minutes:[...minutes]});
    if (updateReady) this.reset(s.phase);
    else this.change();
    this.refreshReports();
    return true;
  }
  async applySettings(options,file,background) {
    const prior=this.s.ambience.fileId;
    if(background) {
      options.ambience.fileId='bg-'+crypto.randomUUID();
      options.ambience.name=background.name;
      await store('put',options.ambience.fileId,background.blob);
    }
    const old = this.s.customId;
    if (file !== undefined) {
      options.customId = file ? Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('') : '';
      options.customName = file?.name || '';
      if (file) await store('put',options.customId,file.blob);
    }
    if (this.disposed || !this.configure(options)) {
      if(background) await store('delete',options.ambience.fileId);
      if (file) await store('delete',options.customId);
      return false;
    }
    const saved = await this.queue;
    if (saved === false) return false;
    if(prior && prior!==this.s.ambience.fileId) await store('delete',prior).catch(console.warn);
    if (options.journal?.sync || options.journal?.log) this.writeJournal(journal.dayAt(Date.now()));
    if (file !== undefined && old) await store('delete',old).catch(console.warn);
    return true;
  }
  async ring(afterBreak=false) {
    const {breakSound,volume,customId} = this.s;
    const sound=afterBreak && breakSound!=='same' ? breakSound : this.s.sound;
    this.preview.stop();
    if (sound==='off' || volume===0) return;
    try { await this.player.play(sound,volume,customId); }
    catch {
      if (this.disposed) return;
      new Notice(this.t('Не удалось воспроизвести звук'));
      if (sound==='custom') await this.player.play(sounds[0].id,volume).catch(()=>{});
    }
  }
  invalidate() {
    this.quickStart?.hide();
    this.request++;
    window.clearTimeout(this.delay);
  }
  schedule(ms=0) {
    if (this.s.active || this.disposed || !this.widget) return;
    this.invalidate();
    this.delay = window.setTimeout(() => this.refresh(),ms);
  }
  async refresh() {
    if (this.s.active || this.disposed) return;
    this.invalidate();
    const id = this.request, view = this.view(), file = view?.file;
    const path = file?.path || '';
    const current = () => id === this.request && !this.disposed && !this.s.active &&
      path === (this.view()?.file?.path || '');
    if (path !== this.note) {
      this.items = [];
      this.note = path;
      this.widget?.closeList();
    }
    try {
      let content = '';
      if (file && file.extension === 'md') {
        // Source mode also covers Live Preview and may include unsaved edits.
        content = view.getMode() === 'source' ? view.editor.getValue() : await this.app.vault.cachedRead(file);
      }
      if (!current()) return;
      const items = tasksInNote(content,path);
      if (items.length===this.items.length && items.every((t,i)=>t.text===this.items[i].text && t.line===this.items[i].line) && this.renderedNote===path) return;
      this.items = items;
      this.renderedNote=path;
    } catch (error) {
      if (!current()) return;
      this.items = [];
      console.error('Task Pomodoro',error);
    }
    this.widget?.draw();
  }
  show(resetPosition=false) { this.widget?.expand(resetPosition); }
  lockNotice() {
    this.show();
    new Notice(this.t('Чтобы выбрать задачу, завершите текущую сессию кнопкой ■.'));
  }
  async pick() {
    if (this.s.active) return this.lockNotice();
    this.show();
    await this.refresh();
    if (!this.s.active && this.items.length) this.widget?.openList();
  }
  begin(task=null) {
    this.invalidate();
    this.s.active = true;
    if(task && this.items.some(item=>item.path===task.path && item.line!==task.line && item.text===task.text))
      task.duplicate=true;
    this.s.task = task;
    this.s.extraTasks=[];
    this.setPhase(0);
    this.items = [];
    this.widget?.closeList();
  }
  select(t) {
    if (this.s.active || this.disposed) return;
    if (t.path !== this.view()?.file?.path) return this.refresh();
    this.begin({...t});
    this.change();
    this.show();
  }
  startTask(task,content) {
    if (this.s.active || this.disposed || task.path!==this.view()?.file?.path) return;
    if (content!==undefined && taskAt(content,task.path,task.line)?.text!==task.text) return this.refresh();
    this.begin({...task});
    this.toggle();
    this.show();
  }
  choosePlan(tasks) {
    if(this.disposed || this.s.active || !tasks.length) return false;
    this.begin({...tasks[0]});
    this.s.extraTasks=tasks.slice(1).map(t=>({...t}));
    this.checkPinned(0);
    this.toggle();
    this.show();
    return true;
  }
  advancePlan() {
    const s=this.s;
    if(!planner.advance(this) && !s.task && s.extraTasks.length) {
      s.task=s.extraTasks.shift();
      this.checkPinned(0);
    }
  }
  canExtend() {
    const s=this.s;
    return s.active && !s.over && !!(s.started || s.saved<s.total) && s.total+300000<=999*60000;
  }
  extend() {
    if (!this.canExtend()) return;
    const now=Date.now();
    if (!this.left(now)) return this.tick(now);
    // Keep the original start and elapsed time, including on pause.
    this.s.total+=300000;
    this.s.saved+=300000;
    this.change();
  }
  elapsed(now=Date.now()) { return this.s.total-this.left(now)+this.overMs(now); }
  overMs(now=Date.now()) {
    const s=this.s;
    return s.over?s.extraMs+(s.started?Math.max(0,now-s.started):0):0;
  }
  saveEarly() {
    const s=this.s,now=Date.now();
    if(!s.active || s.phase) return;
    if(s.over) return this.endOvertime();
    if(!this.left(now)) return this.tick(now);
    if(this.elapsed(now)<1000) return;
    const day=journal.record(s,now,this.elapsed(now),true);
    s.started=0;
    this.finish();
    this.refreshReports();
    this.writeJournal(day);
  }
  endOvertime() {
    const s=this.s;
    if(!s.over) return;
    const now=Date.now(),day=journal.record(s,now,this.elapsed(now));
    const next=this.core.next_phase(0,s.count,s.cycle);
    s.count++;
    this.advancePlan();
    this.setPhase(next);
    this.widget?.closeList();
    this.change();this.refreshReports();this.writeJournal(day);
  }
  finish() {
    if(this.s.started && !this.left(Date.now())) this.tick();
    this.player.stop();
    this.invalidate();
    Object.assign(this.s, {active:false,task:null,count:0,extraTasks:[]});
    this.widget?.closeList();
    this.reset(0);
    return this.refresh();
  }
  taskEditor(file) {
    // Prefer unsaved text, including an editor open in another split.
    const active=this.view();
    const source=view=>view?.file===file && view.getMode?.()==='source' && view.editor;
    return source(active) || this.app.workspace.getLeavesOfType?.('markdown')
      .map(leaf=>source(leaf.view)).find(Boolean);
  }
  async findPinned(file,pin) {
    const editor=this.taskEditor(file);
    const text=editor ? editor.getValue() : await this.app.vault.cachedRead(file);
    if(this.disposed || this.s.task!==pin || file.path!==pin.path) return null;
    return locateTask(text,pin);
  }
  checkPinned(delay=120) {
    const pin=this.s.task;
    if(!pin || this.disposed) return;
    window.clearTimeout(this.pinTimer);
    const revision=++this.pinRevision;
    this.pinTimer=window.setTimeout(async()=>{
      if(this.disposed || this.s.task!==pin) return;
      const file=this.app.vault.getAbstractFileByPath?.(pin.path);
      if(!file || !(file instanceof TFile)) return;
      try {
        const found=await this.findPinned(file,pin);
        if(!found || revision!==this.pinRevision || this.s.task!==pin) return;
        if(found.done) this.detachCompleted(pin);
        else if(found.line!==pin.line) { pin.line=found.line;this.persist(); }
      } catch { /* Wait for another change if the file is temporarily unavailable. */ }
    },delay);
  }
  detachCompleted(pin) {
    const s=this.s;
    if(this.disposed || s.task!==pin) return;
    if(s.started && !this.left(Date.now())) this.tick();
    if(s.task!==pin) return;
    // Only the focus already under way belongs to the completed task.
    if(!s.phase && (s.started || s.saved<s.total))
      s.credit={title:pin.title,path:pin.path,plan:pin.plan,duration:pin.duration};
    s.task=null;
    if(!s.phase && !s.started && s.saved===s.total) {
      s.active=false;
      s.count=0;
      this.setPhase(0);
    }
    this.widget?.closeList();
    this.change();
    if(!s.active) void this.refresh();
  }
  async completeTask(pin) {
    if(!pin || this.disposed || this.s.task!==pin || this.completing===pin) return;
    const {vault,plugins}=this.app;
    const file=vault.getAbstractFileByPath(pin.path);
    if(!(file instanceof TFile) || file.extension!=='md') return new Notice(this.t('Заметка не найдена'));
    this.completing=pin;
    const stale=new Error('Stale task');
    try {
      const editFor=content=>{
        if(this.disposed || this.s.task!==pin || file.path!==pin.path) throw stale;
        const found=locateTask(content,pin);
        if(!found) throw stale;
        if(found.done) return null;
        const tasks=plugins?.getPlugin?.('obsidian-tasks-plugin') || plugins?.plugins?.['obsidian-tasks-plugin'];
        return completionEdit(found,tasks?.apiV1);
      };
      const editor=this.taskEditor(file);
      if(editor) {
        const edit=editFor(editor.getValue());
        if(edit) {
          const line=edit.line;
          const offset=line===0 && editor.getLine(0).startsWith('\uFEFF')?1:0;
          editor.replaceRange(edit.text,{line,ch:edit.from+offset},{line,ch:edit.to+offset});
        }
      } else {
        await vault.process(file,content=>{
          const edit=editFor(content);
          return edit ? applyEdit(content,edit) : content;
        });
      }
      this.detachCompleted(pin);
    } catch(error) {
      if(!this.disposed && this.s.task===pin)
        new Notice(this.t(error===stale?'Проверьте исходную задачу в заметке.':'Не удалось отметить задачу в заметке.'));
    } finally {
      if(this.completing===pin) this.completing=null;
    }
  }
  async jump() {
    const pin=this.s.task;
    if (!pin) return;
    const file=this.app.vault.getAbstractFileByPath(pin.path);
    if (!(file instanceof TFile)) return new Notice(this.t('Заметка не найдена'));
    try {
      const found=await this.findPinned(file,pin);
      if(this.disposed || this.s.task!==pin) return;
      if(!found) return new Notice(this.t('Проверьте исходную задачу в заметке.'));
      if(found.done) return this.detachCompleted(pin);
      if(found.line!==pin.line) {pin.line=found.line;this.persist();}
      await this.app.workspace.getLeaf(false).openFile(file,{eState:{line:pin.line}});
    } catch { new Notice(this.t('Не удалось открыть заметку')); }
  }
  duration(phase) {
    const s=this.s;
    return phase===0 && Number.isInteger(s.task?.duration) && s.task.duration>0 && s.task.duration<=10800 ?
      s.task.duration*1000 : this.core.interval(s.minutes[phase],s.seconds[phase]);
  }
  setPhase(phase,started=0) {
    const total=this.duration(phase);
    this.s.over=false;this.s.extraMs=0;
    this.s.focusStart=phase?0:started;
    delete this.s.credit;
    Object.assign(this.s,{phase,total,saved:total,started});
  }
  reset(phase) {
    this.setPhase(phase);
    this.change();
  }
  skip() {
    this.player.stop();
    if (!this.s.phase) return;
    if (this.s.phase === 2) this.s.count = 0;
    this.setPhase(0,this.s.autoMode && this.s.started ? Date.now() : 0);
    this.change();
  }
  left(now) {
    const s = this.s;
    return this.core.remaining(s.total,s.saved,s.started,now);
  }
  toggle() {
    const now = Date.now(), s = this.s;
    if (!s.active) this.begin();
    if(s.over) {
      s.extraMs=this.overMs(now);
      s.started=s.started?0:now;
      this.change();return;
    }
    if (s.started) {
      if (!this.left(now)) {
        this.tick(now);
        if (!s.started || s.over) return;
      }
      s.saved = this.left(now);
      s.started = 0;
    } else {
      this.player.stop();
      if(!s.phase && !s.focusStart) s.focusStart=now-(s.total-s.saved);
      s.started = now;
    }
    this.change();
  }
  tick(now=Date.now()) {
    const s = this.s;
    if (!s.active) return;
    if(s.over) {
      if(this.elapsed(now)>=86400000) return this.endOvertime();
      this.widget?.paint();return;
    }
    if (s.started && !this.left(now)) {
      // Anchor transitions to the deadline so delayed ticks never extend a phase.
      // A full cycle returns to the same state, even after a long device sleep.
      let boundary = s.started + s.saved;
      // Only record the focus that actually started. Do not invent sessions
      // for automatic cycles skipped while the device was sleeping.
      if(!s.phase && s.overtime && !s.autoMode) {
        s.over=true;s.started=boundary;s.saved=0;
        this.widget?.closeList();this.change();void this.ring();
        new Notice(this.t('Сверхурочно'));return;
      }
      const prefix=s.task?this.title(s.task)+'\n':'';
      const completed = !s.phase && journal.record(s,boundary);
      if(completed) this.advancePlan();
      if (s.autoMode) {
        const cycle=s.cycle*this.duration(0)+(s.cycle-1)*this.duration(1)+this.duration(2);
        boundary+=Math.floor((now-boundary)/cycle)*cycle;
      }
      this.widget?.closeList();
      do {
        const next = this.core.next_phase(s.phase,s.count,s.cycle);
        if (!s.phase) s.count++;
        else if (s.phase === 2) s.count = 0;
        this.setPhase(next,s.autoMode ? boundary : 0);
        boundary += s.total;
      } while (s.autoMode && boundary<=now);
      this.change();
      if(completed) {
        this.refreshReports();
        this.writeJournal(completed);
      }
      void this.ring(s.phase===0);
      const phase = this.t(phases[s.phase])+' · '+Math.floor(s.total/60000)+':'+String(s.total/1000%60).padStart(2,'0');
      const message = s.autoMode ? phase : s.phase ? this.t('Фокус завершён.')+' '+phase : this.t('Отдых окончен. Можно начать фокус.');
      new Notice(prefix+message,9000);
    }
    this.widget?.paint();
  }
};
