// РОБОТ АРЕНА — сервер. Ешқандай қосымша кітапхана қажет емес: тек Node.js 18+
// Іске қосу:  node server.js            (бір Wi-Fi ішінде)
//             node server.js --online   (компьютерден интернетке уақытша адрес)
// Render сияқты хостингте: PORT айнымалысын өзі береді, сайт адресі тұрақты болады.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const TOPICS = require('./topics');

const PORT = Number(process.env.PORT) || 3000;
const API_KEY = process.env.ANTHROPIC_API_KEY || '';
const MODEL = process.env.ROBOT_MODEL || 'claude-haiku-5-5';
const ASK_MS = Number(process.env.ASK_MS) || 4000;     // сұрақ экранда тұратын уақыт
const REVEAL_MS = Number(process.env.REVEAL_MS) || 6000; // жауаптар көрсетілетін уақыт
const MAX_MSG = 300;
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 300;
const MAX_PLAYERS = 60;
const ROOM_TTL_MS = 8 * 3600 * 1000;        // 8 сағат әрекетсіз тұрған бөлме өшеді
const COLORS = ['#ff5a5f', '#2ec4b6', '#ffb400', '#7b61ff', '#3a86ff', '#ff7aa2', '#06d6a0', '#f77f00',
  '#8ac926', '#00b4d8', '#e76f51', '#9b5de5', '#f15bb5', '#43aa8b', '#577590', '#ef476f'];

// ---------- Бөлмелер ----------
// Әр мұғалімнің өз бөлмесі: код (оқушыларға), PIN (тек мұғалімге), өз ойын күйі.
const rooms = new Map();   // code → room
function newRoom() {
  let code;
  do { code = String(1000 + crypto.randomInt(9000)); } while (rooms.has(code));
  const room = {
    code, pin: String(1000 + crypto.randomInt(9000)),
    phase: 'lobby',          // lobby → teach → race → done
    topic: null,             // {title, questions:[{q,hints,keys,answer}]}
    race: null,              // {i, stage:'ask'|'reveal'}
    round: 0,                // неше жарыс өтті
    players: {},             // pid → {name,color,notes:[],score,last,res,prev}
    clients: new Set(), pending: null, raceToken: 0,
    createdAt: Date.now(), lastActive: Date.now()
  };
  rooms.set(code, room);
  return room;
}
const getRoom = code => { const r = rooms.get(String(code || '').trim()); if (r) r.lastActive = Date.now(); return r; };
setInterval(() => {
  const now = Date.now();
  for (const [code, r] of rooms) {
    const idle = now - r.lastActive;
    if (idle > ROOM_TTL_MS || (idle > 2 * 3600 * 1000 && !Object.keys(r.players).length)) {
      r.raceToken++; for (const c of r.clients) c.end(); rooms.delete(code);
    }
  }
}, 10 * 60 * 1000);

// ---------- Адрестер ----------
function lanIP() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const n of list || []) if (n.family === 'IPv4' && !n.internal) return n.address;
  }
  return 'localhost';
}
const LAN_URL = `http://${lanIP()}:${PORT}`;
let PUBLIC_BASE = process.env.PUBLIC_URL || '';            // туннель не хостинг адресі
const ONLINE = process.argv.includes('--online') || process.env.ONLINE === '1';
let onlineStatus = ONLINE ? 'starting' : 'off';           // off | starting | on | failed

const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е');
function groupsHit(text, keys) {
  const t = norm(text);
  return keys.map(g => g.some(k => t.includes(norm(k))));
}
function brainOf(room, p) {
  if (!room.topic) return 0;
  const text = p.notes.join('\n');
  let hit = 0, total = 0;
  for (const q of room.topic.questions) {
    if (!q.keys || !q.keys.length) continue;
    const h = groupsHit(text, q.keys);
    total += h.length; hit += h.filter(Boolean).length;
  }
  if (!total) return Math.min(100, p.notes.length * 10);
  return Math.round(100 * hit / total);
}

function publicState(room) {
  const players = Object.entries(room.players).map(([id, p]) => ({
    id, name: p.name, color: p.color, score: p.score, brain: brainOf(room, p),
    msgs: p.notes.length, last: p.last,
    res: p.res || null,      // соңғы жарыстағы әр сұрақтың нәтижесі: true / false / null
    prev: p.prev ?? null     // алдыңғы раундтағы ұпайы
  }));
  const t = room.topic;
  return {
    room: room.code,
    phase: room.phase,
    topic: t ? { title: t.title, count: t.questions.length, questions: room.round > 0 ? t.questions.map(q => q.q) : null } : null,
    round: room.round,
    race: room.race && t ? {
      i: room.race.i, stage: room.race.stage, q: t.questions[room.race.i].q,
      answer: room.race.stage === 'reveal' ? t.questions[room.race.i].answer || '' : ''
    } : null,
    players, base: PUBLIC_BASE, lan: LAN_URL, online: onlineStatus, ai: !!API_KEY
  };
}

// ---------- Нақты уақыттағы жаңарту (SSE), әр бөлмеге бөлек ----------
function broadcast(room) {
  if (room.pending) return;
  room.pending = setTimeout(() => {
    room.pending = null;
    const data = `data: ${JSON.stringify(publicState(room))}\n\n`;
    for (const res of room.clients) res.write(data);
  }, 80);
}
const broadcastAll = () => { for (const r of rooms.values()) broadcast(r); };
setInterval(() => { for (const r of rooms.values()) for (const res of r.clients) res.write(': ping\n\n'); }, 20000);

// ---------- Робот жауап береді ----------
function keywordAnswer(p, q) {
  const notes = p.notes;
  const all = notes.join('\n');
  const ok = q.keys && q.keys.length ? groupsHit(all, q.keys).every(Boolean) : false;
  // ең көп кілт сөзі бар сөйлемді табамыз
  const sentences = notes.flatMap(n => n.split(/(?<=[.!?\n])\s+/)).map(s => s.trim()).filter(Boolean);
  let best = '', bestScore = 0;
  for (const s of sentences) {
    const sc = (q.keys || []).flat().filter(k => norm(s).includes(norm(k))).length;
    if (sc > bestScore) { best = s; bestScore = sc; }
  }
  if (ok) return { answer: best.slice(0, 160), correct: true };
  if (best) return { answer: best.slice(0, 160) + ' …әлде?', correct: false };
  return { answer: 'Білмеймін… маған мұны үйретпедің 🤖', correct: false };
}

async function aiAnswer(p, q) {
  const prompt = `Сен — мектеп оқушысы үйреткен кішкентай робот. Сен ТЕК оқушының жазбаларындағы білімді ғана білесің, өзіңнің басқа біліміңді ҚОЛДАНБА.
Оқушының жазбалары:
"""
${p.notes.join('\n').slice(0, 4000) || '(бос)'}
"""
Сұрақ: ${q.q}
Үлгі дұрыс жауап (тек тексеру үшін, жауабыңа көшірме): ${q.answer || '-'}

1) Тек жазбаларға сүйеніп, қазақ тілінде 1–2 қысқа сөйлеммен жауап бер. Жазбаларда жоқ болса: "Білмеймін, маған мұны үйретпедің".
2) Сенің жауабың мәні бойынша дұрыс па, үлгі жауапқа сәйкес пе — бағала.
Тек JSON қайтар: {"answer":"...","correct":true|false}`;
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: 300, messages: [{ role: 'user', content: prompt }] })
  });
  if (!r.ok) throw new Error('API ' + r.status);
  const j = await r.json();
  const text = (j.content || []).map(c => c.text || '').join('');
  const m = text.match(/\{[\s\S]*\}/);
  const out = JSON.parse(m ? m[0] : text);
  return { answer: String(out.answer || '').slice(0, 200), correct: !!out.correct };
}

async function robotAnswer(p, q) {
  if (!p.notes.length) return { answer: 'Мені ешкім үйретпеді 😢', correct: false };
  if (API_KEY) {
    try { return await aiAnswer(p, q); } catch (e) { console.log('ЖИ қатесі, кілт сөз режиміне ауыстым:', e.message); }
  }
  return keywordAnswer(p, q);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function runRace(room) {
  const token = ++room.raceToken;
  room.round++;
  const n = room.topic.questions.length;
  for (const p of Object.values(room.players)) {
    if (p.res && p.res.every(r => r !== null)) p.prev = p.score;   // аяқталған раунд ұпайы
    p.score = 0; p.last = null; p.res = Array(n).fill(null);
  }
  room.phase = 'race';
  for (let i = 0; i < n; i++) {
    if (token !== room.raceToken) return;
    room.race = { i, stage: 'ask' };
    for (const p of Object.values(room.players)) p.last = { i, thinking: true };
    broadcast(room);
    const q = room.topic.questions[i];
    const entries = Object.values(room.players);
    const [results] = await Promise.all([Promise.all(entries.map(p => robotAnswer(p, q))), sleep(ASK_MS)]);
    if (token !== room.raceToken) return;
    entries.forEach((p, k) => {
      p.last = { i, ...results[k] }; if (results[k].correct) p.score++;
      if (!p.res) p.res = Array(n).fill(null);
      p.res[i] = results[k].correct;
    });
    room.race.stage = 'reveal';
    room.lastActive = Date.now();
    broadcast(room);
    await sleep(REVEAL_MS);
  }
  if (token !== room.raceToken) return;
  room.phase = 'done';
  broadcast(room);
}

// ---------- Робот оқушыға жауап береді (үйрету кезінде) ----------
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const FOLLOW = ['Нақты мысал келтіре аласың ба?', 'Мұны кішкентай інішіңе қалай түсіндірер едің?', 'Бұл неге қауіпті?',
  'Мұндайда не істеу керек, қадам-қадаммен айтшы?', 'Өмірде болған жағдай білесің бе?'];
// Келесі жетекші сұрақ: әлі толық үйретілмеген тақырыпты таңдайды, бір сұрақты екі рет қоймайды.
// Жарыстан кейін — алдымен робот сүрінген сұрақтар.
function nextGuide(room, p) {
  const qs = room.topic.questions, text = p.notes.join('\n');
  p.asked = p.asked || []; p.followed = p.followed || [];
  const covered = q => q.keys && q.keys.length ? groupsHit(text, q.keys).every(Boolean) : false;
  const failed = p.res ? qs.map((_, i) => i).filter(i => p.res[i] === false) : [];
  // реті: сүрінген сұрақтар → қазір талқыланып жатқан сұрақ → қалғандары кезекпен
  const order = [...failed];
  const cur = p.cur ?? 0;
  for (let k = 0; k < qs.length; k++) { const i = (cur + k) % qs.length; if (!order.includes(i)) order.push(i); }
  const failKey = i => 'fail:' + room.round + ':' + i;
  for (const i of order) {
    const q = qs[i];
    if (failed.includes(i) && !p.asked.includes(failKey(i))) {
      p.asked.push(failKey(i)); p.cur = i;
      return `Жарыста мына сұрақта сүріндім 😢 «${q.q}» Маған дұрыстап үйретші!`;
    }
    if (covered(q)) continue;
    const hints = (q.hints && q.hints.length ? q.hints : [q.hint || q.q, 'Мысал келтірші: ' + q.q]);
    const h = hints.find(x => !p.asked.includes(x));
    if (h) { p.asked.push(h); p.cur = i; return h; }
    // жетекші сұрақтар бітті — осы тақырып бойынша бір рет тереңдету сұрағы, сосын келесі тақырыпқа
    const fk = room.round + ':' + i;
    if (i === cur && !p.followed.includes(fk)) {
      p.followed.push(fk);
      return `«${q.q}» — бұған әлі сенімді емеспін. ${FOLLOW[p.followed.length % FOLLOW.length]}`;
    }
  }
  return pick(['Мен бәрін білетін сияқтымын! 🏁 Тағы бір мысал айтсаң, одан да мықты боламын.',
    'Керемет ұстазсың! Жарысқа дайынмын 💪 Қаласаң, тағы бір қызық жағдай айтып бер.',
    'Миым толып қалды 🌼 Бірақ тағы мысал үйренуге қарсы емеспін!']);
}
function teachReply(room, p, before, after) {
  const praise = ['Ооо, түсіндім! 🧠', 'Керемет, жаңа нәрсе үйрендім! ✨', 'Миыма жазып алдым 💾', 'Енді білемін! 🔋', 'Рақмет, ұстазым! 🌱'];
  const meh = ['Хм, мұны түсінбедім. Басқаша, қарапайым сөзбен айтшы?', 'Бұл маған жаңа емес сияқты 🤔', 'Қабылдадым 👍 Бірақ кілт сөздерді анығырақ айтшы.'];
  return (after > before ? pick(praise) : pick(meh)) + '\n\n' + nextGuide(room, p);
}

// ---------- HTTP ----------
function send(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function body(req) {
  return new Promise(resolve => {
    let b = ''; req.on('data', c => { b += c; if (b.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
  });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };

function parseCustom(title, text) {
  const questions = String(text || '').split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const [q, k = '', a = ''] = line.split('|').map(s => s.trim());
    const keys = k ? k.split(';').map(g => g.split(',').map(s => s.trim()).filter(Boolean)).filter(g => g.length) : [];
    return { q, hint: q, keys, answer: a };
  }).filter(x => x.q);
  return { title: String(title || 'Тақырып').slice(0, 60), questions: questions.slice(0, 15) };
}

// Бір IP-ден тым көп бөлме ашуға шектеу (сағатына 15)
const createLog = new Map();
function canCreate(ip) {
  const now = Date.now(), arr = (createLog.get(ip) || []).filter(t => now - t < 3600e3);
  if (arr.length >= 15) return false;
  arr.push(now); createLog.set(ip, arr); return true;
}
const clientIP = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  if (p === '/healthz') return send(res, 200, { ok: true, rooms: rooms.size });

  // --- мұғалім жаңа бөлме ашады ---
  if (p === '/api/room' && req.method === 'POST') {
    if (rooms.size >= MAX_ROOMS) return send(res, 503, { error: 'Қазір сервер толы. Біраздан кейін қайталаңыз.' });
    if (!canCreate(clientIP(req))) return send(res, 429, { error: 'Тым көп ойын ашылды. Біраздан кейін қайталаңыз.' });
    const r = newRoom();
    return send(res, 200, { code: r.code, pin: r.pin });
  }
  // --- бөлме бар ма (оқушы кодты енгізгенде) ---
  if (p === '/api/room' && req.method === 'GET') {
    const r = getRoom(url.searchParams.get('code'));
    return r ? send(res, 200, { ok: true, topic: r.topic ? r.topic.title : null }) : send(res, 404, { error: 'Мұндай кодпен ойын жоқ. Кодты тексер.' });
  }

  if (p.startsWith('/api/')) {
    const b = req.method === 'POST' ? await body(req) : {};
    const room = getRoom(b.room || url.searchParams.get('room'));
    if (!room) return send(res, 404, { error: 'Ойын табылмады. Мұғалімнен кодты қайта сұра.', noRoom: true });
    const P = room.players;

    if (p === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
      res.write(`data: ${JSON.stringify(publicState(room))}\n\n`);
      room.clients.add(res); req.on('close', () => room.clients.delete(res));
      return;
    }
    if (p === '/api/join' && req.method === 'POST') {
      if (b.pid && P[b.pid]) return send(res, 200, { pid: b.pid, ...P[b.pid] });
      const name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      if (name.length < 2) return send(res, 400, { error: 'Атыңды жаз (кемінде 2 әріп)' });
      if (Object.keys(P).length >= MAX_PLAYERS) return send(res, 400, { error: 'Бұл ойында орын қалмады.' });
      if (Object.values(P).some(x => norm(x.name) === norm(name)))
        return send(res, 400, { error: 'Бұл ат бос емес. Тегіңді қоса жаз.' });
      const pid = crypto.randomBytes(8).toString('hex');
      const n = Object.keys(P).length;
      P[pid] = { name, color: COLORS[n % COLORS.length], notes: [], score: 0, last: null, joinedAt: Date.now() };
      broadcast(room);
      return send(res, 200, { pid, ...P[pid] });
    }
    if (p === '/api/me') {
      const pl = P[url.searchParams.get('pid')];
      if (!pl) return send(res, 404, { error: 'жоқ' });
      return send(res, 200, { name: pl.name, color: pl.color, notes: pl.notes, brain: brainOf(room, pl) });
    }
    if (p === '/api/teach' && req.method === 'POST') {
      const pl = P[b.pid];
      if (!pl) return send(res, 404, { error: 'Қайта кір' });
      if (room.phase !== 'teach') return send(res, 400, { error: 'Қазір үйрету уақыты емес' });
      const text = String(b.text || '').trim();
      if (text.length < 8) return send(res, 400, { error: 'Тым қысқа. Роботқа толығырақ түсіндір 🙂' });
      if (text.length > MAX_MSG) return send(res, 400, { error: `Тым ұзын! ${MAX_MSG} таңбадан аспасын — өз сөзіңмен қысқаша жаз.` });
      if (pl.notes.length >= 40) return send(res, 400, { error: 'Роботтың жады толды 🙂' });
      const before = brainOf(room, pl);
      pl.notes.push(text);
      const after = brainOf(room, pl);
      broadcast(room);
      return send(res, 200, { reply: teachReply(room, pl, before, after), brain: after });
    }
    if (p === '/api/guide' && req.method === 'POST') {
      const pl = P[b.pid];
      if (!pl || !room.topic) return send(res, 400, { error: 'болмайды' });
      return send(res, 200, { text: nextGuide(room, pl) });
    }
    if (p === '/api/admin' && req.method === 'POST') {
      if (String(b.pin) !== room.pin) return send(res, 403, { error: 'PIN қате' });
      switch (b.action) {
        case 'check': return send(res, 200, { ok: true, topics: Object.entries(TOPICS).map(([k, t]) => ({ key: k, title: t.title, questions: t.questions.map(q => q.q) })) });
        case 'setup': {
          const t = b.custom ? parseCustom(b.custom.title, b.custom.text) : TOPICS[b.topicKey];
          if (!t || !t.questions.length) return send(res, 400, { error: 'Сұрақ жоқ' });
          if (!API_KEY && t.questions.some(q => !q.keys.length))
            return send(res, 400, { error: 'Әр сұраққа кілт сөздер жазыңыз ( | белгісінен кейін ).' });
          room.topic = JSON.parse(JSON.stringify(t));
          room.phase = 'teach'; room.race = null; room.raceToken++; room.round = 0;
          for (const pl of Object.values(P)) { pl.score = 0; pl.last = null; pl.res = null; pl.prev = null; pl.asked = []; pl.followed = []; pl.cur = 0; }
          broadcast(room); return send(res, 200, { ok: true });
        }
        case 'race':
          if (!room.topic) return send(res, 400, { error: 'Алдымен тақырып таңдаңыз' });
          if (!Object.keys(P).length) return send(res, 400, { error: 'Әзірге ешбір оқушы кірген жоқ' });
          runRace(room); return send(res, 200, { ok: true });
        case 'backToTeach':
          room.raceToken++; room.phase = room.topic ? 'teach' : 'lobby'; room.race = null;
          broadcast(room); return send(res, 200, { ok: true });
        case 'reset':
          room.raceToken++; room.phase = 'lobby'; room.topic = null; room.race = null; room.round = 0;
          for (const k of Object.keys(P)) delete P[k];
          broadcast(room); return send(res, 200, { ok: true });
        case 'kick':
          delete P[b.id]; broadcast(room); return send(res, 200, { ok: true });
        case 'notes': {
          const pl = P[b.id];
          return send(res, 200, pl ? { name: pl.name, notes: pl.notes } : { notes: [] });
        }
        default: return send(res, 400, { error: 'белгісіз әрекет' });
      }
    }
    return send(res, 404, { error: 'жоқ' });
  }

  // статикалық файлдар:  /  — басты бет,  /play?room=…  — оқушы,  /teacher?room=…  — мұғалім
  let file = p === '/' ? 'index.html' : p === '/play' ? 'student.html' : p === '/teacher' ? 'teacher.html' : p.slice(1);
  const full = resolveStatic(file);
  if (!full) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Бет табылмады'); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Бет табылмады'); }
    const ext = path.extname(full);
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    res.end(data);
  });
});

// Файлды табу: алдымен public/ папкасынан, ол жоқ болса — жоба папкасынан
// (GitHub-қа жүктегенде папкалар «жайылып» кетсе де сайт жұмыс істейді).
const ROOT = __dirname, PUB = path.join(__dirname, 'public');
const WEB_FILES = new Set(['index.html', 'student.html', 'teacher.html', 'qrcode.js', 'robot3d.js', 'world3d.js',
  'three.module.min.js', 'OrbitControls.js', 'RoundedBoxGeometry.js']);
function resolveStatic(file) {
  const rel = path.normalize(file).replace(/^(\.\.[/\\])+/, '');
  const inPub = path.join(PUB, rel);
  if (inPub.startsWith(PUB + path.sep) && fs.existsSync(inPub) && fs.statSync(inPub).isFile()) return inPub;
  const base = path.basename(rel);
  if (!WEB_FILES.has(base)) return null;
  for (const c of [path.join(ROOT, rel), path.join(ROOT, base), path.join(PUB, base)]) {
    if (c.startsWith(ROOT + path.sep) && fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
}

// ---------- Онлайн режим: Cloudflare туннелі (өз компьютеріңізден) ----------
function startTunnel() {
  const { spawn } = require('child_process');
  console.log('   🌍 Онлайн адрес дайындалып жатыр (алғашқы рет 1 минуттай)...');
  const cmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const child = spawn(cmd, ['-y', 'cloudflared', 'tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`],
    { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
  let found = false;
  const onData = buf => {
    const m = String(buf).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m && !found) {
      found = true; PUBLIC_BASE = m[0]; onlineStatus = 'on'; broadcastAll();
      console.log('\n   ✅ ОНЛАЙН АДРЕС (кез келген желіден кіруге болады):  ' + PUBLIC_BASE + '\n');
    }
  };
  child.stdout.on('data', onData); child.stderr.on('data', onData);
  child.on('error', e => { onlineStatus = 'failed'; broadcastAll(); console.log('   ❌ Туннель іске қосылмады:', e.message); });
  child.on('exit', () => {
    if (onlineStatus === 'on') console.log('   ⚠️  Онлайн байланыс үзілді. Серверді қайта қосыңыз.');
    else console.log('   ❌ Онлайн адрес алынбады. Интернетті тексеріп, қайта көріңіз. Әзірге тек бір Wi-Fi-дан кіруге болады.');
    onlineStatus = 'failed'; PUBLIC_BASE = process.env.PUBLIC_URL || ''; broadcastAll();
  });
  setTimeout(() => { if (!found) console.log('   ⏳ Әлі күтіп жатырмыз... (интернет баяу болуы мүмкін)'); }, 45000);
  const stop = () => { try { child.kill(); } catch {} process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
}

server.listen(PORT, () => {
  console.log('\n🤖  РОБОТ АРЕНА іске қосылды!\n');
  console.log('   Басты бет (мұғалім «Жаңа ойын» басады):  http://localhost:' + PORT);
  console.log('   Осы желідегі телефондар үшін:            ' + LAN_URL);
  console.log('   ЖИ режимі:  ' + (API_KEY ? 'ҚОСУЛЫ (' + MODEL + ')' : 'өшірулі — кілт сөздер бойынша тексеріледі'));
  if (ONLINE) startTunnel();
  else if (!process.env.RENDER) console.log('\n   Басқа желіден кіру үшін:  node server.js --online\n');
});
