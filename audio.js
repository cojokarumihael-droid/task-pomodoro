// Short CC0 effects by Kenney, embedded by build.cjs. See sounds/CREDITS.md.
const sounds = __SOUNDS__;
const accepted = {mp3:'audio/mpeg',wav:'audio/wav',oga:'audio/ogg',ogg:'audio/ogg',m4a:'audio/mp4',flac:'audio/flac',aac:'audio/aac',webm:'audio/webm'};

// Keep user audio out of Markdown, plugin JSON and vault synchronisation.
function store(action,id,blob) {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('task-pomodoro-local-sounds',1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction('files',action==='get' ? 'readonly' : 'readwrite');
        const files = tx.objectStore('files');
        const job = action==='put' ? files.put(blob,id) : action==='delete' ? files.delete(id) : files.get(id);
        tx.oncomplete = () => resolve(job.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) { reject(error); }
      finally { db.close(); }
    };
  });
}

async function checkFile(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!Object.hasOwn(accepted,ext) || file.size < 1 || file.size > 5*1024*1024) {
    throw new Error('Выберите аудиофайл до 5 МБ');
  }
  // Make an independent copy. A file-system-backed File could be moved later.
  const blob = new Blob([await file.arrayBuffer()],{type:accepted[ext]});
  const url = URL.createObjectURL(blob);
  const audio = new Audio();
  try {
    await new Promise((resolve,reject) => {
      const timer = setTimeout(() => reject(new Error('Не удалось прочитать аудиофайл')),10000);
      audio.onerror = () => { clearTimeout(timer); reject(new Error('Не удалось прочитать аудиофайл')); };
      audio.oncanplay = () => { clearTimeout(timer); resolve(); };
      audio.preload = 'auto';
      audio.src = url;
      audio.load();
    });
  } finally {
    audio.onerror = audio.oncanplay = null;
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(url);
  }
  return {blob,name:file.name};
}

class Player {
  constructor() { this.token = 0; }
  stop() {
    this.token++;
    const active = this.active;
    this.active = null;
    if (!active) return;
    clearTimeout(active.timer);
    active.audio.onended = active.audio.onerror = null;
    active.audio.pause();
    active.audio.removeAttribute('src');
    active.audio.load();
    if (active.url) URL.revokeObjectURL(active.url);
    active.done?.();
  }
  async play(id,volume,customId,blob,done) {
    this.stop();
    if (id==='off' || volume===0) { done?.(); return; }
    const token = this.token;
    let src = sounds.find(s => s.id===id)?.src;
    if (id==='custom' && !blob && customId) blob = await store('get',customId);
    if (this.token !== token) return;
    const audio = new Audio();
    const url = id==='custom' && blob ? URL.createObjectURL(blob) : null;
    if (!url && !src) throw new Error('Missing sound');
    this.active = {audio,url,done};
    audio.volume = volume/100;
    audio.onended = () => this.stop();
    audio.onerror = () => this.stop();
    audio.src = url || src;
    this.active.timer = setTimeout(() => this.stop(),15000);
    try { await audio.play(); }
    catch (error) {
      if (this.token !== token) return;
      this.stop();
      throw error;
    }
  }
}
module.exports = {sounds,store,checkFile,Player,extensions:Object.keys(accepted).map(e=>'.'+e).join(',')};
