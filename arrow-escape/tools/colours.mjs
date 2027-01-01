import {makeLevel} from '../src/engine.js';import {seedIndex} from '../src/levels.js';
import {palette,BOARD,colourArrows,neighbours,distances,contrast,edgeOf} from '../src/palette.js';
for(const [safe,mode] of [[false,'light'],[true,'light'],[true,'dark']]){const D=distances(safe,mode),P=palette(safe,mode);let min=99,same=0,pairs=0,weak=0,share=0,few=99;
 for(let n=1;n<=1500;n++){const L=makeLevel(n,seedIndex(n)),c=colourArrows(L,safe,mode),nb=neighbours(L),u=Array(P.length).fill(0);c.forEach(x=>u[x]++);
  if(L.arrows.length>=20){share=Math.max(share,Math.max(...u)/c.length);few=Math.min(few,u.filter(x=>x).length)}
  nb.forEach((m,i)=>m.forEach((k,j)=>{if(j<i||k<1)return;pairs++;const d=D[c[i]][c[j]];if(c[i]===c[j])same++;if(d<15)weak++;min=Math.min(min,d)}))}
 console.log(safe?'SAFE '+mode:'VIVID','touching pairs',pairs,'same colour',same,'closer than 15:',weak,'min distance',min.toFixed(1),'max share',share.toFixed(2),'fewest colours',few);
 for(const m of safe?[mode]:['light','dark'])console.log(' ',m,P.map(c=>edgeOf(c,m)+' '+contrast(edgeOf(c,m),BOARD[m].panel).toFixed(1)).join('  '));
 if(same)process.exitCode=1}
