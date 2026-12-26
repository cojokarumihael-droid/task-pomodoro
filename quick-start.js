const {setIcon} = require('obsidian');

// Keep a single hover control outside the editor's editable DOM. Rendering
// a task must never add a character, a link or an undo step to the note.
module.exports = class QuickStart {
  constructor(plugin) {
    this.p=plugin;
    const {EditorView}=require('@codemirror/view');
    const rendered=new WeakMap();
    plugin.registerEditorExtension(EditorView.domEventHandlers({
      mouseover:(event,cm)=>{
        if (plugin.s.active || event.buttons) return;
        const row=event.target.closest('.cm-line');
        if (!row || row===this.row || !cm.contentDOM.contains(row)) return;
        const view=plugin.view();
        if (!view?.contentEl?.contains(row) || view.getMode()!=='source') return;
        const line=cm.state.doc.lineAt(cm.posAtDOM(row)).number-1;
        this.show(row,line,view);
      }
    }));
    // In reading mode, match source positions to the actual section, including
    // checked and nested list items. Ignore query results and embedded notes.
    plugin.registerMarkdownPostProcessor((el,ctx)=>{
      const rows=Array.from(el.querySelectorAll('li.task-list-item'));
      if (!rows.length) return;
      const section=ctx.getSectionInfo(el);
      if (!section) return;
      const list=plugin.app.metadataCache.getCache(ctx.sourcePath)?.listItems || [];
      const tasks=list.filter(item=>item.task!=null && item.position.start.line>=section.lineStart &&
        item.position.start.line<=section.lineEnd);
      if (tasks.length!==rows.length) return;
      rows.forEach((row,i)=>{
        const line=tasks[i].position.start.line;
        if (tasks[i].task===' ') rendered.set(row,{line,path:ctx.sourcePath});
      });
    });
    plugin.registerDomEvent(document,'mouseover',event=>{
      if (this.button?.contains(event.target)) return;
      if (this.row && !this.row.contains(event.target)) this.hide();
      if (plugin.s.active || event.buttons) return;
      const row=event.target.closest('li.task-list-item');
      const entry=rendered.get(row);
      if (!entry || row===this.row || row.closest('.markdown-embed')) return;
      const view=plugin.view();
      if (view?.file?.path===entry.path && view.getMode()==='preview' && view.contentEl.contains(row))
        this.show(row,entry.line,view);
    });
    plugin.registerDomEvent(document,'scroll',()=>this.hide(),true);
    plugin.registerDomEvent(document,'mouseleave',()=>this.hide());
    plugin.registerDomEvent(document,'keydown',()=>this.hide());
    plugin.registerDomEvent(window,'resize',()=>this.hide());
    plugin.registerDomEvent(window,'blur',()=>this.hide());
  }
  hide() {
    this.button?.remove();
    this.button=null;
    this.row=null;
  }
  show(row,line,view) {
    this.hide();
    const p=this.p;
    if (p.disposed || p.s.active || row.ownerDocument!==document) return;
    const task=p.items.find(item=>item.line===line && item.path===view.file?.path);
    if (!task) return;
    const bounds=row.getBoundingClientRect();
    const pane=view.contentEl.getBoundingClientRect();
    const button=document.createElement('button');
    button.type='button';
    button.className='tpf-quick-start';
    button.title=p.t('Начать')+' · '+p.title(task);
    button.setAttribute('aria-label',button.title);
    button.style.left=Math.min(bounds.right-24,pane.right-30)+'px';
    button.style.top=bounds.top+Math.max(0,(Math.min(bounds.height,30)-22)/2)+'px';
    setIcon(button,'play');
    button.onmousedown=e=>e.preventDefault();
    button.onclick=async ()=>{
      this.hide();
      if (p.s.active || p.disposed || !row.isConnected || p.view()!==view || view.file?.path!==task.path) return;
      try {
        const content=view.getMode()==='source' ? view.editor.getValue() : await p.app.vault.cachedRead(view.file);
        p.startTask(task,content);
      } catch {
        if (!p.disposed) p.schedule();
      }
    };
    this.row=row;
    this.button=button;
    document.body.appendChild(button);
  }
};
