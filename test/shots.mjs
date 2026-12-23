import {open} from './play.mjs';const [w,h,tag]=[+process.argv[2],+process.argv[3],process.argv[4]];const {p,close}=await open(w,h,'&still');const R=n=>p.evaluate(n=>{for(let i=0;i<n;i++)G.tick(.016),0;for(let i=0;i<3;i++)G.render(.3)},n);
const s=async n=>{await R(3);await p.screenshot({path:`shots/${tag}_${n}.png`})};
await s('title');await p.evaluate(()=>{G.start({mode:'ai',me:'L',level:1})});await p.waitForTimeout(500);await R(5);await s('board');
const pos=await p.evaluate(()=>G.screen(G.S.units.find(u=>u.t==='moewe').h));await p.evaluate(([x,y])=>G.tap(x,y),pos);await s('select');
await p.click('#riteB');await s('rites');await p.click('#riteB');
await p.evaluate(()=>{const S=G.S,a=S.units.find(u=>u.t==='moewe'),k=S.units.find(u=>u.t==='tinte');k.h=G.R.NB[a.h].find(h=>!G.R.unitAt(S,h));const v=G.views.get(k.id),q=G.R.HEX[k.h];v.x=q.x;v.z=q.z;G.refresh();window.kh=k.h});await R(2);
await p.evaluate(()=>{const S=G.S,a=G.screen(S.units.find(u=>u.t==='moewe').h);G.tap(...a);const b=G.screen(kh);G.tap(...b)});await p.waitForTimeout(300);await s('vs');await p.click('[data-a=go]');for(let i=0;i<25;i++){await R(4);await p.waitForTimeout(60)}
await p.evaluate(()=>{for(let i=0;i<260&&!G.arena.sim.winner;i++){G.inputs[0].atk=1;G.tick(.016)}for(let i=0;i<4;i++)G.render(.016)});await s('fight');console.log(await p.evaluate(()=>JSON.stringify({m:G.mode,go:G.arena?.go,t:G.arena?.sim.t,calls:G.ren.info.render.calls,tri:G.ren.info.render.triangles})));await close();
