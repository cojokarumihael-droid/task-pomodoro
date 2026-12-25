const {setIcon} = require('obsidian');

module.exports = function renderSettings(parent,p,close,onLanguage) {
  const s = p.s;
  let language=s.language, file, busy=false, disposed=false, playing=false;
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

  const fields = add(form,'div','group');
  const inputs = ['Работа','Короткий отдых','Длинный отдых'].map((key,i) => {
    const row = add(fields,'label','field');
    add(row,'span','field-name',key);
    const input = add(row,'input','minutes');
    Object.assign(input,{type:'number',inputMode:'numeric',min:'1',max:'180',step:'1',required:true,value:String(s.minutes[i])});
    translations.push(() => input.setAttribute('aria-label',t(key)+' ('+t('мин')+')'));
    add(row,'span','unit','мин');
    return input;
  });
  const autoRow = add(fields,'label','auto');
  const auto = add(autoRow,'input','auto-check');
  auto.type='checkbox';
  auto.checked=s.autoMode;
  add(autoRow,'span','field-name','Авторежим');
  translations.push(() => {
    autoRow.title=t('Автоматически начинать следующий интервал');
    auto.setAttribute('aria-description',autoRow.title);
  });
  if (s.started || s.saved<s.total)
    add(fields,'div','hint','Текущий интервал останется без изменений.');

  const audio = add(form,'div','group');
  add(audio,'div','audio-title','Звук таймера');
  const audioRow = add(audio,'div','audio-row');
  const select = add(audioRow,'select','select');
  const preview = btn(audioRow,'preview',null,null,async () => {
    if (playing) { stopPreview(); return; }
    clearError();
    playing=true;
    updatePlay();
    try {
      await p.preview.play(select.value,Number(volume.value),s.customId,file?.blob,() => {
        playing=false;
        if (!disposed) updatePlay();
      });
    } catch {
      playing=false;
      if (!disposed) { updatePlay(); error('Не удалось воспроизвести звук'); }
    }
  });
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
    loadChoices(select.value==='custom' ? p.sounds[0].id : select.value);
  });
  add(audio,'div','hint','До 5 МБ, первые 15 секунд');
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
    const silent = select.value==='off';
    volume.disabled = silent || busy;
    preview.disabled = silent || Number(volume.value)===0 || busy;
    percent.textContent = volume.value+'%';
    label(preview,playing?'Остановить':'Прослушать');
    setIcon(preview,playing?'square':'play');
  }
  function stopPreview() {
    p.preview.stop();
    playing=false;
    if (!disposed) updatePlay();
  }
  function loadChoices(id) {
    select.replaceChildren();
    for (const sound of p.sounds) option(select,sound.id,t(sound.name));
    const name = file===undefined ? s.customName : file?.name;
    if (name) option(select,'custom',t('Свой звук')+' · '+name);
    option(select,'off',t('Без звука'));
    select.value=id;
    uploadLabel.textContent=t(name?'Заменить звук':'Добавить звук');
    remove.hidden=!name;
    label(remove,'Удалить свой звук');
    label(select,'Звук таймера');
    updatePlay();
  }
  function translateForm() {
    form.lang=language;
    form.dir=language==='ar' ? 'rtl' : 'ltr';
    translations.forEach(fn=>fn());
    loadChoices(select.value || s.sound);
    onLanguage?.(language);
    clearError();
  }
  function setBusy(value) {
    busy=value;
    for (const node of [save,cancel,select,upload,remove,langs,theme,animations,auto,...inputs]) node.disabled=value;
    updatePlay();
  }
  select.onchange=() => { stopPreview(); clearError(); };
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
      loadChoices('custom');
    } catch (e) {
      error(e.message==='Выберите аудиофайл до 5 МБ' ? e.message : 'Не удалось прочитать аудиофайл');
    } finally { if (!disposed) setBusy(false); }
  };
  form.onsubmit=async event => {
    event.preventDefault();
    if (busy || disposed) return;
    const invalid=inputs.find(input=>!input.validity.valid);
    if (invalid) {
      error('Введите целые числа от 1 до 180 минут.');
      invalid.focus();
      return;
    }
    stopPreview();
    setBusy(true);
    const options={minutes:inputs.map(input=>input.valueAsNumber),theme:theme.value,animations:animations.checked,autoMode:auto.checked,language,sound:select.value,volume:Number(volume.value)};
    try {
      const saved=await p.applySettings(options,file);
      if (!disposed && saved) close();
      else if (!disposed) error('Не удалось сохранить таймер');
    } catch { if (!disposed) error('Не удалось сохранить таймер'); }
    finally { if (!disposed) setBusy(false); }
  };
  translateForm();
  return () => {
    disposed=true;
    if (playing) stopPreview();
    file=undefined;
  };
};
