// The human teacher: a skinned model whose bones are driven directly by the choreography's solved joints.
import * as THREE from './vendor/three.module.js';
const V3=THREE.Vector3,Q4=THREE.Quaternion,M4=THREE.Matrix4,UP=new V3(0,1,0),SIDES=['L','R'],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>{a%=2*Math.PI;return a>Math.PI?a-2*Math.PI:a<-Math.PI?a+2*Math.PI:a;};
// rotation whose local y is `axis` and whose local x is as close as possible to `ref`
const _m=new M4();
function basis(axis,ref){const y=axis.clone().normalize(),x=ref.clone().addScaledVector(y,-ref.dot(y)).normalize(),z=new V3().crossVectors(x,y);return new Q4().setFromRotationMatrix(_m.makeBasis(x,y,z));}
const rightOf=fw=>new V3(-fw.z,0,fw.x);
const angleAbout=(axis,a,b)=>Math.atan2(new V3().crossVectors(a,b).dot(axis),a.dot(b));
const roll=(axis,a)=>new Q4().setFromAxisAngle(axis,a);
// how far each joint of a finger closes, in radians, on top of the relaxed hand: open palm, fist, hook
const CURL={p:[[-.10,-.12,-.08],[-.05,-.10,-.06],[0,-.08,-.05],[.05,-.05,-.04]],f:[[1.15,1.25,.75],[1.15,1.3,.8],[1.12,1.3,.8],[1.1,1.25,.8]],h:[[.50,.30,.15],[.42,.32,.18],[.46,.32,.16],[.58,.30,.12]]};
const THUMB={p:[0,-.05,-.05],f:[.45,.55,.7],h:[.55,.25,.15]};
const MAXT=2.45,SHARE=[.06,.18,.40,.76];
export class Sifu{
  constructor(max=4){this.max=max;this.ready=false;this.group=new THREE.Group();this.hold={L:{on:false,tw:0,tg:0,x:0,y:0},R:{on:false,tw:0,tg:0,x:0,y:0}};this.grip={L:{p:1,f:0,h:0},R:{p:1,f:0,h:0}};}
  async load(url='sifu/'){
    const tl=new THREE.TextureLoader(),tex=(n,srgb,flip)=>tl.loadAsync(url+n).then(t=>{t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.flipY=flip;t.anisotropy=4;return t;});
    const [buf,skin,skinN,cloth,clothN,hair,eye]=await Promise.all([fetch(url+'sifu.bin').then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer();}),tex('skin.jpg',1,true),tex('skin_n.jpg',0,true),tex('cloth.jpg',1,false),tex('cloth_n.jpg',0,false),tex('hair.png',1,false),tex('eye.jpg',1,true)]);
    const n=new DataView(buf).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),at=4+n,TY={'<f4':Float32Array,'<i2':Int16Array,'<u2':Uint16Array,'<u4':Uint32Array,'|u1':Uint8Array};
    const arr=([o,l,t])=>new TY[t](buf.slice(at+o,at+o+l*TY[t].BYTES_PER_ELEMENT));
    const std=o=>new THREE.MeshStandardMaterial({envMapIntensity:.45,...o});
    const skinMat=std({map:skin,normalMap:skinN,normalScale:new THREE.Vector2(1.25,1.25),roughness:.56,vertexColors:true});
    skinMat.onBeforeCompile=s=>{   // light bleeding a little through the skin, stronger in red
      s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.045,.018,.012);reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,pow(max(reflectedLight.directDiffuse,vec3(0.)),vec3(.88,.96,1.)),.5);');};
    const mats={skin:skinMat,eyes:std({map:eye,roughness:.12,envMapIntensity:1}),jacket:std({map:cloth,normalMap:clothN,roughness:.62,side:THREE.DoubleSide}),trim:std({vertexColors:true,roughness:.6,side:THREE.DoubleSide}),hair:std({map:hair,vertexColors:true,alphaTest:.36,alphaToCoverage:true,side:THREE.DoubleSide,roughness:.5,color:0xffffff})};
    mats.trousers=mats.jacket;this.mats=Object.values(mats);
    this.names=H.bones;this.idx=Object.fromEntries(H.bones.map((b,i)=>[b,i]));this.J=Object.fromEntries(Object.entries(H.joints).map(([k,v])=>[k,new V3(...v)]));
    this.bones=H.bones.map(()=>{const b=new THREE.Bone();b.matrixAutoUpdate=b.matrixWorldAutoUpdate=false;return b;});
    this.skel=new THREE.Skeleton(this.bones,H.bones.map(()=>new M4()));this.rest();
    this.ball=new THREE.Sphere(new V3(0,1,0),1.25);
    this.copies=Array.from({length:this.max},()=>{const g=new THREE.Group();g.matrixAutoUpdate=false;g.visible=false;this.group.add(g);return g;});
    for(const [name,p] of Object.entries(H.parts)){
      const g=new THREE.BufferGeometry(),A=(k,s,norm,to)=>g.setAttribute(to,new THREE.BufferAttribute(arr(p[k]),s,norm));
      A('p',3,false,'position');A('n',3,true,'normal');A('uv',2,false,'uv');A('j',4,false,'skinIndex');A('w',4,true,'skinWeight');A('c',3,true,'color');g.setIndex(new THREE.BufferAttribute(arr(p.i),1));
      for(const c of this.copies){const m=new THREE.SkinnedMesh(g,mats[name]);m.bindMode=THREE.DetachedBindMode;m.bind(this.skel,new M4());m.boundingSphere=this.ball;c.add(m);}
    }
    this.ready=true;return this;
  }
  setEnv(t){for(const m of this.mats)m.envMap=t;}
  rest(){
    const J=this.J,R=this.R={},O=this.O={};
    for(const f of SIDES){
      const fw=J['toe'+f].clone().sub(J['foot'+f]).setY(0).normalize(),fr=rightOf(fw);
      R['thigh'+f]=basis(J['shin'+f].clone().sub(J['thigh'+f]),fr);R['shin'+f]=basis(J['foot'+f].clone().sub(J['shin'+f]),fr);R['foot'+f]=basis(fw,fr);
      const u=J['fore'+f].clone().sub(J['upa'+f]).normalize(),v=J['hand'+f].clone().sub(J['fore'+f]).normalize(),hinge=new V3().crossVectors(u,v).normalize();
      R['upa'+f]=basis(u,hinge);R['fore'+f]=basis(v,hinge);O['u'+f]=u;O['v'+f]=v;
      const al=J['f31'+f].clone().sub(J['hand'+f]).normalize(),sd=J['f21'+f].clone().sub(J['f51'+f]);sd.addScaledVector(al,-sd.dot(al)).normalize();
      const n=f==='R'?new V3().crossVectors(sd,al):new V3().crossVectors(al,sd);O['al'+f]=al;O['n'+f]=n;O['sd'+f]=sd;R['hand'+f]=basis(al,sd);
      O['a'+f]=new V3(f==='R'?.25:-.25,-.45,-.86).normalize();O['q'+f]=new Q4().setFromUnitVectors(u,O['a'+f]);O['r'+f]=sd.clone().applyQuaternion(new Q4().setFromUnitVectors(al,v));
      for(let i=1;i<=5;i++)for(let j=1;j<=3;j++){const a=J[`f${i}${j}${f}`],b=J[`f${i}${j+1}${f}`],d=b.clone().sub(a);O[`d${i}${j}${f}`]=d.clone();
        O[`x${i}${j}${f}`]=i===1?new V3().crossVectors(d,n.clone().multiplyScalar(.55).addScaledVector(sd,-1)).normalize():new V3().crossVectors(d,n).normalize();}
      O['b'+f]=J['f21'+f].clone().sub(J['hand'+f]);
    }
  }
  set(name,rot,pos){ // rot: rotation away from the rest pose, pos: where the joint sits now
    const j=this.J[name.replace(/^(upa|fore)T/,'$1')]||this.J[name],b=this.bones[this.idx[name]],p=j.clone().applyQuaternion(rot);
    b.matrixWorld.makeRotationFromQuaternion(rot).setPosition(pos.x-p.x,pos.y-p.y,pos.z-p.z);
  }
  pose(o,dt=1){
    this.ball.center.copy(o.pelvis);
    const O=this.O,R=this.R,J=this.J,inv=q=>q.clone().invert(),flat=(x,y)=>new Q4().setFromRotationMatrix(_m.makeBasis(x,y,new V3().crossVectors(x,y)));
    const PR=new V3().subVectors(o.feet.R.hip,o.feet.L.hip).normalize(),qp=flat(PR,UP),qc=flat(o.R3,o.spine),qh=flat(o.HR,o.spine),P=o.pelvis,off=(b,q)=>J[b].clone().sub(J.pelvis).applyQuaternion(q).add(P);
    this.set('pelvis',qp,P);const qa=qp.clone().slerp(qc,.3),qb=qp.clone().slerp(qc,.65);
    this.set('spineA',qa,off('spineA',qa));this.set('spineB',qb,off('spineB',qb));this.set('chest',qc,off('chest',qc));
    const qn=qc.clone().slerp(qh,.5),np=off('neck',qc);this.set('neck',qn,np);this.set('head',qh,J.head.clone().sub(J.neck).applyQuaternion(qn).add(np));
    for(const f of SIDES){
      this.set('clav'+f,qc,off('clav'+f,qc));
      const ft=o.feet[f],fr=rightOf(ft.fw);
      this.set('thigh'+f,basis(ft.knee.clone().sub(ft.hip),fr).multiply(inv(R['thigh'+f])),ft.hip);
      this.set('shin'+f,basis(ft.ank.clone().sub(ft.knee),fr).multiply(inv(R['shin'+f])),ft.knee);
      const qf=basis(ft.toeW.clone().sub(ft.heelW),fr).multiply(inv(R['foot'+f]));this.set('foot'+f,qf,ft.ank);this.set('toe'+f,qf,J['toe'+f].clone().sub(J['foot'+f]).applyQuaternion(qf).add(ft.ank));
      this.arm(o,f,qc,dt);
    }
  }
  // the robe is wider than the bare choreography, so a hand resting on the body is moved out in front of the cloth
  clear(o,f,qb){
    const a=o.arms[f],iq=qb.clone().invert(),d=new V3().subVectors(a.wr,a.el).normalize();let out=null;
    for(const r of [.02,.09]){
      const p=a.wr.clone().addScaledVector(d,r).add(out||new V3()).sub(o.pelvis).applyQuaternion(iq),y=p.y;p.z+=.015;
      const m=(Math.pow(Math.abs(p.x)/.235,2.6)+Math.pow(Math.abs(p.z)/.215,2.6)),w=THREE.MathUtils.smoothstep(y,-.32,-.2)*(1-THREE.MathUtils.smoothstep(y,.40,.52));
      if(m<1&&w>0){const front=p.z<.03;let z=(front?-1:1)*.215*Math.pow(Math.max(0,1-Math.pow(Math.abs(p.x)/.235,2.6)),1/2.6);const dz=(front?Math.min(0,z-p.z):Math.max(0,z-p.z))*w;out=(out||new V3()).add(new V3(0,0,dz).applyQuaternion(qb));}
    }
    if(!out)return a;
    const l1=a.el.distanceTo(a.sh),l2=a.wr.distanceTo(a.el),wr=a.wr.clone().add(out),D=wr.clone().sub(a.sh);let L=D.length();const M=(l1+l2)*.995;if(L>M){D.multiplyScalar(M/L);L=M;wr.copy(a.sh).add(D);}
    D.divideScalar(L);const pole=a.el.clone().sub(a.sh);pole.addScaledVector(D,-pole.dot(D)).normalize();const c=(l1*l1+L*L-l2*l2)/(2*l1*L),el=a.sh.clone().addScaledVector(D,l1*c).addScaledVector(pole,l1*Math.sqrt(Math.max(0,1-c*c)));
    return{...a,el,wr};
  }
  arm(o,f,qc,dt){
    const O=this.O,R=this.R,J=this.J,a=this.clear(o,f,qc),u=a.el.clone().sub(a.sh).normalize(),v=a.wr.clone().sub(a.el).normalize(),inv=q=>q.clone().invert();
    // the arm swings from the shoulder and folds at the elbow without rolling; the hand's turn is then shared along the whole arm
    const s1=new Q4().setFromUnitVectors(O['a'+f].clone().applyQuaternion(qc),u).multiply(qc).multiply(O['q'+f]),s2=new Q4().setFromUnitVectors(O['v'+f].clone().applyQuaternion(s1),v).multiply(s1);
    // hand: fingers follow the forearm, but a palm that pushes forward points its fingers up
    const g=this.grip[f],kk=1-Math.exp(-dt*9);for(const s in g)g[s]+=((a.shape===s?1:0)-g[s])*kk;
    const n=a.n.clone(),c=n.dot(v),w=THREE.MathUtils.smoothstep(Math.abs(c),.45,.95);
    let al=v.clone().addScaledVector(o.spine,(c>0?1:-1)*w*1.2);al.addScaledVector(n,-al.dot(n));if(al.lengthSq()<1e-5)al.copy(o.spine);al.normalize();
    if(g.h>.01){const hk=new V3(0,-.9,0).addScaledVector(v,.45).normalize();al.lerp(hk,g.h).normalize();const nb=v.clone().multiplyScalar(-1);n.lerp(nb,g.h);}
    n.addScaledVector(al,-n.dot(al)).normalize();
    // a wrist only bends so far
    const bend=al.angleTo(v),lim=g.h>.5?1.45:1.15;if(bend>lim){const q=roll(new V3().crossVectors(al,v).normalize(),bend-lim);al.applyQuaternion(q);n.applyQuaternion(q);}
    const sd=f==='R'?new V3().crossVectors(al,n):new V3().crossVectors(n,al);
    const s0=sd.clone().applyQuaternion(new Q4().setFromUnitVectors(al,v)),r0=O['r'+f].clone().applyQuaternion(s2);
    // turn of the hand about the forearm, and how the wrist bends; both ease towards their goal, so a palm rolls over instead of snapping
    const h=this.hold[f];let tg=wrap(angleAbout(v,r0,s0));if(Math.abs(tg)>MAXT)tg=MAXT*Math.sign(h.on&&Math.abs(h.tg)>1?h.tg:tg);h.tg=tg;   // no arm turns further than this, so the palm always rolls over the natural way
    const r1=new V3().crossVectors(v,r0),bv=new V3().crossVectors(v,al),bl=bv.length(),ba=al.angleTo(v),bx=bl>1e-6?bv.dot(r0)/bl*ba:0,by=bl>1e-6?bv.dot(r1)/bl*ba:0;
    const e=1-Math.exp(-dt*9),st=h.on?THREE.MathUtils.clamp((tg-h.tw)*e,-5*dt,5*dt):tg-h.tw,eb=h.on?e:1;h.on=true;h.tw+=st;h.x+=(bx-h.x)*eb;h.y+=(by-h.y)*eb;
    const tw=h.tw,bq=new V3().addScaledVector(r0,h.x).addScaledVector(r1,h.y),bg=bq.length(),Bq=bg>1e-6?roll(bq.divideScalar(bg),bg):new Q4();
    sd.copy(r0).applyAxisAngle(v,tw).applyQuaternion(Bq);al.copy(v).applyQuaternion(Bq);if(f==='R')n.crossVectors(sd,al);else n.crossVectors(al,sd);
    this['tw'+f]=tw;this['tg'+f]=tg;this['bend'+f]=bg;
    for(const [b,q,ax,p,h] of [['upa',s1,u,a.sh,SHARE[0]],['upaT',s1,u,a.sh,SHARE[1]],['fore',s2,v,a.el,SHARE[2]],['foreT',s2,v,a.el,SHARE[3]]])this.set(b+f,roll(ax,tw*h).multiply(q),p);
    const qh=basis(al,sd).multiply(inv(R['hand'+f]));this.set('hand'+f,qh,a.wr);
    for(let i=1;i<=5;i++){
      const p=J[`f${i}1${f}`].clone().sub(J['hand'+f]).applyQuaternion(qh).add(a.wr),q=qh.clone();
      for(let j=1;j<=3;j++){
        const T=i===1?THUMB:null,cv=s=>T?T[s][j-1]:CURL[s][i-2][j-1],ang=g.p*cv('p')+g.f*cv('f')+g.h*cv('h');
        q.multiply(roll(O[`x${i}${j}${f}`],ang));
        if(j===1&&i>1)q.premultiply(roll(n,(g.h*.16+g.f*.03)*(i-3.4)*(f==='R'?1:-1)));      // fingers gather in the hook
        this.set(`f${i}${j}${f}`,q,p);p.add(O[`d${i}${j}${f}`].clone().applyQuaternion(q));
      }
    }
  }
  show(mats){this.copies?.forEach((c,i)=>{c.visible=i<mats.length;if(c.visible){c.matrix.copy(mats[i]);c.matrixWorldNeedsUpdate=true;}});}
}
// soft studio light for reflections in the eyes, silk and skin
export function studio(renderer){
  const s=new THREE.Scene();s.add(new THREE.Mesh(new THREE.SphereGeometry(10,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.10,.11,.11),vec3(.42,.50,.58),smoothstep(-.4,.9,n.y));c+=vec3(3.6,3.3,2.9)*smoothstep(.90,.97,dot(n,normalize(vec3(-.5,.75,-.45))));c+=vec3(1.1,1.3,1.6)*smoothstep(.86,.97,dot(n,normalize(vec3(.8,.35,.6))));gl_FragColor=vec4(c,1.);}'})));
  const p=new THREE.PMREMGenerator(renderer),t=p.fromScene(s,.03).texture;p.dispose();return t;
}
