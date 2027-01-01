// Run from repo root with Node 24. No dependencies or network required.
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {stripTypeScriptTypes} from 'node:module';
const src = name => stripTypeScriptTypes(readFileSync('packages/town/src/'+name+'.ts','utf8'),{mode:'transform'});
const {blocks,inside,area}=await import('data:text/javascript,'+encodeURIComponent(src('geo')+'\n'+src('blocks').replace('import { inside } from "./geo";','')));
const dir='packages/town/test/facts/';
console.log('town,outlines,height,floors,height_or_floors,road_km,width_pct,width_or_lanes_pct,tested,iou_p10,iou_median,below_80_pct');
for(const file of readdirSync(dir).filter(f=>f.endsWith('.json.gz')).sort()){
 const {name,outlines:o,ways}=JSON.parse(gunzipSync(readFileSync(dir+file)));
 let km=0,width=0,either=0;
 for(const {tags:t,line} of ways){
  if(!/^(primary|secondary|tertiary|residential|living_street|unclassified)$/.test(t.highway)||t.area==='yes'||/yes|building_passage/.test(t.tunnel))continue;
  const d=line.slice(1).reduce((n,[x,y],i)=>n+Math.hypot(x-line[i][0],y-line[i][1]),0)/1000;
  km+=d;
  const w=parseFloat(t.width);
  if(w>=2.5&&w<=30){width+=d;either+=d}
  else if(parseInt(t.lanes,10)>0)either+=d;
 }
 const scores=[];
 for(const {shape} of o){
  const size=Math.abs(area(shape));
  if(size<40||size>9000)continue;
  const {turn,parts}=blocks(shape,5);
  const c=Math.cos(turn),s=Math.sin(turn);
  const ring=shape.map(([x,y])=>[x*c+y*s,y*c-x*s]);
  const boxes=parts.map(([x,y,w,h])=>[x*c+y*s,y*c-x*s,w/2,h/2]);
  const bounds=i=>[Math.min(...ring.map(p=>p[i])),Math.max(...ring.map(p=>p[i]))];
  const [l,r]=bounds(0),[b,t]=bounds(1);
  let union=0,both=0;
  for(let x=l+.25;x<r;x+=.5)for(let y=b+.25;y<t;y+=.5){
   const a=inside(x,y,ring),z=boxes.some(([u,v,w,h])=>Math.abs(x-u)<=w&&Math.abs(y-v)<=h);
   if(a||z)union++;
   if(a&&z)both++;
  }
  if(union)scores.push(both/union);
 }
 scores.sort((a,b)=>a-b);
 const pct=(n,d)=>d?(100*n/d).toFixed(2):'';
 const q=p=>scores[Math.floor(p*scores.length)]?.toFixed(3);
 console.log([name,o.length,...['height','floors','any'].map(k=>o.filter(a=>k==='any'?a.height>0||a.floors>0:a[k]>0).length),km.toFixed(2),pct(width,km),pct(either,km),scores.length,q(.1),q(.5),pct(scores.filter(a=>a<.8).length,scores.length)].join(','));
}
