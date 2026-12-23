// The practice courtyard for VR, and the floor guide used in both VR and mixed reality.
import * as THREE from './vendor/three.module.js';
import {COL} from './figure.js';
const D2R=Math.PI/180;
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
export function courtyard(){
  const g=new THREE.Group();
  const sky=new THREE.Mesh(new THREE.SphereGeometry(60,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,vertexShader:`varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 d;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
    float ridge(float a,float s,float o){return .5*sin(a*3.*s+o)+.3*sin(a*7.*s+o*2.)+.14*sin(a*17.*s+o*3.)+.06*sin(a*41.*s+o);}
    void main(){vec3 n=normalize(d);float e=n.y,a=atan(n.x,n.z);vec3 c=mix(vec3(.075,.17,.2),vec3(.008,.02,.045),smoothstep(-.02,.65,e));
    vec3 q=floor(n*150.);float s=h(q);vec3 f=fract(n*150.)-.5;c+=vec3(.7,.85,1.)*step(.9965,s)*smoothstep(.42,.05,length(f))*smoothstep(.12,.4,e);
    vec3 m=normalize(vec3(-.45,.42,-.8));float md=distance(n,m);c+=vec3(1.,.95,.8)*(smoothstep(.062,.057,md)*.85+.1*exp(-md*7.));
    for(int i=0;i<3;i++){float fi=float(i);float r=.15-.04*fi+(.05-.008*fi)*ridge(a,1.+floor(fi),fi*2.3+.7);vec3 mc=mix(vec3(.05,.115,.14),vec3(.012,.035,.045),fi/2.);mc=mix(vec3(.085,.19,.21),mc,smoothstep(-.03,.12,e));c=mix(c,mc,smoothstep(r+.0025,r-.0025,e));}
    gl_FragColor=vec4(c*c*1.6+c*.12,1.);
    #include <colorspace_fragment>
    }`}));
  sky.renderOrder=-10; g.add(sky);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.ShaderMaterial({vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
    void main(){float r=length(p);float row=floor(r/.62);float n=max(1.,floor(6.2832*(row+.5)*.62/.95));float a=(atan(p.y,p.x)/6.28318+.5)*n+mod(row,2.)*.5;float t=h(vec2(row,mod(floor(a),n)));
    float w=fwidth(r)*1.2+.007;float jr=min(fract(r/.62),1.-fract(r/.62))*.62;float ja=min(fract(a),1.-fract(a))/n*6.2832*r;float fw=fwidth(r)*1.2;
    float j=smoothstep(0.,w,min(jr,ja));j=mix(j,1.,smoothstep(.02,.16,fw));
    vec3 c=mix(vec3(.018,.045,.052),vec3(.045,.085,.092)*(.8+.35*t),j);c*=1.-.35*smoothstep(4.,9.,r);
    c+=vec3(.05,.3,.27)*(1.-smoothstep(0.,.03,abs(r-6.82)));c=mix(c,vec3(.085,.19,.21),smoothstep(6.8,36.,r));
    c=mix(c*.42,c*c*1.6+c*.12,smoothstep(9.,36.,r));gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`}));
  ground.rotation.x=-Math.PI/2; ground.position.y=-.004; g.add(ground);
  // stone lanterns around the edge
  const stone=new THREE.MeshStandardMaterial({color:0x55686a,roughness:.95}),lamp=new THREE.MeshBasicMaterial({color:0xffc878});
  const parts=[[new THREE.CylinderGeometry(.24,.3,.16,6),.08],[new THREE.CylinderGeometry(.09,.12,.75,8),.52],[new THREE.CylinderGeometry(.25,.17,.1,6),.94],[new THREE.CylinderGeometry(.03,.42,.24,6),1.36],[new THREE.SphereGeometry(.05,10,8),1.52]];
  const N=12; parts.forEach(([geo,y])=>{const m=new THREE.InstancedMesh(geo,stone,N);place(m,y);g.add(m);}); const lm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.15,.15,.26,6),lamp,N);place(lm,1.12);g.add(lm);
  function place(m,y){const M=new THREE.Matrix4();for(let i=0;i<N;i++){const a=(i+.5)*30*D2R;M.makeTranslation(Math.sin(a)*6.9,y,-Math.cos(a)*6.9);m.setMatrixAt(i,M);}m.frustumCulled=false;}
  return g;
}
export class FloorGuide{
  constructor(root){
    this.g=new THREE.Group(); root.add(this.g);
    const basic=(o)=>new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,...o});
    const flat=(geo,mat,y,ro)=>{const m=new THREE.Mesh(geo,mat);m.rotation.x=-Math.PI/2;m.position.y=y;m.renderOrder=ro;const h=new THREE.Group();h.add(m);root.add(h);h.userData.m=m;return h;};
    this.ring=flat(new THREE.PlaneGeometry(2.7,2.7),basic({map:tex(1024,1024,(c,w)=>{
      const o=w/2,R=w*.41;const gr=c.createRadialGradient(o,o,0,o,o,R);gr.addColorStop(0,'rgba(3,16,20,.5)');gr.addColorStop(.85,'rgba(3,16,20,.42)');gr.addColorStop(1,'rgba(3,16,20,0)');c.fillStyle=gr;c.beginPath();c.arc(o,o,R*1.02,0,7);c.fill();
      c.strokeStyle='#4fb9c6';c.lineWidth=5;c.beginPath();c.arc(o,o,R,0,7);c.stroke();
      c.textAlign='center';c.textBaseline='middle';
      for(let i=0;i<12;i++){const a=i*30*D2R,s=Math.sin(a),k=-Math.cos(a),q=i%3?.95:.9;c.lineWidth=i%3?4:9;c.beginPath();c.moveTo(o+s*R*q,o+k*R*q);c.lineTo(o+s*R,o+k*R);c.stroke();
        c.fillStyle=i?'#c5edf3':'#5dffc4';c.font=`600 ${i%3?34:58}px Sarabun,sans-serif`;c.fillText(String(i||12),o+s*R*1.12,o+k*R*1.12);}
    })}),.004,1);
    const sh=new THREE.Shape();sh.moveTo(0,.92);sh.lineTo(.07,.78);sh.lineTo(.022,.78);sh.lineTo(.022,.6);sh.lineTo(-.022,.6);sh.lineTo(-.022,.78);sh.lineTo(-.07,.78);sh.closePath();
    this.arrow=flat(new THREE.ShapeGeometry(sh),basic({color:0x5dffc4,opacity:.9}),.007,2);
    const pts=[];for(let i=0;i<=32;i++){const a=i/32*Math.PI*2,w=Math.cos(a)>0?.05:.04;pts.push(new THREE.Vector2(Math.sin(a)*w,.055+Math.cos(a)*.13));}
    const fs=new THREE.ShapeGeometry(new THREE.Shape(pts));
    const out=new THREE.Shape(pts.map(p=>new THREE.Vector2(p.x*1.16,(p.y-.055)*1.08+.055)));out.holes.push(new THREE.Path(pts.map(p=>new THREE.Vector2(p.x*.92,(p.y-.055)*.96+.055))));const os=new THREE.ShapeGeometry(out);
    this.foot={},this.next={};for(const f of ['L','R']){this.foot[f]=flat(fs,basic({color:COL[f]}),.009,3);this.next[f]=flat(os,basic({color:0xffffff,opacity:.9}),.011,4);}
    // weight discs under each teacher's feet
    this.disc=new THREE.InstancedMesh(new THREE.CircleGeometry(1,32).rotateX(-Math.PI/2),basic({opacity:.55}),12);this.disc.frustumCulled=false;this.disc.renderOrder=1;for(let i=0;i<12;i++)this.disc.setColorAt(i,COL.L);root.add(this.disc);this.n=0;this.M=new THREE.Matrix4();
  }
  setGuide(on){for(const x of [this.foot.L,this.foot.R,this.next.L,this.next.R])x.visible=on;}
  addDisc(x,z,r,c){this.M.makeScale(r,1,r);this.M.setPosition(x,.006,z);this.disc.setMatrixAt(this.n,this.M);this.disc.setColorAt(this.n++,c);}
  end(){this.disc.count=this.n;this.disc.instanceMatrix.needsUpdate=true;this.disc.instanceColor.needsUpdate=true;this.n=0;}
}
