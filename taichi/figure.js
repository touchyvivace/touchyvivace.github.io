// Draws one or more teachers from solved skeletons: a volumetric "glow" body or a solid mannequin.
import * as THREE from './vendor/three.module.js';
const V3=THREE.Vector3, UP=new V3(0,1,0);
export const COL={L:new THREE.Color(0x3aa8ff),R:new THREE.Color(0xff8a2a),C:new THREE.Color(0x7ff0ff),OK:new THREE.Color(0x4dff9a),NOSE:new THREE.Color(0x5dffc4)};
const SOLID={L:new THREE.Color(0x4b93e6),R:new THREE.Color(0xe87a35),C:new THREE.Color(0xe4ddd0),D:new THREE.Color(0x1b2420),NOSE:new THREE.Color(0x2fae84)};
const sg=f=>f==='L'?-1:1;

/* Every glowing part is a line segment with a soft radius. One quad per segment, turned to face each eye,
   shaded by its distance to the segment. The whole class of teachers is a single draw call. */
class Glow{
  constructor(max){
    const g=new THREE.InstancedBufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,-1,0, 1,-1,0, 1,1,0, 0,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
    const mk=(n,s)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(max*s),s);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(n,a);return a;};
    this.a=mk('aA',3); this.b=mk('aB',3); this.c=mk('aC',4); this.r=mk('aR',2); this.max=max; this.n=0;
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
      blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor,
      uniforms:{cover:{value:.25}},
      vertexShader:`attribute vec3 aA,aB;attribute vec4 aC;attribute vec2 aR;varying vec2 p;varying float L;varying vec2 R;varying vec4 col;
        void main(){vec3 A=(modelViewMatrix*vec4(aA,1.)).xyz,B=(modelViewMatrix*vec4(aB,1.)).xyz,V=normalize(-(A+B)*.5),d=B-A;
        vec3 q=d-V*dot(d,V);L=length(q);vec3 ax=L>1e-4?q/L:normalize(cross(V,vec3(1.,0.,0.)));vec3 sd=cross(V,ax);float x=position.x,H=aR.y;
        vec3 P=mix(A,B,x)+ax*(2.*x-1.)*H+sd*position.y*H;p=vec2(x*L+(2.*x-1.)*H,position.y*H);R=aR;col=aC;gl_Position=projectionMatrix*vec4(P,1.);}`,
      fragmentShader:`uniform float cover;varying vec2 p;varying float L;varying vec2 R;varying vec4 col;
        void main(){float dx=p.x<0.?-p.x:max(p.x-L,0.);float r=length(vec2(dx,p.y));float h=clamp(1.-r/R.y,0.,1.);if(h<=0.)discard;
        float halo=h*h*.16+pow(max(0.,1.-r*r/(R.y*R.y)),1.6)*.3;float core=R.x>0.?1.-smoothstep(R.x*.45,R.x,r):0.;float i=(halo+core*.42)*col.a;
        vec3 c=mix(col.rgb,vec3(1.),core*.5);gl_FragColor=vec4(c*i,clamp(i*cover,0.,1.));}`}));
    this.mesh.frustumCulled=false; this.mesh.renderOrder=5;
  }
  begin(){this.n=0;}
  seg(a,b,c,k,core,halo){if(this.n>=this.max)return;const i=this.n++;this.a.setXYZ(i,a.x,a.y,a.z);this.b.setXYZ(i,b.x,b.y,b.z);this.c.setXYZW(i,c.r,c.g,c.b,k);this.r.setXY(i,core,halo);}
  dot(a,c,k,core,halo){this.seg(a,a,c,k,core,halo);}
  end(){this.mesh.geometry.instanceCount=this.n;for(const x of [this.a,this.b,this.c,this.r]){x.clearUpdateRanges();x.addUpdateRange(0,this.n*x.itemSize);x.needsUpdate=true;}}
}
class Inst{
  constructor(geo,max){this.m=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({roughness:.5}),max);this.m.frustumCulled=false;this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.n=0;this.max=max;
    for(let i=0;i<max;i++)this.m.setColorAt(i,SOLID.C);}
  add(M,c){if(this.n>=this.max)return;this.m.setMatrixAt(this.n,M);this.m.setColorAt(this.n++,c);}
  end(){this.m.count=this.n;this.m.instanceMatrix.needsUpdate=true;this.m.instanceColor.needsUpdate=true;this.n=0;}
}
// joints and hand shape in display space. X maps points, D maps directions (either may include a mirror).
function pose(o,X,D){
  const P={foot:{},arm:{},pelvis:X(o.pelvis),chest:X(o.chest),S:X(o.S),neck:X(o.neck),head:X(o.head),R3:D(o.R3),spine:D(o.spine),Zf:D(o.Zf),HF:D(o.HF),HR:D(o.HR)};
  for(const f of ['L','R']){
    const ft=o.feet[f],a=o.arms[f];
    P.foot[f]={hip:X(ft.hip),knee:X(ft.knee),ank:X(ft.ank),heel:X(ft.heelW),toe:X(ft.toeW)};
    const fa=new V3().subVectors(a.wr,a.el).normalize(); let al=fa.clone().addScaledVector(a.n,-fa.dot(a.n)); if(al.lengthSq()<1e-6)al=o.T3.clone(); al.normalize();
    const side=new V3().crossVectors(a.n,al).normalize(); if(side.dot(o.R3)*sg(f)>0)side.negate();           // side = towards the thumb
    const at=(x,y,z)=>X(a.wr.clone().addScaledVector(side,x).addScaledVector(a.n,y).addScaledVector(al,z));
    const F=[];
    if(a.shape==='f'){for(let i=0;i<4;i++){const x=.03-.02*i;F.push([at(x,0,.085),at(x,.045,.06)]);}F.push([at(.04,.02,.045),at(.012,.055,.07)]);}
    else if(a.shape==='h'){const dn=(x,y)=>X(a.wr.clone().addScaledVector(side,x).add(new V3(0,-y,0)).addScaledVector(fa,.03));for(let i=0;i<4;i++)F.push([dn(.024-.016*i,.03),dn(.006-.004*i,.12)]);F.push([dn(.03,.03),dn(.008,.1)]);}
    else{for(let i=0;i<4;i++){const x=.033-.022*i,l=[.158,.172,.164,.14][i];F.push([at(x,0,.088),at(x*1.2,.014,l)]);}F.push([at(.03,.004,.03),at(.07,.016,.085)]);}
    P.arm[f]={sh:X(a.sh),el:X(a.el),wr:X(a.wr),palm:a.shape==='h'?X(a.wr.clone().add(new V3(0,-.02,0)).addScaledVector(fa,.02)):at(0,0,.05),F,n:D(a.n),al:D(al),side:D(side),shape:a.shape};
  }
  return P;
}
export class Figures{
  constructor(root){
    this.glow=new Glow(1800); root.add(this.glow.mesh);
    const cy=new THREE.CylinderGeometry(.74,1,1,18,1,false); cy.translate(0,.5,0);
    const prof=[[.001,-.06],[.1,-.05],[.14,0],[.145,.07],[.128,.16],[.126,.22],[.145,.3],[.165,.38],[.168,.43],[.15,.47],[.1,.505],[.045,.52],[.001,.522]].map(([r,y])=>new THREE.Vector2(r,y));
    this.cyl=new Inst(cy,130); this.sph=new Inst(new THREE.SphereGeometry(1,24,16),200); this.torso=new Inst(new THREE.LatheGeometry(prof,32),5);
    this.solids=[this.cyl,this.sph,this.torso]; for(const s of this.solids)root.add(s.m);
    this.M=new THREE.Matrix4(); this.Q=new THREE.Quaternion(); this.v=new V3(); this.s=new V3();
  }
  begin(){this.glow.begin();}
  end(){this.glow.end();for(const s of this.solids)s.end();}
  glowBody(o,X,D,k,opt={}){
    const P=pose(o,X,D),g=this.glow,q=opt.k??1,inside=opt.inside;
    for(const f of ['L','R']){
      const ft=P.foot[f],a=P.arm[f],c=COL[f],hc=opt.hand?opt.hand[f]:c;
      if(!inside){
        const mid=(u,v,t)=>u.clone().lerp(v,t);
        g.seg(ft.hip,ft.knee,c,q*.8,.011*k,.098*k); g.seg(ft.hip,mid(ft.hip,ft.knee,.55),c,q*.55,0,.118*k);
        g.seg(a.sh,a.el,c,q*.9,.009*k,.066*k); g.seg(mid(a.sh,a.el,.15),mid(a.sh,a.el,.6),c,q*.4,0,.075*k);
        g.seg(P.pelvis,ft.hip,COL.C,q*.45,0,.13*k); g.seg(P.S,a.sh,COL.C,q*.6,0,.088*k);
        const w=sg(f)*.085*k,side=(p,m,z)=>p.clone().addScaledVector(P.R3,w*m).addScaledVector(P.Zf,z*k);
        g.seg(side(P.pelvis,.75,0),side(P.chest,.7,.01),COL.C,q*.5,0,.115*k); g.seg(side(P.chest,.75,.01),side(P.S,1,0),COL.C,q*.6,0,.125*k);
        for(const p of [ft.hip,a.sh])g.dot(p,c,q*.5,.014*k,.085*k);
      }
      g.seg(ft.knee,ft.ank,c,q*(inside?.6:.95),.01*k,.066*k); if(!inside)g.seg(ft.knee.clone().lerp(ft.ank,.12),ft.knee.clone().lerp(ft.ank,.5),c,q*.45,0,.08*k); g.seg(ft.ank,ft.heel,c,q*.7,0,.052*k); g.seg(ft.heel,ft.toe,c,q,.01*k,.056*k); g.seg(ft.ank,ft.toe,c,q*.6,0,.05*k);
      g.dot(ft.knee,c,q*.6,.018*k,.075*k);
      g.seg(a.el,a.wr,hc,q*(inside?.7:1),.008*k,.05*k); if(!inside)g.dot(a.el,c,q*.5,.013*k,.055*k);
      g.seg(a.wr,a.palm,hc,q*.8,.01*k,.045*k); for(const [u,v] of a.F){g.seg(a.palm,u,hc,q*.35,0,.022*k);g.seg(u,v,hc,q*1.1,.006*k,.017*k);}
    }
    if(inside)return;
    g.seg(P.pelvis,P.chest,COL.C,q*.6,.009*k,.12*k); g.seg(P.chest,P.S,COL.C,q*.6,.009*k,.13*k); g.seg(P.S,P.head,COL.C,q*.8,0,.062*k);
    g.dot(P.pelvis,COL.C,q*.8,.024*k,.13*k);                          // dan tian
    const hu=P.head.clone().addScaledVector(P.spine,.02*k),hd=P.head.clone().addScaledVector(P.spine,-.025*k); g.seg(hd,hu,COL.C,q*1.5,0,.1*k); g.seg(hd,hu,COL.C,q*.5,0,.15*k);
    const e=(p,x,y,z)=>p.clone().addScaledVector(P.HR,x*k).addScaledVector(P.spine,y*k).addScaledVector(P.HF,z*k);
    g.seg(e(P.head,0,-.005,.085),e(P.head,0,-.01,.135),COL.NOSE,q*1.4,.012*k,.026*k);
    for(const x of [-.033,.033])g.dot(e(P.head,x,.025,.085),new THREE.Color(1,1,1),q*1.2,.011*k,.022*k);
  }
  blob(p,x,y,z,sx,sy,sz,c){const zz=new V3().crossVectors(x,y);this.M.makeBasis(x,y,zz.dot(z)<0?zz:z);this.Q.setFromRotationMatrix(this.M);this.sph.add(this.M.compose(p,this.Q,this.s.set(sx,sy,sz)),c);}
  ball(p,r,c){this.sph.add(this.M.compose(p,this.Q.identity(),this.s.set(r,r,r)),c);}
  bone(a,b,r,c){this.v.subVectors(b,a);const l=this.v.length()||1e-5;this.Q.setFromUnitVectors(UP,this.v.multiplyScalar(1/l));this.cyl.add(this.M.compose(a,this.Q,this.s.set(r,l,r)),c);}
  solidBody(o,X,D,k){
    const P=pose(o,X,D),C=SOLID;
    for(const f of ['L','R']){
      const ft=P.foot[f],a=P.arm[f],c=C[f];
      this.bone(ft.hip,ft.knee,.068*k,c);this.bone(ft.knee,ft.ank,.049*k,c);this.ball(ft.hip,.068*k,c);this.ball(ft.knee,.052*k,c);this.ball(ft.ank,.037*k,c);
      const ff=new V3().subVectors(ft.toe,ft.heel),fl=ff.length();ff.normalize();const fs=new V3().crossVectors(UP,ff).normalize(),fu=new V3().crossVectors(ff,fs);
      this.blob(ft.heel.clone().add(ft.toe).multiplyScalar(.5).addScaledVector(fu,.022*k),fs,fu,ff,.048*k,.034*k,fl*.55,c);
      this.bone(a.sh,a.el,.047*k,c);this.bone(a.el,a.wr,.035*k,c);this.ball(a.sh,.051*k,c);this.ball(a.el,.036*k,c);this.ball(a.wr,.027*k,c);
      this.blob(a.palm,a.side,a.n,a.al,.042*k,.016*k,(a.shape==='h'?.03:.05)*k,c);
      for(const [u,v] of a.F){this.bone(u,v,.0105*k,c);this.ball(v,.0082*k,c);}
    }
    const pr=new V3().subVectors(P.foot.R.hip,P.foot.L.hip).normalize();this.blob(P.pelvis,pr,UP,new V3().crossVectors(pr,UP),.15*k,.1*k,.1*k,C.C);
    const z=new V3().crossVectors(P.R3,P.spine);this.M.makeBasis(P.R3,P.spine,z);this.Q.setFromRotationMatrix(this.M);this.torso.add(this.M.compose(P.pelvis,this.Q,this.s.set(k,k,.68*k)),C.C);
    this.bone(P.S,P.head,.045*k,C.C);this.blob(P.head,P.HR,P.spine,P.HF,.088*k,.112*k,.1*k,C.C);
    const e=(x,y,zz)=>P.head.clone().addScaledVector(P.HR,x*k).addScaledVector(P.spine,y*k).addScaledVector(P.HF,zz*k);
    this.bone(e(0,-.005,.085),e(0,-.012,.125),.018*k,C.NOSE);for(const x of [-.035,.035])this.ball(e(x,.025,.087),.0125*k,C.D);
  }
}
