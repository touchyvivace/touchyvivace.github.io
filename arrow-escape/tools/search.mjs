import {makeLevel,solve,Board} from '../src/engine.js';import {target} from './common.mjs';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';import fs from 'node:fs';
const N=1500,KMAX=+process.argv[2]||150;
function best(n){const T=target(n);let b=null;
 for(let k=0;k<KMAX;k++){const L=makeLevel(n,k),s=solve(L);if(!s.ok)throw Error('unsolvable '+n+' '+k);
  let a=0,f=0;L.grid.forEach((g,c)=>{if(g!=-2&&!L.plates[c]){a++;if(g>=0)f++}});
  let pen=Math.abs(Math.log(s.effort/T));
  const B=new Board(L),rc=L.rc;
  if(L.locks.length<rc.locks||L.twins.length<rc.twins)pen+=1;
  if(rc.plates){const used=L.plates.reduce((u,p,c)=>u+(p&&B.tracks.some(t=>t.cells.includes(c))?1:0),0);if(used<rc.plates)pen+=1}
  pen+=Math.max(0,.95-f/a)*6;
  if(n<4&&L.arrows.length>6)pen+=.5;
  if(!b||pen<b.pen)b={n,k,pen,effort:s.effort};
  if(k>20&&b.pen<.015)break}
 return b}
if(isMainThread){const out=[];let done=0;for(let w=0;w<2;w++){const W=new Worker(new URL(import.meta.url),{workerData:w,argv:process.argv.slice(2)});
 W.on('message',m=>out[m.n]=m);W.on('error',e=>{console.error(e);process.exit(1)});
 W.on('exit',()=>{if(++done==2){const b=out.slice(1);const t=b.map(x=>x.k.toString(36).padStart(2,'0')).join('');
  fs.writeFileSync('src/levels.js','// Two base-36 digits per level: which generator seed was chosen for it by tools/search.mjs.\n// The board itself is rebuilt from that seed by engine.js.\nconst TABLE =\n'+t.match(/.{1,100}/g).map(l=>`  '${l}'`).join(' +\n')+';\nexport const seedIndex = n => parseInt(TABLE.substr((n - 1) * 2, 2), 36);\n');
  const miss=b.filter(x=>x.pen>.15);console.log('levels',b.length,'off target >15%',miss.length,miss.slice(0,40).map(x=>x.n+':'+x.effort.toFixed(0)+'/'+target(x.n).toFixed(0)).join(' '))}})}}
else for(let n=1+workerData;n<=N;n+=2)parentPort.postMessage(best(n));
