// Zurück-Taste, Teilen-Brücke und App-Knopf wie in der Android-App: node test/app.mjs
import {open} from './play.mjs';const {p,close}=await open(393,740,'&still',{userAgent:'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile'});const back=()=>p.evaluate(()=>tideBack()),hid=()=>p.evaluate(()=>document.getElementById('sheet').hidden);
const log=console.log;log('Startseite verlässt App',await back()===false);
for(const b of['#nA','#nN','#nH','#nS']){await p.click(b);const o=!(await hid());const r=await back();await p.waitForTimeout(100);log(b,'offen',o,'Zurück schließt',r&&await hid())}
await p.evaluate(()=>{G.start({mode:'ai',me:'L',level:0})});await p.waitForTimeout(600);log('im Spiel öffnet Menü',await back()&&!(await hid()));await back();await p.waitForTimeout(100);log('und schließt es',await hid());
const u=p.url().replace(/\?.*/,'');await p.goto(u+'?test&still&raum=ABCDE&zuschauen=1');await p.waitForSelector('a.btn');log(await p.getAttribute('a.btn','href'));
await p.addInitScript(()=>{window.TideApp={share:t=>window.got=t}});await p.reload();await p.waitForSelector('#oN');log('in der App kein Knopf',!(await p.$('a.btn')));log('Fehler',p.errs);await close();process.exit();
