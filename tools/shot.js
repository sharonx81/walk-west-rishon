// usage: node shot.js WxH out.png "js to run in page (async)" [more pairs out js]
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'..');
const mt={'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.jpg':'image/jpeg','.webp':'image/webp'};
(async()=>{const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0);
const port=srv.address().port,[,,size,...jobs]=process.argv,[w,h]=size.split('x').map(Number);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],proxy:{server:process.env.HTTPS_PROXY,bypass:'localhost'}});
const p=await b.newPage({viewport:{width:w,height:h},hasTouch:w<700,isMobile:w<700,locale:'he-IL'});p.setDefaultTimeout(110000);
p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|404/.test(m.text())&&console.log(m.type(),m.text().slice(0,1500)));p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,600)));
await p.addInitScript(()=>{window.__still=1});const t0=Date.now();await p.goto(`http://localhost:${port}/index.html`);
if(!process.env.HOME_ONLY){await p.evaluate(()=>document.querySelector('.hood').click());await p.waitForFunction(()=>window.__app&&!document.getElementById('ui').hidden||document.querySelector('#boot button:not([hidden])'),null,{timeout:100000});console.log('loaded',Date.now()-t0);await p.evaluate(()=>{document.getElementById('boot').hidden=true;document.getElementById('home').style.display='none'})}
for(let i=0;i<jobs.length;i+=2){const t=Date.now();const r=await p.evaluate(`(async()=>{const A=window.__app;const go=n=>{for(let i=0;i<(n||3);i++)A.frame(.05)};${jobs[i+1]}})()`);if(r!==undefined)console.log(JSON.stringify(r));await p.screenshot({path:jobs[i],type:jobs[i].endsWith('jpg')?'jpeg':'png',timeout:90000});console.log(jobs[i],Date.now()-t)}
await b.close();srv.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
