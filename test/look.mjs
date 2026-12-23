import {open} from './play.mjs';
const duo=async(w,h,tag)=>{const {p,close}=await open(w,h,'&still');await p.evaluate(()=>{G.start({mode:'duo'})});await p.waitForTimeout(200);
await p.evaluate(()=>{const S=G.S,a=S.units.find(u=>u.t==='taucher'),k=S.units.find(u=>u.t==='koloss');a.h=G.R.AT.get('-1,1');k.h=G.R.NB[a.h].find(h=>!G.R.unitAt(S,h));S.acts=1;S.fight={a:a.id,d:k.id,h:k.h};window.f=1});
await p.evaluate(()=>{const S=G.S;localStorage.setItem('tidenlicht.save',JSON.stringify(S));G.title();document.getElementById('nC').click()});
for(let i=0;i<20;i++){await p.evaluate(()=>{for(let i=0;i<4;i++)G.tick(.05)});await p.waitForTimeout(60);if(await p.$('[data-a=go]'))break}await p.click('[data-a=go]');for(let i=0;i<30;i++){await p.evaluate(()=>{for(let i=0;i<4;i++)G.tick(.05)});await p.waitForTimeout(50)}
await p.evaluate(()=>{G.run([false,false]);for(let i=0;i<340&&!G.arena.sim.winner;i++)G.tick(.016);for(let i=0;i<4;i++)G.render(.016);for(let i=0;i<60&&G.arena.sim.F.every(f=>f.st<.35);i++)G.tick(.016);for(let i=0;i<2;i++)G.render(.016)});await p.screenshot({path:`shots/${tag}.png`});await close()};
await duo(...(process.argv[2]==='p'?[412,860,'duo_p']:[860,412,'duo_l']));
