const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawn,execFile} = require('node:child_process');
const readline = require('node:readline');
const port = 41761;
let desktopClaude;
function refreshDesktopClaude() {
  execFile('python', [path.join(__dirname,'desktop-usage.py')], {windowsHide:true,timeout:6000}, (err,output)=>{
    if (!err) {
      try {desktopClaude = JSON.parse(output);} catch {}
    }
  });
}
let codex = {windows:[]};
let busy = false;
function applyLimits(limits, time) {
  if (!limits || (codex.time || 0) > time) return;
  const windows = [limits.primary, limits.secondary].filter(Boolean).flatMap(w => {
    const used = w.usedPercent ?? w.used_percent;
    const reset = w.resetsAt ?? w.resets_at;
    const mins = w.windowDurationMins ?? w.window_minutes;
    const label = mins % 1440 === 0 ? mins / 1440 + ' дн.' : mins % 60 === 0 ? mins / 60 + ' ч' : mins + ' мин';
    return Number.isFinite(used) && Number.isFinite(reset) ? [{used, reset, label}] : [];
  });
  if (windows.length) codex = {windows, time};
}
// Read only rate-limit event payloads from the most recent local sessions.
function lastSnapshot() {
  const root = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions');
  let files = [];
  function visit(dir) {
    for (const ent of fs.readdirSync(dir, {withFileTypes:true}).sort((a,b)=>b.name.localeCompare(a.name))) {
      if (files.length >= 16) return;
      const file = path.join(dir, ent.name);
      if (ent.isDirectory()) visit(file);
      else if (ent.name.endsWith('.jsonl')) files.push(file);
    }
  }
  try {
    visit(root);
    for (const file of files) {
      const fd = fs.openSync(file,'r');
      try {
        const size = fs.fstatSync(fd).size;
        const buf = Buffer.alloc(Math.min(size, 1024*1024));
        fs.readSync(fd,buf,0,buf.length,size-buf.length);
        for (const line of buf.toString().trim().split('\n').reverse()) {
          if (!line.includes('"rate_limits"') || !line.includes('"token_count"')) continue;
          try {
            const e = JSON.parse(line);
            if (e.payload?.rate_limits?.primary) {
              applyLimits(e.payload.rate_limits, Date.parse(e.timestamp));
              break;
            }
          } catch {}
        }
      } finally { fs.closeSync(fd); }
    }
  } catch {}
}
function refresh() {
  if (busy) return;
  busy = true;
  const child = spawn('codex',['app-server'],{windowsHide:true,stdio:['pipe','pipe','ignore']});
  const timeout = setTimeout(()=>child.kill(),12000);
  child.once('error',()=>{busy=false;clearTimeout(timeout);});
  child.once('close',()=>{busy=false;clearTimeout(timeout);});
  child.stdin.on('error',()=>{});
  const send = msg => child.stdin.write(JSON.stringify(msg)+'\n');
  readline.createInterface({input:child.stdout}).on('line',line=>{
    try {
      const msg = JSON.parse(line);
      if (msg.id === 1 && msg.result) {
        send({method:'initialized'});
        send({id:2,method:'account/rateLimits/read',params:{}});
      } else if (msg.id === 2) {
        applyLimits(msg.result?.rateLimitsByLimitId?.codex || msg.result?.rateLimits, Date.now());
        child.kill();
      }
    } catch {}
  });
  send({id:1,method:'initialize',params:{clientInfo:{name:'limit_reactor',version:'1.0'}}});
}
const media = {'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css']};
for (const name of ['quench.png','quench-reverse.png']) media['/'+name]=[name,'image/png'];
media['/deep-corona.png'] = ['deep-corona.png','image/png'];
media['/corona.png'] = ['corona.png','image/png'];
media['/corona.js'] = ['corona.js','text/javascript'];
http.createServer((req,res)=>{
  if (req.headers.host !== '127.0.0.1:'+port) {res.writeHead(403).end();return;}
  res.setHeader('Cache-Control','no-store');
  if (req.url === '/status') {
    let claude = {windows:[]};
    try {claude = JSON.parse(fs.readFileSync(path.join(__dirname,'..','claude-reading.json'),'utf8'));} catch {}
    if (desktopClaude && desktopClaude.time >= (claude.time || 0)) claude = desktopClaude;
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({claude,codex}));
  } else if (Object.hasOwn(media,req.url)) {
    const [name,type] = media[req.url];
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(fs.readFileSync(path.join(__dirname,name)));
  } else res.writeHead(404).end();
}).listen(port,'127.0.0.1',()=>{
  lastSnapshot(); refresh();
  refreshDesktopClaude();
  setInterval(refreshDesktopClaude,10000);
  setInterval(()=>{lastSnapshot();refresh();},60000);
});
