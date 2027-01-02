const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const out = process.argv[2] || 'task-pomodoro';
fs.mkdirSync(out,{recursive:true});
if (!process.argv.includes('--prebuilt')) execFileSync(process.env.RUSTC || 'rustc', ['timer.rs','--edition=2021','--crate-type=cdylib','--target=wasm32-unknown-unknown','-Copt-level=z','-Cpanic=abort','-Cstrip=symbols','-o','timer.wasm'],{stdio:'inherit'});
const bytes = fs.readFileSync('timer.wasm');
if (!WebAssembly.validate(bytes)) throw Error('Invalid WASM');
let plugin = fs.readFileSync('plugin.js','utf8').replace('__WASM__',bytes.toString('base64'));
const soundFiles = {confirm:'Сигнал',glass:'Стекло',drop:'Капля',rise:'Подъём',pulse:'Импульс'};
const sounds = Object.entries(soundFiles).map(([id,name]) => {
  const wav = fs.readFileSync('sounds/'+id+'.wav');
  if (wav.toString('ascii',0,4)!=='RIFF' || wav.toString('ascii',8,12)!=='WAVE') throw Error('Not WAV: '+id);
  return {id,name,src:'data:audio/wav;base64,'+wav.toString('base64')};
});
for (const name of ['tasks','widget','quick-start','audio','i18n','settings','themes','journal','stats','planner','ambient']) {
  let source = fs.readFileSync(name+'.js','utf8');
  if(name==='ambient') for(const id of ['birds','cafe']) {
    source=source.replace('__'+id.toUpperCase()+'__',()=>fs.readFileSync('sounds/'+id+'.mp3').toString('base64'));
  }
  if(name==='i18n') for(const id of ['extra','history','planner']) {
    const rows=require('./'+id+'.lang.json');
    if(rows.some(row=>row.length!==10)) throw Error('Missing translation: '+id);
    source=source.replace("require('./"+id+".lang.json')",()=>JSON.stringify(rows));
  }
  if (name==='audio') source = source.replace('__SOUNDS__',()=>JSON.stringify(sounds));
  plugin = plugin.replace("require('./"+name+"')", () =>
    "(() => {\nconst module = { exports: {} };\n"+source+"\nreturn module.exports;\n})()");
}
const total=Buffer.byteLength(plugin)+fs.statSync('styles.css').size+fs.statSync('manifest.json').size;
if(total>1000000) throw Error('Plugin exceeds the 1 MB limit: '+total+' bytes');
console.log('Installed files: '+total+' / 1000000 bytes');
fs.writeFileSync(out+'/main.js',plugin);
if (require('node:path').resolve(out) !== process.cwd()) for (const f of ['manifest.json','styles.css']) fs.copyFileSync(f,out+'/'+f);
