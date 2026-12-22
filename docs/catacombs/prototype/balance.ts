// The throwaway model behind the starting numbers in docs/catacombs.md. It fakes creatures with stock
// enemies, waves with a second battle and boons with stat multipliers. Stage C3 replaces it with
// idle/tools/catacombs.ts, which runs the real rules. 40 seeded runs a dungeon; about 25 s.
//   node docs/catacombs/prototype/balance.ts <blade|bow|staff> <level> 1 .5 .15 .9 .85 .6 .8
// After the level: enemy life, enemy damage, heal per room, scale of II, scale of III, damage aid for
// a blade, damage aid for a bow.
import { createRequire } from 'node:module';
const R=new URL('../../../idle/',import.meta.url).pathname.replaceAll('%20',' ');
const { createBattle, step } = createRequire(import.meta.url)(R+'public/engine/sim.js');
const { sampleShade } = await import(R+'src/rules/shade.ts').then(async m=>({...m,...await import(R+'src/rules/build.ts')})) as any;
const { shadeFighter, enemyFighter } = await import(R+'src/rules/build.ts') as any;
const { enemies } = await import(R+'src/rules/enemies.ts') as any;
const { Rng } = await import(R+'src/rules/rng.ts') as any;
const [path,levelS,H="1",DM="1",HEAL=".12",S2="1",S3="1.2",AIDB="1",AIDW="1"]=process.argv.slice(2);const level=+levelS;
const mk=(tmpl:string,hp:number,dmg:number)=>{const base=enemies.find((e:any)=>e.id===tmpl);const f=enemyFighter({...base,level});f.entry.stats.hp=Math.round(f.entry.stats.hp*hp);for(const k in f.entry.stats.power)f.entry.stats.power[k]*=dmg;return f;};
const roles:any={swarm:['reaver',.2,.28],skirm:['archer',.24,.3],brute:['legionary',.45,.42],elite:['centurion',.85,.62],boss:['centurion',2.1,.85]};
function fight(hero:any,hp:number,waves:string[][],scale:number,seed:number){
 const build=(ids:string[])=>ids.map(id=>{const [t,h,d]=roles[id];const f=mk(t,h*scale*+H,d*scale*+DM*aid);return{entry:f.entry,team:1,name:id}});
 const d=createBattle([{entry:hero.entry,team:0,name:'H'},...build(waves[0])],seed,'temple');d.fighters[0].hp=hp;let w=1,peak=waves[0].length;
 while(d.time<150){step(d,1/60);d.events.length=0;const h=d.fighters[0];if(h.dead)break;
  const alive=d.fighters.filter((f:any)=>f.team===1&&!f.dead).length;
  if(w<waves.length&&alive<=1){const extra=createBattle([{entry:hero.entry,team:0,name:'x'},...build(waves[w])],seed+w,'temple').fighters.slice(1);
   for(const f of extra){f.index=d.fighters.length;f.readyAt=d.time+.6;f.target=null;d.fighters.push(f);}w++;d.winner=null;peak=Math.max(peak,alive+extra.length);}
  else if(alive===0)break;}
 return{hp:d.fighters[0].dead?0:d.fighters[0].hp,time:d.time,timeout:d.time>=150,peak};}
const N=40;const aid=path==='blade'?+AIDB:path==='bow'?+AIDW:1;
for(const [name,lo,hi,scale] of [['I',5,7,.8],['II',8,11,+S2],['III',12,15,+S3]] as any){
 let clear=0,rooms=0,time=0,boonsN=0,timeouts=0,fights=0,bossReach=0;const ms=performance.now();
 for(let s=0;s<N;s++){const r=new Rng(s*77+level);const len=lo+r.int(hi-lo+1);const hero=shadeFighter(sampleShade('H',level,path));const max=hero.entry.stats.hp;let hp=max,dry=0;
  let alive=true;
  for(let n=1;n<=len&&alive;n++){const deep=(n-1)/(len-1);const sc=scale*(.85+.3*deep);let waves:string[][];
   if(n===len){waves=[['boss'],['swarm','swarm']];bossReach++;}
   else if(n===len-1){hp=Math.min(max,hp+max*.35);continue;}
   else if(deep>.35&&r.chance(.18))waves=[['elite','swarm']];
   else {const k=deep<.4?2:3;waves=Array.from({length:k},()=>r.chance(.5)?['swarm','swarm']:r.chance(.5)?['swarm','skirm']:['brute']);}
   const f=fight(hero,hp,waves,sc,s*1000+n);fights++;time+=f.time;timeouts+=+f.timeout;
   if(f.hp<=0){alive=false;break;}rooms++;hp=Math.min(max,f.hp+max*+HEAL);
   if(r.chance(.3+.15*dry)){dry=0;boonsN++;const st=hero.entry.stats;if(r.chance(.6))for(const k in st.power)st.power[k]*=1.15;else{st.armor+=8;hp=Math.min(max,hp+max*.08);}}else dry++;
  }if(alive)clear++;}
 console.log(process.argv.slice(4).join(' '),path,'L'+level,name,`clear ${Math.round(100*clear/N)}%`,`reach boss ${Math.round(100*bossReach/N)}%`,`fight ${(time/fights).toFixed(1)}s`,`run ${(time/N/60).toFixed(1)}min`,`boons ${(boonsN/N).toFixed(1)}`,'timeouts',timeouts,`${Math.round((performance.now()-ms)/N)}ms/run`);}
