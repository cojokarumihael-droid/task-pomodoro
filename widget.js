const {setIcon} = require('obsidian');
const clock = n => [Math.floor(n/60),n%60].map(x => String(x).padStart(2,'0')).join(':');
const basename = path => path.split('/').pop().replace(/\.md$/i,'');

function el(parent, cls, text, tag='div') {
  const node = parent.ownerDocument.createElement(tag);
  node.className = 'tpf-'+cls;
  if (text != null) node.textContent = text;
  parent.appendChild(node);
  return node;
}
function icon(parent,name) {
  const node = el(parent,'icon',null,'span');
  setIcon(node,name);
  node.setAttribute('aria-hidden','true');
  return node;
}
function button(parent,cls,name,label,action) {
  const b = el(parent,cls,null,'button');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label',label);
  if (name) icon(b,name);
  b.onclick = action;
  return b;
}
function textButton(parent,cls,name,label,action) {
  const b = button(parent,cls,name,label,action);
  el(b,'caption',label,'span');
  return b;
}

module.exports = class Widget {
  constructor(plugin) {
    this.p = plugin;
    this.root = el(document.body,'widget',null,'section');
    this.root.setAttribute('aria-label','Task Pomodoro');
    this.root.tabIndex = -1;
    this.pos = plugin.app.loadLocalStorage?.('task-pomodoro-xy');
    this.closeList();
    plugin.registerDomEvent(document,'pointerdown',e => {
      if ((this.list || this.confirming || this.editing) && !this.root.contains(e.target)) {
        this.editing = false;
        this.closeList();
        this.draw();
      }
    },true);
    plugin.registerDomEvent(window,'resize',() => this.place());
    this.root.onkeydown = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.editing = false;
        this.closeList();
        this.draw();
        this.root.focus();
      }
    };
    this.observer = new ResizeObserver(() => this.place());
    this.observer.observe(this.root);
  }
  destroy() {
    this.observer.disconnect();
    this.disposeSettings?.();
    this.root.remove();
  }
  visibility() {
    const s=this.p.s;
    this.root.classList.toggle('tpf-motion',s.animations && !this.mini && !this.editing &&
      !this.root.ownerDocument.hidden && (!s.active || !!s.started || s.saved===s.total));
  }
  place() {
    const r = this.root;
    const maxRight = Math.max(6,window.innerWidth - r.offsetWidth - 6);
    const maxBottom = Math.max(6,window.innerHeight - r.offsetHeight - 40);
    const clamp = (n,limit) => Math.min(Math.max(n,6),limit);
    const status = document.querySelector('.status-bar')?.offsetHeight || 24;
    r.style.right = clamp(this.pos?.right ?? 18,maxRight)+'px';
    r.style.bottom = clamp(this.pos?.bottom ?? status+14,maxBottom)+'px';
  }
  drag(handle) {
    handle.onpointerdown = e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault();
      const bounds = this.root.getBoundingClientRect();
      const x = e.clientX + window.innerWidth - bounds.right;
      const y = e.clientY + window.innerHeight - bounds.bottom;
      handle.setPointerCapture(e.pointerId);
      handle.onpointermove = move => {
        this.pos = {right:x-move.clientX,bottom:y-move.clientY};
        this.place();
      };
      handle.onlostpointercapture = () => {
        handle.onpointermove = null;
        const rect = this.root.getBoundingClientRect();
        this.pos = {right:window.innerWidth-rect.right,bottom:window.innerHeight-rect.bottom};
        this.p.app.saveLocalStorage?.('task-pomodoro-xy',this.pos);
      };
    };
  }
  closeList() {
    this.list = false;
    this.confirming = false;
    this.query = '';
  }
  openList() {
    this.editing = false;
    this.mini = false;
    this.list = true;
    this.draw();
    this.root.querySelector('input, .tpf-item')?.focus();
  }
  expand(reset=false) {
    this.editing = false;
    if (reset) {
      this.pos = null;
      this.p.app.saveLocalStorage?.('task-pomodoro-xy',null);
    }
    this.mini = false;
    this.closeList();
    this.draw();
  }
  draw() {
    const p = this.p, s = p.s, r = this.root;
    // Preserve typed values and focus across note updates and timer transitions.
    if (this.editing && r.querySelector('.tpf-settings')) {
      this.paint();
      return;
    }
    this.disposeSettings?.();
    this.disposeSettings = null;
    r.lang=s.language;
    r.dir=s.language==='ar' ? 'rtl' : 'ltr';
    const typing = r.ownerDocument.activeElement?.matches('.tpf-search');
    const scroll = r.querySelector('.tpf-results')?.scrollTop || 0;
    r.replaceChildren();
    r.classList.toggle('is-small-tpf',!!this.mini);
    r.classList.toggle('is-rest-tpf',!!s.phase);
    this.time = this.fill = this.moon = this.orbit = null;
    this.display = '';
    r.dataset.look=this.editing?'settings':s.theme;
    this.visibility();
    const hero=this.editing || this.mini ? r : el(r,'hero');
    if (hero!==r) {
      p.themes.decorate(hero,s.theme,s.phase);
      this.moon=hero.querySelector('.tpf-moon');
      this.orbit=hero.querySelector('.tpf-orbit');
    }
    const header = el(hero,'header');
    this.drag(header);
    if (this.editing) icon(header,'settings');
    else if (s.theme==='Sprout') p.themes.tomato(header);
    else if (s.theme==='Flip') el(header,'lamp');
    else icon(header,s.theme==='Tide'?'moon':'timer');
    if (this.editing) {
      const heading = el(header,'brand');
      if (s.active) this.time = el(header,'duration');
      const exit = button(header,'tool','x',p.t('Закрыть без сохранения'),() => this.expand());
      this.disposeSettings = p.renderSettings(r,() => this.expand(),lang => {
        r.dir = lang==='ar' ? 'rtl' : 'ltr';
        r.lang = lang;
        heading.textContent = p.t('Настройки',lang);
        exit.title = p.t('Закрыть без сохранения',lang);
        exit.setAttribute('aria-label',exit.title);
      });
    } else if (this.mini) {
      this.time = button(header,'mini',null,p.t('Развернуть таймер'),() => this.expand());
      this.time.title = s.task ? p.title(s.task) : 'Pomodoro';
      button(header,'run',s.started?'pause':'play',p.t(s.started?'Пауза':s.saved<s.total?'Продолжить':'Начать'),()=>p.toggle());
      button(header,'tool','maximize-2',p.t('Развернуть'),() => this.expand());
    } else {
      el(header,'brand',s.active ? p.t(s.over?'Сверхурочно':['Фокус','Перерыв','Длинный отдых'][s.phase]) : 'Pomodoro');
      if (s.active) {
        const dots = el(header,'dots');
        dots.title = p.t('Сессий в цикле')+' · '+s.count+' '+p.t('из')+' '+s.cycle;
        if(s.cycle>4) dots.textContent=s.count+'/'+s.cycle;
        else for (let i=0;i<s.cycle;i++) el(dots,i<s.count?'done':'dot');
        if (p.canExtend()) {
          const extra=button(header,'extend',null,p.t('Добавить 5 минут'),()=>p.extend());
          extra.textContent='+5';
          extra.dir='ltr';
        }
        if (!this.confirming && !s.over && !s.started && s.saved<s.total)
          button(header,'tool','rotate-ccw',p.t('Сбросить интервал'),() => p.reset(s.phase));
      }
      const tools = el(header,'tools');
      button(tools,'tool','bar-chart-3',p.t('Статистика'),()=>p.openStats());
      button(tools,'tool','settings',p.t('Настройки'),() => {
        this.closeList();
        this.editing = true;
        this.draw();
        this.root.querySelector('.tpf-minutes')?.select();
      });
      button(tools,'tool','minus',p.t('Свернуть'),() => { this.mini=true; this.closeList(); this.draw(); });
      this.session(s,hero);
      if (!s.active && p.items.length) this.chooser(typing,scroll);
      else if (!s.active) this.closeList();
      if(!this.confirming && !this.list) p.planner.mount(p,r);
    }
    this.paint();
    this.place();
  }
  chooser(typing,scroll) {
    const p = this.p, r = this.root;
    const picker = textButton(r,'pick','list-checks',p.t('Выбрать задачу'),() => {
      if (this.list) { this.closeList(); this.draw(); }
      else this.openList();
    });
    picker.setAttribute('aria-expanded',String(!!this.list));
    el(picker,'badge',p.items.length,'span');
    icon(picker,this.list?'chevron-up':'chevron-down');
    if (!this.list) return;
    const panel = el(r,'panel');
    const note = el(panel,'note');
    icon(note,'file-text');
    el(note,'filename',basename(p.note));
    const names = new Set(), repeated = new Set();
    for (const t of p.items) {
      if (names.has(t.title)) repeated.add(t.title);
      names.add(t.title);
    }
    let input;
    if (p.items.length > 5 || this.query) {
      input = el(panel,'search',null,'input');
      input.type = 'search';
      input.placeholder = p.t('Найти в заметке');
      input.setAttribute('aria-label',input.placeholder);
      input.value = this.query;
      input.oninput = () => { this.query=input.value; render(); };
      input.onkeydown = e => {
        e.stopPropagation();
        if (e.key === 'Enter') results.querySelector('button')?.click();
        if (e.key === 'ArrowDown') results.querySelector('button')?.focus();
        if (e.key === 'Escape') this.expand();
      };
      if (typing) input.focus();
    }
    const results = el(panel,'results');
    const render = () => {
      results.replaceChildren();
      const q = this.query.trim().toLocaleLowerCase();
      for (const t of p.items) {
        if (q && !p.title(t).toLocaleLowerCase().includes(q)) continue;
        const b = button(results,'item',null,p.title(t),() => p.select(t));
        el(b,'choice',p.title(t),'span').dir='auto';
        if (repeated.has(t.title)) el(b,'line',p.t('стр.')+' '+(t.line+1),'span');
        icon(b,'arrow-right');
        b.onkeydown = e => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            e.stopPropagation();
            (e.key==='ArrowDown' ? b.nextElementSibling : b.previousElementSibling || input)?.focus();
          }
        };
      }
      if (!results.childElementCount) el(results,'empty',p.t('Совпадений нет'));
    };
    render();
    results.scrollTop = scroll;
  }
  session(s,hero) {
    const p = this.p, r = this.root;
    if (s.task) {
      const pin=s.task;
      const taskRow=el(r,'pinned');
      const done=button(taskRow,'complete','square',p.t('Отметить выполненной')+' · '+p.title(pin),async()=>{
        done.disabled=true;
        try { await p.completeTask(pin); } finally { done.disabled=false; }
      });
      done.setAttribute('role','checkbox');
      done.setAttribute('aria-checked','false');
      const jump = button(taskRow,'task',null,p.t('К задаче')+' · '+basename(pin.path),() => p.jump());
      el(jump,'taskname',p.title(s.task)+(s.extraTasks.length?' +'+s.extraTasks.length:''),'span').dir='auto';
      icon(jump,'arrow-up-right');
      jump.title = [s.task,...s.extraTasks].map(t=>p.title(t)+' · '+basename(t.path)).join('\n');
    }
    const row = el(hero,'controls');
    this.time = el(row,'time');
    const label = p.t(s.started ? 'Пауза' : s.saved<s.total ? 'Продолжить' : 'Начать');
    button(row,'run',s.started?'pause':'play',label,() => {this.closeList();p.toggle();});
    if (s.theme==='Ink') this.fill = el(el(hero,'track'),'fill');
    if (!s.active) {
      row.classList.add('tpf-ready');
      return;
    }
    if(s.over) {
      button(row,'tool','check',p.t('Завершить'),()=>p.endOvertime());
      return;
    }
    button(row,'tool','square',p.t('Завершить сессию'),() => {
      if (!s.started && s.saved===s.total && !s.count && !s.phase) return p.finish();
      if (!this.confirming && !s.phase && s.started) {
        p.toggle();
        if(s.phase || s.over) return;
      }
      this.confirming = !this.confirming;
      this.draw();
    });
    if (this.confirming) {
      const partial=!s.phase && p.elapsed()>=1000;
      if(partial) {
        el(r,'warning',clock(Math.floor(p.elapsed()/1000))+' · '+p.t('Завершить сессию'));
        const actions=el(r,'actions');
        actions.classList.add('tpf-partial');
        textButton(actions,'secondary',null,p.t('Продолжить'),()=>{this.closeList();p.toggle();});
        textButton(actions,'secondary',null,p.t('Удалить'),()=>p.finish());
        textButton(actions,'run',null,p.t('Сохранить'),()=>p.saveEarly());
        return;
      }
      el(r,'warning',p.t('Завершить сессию и сбросить цикл?'));
      const actions = el(r,'actions');
      textButton(actions,'secondary',null,p.t('Отмена'),() => this.expand());
      textButton(actions,'run',null,p.t('Завершить'),() => p.finish());
    } else if (s.phase) {
      const actions = el(r,'actions');
      textButton(actions,'secondary','skip-forward',p.t('К фокусу'),() => p.skip());
    }
  }
  paint() {
    const p = this.p;
    if (!this.time) return;
    const ms = p.left(Date.now()), display = p.s.over?'+'+clock(Math.floor(p.overMs()/1000)):clock(p.core.seconds(ms));
    this.time.classList.toggle('tpf-over',p.s.over);
    if (this.display===display) return;
    this.display=display;
    if (!p.s.over && !this.editing && p.s.theme==='Flip') p.themes.digits(this.time,display);
    else this.time.textContent = display;
    const elapsed=1-ms/p.s.total;
    if (this.fill) this.fill.style.width = (elapsed*100)+'%';
    if (this.moon) {
      const angle=elapsed*Math.PI;
      this.moon.setAttribute('transform','translate('+(228-18*Math.cos(angle))+' '+(65-5*Math.sin(angle))+')');
      this.orbit.setAttribute('stroke-dasharray',(100-elapsed*100)+' 100');
    }
  }
};
