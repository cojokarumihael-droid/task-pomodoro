const {setIcon} = require('obsidian');

module.exports = function renderSettings(parent,p,close,onLanguage) {
  const s = p.s;
  let language=s.language, file, busy=false, disposed=false, playing=null;
  const t = key => p.t(key,language);
  const translations = [];
  function add(parent,tag,cls,key) {
    const node = parent.ownerDocument.createElement(tag);
    node.className = 'tpf-'+cls;
    parent.appendChild(node);
    if (key) translations.push(() => { node.textContent = t(key); });
    return node;
  }
  function label(node,key) {
    node.title = t(key);
    node.setAttribute('aria-label',t(key));
  }
  function btn(parent,cls,name,key,action) {
    const node = add(parent,'button',cls);
    node.type='button';
    if (name) setIcon(add(node,'span','icon'),name);
    if (key) add(node,'span','caption',key);
    node.onclick=action;
    return node;
  }
  function option(select,value,text) {
    const item = add(select,'option','option');
    item.value=value;
    item.textContent=text;
  }
  const form = add(parent,'form','settings');
  form.noValidate=true;
  const locale = add(form,'label','locale');
  add(locale,'span','field-name','Язык');
  const langs = add(locale,'select','select');
  for (const [code,name] of Object.entries(p.languages)) option(langs,code,name);
  langs.value=language;
  const look = add(form,'label','locale');
  add(look,'span','field-name','Тема');
  const theme = add(look,'select','select');
  for (const name of p.themes.names) option(theme,name,name);
  theme.value=s.theme;
  const motionRow = add(form,'label','auto');
  const animations = add(motionRow,'input','auto-check');
  animations.type='checkbox';
  animations.checked=s.animations;
  add(motionRow,'span','field-name','Анимации');

  const fields = add(form,'details','group');
  fields.open=true;
  add(fields,'summary','audio-title','Интервалы');
  const builtins=[[25,5,15],[50,10,30],[90,20,40]];
  const presets=s.presets.slice();
  const presetsRow=add(fields,'div','preset-row');
  const presetLabel=add(presetsRow,'label','preset-label');
  add(presetLabel,'span','field-name','Пресет');
  const preset=add(presetLabel,'select','select');
  const storePreset=btn(presetsRow,'tool','plus',null,()=>{
    const invalid=inputs.find(input=>!input.validity.valid);
    if (invalid) {
      error('Введите целые числа от 1 до 180 минут.');
      invalid.focus();
      return;
    }
    presets.push(values());
    populatePresets();
    clearError();
  });
  const deletePreset=btn(presetsRow,'tool','trash-2',null,()=>{
    const index=presets.findIndex(row=>row.join('/')===preset.value);
    if (index!==-1) presets.splice(index,1);
    populatePresets();
  });
  const values=()=>inputs.map(input=>input.valueAsNumber);
  function matchPreset(){
    const precise=seconds.some(x=>x.valueAsNumber!==0);
    preset.value=precise?'':values().join('/');
    if (!preset.value) preset.value='';
    storePreset.disabled=busy || !!preset.value || precise || values().some(n=>!(n>=1 && n<=180));
    deletePreset.disabled=busy || !presets.some(row=>row.join('/')===preset.value);
  }
  function populatePresets(){
    preset.replaceChildren();
    option(preset,'',t('Вручную'));
    for (const row of [...builtins,...presets]) option(preset,row.join('/'),row.join(' / '));
    label(preset,'Пресет');
    label(storePreset,'Добавить пресет');
    label(deletePreset,'Удалить пресет');
    matchPreset();
  }
  translations.push(populatePresets);
  const seconds=[];
  const inputs = ['Работа','Короткий отдых','Длинный отдых'].map((key,i) => {
    const row = add(fields,'label','field');
    add(row,'span','field-name',key);
    const time=add(row,'span','clock-input');
    time.dir='ltr';
    const input=add(time,'input','minutes');
    Object.assign(input,{type:'number',inputMode:'numeric',min:'0',max:'180',step:'1',required:true,value:String(s.minutes[i])});
    input.oninput=()=>{matchPreset();clearError();};
    translations.push(() => input.setAttribute('aria-label',t(key)+' ('+t('мин')+')'));
    add(time,'span','unit').textContent=':';
    const sec=add(time,'input','seconds');
    Object.assign(sec,{type:'number',inputMode:'numeric',min:'0',max:'59',step:'1',required:true,value:String(s.seconds[i]).padStart(2,'0')});
    sec.oninput=input.oninput;
    sec.onblur=()=>{if(sec.validity.valid) sec.value=String(sec.valueAsNumber).padStart(2,'0');};
    translations.push(()=>sec.setAttribute('aria-label',t(key)+' ('+t('Секунды')+')'));
    seconds.push(sec);
    return input;
  });
  preset.onchange=()=>{
    if (preset.value) {
      const parts=preset.value.split('/');
      inputs.forEach((input,i)=>{input.value=parts[i];seconds[i].value='00';});
      matchPreset();
    } else {
      storePreset.disabled=deletePreset.disabled=true;
      inputs[0].select();
    }
    clearError();
  };
  const cycle=field(fields,'Фокусов до длинного отдыха',s.cycle,'number');
  cycle.min='1';cycle.max='16';cycle.required=true;
  const autoRow = add(fields,'label','auto');
  const auto = add(autoRow,'input','auto-check');
  auto.type='checkbox';
  auto.checked=s.autoMode;
  add(autoRow,'span','field-name','Авторежим');
  translations.push(() => {
    autoRow.title=t('Автоматически начинать следующий интервал');
    auto.setAttribute('aria-description',autoRow.title);
  });
  const overtime=check(fields,'Сверхурочно',s.overtime);
  overtime.onchange=()=>{if(overtime.checked) auto.checked=false;};
  auto.onchange=()=>{if(auto.checked) overtime.checked=false;};
  if (s.started || s.saved<s.total)
    add(fields,'div','hint','Текущий интервал останется без изменений.');

  const audio = add(form,'details','group');
  add(audio,'summary','audio-title','Звук таймера');
  function soundRow(key) {
    const row=add(audio,'div','audio-row');
    add(row,'span','field-name',key);
    const select=add(row,'select','select');
    const preview=btn(row,'preview',null,null,async()=>{
      if (playing===select) { stopPreview(); return; }
      stopPreview();
      clearError();
      playing=select;
      updatePlay();
      const done=()=>{
        if (playing===select) playing=null;
        if (!disposed) updatePlay();
      };
      try {
        await p.preview.play(soundId(select),Number(volume.value),s.customId,file?.blob,done);
      } catch {
        done();
        if (!disposed) error('Не удалось воспроизвести звук');
      }
    });
    select.onchange=()=>{stopPreview();clearError();};
    return {select,preview,key};
  }
  const work=soundRow('После работы'), rest=soundRow('После отдыха');
  const soundId=select=>select.value==='same' ? work.select.value : select.value;
  const level = add(audio,'label','level');
  add(level,'span','field-name','Громкость');
  const volume = add(level,'input','volume');
  Object.assign(volume,{type:'range',min:'0',max:'100',step:'1',value:String(s.volume)});
  const percent = add(level,'span','percent');
  const uploadRow = add(audio,'div','upload-row');
  const picker = add(uploadRow,'input','file');
  picker.type='file';
  picker.accept=p.extensions;
  picker.hidden=true;
  const upload = btn(uploadRow,'secondary','upload',null,() => picker.click());
  const uploadLabel = add(upload,'span','caption');
  const remove = btn(uploadRow,'tool','trash-2',null,() => {
    stopPreview();
    file=null;
    clearError();
    loadChoices(work.select.value==='custom' ? p.sounds[0].id : work.select.value,
      rest.select.value==='custom' ? 'same' : rest.select.value);
  });
  add(audio,'div','hint','До 5 МБ, первые 15 секунд');
  const ambient=add(form,'details','group');
  add(ambient,'summary','audio-title','Фоновый звук');
  const bg={...s.ambience};
  let background;
  const row=add(ambient,'div','audio-row');
  const choice=add(row,'select','select');
  const hear=btn(row,'preview',null,null,async()=>{
    if(p.ambient.preview) return stopBackground();
    stopPreview();
    const result=p.ambient.play(bg,true,background?.blob);
    updateBackground();
    if(await result===false && !disposed) stopBackground();
  });
  const slider=add(ambient,'label','level');
  add(slider,'span','field-name','Громкость');
  const gain=add(slider,'input','volume');
  Object.assign(gain,{type:'range',min:'0',max:'100',value:String(bg.volume)});
  const amount=add(slider,'span','percent');
  const breaks=check(ambient,'Во время отдыха',bg.breaks);
  const files=add(ambient,'div','upload-row');
  const uploadBG=add(files,'input','file');
  Object.assign(uploadBG,{type:'file',accept:p.extensions,hidden:true});
  const pickBG=btn(files,'secondary','upload',null,()=>uploadBG.click());
  const bgLabel=add(pickBG,'span','caption');
  const removeBG=btn(files,'tool','trash-2',null,()=>{
    stopBackground();background=null;
    Object.assign(bg,{name:'',fileId:'',id:bg.id==='custom'?'off':bg.id});
    choices();
  });
  function updateBackground(){
    amount.textContent=bg.volume+'%';
    hear.disabled=busy || bg.id==='off';
    setIcon(hear,p.ambient.preview?'square':'play');
    label(hear,p.ambient.preview?'Остановить':'Прослушать');
  }
  function stopBackground(){
    if(p.ambient.preview) p.ambient.stop();
    p.syncAudio();updateBackground();
  }
  function choices(){
    choice.replaceChildren();
    for(const [id,key] of Object.entries(p.backgrounds)) option(choice,id,t(key));
    if(bg.name) option(choice,'custom',bg.name);
    choice.value=bg.id;
    label(choice,'Фоновый звук');label(removeBG,'Удалить свой звук');
    bgLabel.textContent=t(bg.name?'Заменить звук':'Добавить звук')+' · 5 MB';
    removeBG.hidden=!bg.name;
    updateBackground();
  }
  translations.push(choices);
  choice.onchange=()=>{bg.id=choice.value;stopBackground();};
  gain.oninput=()=>{
    bg.volume=Number(gain.value);
    if(p.ambient.preview) p.ambient.level(bg.volume);
    updateBackground();
  };
  uploadBG.onchange=async()=>{
    const selected=uploadBG.files?.[0];uploadBG.value='';
    if(!selected || busy) return;
    stopBackground();setBusy(true);
    try {
      const file=await p.checkFile(selected);
      if(disposed) return;
      background=file;bg.name=file.name;bg.id='custom';choices();clearError();
    } catch {error('Выберите аудиофайл до 5 МБ');}
    finally {if(!disposed) setBusy(false);}
  };
  const journal=add(form,'details','group');
  add(journal,'summary','audio-title','Статистика и дневник');
  const j=s.journal;
  function field(parent,key,value,type='text') {
    const row=add(parent,'label','locale');
    add(row,'span','field-name',key);
    const input=add(row,'input','journal-input');
    input.type=type;
    input.value=String(value);
    return input;
  }
  function check(parent,key,value) {
    const row=add(parent,'label','auto');
    const box=add(row,'input','auto-check');
    box.type='checkbox';box.checked=value;
    add(row,'span','field-name',key);
    return box;
  }
  const goal=field(journal,'Цель на день',j.goal,'number');
  goal.min='1';goal.max='100';
  const format=field(journal,'Формат имени',j.format);
  add(journal,'div','hint','Вставьте отчёт через палитру команд');
  const sync=check(journal,'Записывать свойства',j.sync);
  const log=check(journal,'Журнал сессий',j.log);
  const shared=add(journal,'div','props');
  const folder=field(shared,'Папка дневника',j.folder);
  folder.placeholder='/';
  add(shared,'div','hint','Только существующие заметки. Пустая папка — всё хранилище.');
  const props=add(journal,'div','props');
  const minutesKey=field(props,'Время работы',j.minutesKey);
  const countKey=field(props,'Помодоро',j.countKey);
  const hours=check(props,'Записывать в часах',j.hours);
  const logging=add(journal,'div','props');
  const heading=field(logging,'Заголовок',j.heading);
  const create=check(logging,'Создать заголовок',j.create);
  const template=field(logging,'Шаблон',j.template);
  add(logging,'div','hint').textContent='{start} {end} {task} {duration} {date}';
  log.onchange=sync.onchange=()=>{
    props.hidden=!sync.checked;logging.hidden=!log.checked;shared.hidden=!log.checked&&!sync.checked;
  };
  sync.onchange();
  const message = add(form,'div','hint');
  message.classList.add('tpf-error');
  message.setAttribute('role','alert');
  function error(key){message.textContent=t(key);}
  function clearError(){message.textContent='';}

  const actions = add(form,'div','actions');
  const cancel = btn(actions,'secondary',null,'Отмена',() => close());
  const save = btn(actions,'run','check','Сохранить',null);
  save.type='submit';
  function updatePlay() {
    volume.disabled = busy || [work,rest].every(row=>soundId(row.select)==='off');
    for (const {select,preview,key} of [work,rest]) {
      const active=playing===select;
      preview.disabled=soundId(select)==='off' || Number(volume.value)===0 || busy;
      preview.title=t(active?'Остановить':'Прослушать')+' · '+t(key);
      preview.setAttribute('aria-label',preview.title);
      setIcon(preview,active?'square':'play');
    }
    percent.textContent = volume.value+'%';
  }
  function stopPreview() {
    p.preview.stop();
    playing=null;
    if (!disposed) updatePlay();
  }
  function loadChoices(workId,restId) {
    const name = file===undefined ? s.customName : file?.name;
    for (const {select,key} of [work,rest]) {
      select.replaceChildren();
      if (select===rest.select) option(select,'same',t('Тот же'));
      for (const sound of p.sounds) option(select,sound.id,t(sound.name));
      if (name) option(select,'custom',t('Свой звук')+' · '+name);
      option(select,'off',t('Без звука'));
      select.value=select===work.select ? workId : restId;
      label(select,key);
    }
    uploadLabel.textContent=t(name?'Заменить звук':'Добавить звук');
    remove.hidden=!name;
    label(remove,'Удалить свой звук');
    updatePlay();
  }
  function translateForm() {
    form.lang=language;
    form.dir=language==='ar' ? 'rtl' : 'ltr';
    translations.forEach(fn=>fn());
    loadChoices(work.select.value || s.sound,rest.select.value || s.breakSound);
    onLanguage?.(language);
    clearError();
  }
  function setBusy(value) {
    busy=value;
    for(const node of form.elements) node.disabled=value;
    updateBackground();
    matchPreset();
    updatePlay();
  }
  volume.oninput=() => {
    if (p.preview.active) p.preview.active.audio.volume=Number(volume.value)/100;
    if (volume.value==='0') stopPreview();
    updatePlay();
  };
  langs.onchange=() => { language=langs.value; translateForm(); };
  picker.onchange=async () => {
    const selected = picker.files?.[0];
    picker.value='';
    if (!selected || busy) return;
    stopPreview();
    clearError();
    setBusy(true);
    try {
      const staged=await p.checkFile(selected);
      if (disposed) return;
      file=staged;
      loadChoices('custom',rest.select.value);
    } catch (e) {
      error(e.message==='Выберите аудиофайл до 5 МБ' ? e.message : 'Не удалось прочитать аудиофайл');
    } finally { if (!disposed) setBusy(false); }
  };
  form.onsubmit=async event => {
    event.preventDefault();
    if (busy || disposed) return;
    const invalid=[...inputs,...seconds,cycle].find(x=>!x.validity.valid) || inputs.find((x,i)=>{
      const n=x.valueAsNumber*60+seconds[i].valueAsNumber;
      return n<=0||n>10800;
    });
    if(invalid) {
      fields.open=true;error('Интервалы');message.textContent+=' · 00:01 – 180:00 · ×1–16';
      invalid.focus();return;
    }
    const report={log:log.checked,heading:heading.value.trim(),create:create.checked,template:template.value.trim(),goal:goal.valueAsNumber,format:format.value.trim(),sync:sync.checked,
      folder:folder.value.trim().replaceAll('\\','/').split('/').filter(Boolean).join('/'),
      minutesKey:minutesKey.value.trim(),countKey:countKey.value.trim(),hours:hours.checked};
    if(!p.journal.valid(report)) {
      journal.open=true;
      error('Проверьте цель (1–100), дату, папку и имена свойств.');
      return;
    }
    stopPreview();
    setBusy(true);
    const options={seconds:seconds.map(x=>x.valueAsNumber),cycle:cycle.valueAsNumber,overtime:overtime.checked,
      ambience:{...bg,breaks:breaks.checked},journal:report,minutes:values(),presets,theme:theme.value,animations:animations.checked,autoMode:auto.checked,language,
      sound:work.select.value,breakSound:rest.select.value,volume:Number(volume.value)};
    try {
      const saved=await p.applySettings(options,file,background);
      if (!disposed && saved) close();
      else if (!disposed) error('Не удалось сохранить таймер');
    } catch { if (!disposed) error('Не удалось сохранить таймер'); }
    finally { if (!disposed) setBusy(false); }
  };
  translateForm();
  return () => {
    disposed=true;
    if(p.ambient.preview) stopBackground();
    if (playing) stopPreview();
    file=undefined;
  };
};
