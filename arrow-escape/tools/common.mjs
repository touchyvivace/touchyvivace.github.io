export const BEAT=[1.3,.78,.86,.94,1,1.08,.8,.95,1.05,1.12]; // index n%10
const K=[[1,6],[10,22],[50,66],[100,98],[250,170],[500,250],[750,310],[1000,370],[1250,440],[1500,530]];
export function target(n){let i=0;while(i<K.length-2&&n>K[i+1][0])i++;const[a,x]=K[i],[b,y]=K[i+1];
 return (x+(y-x)*(n-a)/(b-a))*(n<12?1:BEAT[n%10])}
// Same picture under rotation/reflection = same key
export function canon(L){const{w,h,arrows}=L;let best=null;
 const tag=new Map();L.locks.forEach(k=>{tag.set(k.lock,'L');tag.set(k.key,'K')});L.twins.forEach(t=>t.forEach(a=>tag.set(a,'T')));
 for(let s=0;s<8;s++){const W=s&4?h:w,H=s&4?w:h;
  const f=c=>{let x=c%w,y=c/w|0;if(s&1)x=w-1-x;if(s&2)y=h-1-y;if(s&4)[x,y]=[y,x];return y*W+x};
  const k=W+'x'+H+':'+arrows.map((a,i)=>a.cells.map(f).join('.')+(tag.get(i)||'')).sort().join('|');
  if(best===null||k<best)best=k}
 return best}
