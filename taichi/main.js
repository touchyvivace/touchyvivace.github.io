import * as THREE from './vendor/three.module.js';
import {createEngine as en} from './engine-en.js';
import {createEngine as th} from './engine-th.js';
import {Figures,COL} from './figure.js';
import {courtyard,FloorGuide} from './scene.js';
import {Panel} from './panel.js';
import {Sifu,studio} from './sifu.js';
import {STR} from './strings.js';
const V3=THREE.Vector3,D2R=Math.PI/180,$=id=>document.getElementById(id);
const ENG={en:en(THREE),th:th(THREE)};
const EYE=1.635;                                   // the teacher's eye height in metres at scale 1
const SPEEDS=[.25,.5,.75,1,1.25,1.5];

/* ---------- settings, kept between visits ---------- */
const cfg={lang:(navigator.language||'').startsWith('th')?'th':'en',style:'sifu',view:'around',speed:.75,high:false,hold:'flow',bell:true,voice:true,move:0};
try{const old=JSON.parse(localStorage.getItem('yang108.xr')||'{}');if(!old.v)delete old.style;Object.assign(cfg,old,{v:2});}catch(e){}   // v2 brought the human teacher: everyone starts with him
const save=()=>{try{localStorage.setItem('yang108.xr',JSON.stringify(cfg));}catch(e){}};
let E=ENG[cfg.lang],S=STR[cfg.lang],prog='form',T=1e-4,playing=false,loop=false,holdT=0,waited=0,blend=null,last=null,curKey=-1,curMove=-1,finished=false;
let tips=new Map();

function build(){
  const plan=prog==='form'?undefined:[{n:1,en:E.DRILLS[prog].en,zh:E.DRILLS[prog].zh,py:E.DRILLS[prog].py,fam:'drill',drill:prog,sec:0,run:E.DRILLS[prog].run}];
  E.setForm(E.buildForm({high:cfg.high},plan)); tips=new Map();
}
const moveAt=()=>E.FORM.keyMove[E.findKey(T)];
function jump(t){if(last)blend={from:last,t:.7,dur:.7};T=E.clamp(t,1e-4,E.FORM.total);holdT=waited=0;curKey=E.findKey(T);curMove=moveAt();finished=false;stopVoice();if(playing)speak();if(prog==='form'){cfg.move=curMove;save();}}
const go=i=>jump(E.FORM.moves[E.clamp(i,0,E.FORM.moves.length-1)].t0+1e-3);
function setProg(p){prog=p;build();loop=p!=='form';jump(p==='form'?E.FORM.moves[cfg.move].t0+1e-3:0);}
function rebuildKeeping(fn){const m=moveAt(),o=E.FORM.moves[m],u=(T-o.t0)/(o.t1-o.t0);fn();build();const n=E.FORM.moves[m];T=n.t0+u*(n.t1-n.t0)+1e-4;curKey=E.findKey(T);}
function setPlay(p){if(p&&T>=E.FORM.total-1e-3)jump(0);playing=p;finished=false;if(p){audio();speak();}else stopVoice();}

/* ---------- sound ---------- */
let ac=null;
function audio(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();}catch(e){}}
function bell(){if(!cfg.bell||!ac)return;const t=ac.currentTime;[[392,.1,2.6],[784.6,.045,1.7],[1177,.02,1]].forEach(([f,a,d])=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(a,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d);});}
const synth=window.speechSynthesis;let speaking=0;
const voiceFor=()=>{try{return synth?.getVoices().find(v=>v.lang.toLowerCase().replace('_','-').startsWith(cfg.lang))||null;}catch(e){return null;}};
function stopVoice(){speaking=0;try{synth?.cancel();}catch(e){}}
function speak(){const v=voiceFor();if(!v||!cfg.voice)return;stopVoice();const k=E.FORM.keys[curKey],m=E.FORM.moves[curMove];const u=new SpeechSynthesisUtterance((m.k0===curKey?m.en+'. ':'')+k.cue);u.voice=v;u.lang=v.lang;u.rate=.92;
  const id=performance.now();speaking=id;u.onend=u.onerror=()=>{if(speaking===id)speaking=0;};try{synth.speak(u);}catch(e){speaking=0;}}

/* ---------- scene ---------- */
const renderer=new THREE.WebGLRenderer({canvas:$('view'),antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');renderer.xr.setFoveation?.(1);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.05,120);
const root=new THREE.Group();scene.add(root);      // root: practice space. -z is North (12 o'clock), origin is where you stood when you recentred
root.add(new THREE.HemisphereLight(0xdff4ff,0x3c4a4c,1.25));const sun=new THREE.DirectionalLight(0xfff0da,2.5);sun.position.set(-3,6,-1);root.add(sun);const back=new THREE.DirectionalLight(0x9fd4ff,1);back.position.set(3,3,5);root.add(back);
const env=courtyard();root.add(env);
const guide=new FloorGuide(root),figs=new Figures(root),panel=new Panel();root.add(panel.mesh);
const sifu=new Sifu(4);root.add(sifu.group);sifu.load().then(()=>sifu.setEnv(studio(renderer))).catch(e=>{console.warn('teacher model',e);});   // the glowing figure stands in until he has loaded
const handDots=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshStandardMaterial({color:0xbfe6ec,roughness:.6}),60);handDots.frustumCulled=false;handDots.count=0;root.add(handDots);
const beam=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(),new V3()]),new THREE.LineBasicMaterial({color:0x5dffc4,transparent:true,opacity:.7,depthTest:false}));beam.frustumCulled=false;beam.renderOrder=21;beam.visible=false;root.add(beam);
const cursor=new THREE.Mesh(new THREE.CircleGeometry(.009,20),new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false,transparent:true}));cursor.renderOrder=22;cursor.visible=false;root.add(cursor);
function resize(){const w=innerWidth,h=innerHeight;if(renderer.xr.isPresenting)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?82:62;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();

/* ---------- learner, placement ---------- */
const me={head:new V3(0,EYE,0),yaw:0,eye:EYE,wrist:{L:null,R:null}};   // in practice space
let k=1,needCentre=true,ahead=0,panelYaw=0,panelGoal=0,page='practice',compact=false,listPage=0,match=null,isAR=false,frameNo=0;
const base=new V3();let baseSnap=true;
const yawOf=q=>{const f=new V3(0,0,-1).applyQuaternion(q);return Math.atan2(f.x,-f.z)/D2R;};
function recentre(p,q){
  const f=new V3(0,0,-1).applyQuaternion(q);if(Math.abs(f.y)>.9)return false;
  root.position.set(p.x,0,p.z);root.rotation.y=Math.atan2(-f.x,-f.z);root.updateMatrixWorld(true);
  k=p.y>1.25&&p.y<2.05?p.y/EYE:1; me.eye=k*EYE; ahead=0;panelYaw=panelGoal=0;baseSnap=true;return true;
}
function place(o,s,dt){
  const walk=cfg.view==='walk',inside=cfg.view==='inside',tx=(walk?0:me.head.x)-k*o.pelvis.x,tz=(walk?-1.7:me.head.z)-k*o.pelvis.z;
  // follow the learner softly: if you step along with the teacher nothing slides; if your room is small it drifts back to you
  if(baseSnap||blend){base.set(tx,0,tz);baseSnap=false;}
  else{const dx=tx-base.x,dz=tz-base.z,d=Math.hypot(dx,dz),dead=inside?.05:walk?.9:.25;if(d>dead){const st=Math.min(d-dead,dt*(inside?.7:.35)*Math.min(1,(d-dead)*5));base.x+=dx/d*st;base.z+=dz/d*st;}}
  ahead=E.norm360(ahead+E.angDiff(ahead,s.yaw)*(1-Math.exp(-dt*1.2)));
}
const tf=(x,z)=>({X:p=>new V3(base.x+x+k*p.x,k*p.y,base.z+z+k*p.z),D:v=>v.clone(),M:new THREE.Matrix4().makeScale(k,k,k).setPosition(base.x+x,0,base.z+z)});
function mirrorTf(d){const n=E.dirv(ahead),cx=me.head.x,cz=me.head.z,T0=tf(0,0),X0=T0.X,h=2*(cx*n[0]+cz*n[1]+d/2);return{M:new THREE.Matrix4().set(1-2*n[0]*n[0],0,-2*n[0]*n[1],h*n[0],0,1,0,0,-2*n[0]*n[1],0,1-2*n[1]*n[1],h*n[1],0,0,0,1).multiply(T0.M),X:p=>{const q=X0(p),t=(q.x-cx)*n[0]+(q.z-cz)*n[1]-d/2;q.x-=2*t*n[0];q.z-=2*t*n[1];return q;},D:v=>{const t=v.x*n[0]+v.z*n[1];return new V3(v.x-2*t*n[0],v.y,v.z-2*t*n[1]);}};}
function tip(i){let v=tips.get(i);if(!v){const o=E.solve(E.sampleFlow(i*.05)),h=f=>{const a=o.arms[f];return a.wr.clone().addScaledVector(new V3().subVectors(a.wr,a.el).normalize(),.1);};v={L:h('L'),R:h('R')};if(tips.size>600)tips.clear();tips.set(i,v);}return v;}
function trail(X,dir,q,from=0){const n=dir>0?28:30,i0=Math.floor(T/.05);for(const f of ['L','R']){let p=null;for(let j=0;j<n;j++){const i=i0+dir*j;if(i<0||i*.05>E.FORM.total)break;const c=X(tip(i)[f]);if(p&&j>from&&p.distanceToSquared(c)>1e-7){const a=Math.pow(1-j/n,1.5)*q;figs.glow.seg(p,c,COL[f],a*.55,.006*k,.032*k);}p=c;}}}
function drawAll(o,s,dt){
  const human=cfg.style==='sifu'&&sifu.ready,glow=!human&&cfg.style!=='solid';if(human)sifu.pose(o,dt);
  figs.begin();
  const v=cfg.view,list=v==='around'?[[0,-2.3],[2.3,0],[0,2.3],[-2.3,0]].map(a=>tf(...a)):v==='mirror'?[mirrorTf(2.3)]:v==='inside'?(()=>{const n=E.dirv(ahead);return[tf(n[0]*2.4,n[1]*2.4)];})():[tf(0,0)];
  sifu.show(human?list.map(t=>t.M):[]);
  for(const t of list){
    if(human);else if(glow)figs.glowBody(o,t.X,t.D,k);else figs.solidBody(o,t.X,t.D,k);
    trail(t.X,-1,human?.45:glow?1:.8,human?4:0);
    for(const f of ['L','R'])if(o.feet[f].k>.6){const p=t.X(o.feet[f].A.clone().addScaledVector(o.feet[f].fw,.05)),w=f==='L'?s.wL:1-s.wL;guide.addDisc(p.x,p.z,(.05+.15*w)*k,COL[f]);}
  }
  const X=tf(0,0).X;
  if(v==='inside'){
    // hang the guide arms from the learner's own head, so they line up with the learner's shoulders
    const eye=X(o.head.clone().addScaledVector(o.HF,.09).addScaledVector(o.spine,.02)),d=me.head.clone().sub(eye);d.y=E.clamp(d.y,-.35,.2);
    const Xi=p=>{const q=X(p),u=E.clamp((p.y-.45)/.5,0,1);return q.addScaledVector(d,u);};
    const hand={};for(const f of ['L','R']){const g=match?match[f]:null;hand[f]=COL[f].clone().lerp(COL.OK,g==null?0:E.clamp((g-.35)/.45,0,1));}
    figs.glowBody(o,Xi,x=>x.clone(),k,{inside:true,k:.62,hand});trail(Xi,1,.8);
  }
  figs.end();
  // floor guide where the learner stands
  const showGuide=v!=='walk',c=X(o.pelvis);guide.setGuide(showGuide);
  guide.ring.position.set(c.x,0,c.z);guide.arrow.position.set(c.x,0,c.z);guide.arrow.rotation.y=-s.yaw*D2R;
  if(showGuide){const K=E.FORM.keys,j=E.findKey(T),nk=K[Math.min(K.length-1,T>K[j].t1-.05?j+1:j)];
    for(const f of ['L','R']){const F=s.F[f],p=X(new V3(F.x,0,F.z)),g=guide.foot[f],w=f==='L'?s.wL:1-s.wL;g.position.set(p.x,0,p.z);g.rotation.y=-F.yaw*D2R;g.scale.setScalar(k);g.userData.m.material.opacity=(F.y>.03?.15:.22+.6*w);
      const N=nk.F[f],m=guide.next[f];m.visible=Math.hypot(N.x-F.x,N.z-F.z)>.03||Math.abs(E.angDiff(N.yaw,F.yaw))>5;if(m.visible){const q=X(new V3(N.x,0,N.z));m.position.set(q.x,0,q.z);m.rotation.y=-N.yaw*D2R;m.scale.setScalar(k);}}}
  guide.end();
}
/* how closely the learner's wrists, height and direction follow the teacher */
function score(o,s,dt){
  if(!me.wrist.L&&!me.wrist.R){match=null;return;}
  const eye=o.head.clone().addScaledVector(o.HF,.09).addScaledVector(o.spine,.02),r={};
  for(const f of ['L','R'])if(me.wrist[f]){const a=me.wrist[f].clone().sub(me.head).multiplyScalar(1/k),d=a.distanceTo(o.arms[f].wr.clone().sub(eye));r[f]=E.clamp(1-(d-.08)/.42,0,1);}else r[f]=null;
  r.H=E.clamp(1-(Math.abs(me.head.y/k-eye.y)-.03)/.2,0,1);r.Y=E.clamp(1-(Math.abs(E.angDiff(me.yaw,s.yaw))-20)/70,0,1);
  const q=1-Math.exp(-dt*6);if(match)for(const x in r)if(r[x]!=null&&match[x]!=null)r[x]=match[x]+(r[x]-match[x])*q;match=r;
}
/* ---------- time ---------- */
function advance(dt){
  if(!playing)return;
  if(holdT>0){holdT-=dt;return;}
  const F=E.FORM,K=F.keys,j=E.findKey(T),end=K[j].t1;let n=T+dt*cfg.speed;
  if(n>=end){
    if(cfg.voice&&speaking&&performance.now()-speaking<15000){T=end;return;}
    if(cfg.hold==='wait'&&match&&waited<8){waited+=dt;const ok=['L','R'].every(f=>match[f]==null||match[f]>.55);if(!ok){T=end;return;}}
    waited=0;const m=F.moves[F.keyMove[j]];
    if(loop&&m.k1===j){jump(m.t0+1e-3);holdT=.7;bell();return;}
    if(j===K.length-1){T=F.total;playing=false;finished=true;bell();return;}
    if(cfg.hold==='rest')holdT=2;
    n=Math.max(n,end+1e-3);
  }
  T=n;const kk=E.findKey(T);if(kk!==curKey){curKey=kk;const mv=F.keyMove[kk];if(mv!==curMove){curMove=mv;bell();if(prog==='form'){cfg.move=mv;save();}}speak();}
}
/* ---------- panel ---------- */
function model(s){
  const F=E.FORM,m=F.moves[curMove],K=F.keys,D=m.drill&&E.DRILLS[m.drill],safe=(D?D.safety:E.SAFE[m.fam]||E.SAFE.open),pc=v=>v==null?null:Math.round(v*20)/20;
  const waiting=cfg.hold==='wait'&&waited>.6;
  const M={S:undefined,lang:cfg.lang,page,compact,playing,loop,speed:cfg.speed,view:cfg.view,style:cfg.style,high:cfg.high,hold:cfg.hold,bell:cfg.bell,voice:cfg.voice,hasVoice:!!voiceFor(),listPage,
    head:D?`${S.drill} · ${D.dose}`:`${S.move} ${m.n} ${S.of} 108 · ${S.section} ${m.sec}`,title:m.en,zh:m.zh,py:m.py,cue:finished?S.done:waiting?S.waiting:K[curKey].cue,step:curKey-m.k0+1,steps:m.k1-m.k0+1,
    facing:E.CL(s.yaw),w:Math.round(s.wL*20)*5,safety:safe[(curKey-m.k0)%safe.length],
    match:match&&[[S.lh,pc(match.L)],[S.rh,pc(match.R)],[S.height,pc(match.H)],[S.turn,pc(match.Y)]],viewNote:S['d'+cfg.view[0].toUpperCase()+cfg.view.slice(1)]};
  if(page==='form'){const ms=prog==='form'?F.moves:E.DEF.map(d=>({n:d[0],en:d[1]}));M.items=ms.map((x,i)=>({id:i,label:`${x.n}. ${x.en}`,on:prog==='form'&&i===curMove}));}
  if(page==='drills')M.items=Object.keys(E.DRILLS).map(id=>({id,label:E.DRILLS[id].en,on:prog===id}));
  M.S=S;return M;
}
function click(id){
  audio();const [a,b]=id.split(':');
  if(a==='tab'){page=b;listPage=b==='form'&&prog==='form'?Math.floor(curMove/18):0;}
  else if(a==='lp')listPage=+b;
  else if(a==='go'){if(prog!=='form'){prog='form';build();loop=false;last=null;}go(+b);page='practice';}
  else if(a==='drill'){last=null;setProg(b);page='practice';}
  else if(a==='play')setPlay(!playing);
  else if(a==='next'){if(prog==='form')go(curMove+1);else jump(0);}
  else if(a==='prev'){const m=E.FORM.moves[curMove];go(T-m.t0>1.5?curMove:curMove-1);}
  else if(a==='slower'||a==='faster'){const i=SPEEDS.indexOf(cfg.speed)+(a==='faster'?1:-1);cfg.speed=SPEEDS[E.clamp(i,0,SPEEDS.length-1)];}
  else if(a==='loop')loop=!loop;
  else if(a==='view'){cfg.view=b;baseSnap=true;}
  else if(a==='panel')compact=!compact;
  else if(a==='recentre')needCentre=true;
  else if(a==='exit'){const x=renderer.xr.getSession();if(x)x.end();else leavePreview();}
  else if(a==='style')cfg.style=b;
  else if(a==='stance')rebuildKeeping(()=>{cfg.high=b==='high';});
  else if(a==='hold')cfg.hold=b;
  else if(a==='bell'){cfg.bell=b==='on';bell();}
  else if(a==='voice'){cfg.voice=b==='on';if(!cfg.voice)stopVoice();}
  else if(a==='lang')setLang(b);
  save();
}
function setLang(l){stopVoice();rebuildKeeping(()=>{cfg.lang=l;E=ENG[l];S=STR[l];});page_i18n();save();}
function movePanel(dt){
  if(Math.abs(E.angDiff(panelGoal+40,me.yaw))>78)panelGoal=me.yaw;           // it stays put until it is well out of view
  panelYaw=E.norm360(panelYaw+E.angDiff(panelYaw,panelGoal)*(1-Math.exp(-dt*3)));
  const a=(panelYaw+40)*D2R,m=panel.mesh,gx=me.head.x+Math.sin(a)*1.35,gz=me.head.z-Math.cos(a)*1.35,q=needSnap?1:1-Math.exp(-dt*3);needSnap=false;
  m.position.x+=(gx-m.position.x)*q;m.position.z+=(gz-m.position.z)*q;m.position.y+=(Math.max(.9,me.eye-.18)-m.position.y)*q;
  m.rotation.set(0,0,0);m.rotation.y=Math.atan2(me.head.x-m.position.x,me.head.z-m.position.z);m.updateMatrixWorld(true);
}
let needSnap=true;
/* ---------- pointing ---------- */
const ray=new THREE.Raycaster();const pads={};let pointers=[];
function point(o,d){ray.set(o,d);const h=ray.intersectObject(panel.mesh)[0];return h&&panel.covers(h.uv)?h:null;}   // world space
const mat=new THREE.Matrix4();
function readXR(frame){
  const rs=renderer.xr.getReferenceSpace(),ses=frame.session,vp=frame.getViewerPose(rs);
  if(vp){const p=vp.transform.position,q=vp.transform.orientation,P=new V3(p.x,p.y,p.z),Q=new THREE.Quaternion(q.x,q.y,q.z,q.w);
    if(needCentre&&recentre(P,Q)){needCentre=false;needSnap=true;}
    me.head.copy(root.worldToLocal(P));me.yaw=yawOf(Q)+root.rotation.y/D2R;}
  me.wrist.L=me.wrist.R=null;pointers=[];let nd=0;
  for(const src of ses.inputSources){
    const f=src.handedness==='left'?'L':src.handedness==='right'?'R':null;
    if(src.hand){let wr=null;for(const [name,j] of src.hand.entries()){const jp=frame.getJointPose?.(j,rs);if(!jp)continue;const p=root.worldToLocal(new V3(jp.transform.position.x,jp.transform.position.y,jp.transform.position.z));if(name==='wrist')wr=p;
        if(!isAR&&nd<60){const r=(jp.radius||.008)*(name==='wrist'?.8:1);mat.makeScale(r,r,r).setPosition(p);handDots.setMatrixAt(nd++,mat);}}if(f)me.wrist[f]=wr;}
    else if(src.gripSpace){const gp=frame.getPose(src.gripSpace,rs);if(gp){const m=new THREE.Matrix4().fromArray(gp.transform.matrix);const p=root.worldToLocal(new V3(0,0,.06).applyMatrix4(m));if(f)me.wrist[f]=p;   // the wrist sits just behind the grip
        if(!isAR&&nd<60){mat.makeScale(.03,.03,.03).setPosition(root.worldToLocal(new V3().setFromMatrixPosition(m)));handDots.setMatrixAt(nd++,mat);}}}
    const rp=frame.getPose(src.targetRaySpace,rs);if(rp){const m=new THREE.Matrix4().fromArray(rp.transform.matrix),o=new V3().setFromMatrixPosition(m),d=new V3(0,0,-1).transformDirection(m);pointers.push({src,o,d});}
    // controller buttons: A or X play, B or Y panel, stick left/right moves, up/down speed
    const gpd=src.gamepad;if(gpd&&!src.hand){const st=pads[src.handedness]||(pads[src.handedness]={}),edge=(n,on)=>{const e=on&&!st[n];st[n]=on;return e;},ax=gpd.axes[2]||0,ay=gpd.axes[3]||0;
      if(edge('a',gpd.buttons[4]?.pressed))click('play');if(edge('b',gpd.buttons[5]?.pressed))click('panel');if(edge('r',ax>.7))click('next');if(edge('l',ax<-.7))click('prev');if(edge('u',ay<-.7))click('faster');if(edge('d',ay>.7))click('slower');}
  }
  handDots.count=nd;handDots.instanceMatrix.needsUpdate=true;
}
function onSelect(ev){const rp=ev.frame.getPose(ev.inputSource.targetRaySpace,renderer.xr.getReferenceSpace());if(!rp)return;const m=new THREE.Matrix4().fromArray(rp.transform.matrix),h=point(new V3().setFromMatrixPosition(m),new V3(0,0,-1).transformDirection(m)),b=h&&panel.hitAt(h.uv);if(b)click(b.id);}
function hover(){
  let hit=null,from=null;for(const p of pointers){const h=point(p.o,p.d);if(h&&(!hit||h.distance<hit.distance)){hit=h;from=p.o;}}
  panel.hover=hit?panel.hitAt(hit.uv)?.id||null:null;cursor.visible=!!hit&&renderer.xr.isPresenting;beam.visible=cursor.visible;
  if(cursor.visible){const a=root.worldToLocal(hit.point.clone()),b=root.worldToLocal(from.clone());cursor.position.copy(a);cursor.quaternion.copy(panel.mesh.quaternion);const p=beam.geometry.attributes.position;b.lerp(a,.12);p.setXYZ(0,b.x,b.y,b.z);p.setXYZ(1,a.x,a.y,a.z);p.needsUpdate=true;}
}
/* ---------- the flat preview uses the same scene with a mouse ---------- */
let look={yaw:0,pitch:-4},previewing=false,drag=null;const cv=$('view');
cv.addEventListener('pointerdown',e=>{if(!previewing)return;drag={x:e.clientX,y:e.clientY,m:0};});
cv.addEventListener('pointermove',e=>{if(!previewing)return;const o=mouseRay(e);pointers=[o];if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;if(drag.m>6){look.yaw-=dx*.12;look.pitch=E.clamp(look.pitch+dy*.1,-70,50);}}});
addEventListener('pointerup',e=>{if(drag&&drag.m<=6){const o=mouseRay(e),h=point(o.o,o.d),b=h&&panel.hitAt(h.uv);if(b)click(b.id);}drag=null;});
function mouseRay(e){const p=new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(p,camera);return{o:ray.ray.origin.clone(),d:ray.ray.direction.clone()};}
addEventListener('keydown',e=>{if(!previewing)return;const m={' ':'play',ArrowRight:'next',ArrowLeft:'prev',ArrowUp:'faster',ArrowDown:'slower'}[e.key];if(m){e.preventDefault();click(m);}else if(e.key==='Escape')leavePreview();});
function flatCamera(t){
  root.position.set(0,0,0);root.rotation.y=0;k=1;me.eye=EYE;me.wrist.L=me.wrist.R=null;handDots.count=0;needCentre=true;
  if(previewing){me.head.set(0,EYE,0);me.yaw=look.yaw;camera.position.copy(me.head);camera.rotation.set(look.pitch*D2R,-look.yaw*D2R,0,'YXZ');}
  else{ // landing page: slow orbit of one teacher
    const a=(22+Math.sin(t*.1)*35)*D2R,wide=innerWidth>=innerHeight,d=wide?4:4.9;me.head.set(0,EYE,0);me.yaw=0;const c=new V3(Math.sin(a)*d,1.45,-Math.cos(a)*d);camera.position.copy(c);const sx=wide?-.95:0;const r=new V3(-Math.cos(a),0,-Math.sin(a));camera.lookAt(r.x*sx,wide?.95:.35,r.z*sx);}
  camera.updateMatrixWorld(true);
}
/* ---------- frame ---------- */
let prevT=0;
function tick(time,frame){
  const dt=Math.min(.05,Math.max(0,(time-prevT)/1000));prevT=time;frameNo++;
  const xr=renderer.xr.isPresenting&&frame,landing=!xr&&!previewing;
  if(xr)readXR(frame);else flatCamera(time/1000);
  const viewWas=cfg.view;if(landing){cfg.view='walk';if(!playing){T+=dt*.8;if(T>=E.FORM.total)T=1e-3;curKey=E.findKey(T);curMove=moveAt();}}
  advance(dt);
  let s=E.sampleFlow(T);if(blend){blend.t-=dt;if(blend.t<=0)blend=null;else{const u=1-blend.t/blend.dur,e=u*u*(3-2*u);s=Object.assign(E.blendStates(blend.from,s,e),{gz:s.gz||0});}}
  last=s;const o=E.solve(s);
  if(landing)base.set(-k*o.pelvis.x,0,-k*o.pelvis.z);else place(o,s,dt);
  if(xr)score(o,s,dt);else match=null;
  drawAll(o,s,dt);cfg.view=viewWas;
  panel.mesh.visible=!landing;
  if(!landing){movePanel(dt);hover();if(frameNo%3===0)panel.draw(model(s));}else cursor.visible=beam.visible=false;
  env.visible=!isAR;renderer.render(scene,camera);
}
/* ---------- entering and leaving ---------- */
async function enter(mode){
  $('msg').textContent='';audio();
  try{
    const ses=await navigator.xr.requestSession(mode,{requiredFeatures:['local-floor'],optionalFeatures:['hand-tracking','bounded-floor']});
    isAR=mode==='immersive-ar';needCentre=true;needSnap=true;last=null;blend=null;page='practice';compact=false;
    ses.addEventListener('select',onSelect);
    ses.addEventListener('visibilitychange',()=>{if(ses.visibilityState==='hidden')setPlay(false);});
    ses.addEventListener('end',()=>{isAR=false;setPlay(false);save();document.body.classList.remove('live');setTimeout(resize,50);});
    document.body.classList.add('live');
    await renderer.xr.setSession(ses);go(cfg.move);
    renderer.xr.getReferenceSpace()?.addEventListener?.('reset',()=>{needCentre=true;});
  }catch(e){document.body.classList.remove('live');$('msg').textContent=TXT[cfg.lang].fail+' ('+(e.message||e.name)+')';}
}
function startPreview(){previewing=true;isAR=false;last=null;needSnap=true;baseSnap=true;go(cfg.move);look={yaw:innerWidth<innerHeight?0:14,pitch:-6};document.body.classList.add('live');}
function leavePreview(){previewing=false;setPlay(false);document.body.classList.remove('live');}
const TXT={
 en:{h:'Practise the 108 form with a life-size teacher',p:'Yang-style long form for Meta Quest 3. The teacher stands in your own room, or in a moonlit courtyard, and shows every step.',ar:'Start in my room',vr:'Start in the courtyard',pv:'Preview on this screen',
   no:'This device has no headset mode. Open this same address in the Browser on your Quest 3.',fail:'The headset view did not start.',
   how:'Before you start',l:['Clear about 2 × 2 metres and take off slippery socks.','Stand up straight as it starts. The teacher is scaled to your height.','Put the controllers down to practise. Point and pinch to press buttons.','With controllers: A or X plays, the stick changes move and speed.'],
   care:'Stop if you feel dizzy or have knee, hip or back pain. For the kicks and low postures, turn on the high stance in Settings, or stay in your room view so you can see a wall or chair for support.'},
 th:{h:'ฝึกมวยไท่จี๋ 108 ท่า กับครูขนาดเท่าคนจริง',p:'เพลงมวยยาวตระกูลหยางสำหรับ Meta Quest 3 ครูยืนอยู่ในห้องของคุณเอง หรือในลานฝึกใต้แสงจันทร์ และสาธิตให้ดูทุกขั้น',ar:'เริ่มในห้องของฉัน',vr:'เริ่มในลานฝึก',pv:'ดูตัวอย่างบนหน้าจอนี้',
   no:'อุปกรณ์นี้ไม่มีโหมดแว่น VR ให้เปิดที่อยู่เดียวกันนี้ในเบราว์เซอร์ของ Quest 3',fail:'เปิดโหมดแว่นไม่สำเร็จ',
   how:'ก่อนเริ่มฝึก',l:['เตรียมพื้นที่ว่างประมาณ 2 × 2 เมตร และถอดถุงเท้าที่ลื่น','ยืนตัวตรงตอนเริ่ม ระบบจะปรับขนาดครูให้เท่าความสูงของคุณ','วางคอนโทรลเลอร์ลงขณะฝึก ใช้มือชี้แล้วจีบนิ้วเพื่อกดปุ่ม','ถ้าใช้คอนโทรลเลอร์ ปุ่ม A หรือ X คือเล่น ก้านโยกใช้เปลี่ยนท่าและความเร็ว'],
   care:'หยุดทันทีถ้าเวียนศีรษะ หรือปวดเข่า สะโพก หรือหลัง สำหรับท่าเตะและท่าย่อต่ำ ให้เลือกยืนสูงในหน้าตั้งค่า หรือใช้โหมดในห้องของฉันเพื่อให้เห็นผนังหรือเก้าอี้สำหรับจับ'}};
let can={ar:false,vr:false};
function page_i18n(){
  const t=TXT[cfg.lang];document.documentElement.lang=cfg.lang;document.title=S.title;$('h').textContent=t.h;$('p').textContent=t.p;$('ar').textContent=t.ar;$('vr').textContent=t.vr;$('pv').textContent=t.pv;$('how').textContent=t.how;$('care').textContent=t.care;
  $('list').replaceChildren(...t.l.map(x=>{const e=document.createElement('li');e.textContent=x;return e;}));$('lang').textContent=cfg.lang==='en'?'ภาษาไทย':'English';
  $('ar').hidden=!can.ar;$('vr').hidden=!can.vr;$('no').hidden=can.ar||can.vr;$('no').textContent=t.no;$('pv').classList.toggle('main',!can.ar&&!can.vr);
}
$('ar').onclick=()=>enter('immersive-ar');$('vr').onclick=()=>enter('immersive-vr');$('pv').onclick=startPreview;$('lang').onclick=()=>setLang(cfg.lang==='en'?'th':'en');
async function detect(){if(navigator.xr)for(const [a,m] of [['ar','immersive-ar'],['vr','immersive-vr']])try{can[a]=await navigator.xr.isSessionSupported(m);}catch(e){}page_i18n();}
navigator.xr?.addEventListener?.('devicechange',detect);
build();if(!E.FORM.moves[cfg.move])cfg.move=0;T=E.FORM.moves[cfg.move].t0+1e-3;curKey=E.findKey(T);curMove=moveAt();page_i18n();detect();
renderer.setAnimationLoop(tick);
// load the canvas fonts up front, then redraw the panel
fetch('fonts/han.json').then(r=>r.json()).then(han=>Promise.all([document.fonts.load('400 30px Sarabun','aก'),document.fonts.load('600 30px Sarabun','aก'),document.fonts.load('500 30px "Noto Sans TC"',han)])).catch(()=>{}).then(()=>{panel.key='';});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
window.__app={cfg,me,click,panel,renderer,get T(){return T;},set T(v){T=v;},get match(){return match;},get playing(){return playing;},get E(){return E;},get k(){return k;},base,root,get last(){return last;}};
