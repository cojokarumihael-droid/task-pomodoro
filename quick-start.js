const {setIcon} = require('obsidian');

const taskRow='li.task-list-item';
const excluded='.markdown-embed, .internal-embed, .plugin-tasks-query-result, .block-language-tasks, .block-language-dataview, .block-language-dataviewjs, .dataview-result-list-root';
function openRow(row) {
  return !row.closest(excluded) && !row.classList.contains('is-checked') &&
    !row.dataset.task?.trim() && !row.querySelector(':scope > input[type=checkbox]:checked');
}

function readingButtonLeft(row,bounds) {
  // Keep the action close to the visible text on wide reading panes.
  const range=row.ownerDocument.createRange();
  range.selectNodeContents(row);
  const nested=row.querySelector(':scope > ul, :scope > ol');
  if (nested) range.setEndBefore(nested);
  const end=Array.from(range.getClientRects()).reduce((x,rect)=>
    rect.top<bounds.top+22 && rect.width>0 ? Math.max(x,rect.right) : x, bounds.left);
  return end>bounds.left ? Math.min(bounds.right-24,end+7) : bounds.right-24;
}

// Tasks may replace an entire <li> after our Markdown postprocessor runs.
// Keep the source range on its section, then resolve the current list on hover.
function readingTask(row,view,sections,items,cleanTitle) {
  const path=view.file?.path;
  if (!path || !openRow(row)) return;
  let section=row;
  while (section && section!==view.contentEl && !sections.has(section)) section=section.parentElement;
  const info=sections.get(section);
  if (info && info.path!==path) return;
  const candidates=items.filter(t=>t.path===path && (!info || (t.line>=info.start && t.line<=info.end)));
  if (!candidates.length) return;
  // Count only unchecked rows. Read their position now, never from stale
  // metadata or data-line (relative to a list in some renderers).
  if (info) {
    const open=Array.from(section.querySelectorAll(taskRow)).filter(openRow);
    if (open.length===candidates.length) return candidates[open.indexOf(row)];
  }
  // A note may have been rendered before the plugin loaded. Fall back only
  // to an unambiguous title, excluding subtasks and decorated inline fields.
  const copy=row.cloneNode(true);
  for (const el of copy.querySelectorAll('ul, ol, input, button, .list-bullet, .collapse-indicator, .inline-field, .inline-field-standalone, .metadata-container, .tasks-edit, .tasks-postpone, .task-extras, .block-id')) el.remove();
  const title=cleanTitle(copy.textContent.replace(/[\u200B\uFEFF]/g,''));
  const matches=candidates.filter(t=>t.title===title);
  return matches.length===1 ? matches[0] : undefined;
}

// Keep a single hover control outside the editor's editable DOM. Rendering
// a task must never add a character, a link or an undo step to the note.
module.exports = class QuickStart {
  constructor(plugin,cleanTitle) {
    this.p=plugin;
    const {EditorView}=require('@codemirror/view');
    const sections=new WeakMap();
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
    plugin.registerMarkdownPostProcessor((el,ctx)=>{
      if (!el.querySelector(taskRow)) return;
      const section=ctx.getSectionInfo(el);
      if (!section) return;
      sections.set(el,{path:ctx.sourcePath,start:section.lineStart,end:section.lineEnd});
    });
    const hover=event=>{
      if (this.button?.contains(event.target)) return;
      if (this.row && !this.row.contains(event.target)) this.hide();
      if (plugin.s.active || event.buttons || !plugin.items.length) return;
      const row=event.target.closest(taskRow);
      if (!row || row===this.row) return;
      const view=plugin.view();
      if (view?.getMode()!=='preview' || !view.contentEl.contains(row)) return;
      const task=readingTask(row,view,sections,plugin.items,cleanTitle);
      if (task) this.show(row,task.line,view);
    };
    plugin.registerDomEvent(document,'mouseover',hover,true);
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
    const left=view.getMode()==='preview' ? readingButtonLeft(row,bounds) : bounds.right-24;
    button.style.left=Math.min(left,pane.right-30)+'px';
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
