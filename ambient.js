const names={off:'Без звука',rain:'Дождь',thunder:'Гроза',fire:'Костёр',sea:'Волны',birds:'Лес',night:'Ночь',cafe:'Кофейня',white:'Белый шум',brown:'Коричневый шум',pink:'Розовый шум'};
function restore(a={}) {
  const fileId=typeof a?.fileId==='string' && a.fileId.startsWith('bg-')?a.fileId:'';
  return {id:typeof a?.id==='string' && (Object.hasOwn(names,a.id) || a.id==='custom' && fileId)?a.id:'off',
    volume:Number.isInteger(a?.volume)?Math.max(0,Math.min(100,a.volume)):30,breaks:a?.breaks===true,
    fileId,name:fileId && typeof a.name==='string'?a.name:''};
}

// Render a single loop, then let the audio thread handle all playback.
function synth(ctx,id) {
  const rate=22050,b=ctx.createBuffer(1,rate*16,rate),out=b.getChannelData(0);
  let low=0,mid=0,slow=0,pop=0,drop=0;
  for(let i=0;i<out.length;i++) {
    const t=i/rate,w=Math.random()*2-1;
    low=.985*low+.015*w;mid=.8*mid+.2*w;slow=.999*slow+.001*w;
    const brown=low*3,pink=(slow*7+low*2+mid*.53+w*.13)*.6;
    let sample;
    switch(id) {
      case 'white': sample=w*.24;break;
      case 'brown': sample=brown;break;
      case 'pink': sample=pink;break;
      case 'sea': sample=(pink+brown*.35)*(.55+.35*Math.sin(t*1.12)+.1*Math.sin(t*2.7));break;
      case 'fire':
        pop=Math.random()<.00042?Math.random()*.55:pop*.982;
        sample=brown*.32+w*pop+mid*.08;break;
      case 'night':
        sample=low*.68+Math.sin(2*Math.PI*3960*t)*.045*Math.pow(Math.max(0,Math.sin(t*43)),3)*Math.max(0,Math.sin(t*3));break;
      default:
        drop=Math.random()<.004?Math.random()*.28:drop*.96;
        sample=mid*.28+w*(.07+drop);
        if(id==='thunder') sample+=slow*19*(Math.exp(-Math.abs(t-3)*1.3)+.8*Math.exp(-Math.abs(t-11)*.9));
    }
    out[i]=Math.max(-1,Math.min(1,sample));
  }
  return b;
}
function blend(b) {
  const n=Math.min(Math.floor(b.sampleRate*.35),Math.floor(b.length/5));
  for(let c=0;c<b.numberOfChannels;c++) {
    const data=b.getChannelData(c);
    for(let i=0;i<n;i++) {
      const k=data.length-n+i;
      data[k]=data[k]*(1-i/n)+data[i]*i/n;
    }
  }
  return n/b.sampleRate;
}
const clips={birds:'__BIRDS__',cafe:'__CAFE__'};
class Engine {
  constructor(store,onError){this.store=store;this.onError=onError;this.closing=new Set();}
  level(value) {
    if(this.current) this.current.gain.gain.setTargetAtTime(value*.008,this.current.ctx.currentTime,.065);
  }
  async play(a,preview=false,blob) {
    if(a.id==='off') {this.stop();return;}
    const key=a.id+'/'+a.fileId;
    if(!blob && this.current?.key===key && this.preview===preview) {this.level(a.volume);return;}
    this.stop();
    let item;
    try {
      const ctx=new window.AudioContext(),gain=ctx.createGain();
      item=this.current={key,ctx,gain};
      this.preview=preview;
      gain.gain.value=0;
      gain.connect(ctx.destination);
      await ctx.resume();
      if(this.current!==item) return;
      let buffer;
      if(a.id==='custom') {
        const file=blob || await this.store('get',a.fileId);
        buffer=await ctx.decodeAudioData(await file.arrayBuffer());
      } else if(clips[a.id]) {
        buffer=await ctx.decodeAudioData(Uint8Array.from(atob(clips[a.id]),c=>c.charCodeAt(0)).buffer);
      } else buffer=synth(ctx,a.id);
      if(this.current!==item) return;
      const src=ctx.createBufferSource();
      src.buffer=buffer;src.loop=true;src.loopStart=blend(buffer);
      src.connect(gain);src.start();this.level(a.volume);
      return true;
    } catch {
      if(item===this.current) {this.stop(true);this.onError();return false;}
    }
  }
  stop(immediate=false) {
    if(immediate) for(const close of this.closing) close();
    const item=this.current;
    this.current=undefined;this.preview=false;
    if(!item) return;
    const {ctx,gain}=item;
    let timer;
    const close=()=>{clearTimeout(timer);this.closing.delete(close);void ctx.close().catch(()=>{});};
    if(immediate || ctx.state!=='running') return close();
    gain.gain.setTargetAtTime(0,ctx.currentTime,.04);
    this.closing.add(close);
    timer=setTimeout(close,240);
  }
}
module.exports={Engine,names,restore};
