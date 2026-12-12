const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');

const ADM_USER = (process.env.ADM_USER || 'locos2349').toLowerCase();
const ADM_PASS = process.env.ADM_PASS || 'luni2810';
const html = fs.readFileSync(path.join(__dirname, 'index.html'));

const server = http.createServer((req, res) => {
  if (req.url === '/health') { res.end('ok'); return; }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});

const wss = new WebSocketServer({ server });
wss.on('connection', ws => {
  ws.admin = false;
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', raw => {
    if (raw.length > 2000) return;
    let d; try { d = JSON.parse(raw); } catch (e) { return; }
    if (d.t === 'auth') {
      ws.admin = String(d.u).toLowerCase() === ADM_USER && d.p === ADM_PASS;
      ws.send(JSON.stringify({ t: 'auth', ok: ws.admin }));
      return;
    }
    if (!ws.admin) return; // só o ADM pode enviar
    let out = null;
    if (d.t === 'msg' && typeof d.m === 'string') out = { t: 'msg', m: d.m.slice(0, 120), u: 'ADM' };
    else if (d.t === 'egg' && Number.isInteger(d.b) && Number.isInteger(d.k) && d.b >= 0 && d.b < 5 && d.k >= 0 && d.k < 3)
      out = { t: 'egg', b: d.b, k: d.k, big: !!d.big };
    if (!out) return;
    const s = JSON.stringify(out);
    wss.clients.forEach(c => { if (c !== ws && c.readyState === 1) c.send(s); });
  });
});

// mantém as conexões vivas e limpa as mortas
setInterval(() => {
  wss.clients.forEach(c => { if (!c.alive) return c.terminate(); c.alive = false; c.ping(); });
}, 30000);

server.listen(process.env.PORT || 3000, () => console.log('Servidor rodando'));
