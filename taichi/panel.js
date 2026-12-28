// The floating control panel: a canvas drawn as a texture, with rectangular hit areas.
import * as THREE from './vendor/three.module.js';
export const PW=1400,PH=1060;
const F='Sarabun,"Noto Sans TC",sans-serif',BG='#071c22',LINE='#24505a',INK='#e8f7f9',DIM='#9fc3ca',ACC='#5dffc4',BTN='#12353e';
export class Panel{
  constructor(){
    this.c=document.createElement('canvas');this.c.width=PW;this.c.height=PH;this.g=this.c.getContext('2d');
    this.tex=new THREE.CanvasTexture(this.c);this.tex.colorSpace=THREE.SRGBColorSpace;this.tex.anisotropy=8;
    this.mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.12,1.12*PH/PW),new THREE.MeshBasicMaterial({map:this.tex,transparent:true,depthWrite:false,toneMapped:false}));
    this.mesh.renderOrder=20;this.mesh.material.depthTest=false;this.hits=[];this.hover=null;this.key='';this.seg={};
  }
  hitAt(uv){const x=uv.x*PW,y=(1-uv.y)*PH;return this.hits.find(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+h.h)||null;}
  covers(uv){return !this.compact||(1-uv.y)*PH<300;}
  wrap(t,max,lang){
    const g=this.g;let S=this.seg[lang];if(!S){try{S=new Intl.Segmenter(lang,{granularity:'word'});}catch(e){S={segment:s=>s.split(/(\s+)/).map(segment=>({segment}))};}this.seg[lang]=S;}
    const out=[];let l='';for(const {segment:w} of S.segment(t)){if(g.measureText(l+w).width>max&&l.trim()){if(/^[.,;:!?)\]”’]+$/.test(w)){l+=w;continue;}out.push(l.trim());l=w.trimStart();}else l+=w;}if(l.trim())out.push(l.trim());return out;
  }
  text(t,x,y,size,col=INK,wt=400,al='left',max){const g=this.g;g.textAlign=al;g.textBaseline='middle';g.fillStyle=col;let s=size;g.font=`${wt} ${s}px ${F}`;if(max)while(g.measureText(t).width>max&&s>20){s-=2;g.font=`${wt} ${s}px ${F}`;}g.fillText(t,x,y);return g.measureText(t).width;}
  box(x,y,w,h,r,fill,stroke){const g=this.g;g.beginPath();g.roundRect(x,y,w,h,r);if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=3;g.stroke();}}
  btn(id,x,y,w,h,label,o={}){const hot=this.hover===id;this.box(x,y,w,h,18,o.on?ACC:hot?'#1f5561':BTN,hot?ACC:null);
    if(o.lines)o.lines.forEach((t,i)=>this.text(t,x+w/2,y+h/2+(i-(o.lines.length-1)/2)*36,i?26:33,o.on?'#04251b':i?DIM:INK,i?400:600,'center',w-20));
    else if(o.al)this.text(label,x+20,y+h/2,o.size||30,o.on?'#04251b':INK,o.on?600:400,'left',w-36);
    else this.text(label,x+w/2,y+h/2,o.size||32,o.on?'#04251b':INK,600,'center',w-24);
    this.hits.push({id,x,y,w,h});}
  draw(m){ // m: view model
    const key=JSON.stringify(m)+this.hover;if(key===this.key)return;this.key=key;
    const g=this.g,S=m.S;g.clearRect(0,0,PW,PH);this.hits=[];this.compact=m.compact;
    this.box(4,4,PW-8,(m.compact?300:PH)-8,40,BG,LINE);
    if(m.compact){this.text(m.head,50,54,28,DIM);this.text(m.title,50,108,46,INK,600,'left',960);this.cue(m,50,170,1300,38,2);this.btn('panel',1060,28,300,80,S.show,{size:30});this.tex.needsUpdate=true;return;}
    const tabs=[['practice',S.practice],['form',S.form],['drills',S.drills],['settings',S.settings]];tabs.forEach(([id,l],i)=>this.btn('tab:'+id,36+i*236,32,224,78,l,{on:m.page===id,size:30}));
    this.btn('recentre',992,32,220,78,S.recentre,{size:28});this.btn('exit',1224,32,140,78,S.exit,{size:28});
    if(m.page==='practice')this.practice(m);else if(m.page==='settings')this.settings(m);else this.list(m);
    this.tex.needsUpdate=true;
  }
  cue(m,x,y,w,size,max){const g=this.g;g.font=`400 ${size}px ${F}`;let L=this.wrap(m.cue,w,m.lang);if(L.length>max&&size>28)return this.cue(m,x,y,w,size-3,max);L.forEach((t,i)=>this.text(t,x,y+i*size*1.36,size));}
  practice(m){
    const S=m.S,g=this.g;
    this.text(m.head,44,152,29,DIM);this.text(m.title,44,212,54,INK,600,'left',830);this.text(m.zh+'  '+m.py,44,270,33,DIM,400,'left',830);
    // live match card
    this.box(910,134,454,266,22,'#0c2930');this.text(S.match,936,166,28,DIM);
    if(m.match){m.match.forEach(([l,v],i)=>{const y=212+i*46;const col=v==null?'#4a6a72':v>.75?'#4dff9a':v>.4?'#ffc65c':'#ff7a6a';this.box(1136,y-9,200,18,9,'#19434d');if(v!=null)this.box(1136,y-9,Math.max(18,200*v),18,9,col);this.text(l,936,y,28,INK,400,'left',190);});}
    else this.wrapText(S.noHands,936,222,400,29,DIM,m.lang);
    this.text(`${S.step} ${m.step} / ${m.steps}`,44,334,30,ACC,600);
    for(let i=0;i<m.steps;i++){const w=Math.min(60,600/m.steps);this.box(250+i*w,328,w-6,12,6,i<m.step?ACC:'#1d4650');}
    this.cue(m,44,436,1312,42,3);
    this.text(`${S.facing} ${m.facing}`,44,618,30,DIM,400,'left',560);
    this.text(`${S.left} ${m.w}%`,640,618,30,'#6bbcff',600);this.box(830,608,330,20,10,'#ff9a4a');if(m.w>2)this.box(830,608,330*m.w/100,20,10,'#4fb3ff');this.text(`${S.right} ${100-m.w}%`,1356,618,30,'#ffab6b',600,'right');
    const y=664;this.btn('prev',36,y,210,100,S.prev);this.btn('play',258,y,300,100,m.playing?S.pause:S.play,{on:true,size:40});this.btn('next',570,y,210,100,S.next);
    this.btn('slower',804,y,84,100,'−',{size:48});this.text(m.speed+'×',950,y+50,38,INK,600,'center');this.btn('faster',1012,y,84,100,'+',{size:48});this.btn('loop',1120,y,244,100,S.loop,{on:m.loop});
    [['around',S.vAround],['mirror',S.vMirror],['inside',S.vInside],['walk',S.vWalk]].forEach(([id,l],i)=>this.btn('view:'+id,36+i*334,784,322,88,l,{on:m.view===id,size:33}));
    this.text(m.viewNote,44,910,29,DIM,400,'left',1312);
    g.strokeStyle=LINE;g.lineWidth=2;g.beginPath();g.moveTo(44,942);g.lineTo(1356,942);g.stroke();
    this.wrapText(S.safety+': '+m.safety,44,974,1070,28,'#ffd28a',m.lang,2);this.btn('panel',1150,958,214,74,S.hide,{size:28});
  }
  wrapText(t,x,y,w,size,col,lang,max=9){this.g.font=`400 ${size}px ${F}`;const L=this.wrap(t,w,lang);if(L.length>max&&size>19)return this.wrapText(t,x,y,w,size-1,col,lang,max);L.forEach((l,i)=>this.text(l,x,y+i*size*1.35,size,col));}
  list(m){
    const n=18,p=m.listPage,it=m.items.slice(p*n,p*n+n);
    it.forEach((x,i)=>this.btn((m.page==='form'?'go:':'drill:')+x.id,36+Math.floor(i/9)*668,132+(i%9)*88,660,80,x.label,{al:1,on:x.on,size:31}));
    const pages=Math.ceil(m.items.length/n);if(pages>1)for(let i=0;i<pages;i++)this.btn('lp:'+i,36+i*222,942,212,84,`${i*n+1}–${Math.min(m.items.length,(i+1)*n)}`,{on:i===p,size:32});
  }
  settings(m){
    const S=m.S,rows=[[S.lang,[['lang:en','English'],['lang:th','ไทย']],m.lang],[S.style,[['style:sifu',S.sifu],['style:glow',S.glow],['style:solid',S.solid]],m.style],[S.stance,[['stance:low',S.low],['stance:high',S.high]],m.high?'high':'low'],
      [S.hold,[['hold:flow',S.flow],['hold:rest',S.rest],['hold:wait',S.wait]],m.hold],[S.bell,[['bell:on',S.on],['bell:off',S.off]],m.bell?'on':'off']];
    if(m.hasVoice)rows.push([S.voice,[['voice:on',S.on],['voice:off',S.off]],m.voice?'on':'off']);
    rows.forEach(([l,o,cur],i)=>{const y=150+i*124;this.text(l,48,y+45,34,INK,400,'left',340);const w=(960-(o.length-1)*12)/o.length;o.forEach(([id,t],j)=>this.btn(id,404+j*(w+12),y,w,90,t,{on:id.split(':')[1]===cur,size:31}));});
    this.text(S.tip,48,990,29,DIM);
  }
}
