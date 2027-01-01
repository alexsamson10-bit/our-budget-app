'use strict';
(() => {
const API = 'https://aniqrjwjhpszmaepqgiw.supabase.co/rest/v1/rpc/budget_api';
const KEY = 'sb_publishable_StxxkyMq9sFugA9-gfr9kA_MBzw0udl'; // Public by design: it can only call the sign-in-protected function above.
const COPILOT = 'https://app.copilot.money/';

// Small helpers. Every value is added as text, never as HTML.
const h = (tag, props, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'on') for (const [e, f] of Object.entries(v)) el.addEventListener(e, f);
    else if (k === 'class') el.className = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
};
const svg = (paths, cls = 'ic', box = '0 0 24 24') => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', box); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true');
  if (cls === 'ic') { s.setAttribute('width', 24); s.setAttribute('height', 24); } else s.setAttribute('preserveAspectRatio', 'none');
  for (const d of [].concat(paths)) { const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); s.append(p); }
  return s;
};
const ICON = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10',
  home: ['M3 7h18v12H3z', 'M3 7l9 7 9-7'], list: 'M5 7h14M5 12h14M5 17h9', edit: ['M4 20h4L19 9l-4-4L4 16z', 'M13 7l4 4'], us: ['M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7z', 'M3 20c0-4 2.500-6 6-6s6 2 6 6', 'M16 4.500a3.500 3.500 0 010 6.500M17.500 14.500c2.300.7 3.500 2.600 3.500 5.500'],
};
const usd = (v, cents = true) => (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-US', {minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0});
const short = (v) => usd(v, Math.abs(v % 1) > 0.004);
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } } };
const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Detroit'}).format(new Date());
const monthName = (m, o = {month: 'long', year: 'numeric'}) => new Date(m + '-01T12:00:00').toLocaleDateString('en-US', o);
const shift = (m, n) => { const [y, mo] = m.split('-').map(Number); const d = new Date(Date.UTC(y, mo - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const dayName = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', {weekday: 'long', month: 'short', day: 'numeric'});

let token = store.get('ob-token');
let S = null, month = today().slice(0, 7), tab = 'home', query = '', loading = false, seq = 0;
const app = document.getElementById('app'), sheet = document.getElementById('sheet'), toastEl = document.getElementById('toast');

async function api(action, data = {}, url = API) {
  let res;
  try {
    res = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json', apikey: KEY}, body: JSON.stringify({p: {action, token, ...data}})});
  } catch { throw new Error("Can't connect. Check your signal, then try again."); }
  if (!res.ok) throw new Error("The budget didn't load. Try again in a minute.");
  const out = await res.json();
  if (out.signin) { token = null; store.set('ob-token', null); S = null; closeSheet(); gate(); }
  if (out.error) throw new Error(out.error);
  return out;
}
let toastTimer;
const toast = (t) => { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 3200); };

async function load(quiet) {
  const n = ++seq; loading = !quiet; if (!quiet && S) draw();
  try { const d = await api('load', {month}); if (n !== seq) return; S = d; loading = false; draw(); }
  catch (e) {
    if (n !== seq || !token) return; loading = false;
    if (S) { if (S.month !== month) month = S.month; draw(); if (!quiet) toast(e.message); }
    else app.replaceChildren(h('div', {class: 'gate'}, h('div', {class: 'band'}, h('div', {class: 'wrap'}, h('h1', {}, 'Our Budget'), h('p', {}, e.message))), h('div', {class: 'install'}, h('button', {class: 'btn', type: 'button', on: {click: () => load()}}, 'Try again'))));
  }
}
async function change(action, data, said) {
  await api(action, data); closeSheet(); await load(true); toast(said);
}

/* ---------- Sign in ---------- */
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isPhone = /iPhone|iPad|Android/i.test(navigator.userAgent);
function gate(mode) {
  const invite = (location.hash.match(/^#join=([A-Za-z0-9-]{16,24})$/) || [])[1] || '';
  mode = mode || (invite ? (isPhone && !standalone() ? 'install' : 'join') : store.get('ob-name') ? 'login' : 'join');
  const band = (p) => h('div', {class: 'band'}, h('div', {class: 'wrap'}, h('h1', {}, 'Our Budget'), h('p', {}, p)));
  if (mode === 'install') {
    app.replaceChildren(h('div', {class: 'gate'}, band('Add it to your Home Screen first.'), h('div', {class: 'install'},
      h('ol', {}, h('li', {}, 'Open this page in Safari, then tap Share.'), h('li', {}, 'Tap Add to Home Screen, then Add.'), h('li', {}, 'Open Our Budget from its new icon and make your password.')),
      h('p', {class: 'soft'}, 'If the app asks for an invite code, yours is ', h('b', {}, invite), '.'),
      h('button', {class: 'btn line', type: 'button', on: {click: () => gate('join')}}, 'Use it in the browser instead'))));
    return;
  }
  const joining = mode === 'join';
  const err = h('p', {class: 'err', role: 'alert', hidden: true});
  const first = joining ? h('input', {id: 'code', value: invite, autocomplete: 'off', autocapitalize: 'characters', required: true})
    : h('input', {id: 'name', autocomplete: 'username', required: true, value: store.get('ob-name') || ''});
  const pw = h('input', {id: 'pw', type: 'password', required: true, autocomplete: joining ? 'new-password' : 'current-password', minlength: joining ? '8' : null});
  const go = h('button', {class: 'btn', type: 'submit'}, joining ? 'Create my login' : 'Sign in');
  const form = h('form', {on: {submit: async (e) => {
    e.preventDefault(); go.disabled = true; err.hidden = true;
    try {
      const out = await api(joining ? 'join' : 'login', joining ? {code: first.value, password: pw.value} : {name: first.value, password: pw.value});
      token = out.token; store.set('ob-token', token); store.set('ob-name', out.name);
      if (location.hash) history.replaceState(null, '', location.pathname);
      load();
    } catch (x) { err.textContent = x.message; err.hidden = false; go.disabled = false; }
  }}},
    h('label', {class: 'f'}, joining ? 'Invite code' : 'First name', first),
    h('label', {class: 'f'}, joining ? 'Make a password (8 or more characters)' : 'Password', pw), err, go,
    h('button', {class: 'btn line', type: 'button', on: {click: () => gate(joining ? 'login' : 'join')}}, joining ? 'I already have a password' : 'I have an invite code'));
  app.replaceChildren(h('div', {class: 'gate'}, band(joining ? 'One budget for the two of you.' : 'Welcome back.'), form));
}

/* ---------- Numbers ---------- */
function stats() {
  const m = S.month, t = today(), last = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
  const cur = t.slice(0, 7), day = m < cur ? last : m > cur ? 0 : +t.slice(8);
  const sum = (f) => S.txns.filter(f).reduce((a, x) => a + x.amount, 0);
  const budget = S.categories.reduce((a, c) => a + (c.amount || 0), 0), spent = S.categories.reduce((a, c) => a + c.spent, 0);
  return {last, day, now: m === cur, budget, spent, left: budget - spent, outside: sum((x) => x.bucket === 'outside'), income: -sum((x) => x.bucket === 'income')};
}
function statusOf(c, st) {
  if (c.spent > c.amount + 0.005) return 'over';
  return c.kind === 'everyday' && st.now && st.day >= 5 && c.spent > 0 && c.spent > c.amount * st.day / st.last * 1.1 ? 'pace' : 'ok';
}

/* ---------- Screens ---------- */
function draw() {
  if (!S) return;
  const y = scrollY, had = document.activeElement && document.activeElement.id === 'search';
  const page = {home, list, edit, us}[tab]();
  const tabs = [['home', 'Budget'], ['list', 'Spending'], ['edit', 'Categories'], ['us', 'Accounts']];
  app.replaceChildren(...page, h('nav', {'aria-label': 'Main'}, h('div', {}, tabs.map(([id, t]) =>
    h('button', {type: 'button', 'aria-current': tab === id ? 'page' : null, on: {click: () => { tab = id; draw(); scrollTo(0, 0); }}}, svg(ICON[id]), t)))));
  scrollTo(0, y);
  if (had) { const s = document.getElementById('search'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }
}
const monthBar = () => h('div', {class: 'months'},
  h('button', {type: 'button', 'aria-label': 'Previous month', on: {click: () => { month = shift(month, -1); load(); }}}, svg(ICON.back)),
  h('h1', {}, loading ? 'Loading' : monthName(S.month)),
  h('button', {type: 'button', 'aria-label': 'Next month', disabled: month >= today().slice(0, 7), on: {click: () => { month = shift(month, 1); load(); }}}, svg(ICON.next)));
const synced = () => S.synced_at ? 'Updated ' + new Date(S.synced_at).toLocaleString('en-US', {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : 'Waiting for the first update';

const IMPORT = API.replace('budget_api', 'budget_import'), IMPORT_FROM = '2026-12-01';
function parseCsv(text) {
  const out = []; let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x !== '')) out.push(row); row = []; }
    else cell += c; }
  row.push(cell); if (row.some((x) => x !== '')) out.push(row);
  return out;
}
function readCopilot(text) {
  const [head, ...lines] = parseCsv(text), cols = (head || []).map((x) => x.trim().toLowerCase()), at = (n) => cols.indexOf(n);
  if (at('date') < 0 || at('name') < 0 || at('amount') < 0 || at('type') < 0) throw new Error('That isn\'t a Copilot Money export. In Copilot, go to Settings, Account, Export your transactions.');
  const get = (l, n) => at(n) < 0 ? '' : (l[at(n)] || '').trim();
  const rows = lines.map((l) => {
    let d = get(l, 'date'); const us = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); d = us ? `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}` : d.slice(0, 10);
    const t = get(l, 'type').toLowerCase().replace(/[_-]/g, ' '), type = t === 'income' ? 'INCOME' : t.includes('transfer') ? 'INTERNAL_TRANSFER' : 'REGULAR';
    return {date: d, name: get(l, 'name').slice(0, 200) || 'Unnamed', amount: Number(get(l, 'amount').replace(/[$,\s]/g, '')), type, category: get(l, 'category').slice(0, 100), account: get(l, 'account').slice(0, 100), pending: get(l, 'status').toLowerCase() === 'pending', excluded: get(l, 'excluded').toLowerCase() === 'true'};
  });
  if (rows.some((x) => !/^20\d\d-\d\d-\d\d$/.test(x.date) || !Number.isFinite(x.amount))) throw new Error('Some lines in that file couldn\'t be read, so nothing was added.');
  // Money out must be positive. If this file is the other way round, turn it around.
  const inc = rows.filter((x) => x.type === 'INCOME'), reg = rows.filter((x) => x.type === 'REGULAR');
  const flip = reg.length && reg.filter((x) => x.amount < 0).length > reg.length / 2 && !inc.some((x) => x.amount < 0);
  return rows.filter((x) => x.date >= IMPORT_FROM).map((x) => ({...x, amount: flip ? -x.amount : x.amount}));
}
function pickFile() {
  const input = h('input', {type: 'file', accept: '.csv,text/csv,text/comma-separated-values,text/plain'});
  input.addEventListener('change', async () => {
    const f = input.files[0]; if (!f) return;
    try {
      const rows = readCopilot(await f.text()); if (!rows.length) throw new Error('That file has no purchases since December 1.');
      const ds = rows.map((x) => x.date).sort(), spent = rows.filter((x) => x.type === 'REGULAR' && !x.excluded).reduce((a, x) => a + x.amount, 0), accts = [...new Set(rows.map((x) => x.account).filter(Boolean))];
      const err = h('p', {class: 'err', role: 'alert', hidden: true}), go = h('button', {class: 'btn', type: 'button'}, `Add ${rows.length} transactions`);
      go.addEventListener('click', async () => { go.disabled = true; err.hidden = true; try { const o = await api('import', {rows}, IMPORT); closeSheet(); await load(true); toast(`${o.added} transactions added`); } catch (e) { err.textContent = e.message; err.hidden = false; go.disabled = false; } });
      openSheet('Add these to your budget?', `${dayName(ds[0])} to ${dayName(ds[ds.length - 1])}`, h('p', {}, `${usd(spent)} in purchases`), accts.length ? h('p', {}, 'From: ' + accts.join(', ')) : null, h('p', {class: 'soft'}, 'You\'ll both see these. Adding a newer file later replaces the same days, so nothing is counted twice.'), err, go);
    } catch (e) { openSheet('That file didn\'t work', '', h('p', {}, e.message), h('button', {class: 'btn', type: 'button', on: {click: () => { closeSheet(); pickFile(); }}}, 'Choose another file')); }
  });
  input.click();
}
function setupCard() {
  const mine = S.me === 'Emma', theirs = S.accounts.some((a) => a.owner === 'Emma');
  if (!mine) return theirs ? null : h('section', {class: 'setup'}, h('h2', {}, 'Waiting for Emma\'s Chime'), h('p', {}, 'On her phone, she opens this app and adds her purchases from her own Copilot Money.'));
  if (theirs && tab === 'home') return h('button', {class: 'btn line', type: 'button', on: {click: pickFile}}, 'Add my newer purchases');
  return h('section', {class: 'setup'}, h('h2', {}, theirs ? 'Add your newer purchases' : 'Add your Chime, Emma'),
    h('ol', {class: 'how'}, ['In your Copilot Money app, go to Settings, then Account.', 'Tap Export your transactions, then Save to Files.', 'Come back here, tap the button, and choose that file.'].map((t) => h('li', {}, t))),
    h('button', {class: 'btn gold', type: 'button', on: {click: pickFile}}, 'Choose my Copilot file'));
}
function envelope(c, st) {
  const s = statusOf(c, st), left = c.amount - c.spent, pct = c.amount > 0 ? Math.max(0, Math.min(1, left / c.amount)) : 0;
  const fill = h('span', {class: 'fill'}); fill.style.position = 'absolute'; fill.style.height = (s === 'over' ? 100 : pct * 100) + '%';
  return h('button', {type: 'button', class: 'env ' + s, on: {click: () => categorySheet(c)}}, fill, svg('M0 0H100L50 28Z', 'flap', '0 0 100 30'),
    h('span', {class: 'nm'}, c.name), h('span', {class: 'amt num'}, short(Math.abs(left))),
    h('span', {class: 'of'}, s === 'over' ? 'over ' : 'left of ', short(c.amount), s === 'pace' ? [document.createElement('br'), h('em', {}, 'Going fast')] : null));
}
function home() {
  const st = stats(), over = st.left < 0;
  const bar = h('i'); bar.style.width = Math.max(0, Math.min(100, st.budget ? st.spent / st.budget * 100 : 0)) + '%';
  const mark = h('b', {hidden: !st.now}); mark.style.left = `calc(${st.day / st.last * 100}% - 2px)`;
  const group = (kind, title) => { const c = S.categories.filter((x) => x.kind === kind); return c.length ? h('section', {}, h('div', {class: 'head'}, h('h2', {}, title)), h('div', {class: 'envs'}, c.map((x) => envelope(x, st)))) : null; };
  return [h('header', {class: 'band'}, h('div', {class: 'wrap'}, monthBar(),
      h('div', {class: 'left num'}, usd(Math.abs(st.left), false)), h('p', {class: 'leftsay'}, over ? 'over your budget' : st.now ? `left to spend, with ${st.last - st.day} days to go` : 'left at the end of the month'),
      h('div', {class: 'track'}, bar, mark), h('div', {class: 'trackline'}, h('span', {}, `${short(st.spent)} spent of ${short(st.budget)}`), st.now ? h('span', {}, `Day ${st.day} of ${st.last}`) : null))),
    h('main', {}, setupCard(), group('everyday', 'Day to day'), group('fixed', 'Bills'),
      h('section', {class: 'pair'}, h('div', {}, h('span', {class: 'num'}, short(st.outside)), h('p', {class: 'soft'}, 'spent outside the budget')), h('div', {}, h('span', {class: 'num'}, short(st.income)), h('p', {class: 'soft'}, `income of about ${short(S.take_home)}`))),
      h('p', {class: 'soft'}, synced() + '. For tracking only, not financial advice.'))];
}
function txRow(x) {
  return h('button', {type: 'button', class: 'row', on: {click: () => moveSheet(x)}}, h('span', {class: 'grow'}, h('span', {class: 't'}, x.name),
    h('span', {class: 'chip' + (x.picked ? ' picked' : '')}, x.label), x.pending ? h('span', {class: 'soft'}, ' Pending') : null),
    h('span', {class: 'num' + (x.amount < 0 ? ' in' : '')}, x.amount < 0 ? '+' + usd(-x.amount) : usd(x.amount)));
}
function days(txns) { const out = []; let d = ''; for (const x of txns) { if (x.date !== d) { d = x.date; out.push(h('h3', {class: 'day'}, dayName(d))); } out.push(txRow(x)); } return out; }
function simpleHead(title) { return h('header', {class: 'band'}, h('div', {class: 'wrap'}, title)); }
function list() {
  const box = h('div');
  const fill = () => { const q = query.trim().toLowerCase(), r = S.txns.filter((x) => !q || (x.name + ' ' + x.label).toLowerCase().includes(q));
    box.replaceChildren(...(r.length ? days(r) : [h('p', {class: 'soft'}, q ? 'Nothing matches that search.' : `No spending yet in ${monthName(S.month, {month: 'long'})}. Purchases show up here after the next update.`)])); };
  fill();
  return [simpleHead(monthBar()), h('main', {}, h('section', {}, h('div', {class: 'head'}, h('h2', {}, 'Spending')), h('p', {class: 'soft'}, 'Tap anything to change its category.'), h('br'),
    h('input', {id: 'search', class: 'search', type: 'search', placeholder: 'Search by name or category', 'aria-label': 'Search spending', value: query, on: {input: (e) => { query = e.target.value; fill(); }}}), box))];
}
function edit() {
  const total = S.categories.reduce((a, c) => a + c.amount, 0);
  return [simpleHead(h('div', {class: 'months'}, h('h1', {}, 'Categories'), h('span', {class: 'num'}, short(total) + ' a month'))), h('main', {}, h('section', {},
    h('p', {class: 'soft'}, 'Tap a category to rename it or change its budget.'), h('br'),
    h('div', {class: 'rows'}, S.categories.map((c) => h('button', {type: 'button', class: 'row', on: {click: () => editSheet(c)}}, h('span', {class: 'grow'}, h('span', {class: 't'}, c.name), h('span', {class: 'soft'}, c.kind === 'fixed' ? 'Bill' : 'Day to day')), h('span', {class: 'num'}, short(c.amount))))),
    h('br'), h('button', {class: 'btn', type: 'button', on: {click: () => editSheet(null)}}, 'Add a category')))];
}
function us() {
  const kind = {CREDIT: 'Credit card', DEPOSITORY: 'Checking or savings', LOAN: 'Loan', INVESTMENT: 'Investment', IMPORTED: 'Added from a Copilot file'};
  return [simpleHead(h('div', {class: 'months'}, h('h1', {}, 'Accounts'), h('span', {class: 'soft'}))), h('main', {}, setupCard(),
    h('section', {}, h('div', {class: 'head'}, h('h2', {}, 'Linked now')), S.accounts.length ? h('div', {class: 'rows'}, S.accounts.map((a) => h('div', {class: 'row'}, h('span', {class: 'grow'}, h('span', {class: 't'}, /^[*\s]+$/.test(a.name) ? 'Checking' : a.name), h('span', {class: 'soft'}, [a.institution, kind[a.type] || 'Account'].filter(Boolean).join(', '))), a.owner ? h('span', {class: 'chip'}, a.owner) : null)))
      : h('p', {class: 'soft'}, 'Accounts show up here after the next update.')),
    h('section', {}, h('div', {class: 'head'}, h('h2', {}, 'Signed in')), h('p', {}, S.people.map((p) => `${p.name}${p.name === S.me ? ' (you)' : p.joined ? '' : ' hasn\'t joined yet'}`).join(', ')), h('p', {class: 'soft'}, synced()), h('br'),
      h('button', {class: 'btn line', type: 'button', on: {click: async () => { try { await api('logout'); } catch { /* signed out here either way */ } token = null; store.set('ob-token', null); S = null; gate('login'); }}}, 'Sign out')))];
}

/* ---------- Bottom sheets ---------- */
let lastFocus;
function openSheet(title, sub, ...kids) {
  if (sheet.hidden) lastFocus = document.activeElement;
  const p = h('div', {class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1'}, h('div', {class: 'phead'}, h('div', {}, h('h2', {}, title), sub ? h('p', {class: 'soft'}, sub) : null), h('button', {type: 'button', 'aria-label': 'Close', on: {click: closeSheet}}, svg(ICON.x))), ...kids);
  sheet.replaceChildren(p); sheet.hidden = false; document.body.style.overflow = 'hidden'; p.focus({preventScroll: true});
}
function closeSheet() { if (sheet.hidden) return; sheet.hidden = true; sheet.replaceChildren(); document.body.style.overflow = ''; if (lastFocus && lastFocus.isConnected) lastFocus.focus({preventScroll: true}); }
sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

function moveSheet(x) {
  let choice = x.picked ? (x.bucket === 'budget' ? x.cat : x.bucket) : 'auto';
  const always = h('input', {type: 'checkbox', checked: x.picked === 'always'}), err = h('p', {class: 'err', role: 'alert', hidden: true});
  const save = h('button', {class: 'btn', type: 'button'}, 'Save category');
  const opts = h('div', {class: 'opts'}), all = [['auto', `Automatic (${x.auto_label})`], ...S.categories.map((c) => [c.id, c.name]), ['outside', 'Outside the budget'], ['skip', 'Don\'t count it']];
  const paint = () => { for (const b of opts.children) b.setAttribute('aria-pressed', String(b.dataset.id === choice)); };
  for (const [id, t] of all) { const b = h('button', {type: 'button', on: {click: () => { choice = id; paint(); }}}, t); b.dataset.id = id; opts.append(b); }
  paint();
  save.addEventListener('click', async () => { save.disabled = true; err.hidden = true;
    try { await change('pick', {key: x.key, name_key: x.name_key, choice, always: always.checked}, 'Category saved'); } catch (e) { err.textContent = e.message; err.hidden = false; save.disabled = false; } });
  openSheet(x.name, `${usd(Math.abs(x.amount))} ${x.amount < 0 ? 'in' : 'spent'}, ${dayName(x.date)}`, opts, h('label', {class: 'switch'}, always, h('span', {}, 'Do this for everything with this name')), err, save);
}
function categorySheet(c) {
  const r = S.txns.filter((x) => x.cat === c.id);
  openSheet(c.name, `${short(c.spent)} spent of ${short(c.amount)}`, h('div', {}, r.length ? days(r) : h('p', {class: 'soft'}, 'Nothing spent here this month.')), h('button', {class: 'btn line', type: 'button', on: {click: () => editSheet(c)}}, 'Edit this category'));
}
function editSheet(c) {
  const name = h('input', {id: 'cn', maxlength: '40', value: c ? c.name : '', autocomplete: 'off', required: true}), amt = h('input', {id: 'ca', inputmode: 'decimal', value: c ? String(c.amount) : '', autocomplete: 'off', required: true});
  let kind = c ? c.kind : 'everyday'; const err = h('p', {class: 'err', role: 'alert', hidden: true});
  const kinds = h('div', {class: 'opts', role: 'group', 'aria-label': 'Type'}, [['everyday', 'Day to day'], ['fixed', 'Bill']].map(([id, t]) => { const b = h('button', {type: 'button', 'aria-pressed': String(id === kind), on: {click: () => { kind = id; for (const z of kinds.children) z.setAttribute('aria-pressed', String(z.dataset.id === id)); }}}, t); b.dataset.id = id; return b; }));
  const save = h('button', {class: 'btn', type: 'submit'}, c ? 'Save changes' : 'Add category'); let sure = false;
  const fail = (e) => { err.textContent = e.message; err.hidden = false; save.disabled = false; };
  const form = h('form', {on: {submit: async (e) => { e.preventDefault(); save.disabled = true; err.hidden = true;
    try { await change('cat_save', {id: c ? c.id : undefined, name: name.value, amount: amt.value.replace(/[$,\s]/g, ''), kind}, c ? 'Changes saved' : 'Category added'); } catch (x) { fail(x); } }}},
    h('label', {class: 'f'}, 'Name', name), h('label', {class: 'f'}, 'Monthly budget ($)', amt), kinds, err, save,
    c ? h('button', {class: 'btn bad', type: 'button', on: {click: async (e) => { const b = e.currentTarget; if (!sure) { sure = true; b.textContent = 'Tap again to delete it'; return; } b.disabled = true; try { await change('cat_delete', {id: c.id}, 'Category deleted'); } catch (x) { b.disabled = false; fail(x); } }}}, 'Delete category') : null);
  form.style.display = 'grid'; form.style.gap = '16px';
  openSheet(c ? 'Edit category' : 'Add a category', c ? 'Changes apply to every month.' : 'Then move spending into it from the Spending tab.', form);
}

addEventListener('visibilitychange', () => { if (!document.hidden && token && S && sheet.hidden) { load(true); } });
setInterval(() => { if (!document.hidden && token && S && sheet.hidden && !(document.activeElement && document.activeElement.id === 'search')) load(true); }, 60000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (token) load(); else gate();
})();
