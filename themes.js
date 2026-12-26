'use strict';

const names = ['Sprout','Ink','Flip','Tide'];
const palette = {a:'#302039',o:'#f59850',w:'#ffe0b1',p:'#df7a76',g:'#58905e',h:'#bbd864',t:'#ff5c47',s:'#ac3950',b:'#90639c',l:'#fff7d7'};

function pixels(parent,cls,width,height) {
  const canvas=parent.ownerDocument.createElement('canvas');
  canvas.className='tpf-'+cls;
  canvas.width=width;
  canvas.height=height;
  canvas.setAttribute('aria-hidden','true');
  parent.appendChild(canvas);
  const ctx=canvas.getContext('2d');
  const rect=(x,y,w,h,color)=>{
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  };
  const sprite=(x,y,rows,size=1)=>rows.forEach((row,j)=>{
    for(let i=0;i<row.length;i++) {
      const color=palette[row[i]];
      if(color) rect(x+i*size,y+j*size,size,size,color);
    }
  });
  return {rect,sprite};
}

function tomato(parent) {
  pixels(parent,'tomato',16,16).sprite(0,0,[
    '........h..h','...ghh..h.hh','....ggghghg','...ttggggttt',
    '..ttthggggtttt','.tlwwttgttttttt','.twwttttttttttt',
    'ttwtttttttttttts','ttttttttttttttss','ttttttttttttttss',
    '.ttttttttttttsss','.sttttttttttsss','..sstttttsssss',
    '...ssssssssss','.....ssssss']);
}

// One static sunset and two transparent sprite layers. No per-frame drawing.
function sprout(parent,rest) {
  let seed=57;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const {rect:r,sprite}=pixels(parent,'sunset',112,96);
  const sky=rest ? ['#354561','#47788a','#69a5a6','#88bdb3','#f8c492','#ffd695']
    : ['#463556','#69476a','#a75d81','#da7984','#f69b81','#ffc584'];
  sky.forEach((a,i)=>r(0,i*9,112,11,a));
  for(let i=0;i<40;i++) r(~~(random()*112),~~(random()*42),1+~~(random()*10),1,'#ffceaa70');
  for(let y=-8;y<=8;y++) {
    const n=~~Math.sqrt(70-y*y);
    r(56-n,38+y,2*n,1,'#ffedb0');
  }
  for(let x=0;x<112;x+=6) {
    const y=44+~~(random()*14);
    r(x,y,7,22,'#644266');
    r(x+2,y+2,2,2,'#ffa481');
    r(x+2,y+6,2,1,'#fa9980');
  }
  r(0,65,112,31,'#35253f');r(0,66,112,5,'#ae5e63');r(0,67,112,1,'#ffad7e');
  r(18,0,3,66,'#47304f');r(94,0,3,66,'#47304f');
  r(0,17,112,2,'#47304f');
  sprite(75,24,['.......h','...hh..hg','....gg.gg..hh','.....ggg.hhg','......ggggg','....gggg','...g.g.gghh','..ttgtt.g.gg','..twttt.g..g','..tttts.g.ttt','...sss..g.tts','......h.g.ss','....hhggg','......ggg.hh','.......gggg','...ooooooo','...ppppppp','....ssssp','....ssssp','....ssssp','.....sss'],2);
  const cat=pixels(parent,'kitten',112,96);
  cat.sprite(26,43,[
    '..a....a','..aa..aa...aaaaaa','..aoaaaoaaaowwwwoaa',
    '.aoowwwwaoooowwwwooa',rest?'.awawlawwawwwwaaawwoa':'.awwwwwwwawwwwaaawwoa',
    rest?'.awawwawwwwwwaoooawwa':'.waawwaawwwwwaoooawwa',
    '.awwwpwwwwwwawoooawwa','..awwwwwwwwwwaaaaaaaa',
    '..awwwwwwaawwoooooooa','.awwaawwwwwaaaaaaaaa','..aaaaaaaaaaaaaaaaa'
  ],2);
  pixels(parent,'tail',112,96).sprite(63,50,['...aa','..aooa','..awwa','..aooa','.awwa','aooa','aaa'],2);
}

function tide(parent) {
  const make=(node,tag,props)=>{
    const child=node.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(props)) child.setAttribute(k,v);
    node.appendChild(child);
    return child;
  };
  const svg=make(parent,'svg',{viewBox:'0 0 320 154',preserveAspectRatio:'none',width:'100%',height:'100%'});
  const stars=make(svg,'g',{class:'tpf-stars',fill:'#ffeabc'});
  for(const [x,y] of [[135,27],[151,50],[184,16],[202,25],[165,35],[174,61],[303,45],[275,61],[198,48],[253,8],[123,42],[259,29]]) {
    make(stars,'circle',{cx:x,cy:y,r:x%3===0?1:.55});
  }
  const moon=make(svg,'g',{class:'tpf-moon'});
  make(moon,'circle',{r:19,fill:'#ffe6ab'});
  make(moon,'circle',{r:24,fill:'none',stroke:'#ffda8a','stroke-width':1.5,'stroke-linecap':'round',class:'tpf-orbit',pathLength:100,transform:'rotate(-90)'});
  const path=(d,fill)=>make(svg,'path',{d,fill});
  path('M0 91L85 72 111 80 139 62 146 65 164 55 175 60 191 73 201 70 225 85 241 79 248 77 262 59 266 62 272 58 287 67 293 66 320 83V123H0Z','#4a7880');
  path('M0 88L113 73 142 88 153 81 168 84 203 98 224 83 240 78 247 79 278 64 291 72 302 71 320 80V119H0Z','#2b5967');
  path('M0 82L130 93 143 89 169 100 200 85 215 80 229 91 245 95 266 105 320 69V115H0Z','#153e4d');
  path('M0 115H320V154H0Z','#163c49');
  let ripples='',gold='';
  for(let i=0;i<64;i++){
    const x=94+i*79%222,y=116+i*31%38;
    const line='M'+x+' '+y+'h'+(4+i*7%17);
    if(Math.abs(x-225)<21) gold+=line;
    else ripples+=line;
  }
  make(svg,'path',{d:ripples,stroke:'#6ba0a9','stroke-opacity':.4});
  make(svg,'path',{d:gold,stroke:'#f9cc86','stroke-opacity':.75});
  let trees='M260 125L320 111V154H284Z';
  for(let i=0;i<17;i++){
    const x=263+i*4,y=123+i%3,h=8+i*13%21+i*2;
    trees+='M'+x+' '+(y-h)+'l-5 '+h+'h11Z';
  }
  path(trees,'#0c2834');
}

function decorate(root,theme,rest) {
  if (theme!=='Sprout' && theme!=='Tide') return;
  const art=root.ownerDocument.createElement('div');
  art.className='tpf-art';
  art.setAttribute('aria-hidden','true');
  root.appendChild(art);
  if (theme==='Sprout') sprout(art,rest);
  else tide(art);
}

function digits(clock,value) {
  const old=clock.textContent;
  if (old.length!==value.length) {
    clock.classList.toggle('tpf-wide',value.length>5);
    clock.replaceChildren();
    for (const ch of value) {
      const span=clock.ownerDocument.createElement('span');
      span.className=ch===':'?'tpf-colon':'tpf-tile';
      span.textContent=ch;
      clock.appendChild(span);
    }
  } else {
    for(let i=0;i<value.length;i++) if (old[i]!==value[i]) {
      const tile=clock.children[i];
      tile.textContent=value[i];
      if (clock.closest('.tpf-motion') && !clock.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const flap=clock.ownerDocument.createElement('span');
        flap.className='tpf-flap';
        flap.dataset.old=old[i];
        flap.dataset.next=value[i];
        const back=clock.ownerDocument.createElement('span');
        back.className='tpf-back';
        back.dataset.old=old[i];
        flap.appendChild(back);
        flap.setAttribute('aria-hidden','true');
        flap.onanimationend=event=>{ if (event.animationName==='tpf-unfold') flap.remove(); };
        tile.appendChild(flap);
      }
    }
  }
}

module.exports={names,decorate,digits,tomato};
