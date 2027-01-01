// Independent check of every shipped level. Only the level data is taken from the engine:
// the rules below are written again from scratch, walking arrows square by square.
import {makeLevel,solve,Board} from '../src/engine.js';import {seedIndex} from '../src/levels.js';import {canon,target} from './common.mjs';
import crypto from 'node:crypto';
const V=[[0,-1],[1,0],[0,1],[-1,0]];let fails=[];const seen=new Map();const route=[];const H=crypto.createHash('sha256');
const fail=(n,m)=>fails.push(n+': '+m);let arrows=0,plays=0;
for(let n=1;n<=1500;n++){const L=makeLevel(n,seedIndex(n)),{w,h}=L;
 if(JSON.stringify(L.arrows)!==JSON.stringify(makeLevel(n,seedIndex(n)).arrows))fail(n,'not deterministic');
 const occ=new Map();
 L.arrows.forEach((a,i)=>{if(a.cells.length<2)fail(n,'short');
  a.cells.forEach((c,j)=>{if(occ.has(c)||L.grid[c]===-2||L.plates[c]||c<0||c>=w*h)fail(n,'bad cell');occ.set(c,i);
   if(j){const p=a.cells[j-1];if(Math.abs(p%w-c%w)+Math.abs((p/w|0)-(c/w|0))!==1)fail(n,'broken body')}});
  const q=a.cells.at(-1),p=a.cells.at(-2);if(q%w-p%w!==V[a.dir][0]||(q/w|0)-(p/w|0)!==V[a.dir][1])fail(n,'head direction')});
 const partner=i=>{const t=L.twins.find(t=>t.includes(i));return t?t:[i]};
 const clear=(live,i)=>{const lk=L.locks.find(k=>k.lock===i);if(lk&&live.has(lk.key))return false;
  let c=L.arrows[i].cells.at(-1),x=c%w,y=c/w|0,[vx,vy]=V[L.arrows[i].dir];
  for(let s=0;s<5000;s++){x+=vx;y+=vy;if(x<0||y<0||x>=w||y>=h)return true;const q=y*w+x;if(occ.has(q)&&live.has(occ.get(q)))return false;
   if(L.plates[q]===1)[vx,vy]=[-vy,-vx];else if(L.plates[q]===2)[vx,vy]=[vy,vx]}return false};
 for(let play=0;play<4;play++){const live=new Set(L.arrows.keys()),B=new Board(L);plays++;
  while(live.size){const ok=[...live].filter(i=>partner(i).every(j=>clear(live,j)));
   if(!ok.length){fail(n,'STUCK');break}
   if(play===0){const e=new Set(B.freeMoves().flatMap(i=>B.group(i)));if(e.size!==ok.length||ok.some(i=>!e.has(i)))fail(n,'engine disagrees')}
   const i=ok[Math.random()*ok.length|0];partner(i).forEach(j=>live.delete(j));B.remove(i)}}
 const s=solve(L);if(!s.ok||s.order.length!==L.arrows.length)fail(n,'solver');
 const c=canon(L);if(seen.has(c))fail(n,'duplicate of '+seen.get(c));seen.set(c,n);H.update(JSON.stringify([L.w,L.h,L.arrows,L.locks,L.twins,[...L.plates]]));
 if((n>=101&&n<106&&!L.locks.length)||(n>=251&&n<256&&!L.plates.some(x=>x))||(n>=501&&n<506&&!L.twins.length))fail(n,'missing mechanic');
 arrows+=L.arrows.length;const r=(n-1)/50|0;(route[r]??={e:0,a:0,w:0});route[r].e+=s.effort/50;route[r].a+=L.arrows.length/50;route[r].w+=s.waves/50}
for(let r=1;r<30;r++)if(route[r].e<=route[r-1].e)fails.push('route '+(r+1)+' not harder');
console.log('levels',seen.size,'unique; arrows',arrows,'; random playthroughs',plays);
console.log('route effort',route.map(r=>r.e.toFixed(0)).join(' '));console.log('route arrows',route.map(r=>r.a.toFixed(0)).join(' '));console.log('route waves',route.map(r=>r.w.toFixed(0)).join(' '));
console.log('data hash',H.digest('hex').slice(0,16));console.log(fails.length?'FAILS '+fails.length+'\n'+fails.slice(0,20).join('\n'):'ALL CHECKS PASSED');process.exit(fails.length?1:0);
