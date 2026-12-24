(() => {
/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const R = n => '₹' + n.toLocaleString('en-IN');
const icon = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  back: '<path d="M15 5l-7 7 7 7"/>', menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>', cam: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  tick: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.5"/>', ring: '<circle cx="12" cy="12" r="9"/>',
  find: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>', next: '<path d="M9 5l7 7-7 7"/>', pulse: '<circle cx="12" cy="12" r="9"/><path d="M6 12h3l2-4 3 8 2-4h2"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 16-5 16 0"/>', horn: '<path d="M4 10l11-5v13L4 14zM7 15l1 5h3l-1-4"/>', swap: '<path d="M5 8h14l-3-3M19 16H5l3 3"/>', tt: '<path d="M2 13l4 4 8-9M11 16l1 1 9-10"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', box: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 12h6"/>', warn: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>', shut: '<path d="M6 6l12 12M18 6L6 18"/>', on: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5" fill="currentColor"/>',
  no: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>', gap: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>'
};

/* ---------- state, kept across screens and page reloads ---------- */
const KEY = 'short-payment-v11';
const fresh = () => ({ ...seed(), scr: 'home', root: 'home', f: 'all', q: '', op: null, extra: [], id: null, sheet: 'new', wn: 0, arg: null, nav: 0, mail: null, queue: [{ id: 'pay', type: 'hello' }], push: null, notes: [], tab: 'inv', cid: null, pf: null });
let S = fresh(), timer, stepper;
try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && old.inv) S = old; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const get = id => S.inv.find(x => x.id === id), cur = () => get(S.id);

/* ---------- money: every figure is derived from the cuts, never typed in ---------- */
const total = (x, ...st) => x.cuts.filter(c => st.includes(c.status)).reduce((s, c) => s + c.a, 0);
const outstanding = x => x.amt - x.got - total(x, 'accepted', 'adjusted');
const recovered = x => total(x, 'recovered');
const gotBack = x => total(x, 'recovered', 'adjusted');
/* A challenge is the set of cuts he questioned (ch). Each cut has its own status, so a case can be part agreed, part open. */
const asked = x => x.cuts.filter(c => c.ch).reduce((s, c) => s + c.a, 0);
const chTotal = (x, ...st) => x.cuts.filter(c => c.ch && st.includes(c.status)).reduce((s, c) => s + c.a, 0);
const balances = x => !x.got || x.got - recovered(x) + x.cuts.reduce((s, c) => s + c.a, 0) === x.amt;
const expected = x => x.amt - (x.expTax || 0);
const state = x => x.flag || (!x.got ? 'due' : x.cuts.some(c => c.status === 'open') ? 'open'
  : x.cuts.some(c => ['disputed', 'asked'].includes(c.status)) ? 'wait'
  : x.cuts.some(c => c.status === 'agreed') ? 'pending' : x.cuts.some(c => c.status === 'unresolved') ? 'unresolved' : 'done');
/* Status uses the words merchants already see on invoices. `line` says in one sentence what is happening. */
const matched = x => !x.hidden;
const status = x => !matched(x) ? 'match' : { due: 'due', done: 'paid' }[state(x)] || 'part';
const TAG = { match: ['', 'To match'], due: ['', 'Unpaid'], part: ['amb', 'Partially paid'], paid: ['ok', 'Paid'] };
const tag = x => { const [c, t] = TAG[status(x)]; return `<span class="tag ${c}">${t}</span>`; };
const needsYou = x => !matched(x) ? S.payment.st === 'new' : ['open', 'info', 'noreply', 'stuck', 'confirm'].includes(state(x));
const line = x => {
  if (!matched(x)) return S.payment.st === 'wait' ? 'Paid today. Waiting for the payment advice' : `Part of today’s ${R(S.payment.got)} payment`;
  const d = total(x, 'disputed'), open = total(x, 'open'), cut = x.cuts.filter(c => c.k !== 'tax' && c.status === 'accepted').reduce((s, c) => s + c.a, 0);
  return {
    open: x.replied ? `They replied. ${R(open)} needs your decision` : `Check why ${R(open)} was cut`,
    info: `They asked for a document about ${R(d)}`, noreply: `No reply about ${R(d)}. Send a follow-up`, stuck: `Not agreed. Call them about ${R(d + total(x, 'unresolved'))}`, confirm: `Check their adjustment of ${R(total(x, 'agreed'))}`,
    wait: d ? `You challenged ${R(d)}. Waiting for their reply` : 'You asked for proof. Waiting for their reply',
    pending: `They agreed to ${R(total(x, 'agreed'))}. Not settled yet`, unresolved: `${R(outstanding(x))} is still unpaid`,
    due: `Due ${x.due}. Expect ${R(expected(x))} after tax`,
    done: gotBack(x) ? `You got back ${R(gotBack(x))} by challenging it` : cut ? `You accepted a cut of ${R(cut)}` : `Paid in full, after ${R(total(x, 'accepted'))} tax`
  }[state(x)];
};

/* ---------- guidance: a short intro on first open, plus short explanations of terms ---------- */
const fresh_ = () => S.notes.filter(n => !n.read).length;
/* Terms a new user may not know */
const TERM = {
  cut: ['Cut by customers', 'Money a customer kept back from an invoice. Some cuts are fair, such as tax or an agreed late penalty. Others may be wrong.'],
  tds: ['Tax they deduct (TDS)', 'Large buyers must deduct 0.1% tax on goods once they have bought over ₹50 lakh from you in the year. It is not lost: it should become your tax credit.'],
  penalty: ['Late penalty', 'The order you shared allows 1% for each day late. We check the dates on the order and the delivery receipt.'],
  advice: ['Payment advice', 'A list the customer sends with a payment. It shows which invoices they paid, what they cut and why. It usually comes by email as a PDF.']
};
const q = k => `<button class="q" data-a="sheet" data-v="term:${k}" aria-label="What is ${TERM[k][0]}?">${icon(I.info, 17)}</button>`;
/* The one thing to continue, shown at the top of Invoices */
function todo() {
  const P = S.payment, m = S.mail, x41 = get('INV-2041'), un = S.inv.find(x => x.unread && needsYou(x));
  if (m) return ['Continue where you left off', `Your message to ${(m.kind === 'advice' ? P : get(m.id)).c} is saved but not sent.`, 'Review and send', 'resume', ''];
  if (un) return [`New reply from ${un.c}`, `${line(un)}.`, 'Open', 'open', un.id];
  if (P.st === 'new') return ['Short payment', `Mega Foods paid ${R(24000)} less than expected today, across 3 invoices.`, 'Find out why', 'pay', ''];
  if (P.st === 'split' && state(x41) === 'open') return ['Continue where you left off', `${R(total(x41, 'open'))} on INV-2041 still needs your decision.`, 'Decide now', x41.replied ? 'open' : 'check', x41.id];
}

/* ---------- shared pieces ---------- */
const clock = () => `<div class="clock" aria-hidden="true"><span>19:57</span><svg width="58" height="16" viewBox="0 0 58 16" fill="currentColor"><path d="M0 11h3v4H0zM5 8h3v7H5zM10 5h3v10h-3zM15 2h3v13h-3z"/><rect x="28" y="2" width="26" height="12" rx="4"/></svg></div>`;
const bar = t => clock() + `<div class="bar"><button data-a="back" aria-label="Back">${icon(I.back, 24)}</button><h2 tabindex="-1">${t}</h2></div>`;
const top = t => clock() + `<div class="bar top"><button data-a="menu" aria-label="Open menu">${icon(I.menu, 24)}</button><h2 tabindex="-1">${t}</h2><button class="bell" data-a="sheet" data-v="notes" aria-label="Notifications, ${fresh_()} new">${icon(I.horn)}${fresh_() ? `<i>${fresh_()}</i>` : ''}</button><span class="ics" aria-hidden="true">${icon(I.pulse)}${icon(I.user)}</span><div class="find" aria-hidden="true">${icon(I.find, 18)}Search payment products, settings</div></div><div class="rib"><span>CONCEPT, SAMPLE DATA</span></div>`;
const row = (x, one) => `<button class="row" data-a="${matched(x) ? 'open' : 'pay'}" data-v="${x.id}"><span><b>${one ? x.id : x.c}${x.unread ? ' <i class="new">New</i>' : ''}</b><span class="m">${one ? (x.due ? 'Not due yet' : `Payment on ${x.on}`) : x.id}</span></span><span class="e"><b class="n">${R(x.amt)}</b>${tag(x)}</span><span class="ln ${needsYou(x) ? 'do' : ''}">${line(x)}${needsYou(x) ? icon(I.next, 16) : ''}</span></button>`;
const kv = (k, v, c = '') => `<div class="kv ${c}"><span>${k}</span><span class="n">${v}</span></div>`;
const foot = (...b) => `<div class="foot">${b.join('')}</div>`;
const go = (t, a, v = '') => `<button class="go" data-a="${a}" data-v="${v}">${t}</button>`;
const alt = (t, a, v = '') => `<button class="alt" data-a="${a}" data-v="${v}">${t}</button>`;
const STAT = { open: ['red', 'To decide'], accepted: ['ok', 'Accepted'], disputed: ['', 'Challenged'], asked: ['', 'Asked for proof'], agreed: ['amb', 'Agreed, not settled'], recovered: ['ok', 'Received'], adjusted: ['ok', 'Adjusted'], unresolved: ['red', 'Unresolved'] };
const strength = c => { const [k, t] = { dispute: ['ok', 'Evidence is on your side'], ask: ['amb', 'Not enough evidence'], accept: ['', 'Evidence supports the cut'] }[c.rec]; return `<span class="tag ${k}">${t}</span>`; };

const amounts = x => {
  const rec = recovered(x), line = (n, st) => total(x, st) ? kv(n, R(total(x, st)), 'sub') : '';
  return `<div class="card">${kv('Invoice', R(x.amt))}${kv('Received', R(x.got))}${rec ? kv('Got back by challenging', R(rec), 'sub') : ''}
  ${x.cuts.length ? kv('Cut by customer', R(x.amt - x.got)) : ''}${line('To decide', 'open')}${line('Accepted by you', 'accepted')}${line('Challenged', 'disputed')}${line('Waiting for proof', 'asked')}${line('Agreed, not settled yet', 'agreed')}${line('Adjusted on a later invoice', 'adjusted')}${line('Unresolved', 'unresolved')}
  ${kv('Still outstanding', R(outstanding(x)), 't')}</div>`;
};

const CHOICE = { accept: 'Accept', dispute: 'Challenge', ask: 'Ask' };
/* Shown only when he goes against the evidence: choice + recommendation */
const RISK = {
  acceptdispute: 'The evidence is on your side, so you may be giving up money you are owed.', acceptask: 'There is no proof for this cut yet. Asking first is safer.',
  disputeaccept: 'The evidence supports this cut, so they are likely to refuse.', disputeask: 'The evidence is not clear yet. Asking first is safer.',
  askaccept: 'The evidence already supports this cut. Asking may only delay closing it.', askdispute: 'You already have good evidence. A challenge is more direct.'
};

/* Total invoiced = received + not due yet + cut by customers. Used for all invoices and for one customer. */
function moneyIn(all, one) {
  const sum = f => all.reduce((s, x) => s + f(x), 0), billed = sum(x => x.amt), got = sum(x => x.got), due = sum(x => x.got ? 0 : x.amt), cut = billed - got - due, rec = sum(gotBack), pc = n => (n / billed * 100).toFixed(1) + '%';
  return `<div class="card ov"><span class="lbl">Total invoiced</span><div class="amt">${R(billed)}</div>      <div class="split" aria-hidden="true"><i style="width:${pc(got)};background:#0b8a53"></i><i style="width:${pc(due)};background:#c5ccd6"></i><i style="flex:1;background:#d9822b"></i></div>
      ${[['#0b8a53', 'Received', got], ['#c5ccd6', 'Not due yet', due], ['#d9822b', one ? 'Cut by this customer' : 'Cut by customers', cut]].filter(v => !one || v[2]).map(([c, t, n]) => `<div class="kv"><span><i class="dot" style="background:${c}"></i>${t}${t[0] === 'C' ? q('cut') : ''}</span><span class="n">${R(n)}</span></div>`).join('')}
      ${rec ? `<p class="over ok" style="margin-top:8px">You got back ${R(rec)} by challenging cuts.</p>` : ''}</div>`;
}
/* One line per customer: the same invoices, grouped by who owes the money */
const byCustomer = () => [...new Set(S.inv.map(x => x.c))].map(c => ({ c, xs: S.inv.filter(x => x.c === c) })).map(g => ({ ...g, need: g.xs.filter(needsYou), wait: g.xs.filter(x => ['wait', 'pending'].includes(state(x)) && matched(x)) }));
const custLine = g => g.need.length ? (g.need.some(x => !matched(x)) ? `${R(24000)} less than expected today` : line(g.need[0])) : g.wait.length ? line(g.wait[0]) : S.payment.st === 'wait' && g.xs.some(x => !matched(x)) ? 'Waiting for the payment advice' : 'Nothing for you to do';
const customers = () => byCustomer().sort((a, b) => !!b.need.length - !!a.need.length).map(g => `<button class="row" data-a="cust" data-v="${g.c}"><span><b>${g.c}${g.xs.some(x => x.unread) ? ' <i class="new">New</i>' : ''}</b><span class="m">${g.xs.length} invoice${g.xs.length > 1 ? 's' : ''}</span></span><span class="e"><b class="n">${R(g.xs.reduce((s, x) => s + x.amt, 0))}</b></span><span class="ln ${g.need.length ? 'do' : ''}">${custLine(g)}${g.need.length ? icon(I.next, 16) : ''}</span></button>`).join('');

/* ---------- screens ---------- */
const V = {
  home() {
    const T = todo();
    return top('Invoices') + `<main class="under">${T ? `<button class="promo" data-a="${T[3]}" data-v="${T[4]}"><b>${T[0]}</b><span>${T[1]} <u>${T[2]}</u></span></button>` : ''}<h3 class="ovh ${T ? '' : 'first'}"><span>Overview <span class="m">Latest ${S.inv.length} invoices</span></span><button class="link" data-a="tour">How it works</button></h3>
    ${moneyIn(S.inv)}
    <div class="tabs" role="tablist">${[['inv', 'Invoices'], ['cust', 'Customers']].map(([k, n]) => `<button role="tab" data-a="tab" data-v="${k}" aria-selected="${S.tab === k}">${n}</button>`).join('')}</div>
    ${S.tab === 'cust' ? `<div class="card tbl"><div class="th" style="margin-top:0"><span>Customer</span><span>Total invoiced</span></div>${customers()}</div></main>` : `<div class="card tbl"><label class="srch">${icon(I.find, 18)}<input id="q" value="${esc(S.q)}" placeholder="Search customer or invoice" aria-label="Search invoices" autocomplete="off"></label>
      <div class="chips" role="group" aria-label="Filter by status">${[['all', 'All'], ['due', 'Unpaid'], ['part', 'Partially paid'], ['paid', 'Paid']].map(([k, t]) => `<button data-a="chip" data-v="${k}" aria-pressed="${S.f === k}">${t}</button>`).join('')}</div>
      <div class="th"><span>Customer</span><span>Invoice amount</span></div><div id="rows">${rows()}</div></div></main>`}`;
  },

  cust() {
    const g = byCustomer().find(x => x.c === S.cid), pat = g.xs.find(x => x.pattern);
    return bar(g.c) + `<main>${moneyIn(g.xs, 1)}${pat ? `<p class="over amb" style="margin-top:12px">${pat.pattern}</p>` : ''}
    <h3>${g.xs.length} invoice${g.xs.length > 1 ? 's' : ''}</h3><div class="card tbl" style="margin-top:0"><div class="th" style="margin-top:0"><span>Invoice</span><span>Amount</span></div>${[...g.xs].sort((a, b) => needsYou(b) - needsYou(a)).map(x => row(x, 1)).join('')}</div></main>`;
  },

  tx() {
    const p = payments(), P = S.payment;
    return top('Transactions') + `<main class="under"><h3 class="first">Overview <span class="m">December</span></h3><div class="card"><span class="lbl">Collected Amount</span><div class="amt">${R(p.reduce((s, q) => s + q.a, 0))}</div><p class="m">from ${p.length} captured payments</p></div>
    <div class="tiles" aria-hidden="true">${[['Refunds', '₹0', '0 processed'], ['Disputes', '₹0', '0 open'], ['Failed', '0', 'payments']].map(t => `<div class="tile"><b>${t[0]}</b><span class="lbl">${t[1]}</span><span class="m">${t[2]}</span></div>`).join('')}</div>
    <div class="tabs"><span class="on">Payments</span><span class="dis">Orders</span></div>
    <div class="card tbl"><div class="th" style="margin-top:0">${'<span>Customer</span><span>Amount</span>'}</div>${p.map(q => { const short = q.id === 'pay' && P.st === 'new'; return `<button class="row" data-a="${q.id === 'pay' ? 'pay' : 'open'}" data-v="${q.id}"><span><b>${q.c}</b><span class="m">${q.d} · ${q.t}</span></span><span class="e"><b class="n">${R(q.a)}</b><span class="tag ok">Captured</span></span>${short ? `<span class="ln do">${R(24000)} less than expected. Find out why${icon(I.next, 16)}</span>` : ''}</button>`; }).join('')}</div></main>`;
  },

  settle() {
    const g = {}; payments().forEach(p => (g[p.s] ??= []).push(p)); const sum = k => (g[k] || []).reduce((s, p) => s + p.a, 0), done = ['23 Dec', '21 Dec', '15 Dec', '14 Dec', '4 Dec'], keys = Object.keys(g), up = keys.filter(k => !done.includes(k));
    return top('Settlements') + `<main class="under"><h3 class="first">Settlement Overview</h3><div class="card">${[['tt', 'Previous settlement', '21 Dec'], ['tick', 'Today’s settlement', '23 Dec'], ['cal', 'Next settlement', '28 Dec']].map(([i, t, k]) => `<div class="set">${icon(I[i], 24)}<span><b>${t}</b><span class="m">${k}</span></span><span class="n">${R(sum(k))}</span></div>`).join('')}<div class="kv t"><span>Available balance</span><span class="n">${R(up.reduce((s, k) => s + sum(k), 0))}</span></div></div>
    <div class="tabs"><span class="on">Settlements</span></div><div class="card tbl"><div class="th" style="margin-top:0"><span>Date</span><span>Net settlement</span></div>${keys.map(k => `<button class="row" data-a="grp" data-v="${k}" aria-expanded="${S.op === k}"><span><b>${k}</b><span class="m">${g[k].length} payment${g[k].length > 1 ? 's' : ''}</span></span><span class="e"><b class="n">${R(sum(k))}</b><span class="tag ${up.includes(k) ? '' : 'ok'}">${up.includes(k) ? 'Upcoming' : 'Processed'}</span></span>${S.op === k ? g[k].map(p => `<span class="ln">${p.c}, ${p.t}: ${R(p.a)}</span>`).join('') : ''}</button>`).join('')}</div><p class="m" style="margin-top:10px">Fees are not shown in this sample.</p></main>`;
  },

  pay() {
    const P = S.payment, xs = P.lines.map(get), split = P.st === 'split', billed = xs.reduce((s, x) => s + x.amt, 0);
    const exp = x => x.amt - x.cuts.filter(c => c.rec === 'accept').reduce((s, c) => s + c.a, 0), want = xs.reduce((s, x) => s + exp(x), 0);
    const all = xs.flatMap(x => x.cuts), tax = all.filter(c => c.k === 'tax').reduce((s, c) => s + c.a, 0), late = all.filter(c => c.k === 'late').reduce((s, c) => s + c.a, 0);
    const head = `<span class="lbl">Received today from Mega Foods</span><div class="amt">${R(P.got)}</div><p class="m">One bank transfer, ref MEGA-88214</p>`;
    const sums = `<h3>How much should they have paid?</h3><div class="card" style="margin-top:0">${kv('3 invoices', R(billed))}${kv('Tax they deduct (TDS)' + q('tds'), '− ' + R(tax))}${kv('Penalty, 3 days late' + q('penalty'), '− ' + R(late))}${kv('Expected', R(want), 't')}${kv('Received', R(P.got))}${kv('Missing', `<span style="color:var(--red)">${R(want - P.got)}</span>`, 't')}</div>`;
    if (!split) return bar('Mega Foods payment') + `<main>${head}${sums}
      <h3>Likely invoices</h3><div class="card list" style="margin-top:0">${xs.map(x => `<div class="row"><span><b>${x.id}</b><span class="m">Billed ${R(x.amt)}</span></span><span class="e"><span class="m">Expected</span><b class="n">${R(exp(x))}</b></span></div>`).join('')}</div>
      <p class="m" style="margin-top:12px">${P.st === 'wait' ? 'You asked Mega Foods for the payment advice. We will tell you when it arrives.' : `We cannot tell which invoice was cut without the payment advice.${q('advice')}`}</p></main>`
      + foot(go('Share payment advice', 'sheet', 'pick'), P.st === 'new' ? alt('I don’t have it', 'draft', 'advice') : '');
    return bar('Mega Foods payment') + `<main>${head}<h3>2 invoices are fine. 1 was paid short.</h3>
      <div class="card list" style="margin-top:0">${xs.map(x => { const gap = exp(x) - x.got + recovered(x); return `<button class="row" data-a="open" data-v="${x.id}"><span><b>${x.id}</b><span class="m">Billed ${R(x.amt)}<br>Expected ${R(exp(x))}</span></span><span class="e"><b class="n">${R(x.got)}</b><span class="tag ${gap ? 'red' : 'ok'}">${gap ? `${R(gap)} less` : 'Correct'}</span></span></button>`; }).join('')}</div>
      <p class="m" style="margin-top:12px">Only tax was cut on the other two, so we marked them as paid.</p></main>` + foot(go(status(get('INV-2041')) === 'part' && state(get('INV-2041')) === 'open' && !get('INV-2041').replied ? 'See what was cut on INV-2041' : 'Open INV-2041', get('INV-2041').replied || state(get('INV-2041')) !== 'open' ? 'open' : 'check', 'INV-2041'));
  },

  read() {
    const n = S.n || 0, l = ['Reading the payment advice', 'Splitting the payment across invoices', 'Finding the order and receipt you shared', 'Comparing each cut with the evidence'];
    return bar('Checking') + `<main role="status">${l.map((t, i) => `<div class="step ${i < n ? 'on' : ''}"><span style="color:${i < n ? 'var(--ok)' : 'inherit'}">${icon(i < n ? I.tick : I.ring)}</span>${t}</div>`).join('')}<p class="m" style="margin-top:16px">You can leave this screen. The check carries on.</p></main>`;
  },

  check() {
    const x = cur(), ds = x.cuts.filter(c => c.status === 'open'), pick = c => c.dec || c.rec;
    const sum = k => ds.filter(c => pick(c) === k).reduce((s, c) => s + c.a, 0), D = sum('dispute'), Q = sum('ask'), all = ds.reduce((s, c) => s + c.a, 0), order = { dispute: 0, ask: 1, accept: 2 };
    const title = ds.some(c => c.rec === 'dispute') ? `${R(ds.filter(c => c.rec === 'dispute').reduce((s, c) => s + c.a, 0))} looks wrong` : ds.some(c => c.rec === 'ask') ? `${R(ds.filter(c => c.rec === 'ask').reduce((s, c) => s + c.a, 0))} needs proof` : 'The evidence supports this cut';
    return bar(`${x.c}, ${x.id}`) + `<main><div class="amt">${title}</div><p class="m" style="margin-top:4px">${ds.length > 1 ? `${ds.map(c => R(c.a)).join(' + ')} = ${R(all)}, the full gap.` : 'Only this part is still undecided.'}</p>
    ${x.pattern && !x.replied ? `<p class="over amb" style="margin-top:12px">${x.pattern}</p>` : ''}
    ${[...ds].sort((a, b) => order[a.rec] - order[b.rec]).map((c, i) => `<div class="card cut"><div class="top"><span>${c.t}</span><span class="n">${R(c.a)}</span></div><p>${c.why}</p>
      <div class="proof">${strength(c)}${c.evidence.slice(0, c.rec === 'accept' ? 1 : 2).map(e => `<p class="pv"><span style="color:${{ ok: 'var(--ok)', no: 'var(--red)', gap: 'var(--amb)' }[e[0]]}">${icon({ ok: I.tick, no: I.no, gap: I.gap }[e[0]], 18)}</span>${e[1]}</p>`).join('')}
        <button class="evb" data-a="sheet" data-v="evidence:${c.k}">${icon(I.file, 20)}<span>See evidence</span>${icon(I.next, 18)}</button></div>
      <p class="ask"><b id="q-${c.k}">Your decision</b><span>Recommended: ${CHOICE[c.rec]}</span></p>
      <div class="pick" role="radiogroup" aria-labelledby="q-${c.k}">${Object.entries(CHOICE).map(([k, n]) => `<button role="radio" data-a="dec" data-v="${c.k}:${k}" aria-checked="${pick(c) === k}" tabindex="${pick(c) === k ? 0 : -1}">${icon(pick(c) === k ? I.on : I.ring, 18)}${n}</button>`).join('')}</div>
      <p class="mean">${{ accept: `You will not claim this ${R(c.a)} back.`, dispute: `You will ask them to reverse ${R(c.a)}.`, ask: 'You will ask for proof before you decide.' }[pick(c)]}</p>
      ${pick(c) !== c.rec ? `<p class="over amb">${RISK[pick(c) + c.rec]}</p>` : ''}</div>`).join('')}</main>`
      + foot(D || Q ? `<p class="m sumup">${[D ? `Challenge ${R(D)}` : '', Q ? `Ask about ${R(Q)}` : '', all - D - Q ? `Accept ${R(all - D - Q)}` : ''].filter(Boolean).join(' · ')}</p>` + go('Next: review your message', 'draft', 'dispute') : `<p class="m sumup">You can reopen this later.</p>` + go(`Accept the ${R(all)} cut`, 'accept'));
  },

  mail() {
    const m = S.mail, x = m.kind === 'advice' ? S.payment : cur(), D = m.kind === 'dispute' ? picked(x, 'dispute').reduce((s, c) => s + c.a, 0) : 0;
    const files = m.kind === 'advice' ? [] : m.kind === 'info' ? (x.id === 'INV-2031' ? ['Purchase order NP-771, page 2'] : x.docs.filter(f => !/advice/.test(f))) : m.kind === 'follow' ? x.docs.slice(0, 3) : D ? x.docs.filter(d => !/advice/.test(d)) : [x.docs[0]];
    return bar('Review before sending') + `<main><p><span class="m">To</span> ${x.to || 'accounts@megafoods.example'}</p><p style="margin-top:4px"><b>${m.subject}</b></p>
    ${D ? `<h3>How should they fix it?</h3>${[['next', 'Add it to the next payment', 'They reverse the cut'], ['adjust', 'Adjust it on a later invoice', 'If that is how you two settle']].map(([k, t, s]) => `<button class="opt" data-a="fix" data-v="${k}" aria-pressed="${m.fix === k}">${icon(m.fix === k ? I.tick : I.ring)}<span><b>${t}</b><span class="m">${s}</span></span></button>`).join('')}` : ''}
    <h3><label for="body">Message</label></h3><textarea id="body" style="margin-top:0">${esc(m.txt)}</textarea>
    ${files.length ? `<h3>Attached</h3><div class="card list" style="margin-top:0">${files.map(f => `<div class="row"><span>${f}</span></div>`).join('')}</div>` : ''}</main>`
    + foot(`<p class="m" style="text-align:center">${m.kind === 'advice' ? 'Nothing is sent until you approve it.' : 'We add a reply link, so their answer shows up here.'}</p>` + go('Approve and send', 'send'));
  },

  inv() {
    const x = cur(), s = state(x), ch = asked(x);
    return bar(x.c) + `<main><p style="display:flex;justify-content:space-between;align-items:center"><span class="lbl">${x.id}, ${R(x.amt)}</span>${tag(x)}</p>
    ${statusCard(x, s)}${ch ? moneyCard(x, ch) : ''}
    ${x.log.length ? `<h3>What happened</h3><div class="card" style="margin-top:0"><ol class="log">${[...x.log].reverse().map(l => `<li class="${who(x, l[1])}"><span>${l[1]}</span><span class="m">${l[0]}</span></li>`).join('')}</ol></div>` : ''}
    ${x.cuts.length ? `<h3>Cuts on this invoice</h3><div class="card list" style="margin-top:0">${x.cuts.map(q => `<button class="row" data-a="sheet" data-v="evidence:${q.k}"><span><b>${q.t}</b><span class="tag ${STAT[q.status][0]}">${STAT[q.status][1]}</span></span><span class="e"><b class="n">${R(q.a)}</b><span class="m" style="color:var(--blue)">Evidence</span></span></button>`).join('')}</div>` : ''}
    <h3>Invoice total</h3>${amounts(x).replace('class="card"', 'class="card" style="margin-top:0"')}</main>` + act(x, s);
  }
};

/* 1. What is happening and what to do next */
function statusCard(x, s) {
  const C = x.c, ag = total(x, 'agreed'), op = total(x, 'open'), d = total(x, 'disputed'), q = total(x, 'asked'), un = total(x, 'unresolved'), last = x.log.length ? x.log[x.log.length - 1][0] : '';
  const by = x.by ? `You asked for a reply by ${x.by}. They may take longer.` : '', settle = x.fix === 'adjust' ? 'adjust it on a later invoice' : 'add it to a payment';
  /* [colour, status, headline, summary, who acts next, what they do] */
  const T = {
    due: ['', 'Not due yet', `Expect ${R(expected(x))} by ${x.due}`, `${R(x.amt)} less ${R(x.expTax || 0)} tax. If they pay less, we will tell you.`, 0],
    open: !x.replied ? ['red', 'Ready for your review', `${R(op)} was cut from this invoice`, 'We compared each cut with your documents. Nothing is sent until you approve it.', 'You', 'Decide on each cut']
      : { partly: ['amb', 'Partly agreed', `They agreed to ${R(ag)}. ${R(op)} is not agreed`, x.say, 'You', `Decide on the remaining ${R(op)}`],
          rejected: ['red', 'Rejected', `They rejected ${R(op)}`, x.say, 'You', 'Review their reason and decide'],
          proof: ['amb', 'They sent proof', `Their proof is about ${R(op)}`, x.say, 'You', 'Review the proof and decide'] }[x.outcome],
    wait: ['blue', 'Waiting for customer', d ? `You challenged ${R(d)}${q ? ` and asked about ${R(q)}` : ''}` : `You asked for proof of ${R(q)}`, `You do not need to do anything now. We will notify you when they reply. ${by}`, C, 'Reply to your message'],
    info: ['amb', 'Document needed', x.need || 'They asked for a document', x.say, 'You', 'Send the document'],
    noreply: ['amb', 'No reply yet', `No reply about ${R(d)}`, x.say || `No reply has been recorded by ${x.by}, the date you gave. A follow-up is ready.`, 'You', 'Send a follow-up'],
    stuck: ['red', 'Not agreed', `${R(d + un)} is still not agreed`, x.say, 'You', 'Call them, then record the result'],
    pending: ['blue', 'Agreed', `They agreed to ${R(ag)}`, `It is not settled yet. You asked them to ${settle}. ${x.fix === 'adjust' ? 'Record it when you see it on their statement.' : 'We will match it when it reaches your Razorpay account.'}`, C, x.fix === 'adjust' ? 'Send the adjustment' : 'Make the payment'],
    confirm: ['amb', 'Check their adjustment', `They sent an adjustment of ${R(ag)}`, 'It counts as settled only after you check and record it.', 'You', 'Review the adjustment'],
    unresolved: ['red', 'Left open', `${R(un)} is still unpaid`, 'You left this open. It stays in your unpaid amount until you settle or accept it.', 'You', 'Settle it when you are ready'],
    done: gotBack(x) ? ['ok', 'Resolved', `You got back ${R(gotBack(x))}${asked(x) > gotBack(x) ? ` of ${R(asked(x))}` : ''}`, [total(x, 'recovered') ? `${R(total(x, 'recovered'))} was received.` : '', total(x, 'adjusted') ? `${R(total(x, 'adjusted'))} was adjusted on a later invoice.` : '', chTotal(x, 'accepted') ? `You accepted the other ${R(chTotal(x, 'accepted'))} as a fair cut.` : ''].filter(Boolean).join(' '), 0]
      : asked(x) ? ['ok', 'Closed', 'Nothing was recovered', `You questioned ${R(asked(x))} and then accepted the cut.`, 0]
      : ['ok', 'Closed', `${R(x.got)} received`, x.cuts.some(c => c.k !== 'tax') ? `You accepted cuts of ${R(total(x, 'accepted'))}.` : `Only ${R(total(x, 'accepted'))} tax was cut, as expected.`, 0]
  }[s];
  return `<section class="card st ${T[0]}" aria-label="Current status"><p class="sth"><span class="tag ${T[0]}">${T[1]}</span>${last ? `<span class="m n">Updated ${last.split(',')[0]}</span>` : ''}</p><h3 class="hl">${T[2]}</h3><p>${T[3] || ''}</p>
    ${x.quote && s !== 'done' ? '<button class="link" data-a="sheet" data-v="quote">Read their reply</button>' : ''}
    ${T[4] ? `<p class="nx"><span class="m">Next</span><span><b>${T[4]}:</b> ${T[5].charAt(0).toLowerCase() + T[5].slice(1)}</span></p>` : ''}</section>${s === 'done' && x.tip && x.acted ? `<div class="card"><b>For next time</b><p style="margin-top:4px">${x.tip}</p></div>` : ''}`;
}
/* 2. Where the questioned money is. The parts always add up to the total. */
function moneyCard(x, ch) {
  const parts = [['#0b8a53', 'Received', chTotal(x, 'recovered')], ['#0b8a53', 'Adjusted on a later invoice', chTotal(x, 'adjusted')], ['#7fc8a5', 'Agreed, not settled yet', chTotal(x, 'agreed')], [...({ info: ['#d9822b', 'They need a document'], noreply: ['#d9822b', 'No reply yet'], stuck: ['#c22a20', 'Not agreed yet'] }[x.flag] || ['#4a86f0', 'Waiting for their reply']), chTotal(x, 'disputed', 'asked')], ['#d9822b', 'Needs your decision', chTotal(x, 'open')], ['#c22a20', 'Not agreed', chTotal(x, 'unresolved')], ['#c5ccd6', 'You accepted the cut', chTotal(x, 'accepted')]].filter(p => p[2]);
  return `<h3>Where is your ${R(ch)}?</h3><div class="card" style="margin-top:0"><div class="split" style="margin-top:2px" aria-hidden="true">${parts.map(p => `<i style="flex:${p[2]};background:${p[0]}"></i>`).join('')}</div>${parts.map(p => `<div class="kv"><span><i class="dot" style="background:${p[0]}"></i>${p[1]}</span><span class="n">${R(p[2])}</span></div>`).join('')}${kv('Amount you questioned', R(ch), 't')}</div>`;
}
/* 3. Who did each thing in the activity list */
const who = (x, t) => /^You/.test(t) ? 'you' : /received|adjusted/.test(t) && /^₹/.test(t) ? 'cash' : t.startsWith(x.c) ? 'them' : 'app';

/* One main button, chosen by status */
function act(x, s) {
  const B = {
    open: () => foot(go(x.replied ? `Decide on ${R(total(x, 'open'))}` : 'Review the cuts', 'check', x.id)),
    wait: () => foot(alt('They replied by email or phone', 'sheet', 'heard')),
    info: () => foot(go('Review and send document', 'draft', 'info')), noreply: () => foot(go('Review follow-up', 'draft', 'follow'), alt('They replied by email or phone', 'sheet', 'heard')),
    stuck: () => foot(go('Prepare the call', 'sheet', 'call')), unresolved: () => foot(go('Prepare the call', 'sheet', 'call')),
    pending: () => foot(alt('Record it myself', 'sheet', 'manual')), confirm: () => foot(go('Review adjustment', 'sheet', 'adjust')),
    done: () => x.acted ? foot(go('Back to invoices', 'home'), x.cuts.some(c => c.status === 'accepted' && c.k !== 'tax') ? alt('Reopen an accepted cut', 'reopen') : '') : ''
  }[s];
  return B ? B() : '';
}

/* ---------- sheets ---------- */
const paper = k => { const [t, ...l] = DOCS[k]; return `<b>${t}</b>${l.map(([a, v]) => `<div><span>${a}</span>${v[0] === '*' ? `<mark>${v.slice(1)}</mark>` : v[0] === '~' ? `<span class="sign">${v.slice(1)}</span>` : `<span>${v}</span>`}</div>`).join('')}`; };
/* What is new: opens once when the app is first opened, and again from "How it works" */
const NEW = [
  ['Paid less than the bill? See why', 'When a customer pays short, we show how much is missing and what they cut.', () => `<div class="mini">${kv('Expected', R(954179))}${kv('Received', R(930179))}${kv('Missing', `<span style="color:var(--red)">${R(24000)}</span>`, 't')}</div>`],
  ['Check the proof for each cut', 'We compare each cut with your order and delivery receipt, and tell you if it looks fair.', () => `<div class="mini"><div class="kv" style="font-weight:600"><span>96 boxes short</span><span>${R(24000)}</span></div><p class="pv"><span style="color:var(--ok)">${icon(I.tick, 18)}</span>Receipt says 1,840 boxes</p><p class="pv"><span style="color:var(--red)">${icon(I.no, 18)}</span>They say 1,744 received</p></div>`],
  ['Ask for your money back', 'Send a ready message, then follow their reply until the money is settled.', () => `<div class="mini"><span class="tag amb">Partly agreed</span><div class="split" style="margin:10px 0 4px"><i style="flex:5;background:#0b8a53"></i><i style="flex:1;background:#d9822b"></i></div>${kv('They agreed to', R(20000))}${kv('Needs your decision', R(4000))}</div>`]
];
const SH = {
  new() { const [t, d, art] = NEW[S.wn], last = S.wn === NEW.length - 1; return `<div class="wn"><p class="wnh"><span>New in Invoices</span><button data-a="wnx" aria-label="Close">${icon(I.shut, 20)}</button></p><div class="art">${art()}</div><h2>${t}</h2><p class="wnd">${d}</p><p class="dots" aria-label="Step ${S.wn + 1} of 3">${NEW.map((_, i) => `<i class="${i === S.wn ? 'on' : ''}"></i>`).join('')}</p><div class="wnb">${S.wn ? alt('Back', 'wn', S.wn - 1) : alt('Skip', 'wnx')}${last ? go('Go to Invoices', 'wnx') : go('Next', 'wn', S.wn + 1)}</div></div>`; },
  notes: () => `<h2>Notifications</h2>${S.notes.length ? S.notes.map((n, i) => `<button class="opt" data-a="note" data-v="${i}">${icon(I.horn, 20)}<span><b>${n.t}${n.read ? '' : ' <i class="new">New</i>'}</b><span class="m">${n.s} · ${n.d}</span></span></button>`).join('') : '<p class="m">Nothing yet. Replies and payments will show here.</p>'}${alt('Close', 'shut')}`,
  term: k => `<h2>${TERM[k][0]}</h2><p>${TERM[k][1]}</p>${alt('Close', 'shut')}`,
  pick: () => `<h2>Choose the payment advice</h2><p class="m">We read only the file you choose. Sample files:</p>${[['right', 'MegaFoods_advice_23Dec.pdf', 'From Mega Foods, today'], ['wrong', 'Zenith_advice_21Dec.pdf', 'From Zenith Retail, 21 Dec']].map(f => `<button class="opt" data-a="file" data-v="${f[0]}">${icon(I.file)}<span><b>${f[1]}</b><span class="m">${f[2]}</span></span></button>`).join('')}<button class="opt" data-a="file" data-v="right">${icon(I.cam)}<span><b>Take a photo</b><span class="m">Of a printed advice</span></span></button>${alt('Cancel', 'shut')}`,
  wrong: () => `<h2>This advice is for another payment</h2><p>It is from Zenith Retail for ${R(88415)}. This payment is ${R(S.payment.got)} from Mega Foods. Nothing was changed.</p>${go('Choose another file', 'sheet', 'pick')}${alt('Cancel', 'shut')}`,
  evidence(k) {
    const x = cur(), c = x.cuts.find(q => q.k === k), mark = { ok: ['tick', 'var(--ok)', 'Supports you'], no: ['no', 'var(--red)', 'Against'], gap: ['gap', 'var(--amb)', 'Missing'] };
    return `<h2>${c.t}, ${R(c.a)}</h2><p>${strength(c)}</p><h3>They say</h3><p class="quote" style="margin-top:0">${c.they}</p><h3>What applies</h3><p>${c.term}</p>
    <h3>What we found</h3>${c.evidence.map(e => `<div class="ev"><span style="color:${mark[e[0]][1]}">${icon(I[mark[e[0]][0]], 20)}</span><span>${e[1]}<br><span class="s">${{ ok: 'Checked', no: 'Conflicts', gap: 'Missing or unclear' }[e[0]]} · ${e[2]}</span></span></div>`).join('')}
    <div class="paper ${c.blur ? 'blur' : ''}">${paper(c.doc)}</div>
    <h3>Our suggestion: ${{ accept: 'accept', dispute: 'challenge', ask: 'ask them for proof' }[c.rec]}</h3><p>${c.why}</p><p class="m" style="margin-top:8px">AI read the documents. The app did the sums. ${/box/.test(c.t) ? 'If you accept, ask your accountant whether a GST credit note is needed.' : ''}</p>
    ${c.blur && c.status === 'open' ? go('Add a clearer photo', 'photo', k) : ''}${alt('Close', 'shut')}`;
  },
  quote: () => `<h2>Their reply</h2><p class="m">${cur().heard ? 'Recorded by you' : `From ${cur().to}, through the reply link`}</p><p class="quote">${cur().quote}</p>${alt('Close', 'shut')}`,
  call() { const x = cur(), cs = x.cuts.filter(c => ['disputed', 'unresolved'].includes(c.status)), a = cs.reduce((s, c) => s + c.a, 0); return `<h2>Call about ${R(a)}</h2><p class="m">Ask for their accounts team or your buyer</p><h3>What to say</h3>${cs.map(c => `<p class="quote" style="margin-top:0">${c.t} on ${x.id}. ${c.evidence.find(e => e[0] === 'ok')[1]}. Can you reverse the ${R(c.a)} cut?</p>`).join('')}<h3>What happened on the call?</h3>${alt(`They agreed to ${R(a)}`, 'outcome', 'agreed')}${alt('I accept the cut', 'outcome', 'accepted')}${x.flag === 'stuck' ? alt('Not settled, leave it open', 'outcome', 'unresolved') : ''}${alt('I have not called yet', 'shut')}`; },
  heard() { const x = cur(), a = total(x, 'disputed', 'asked'); return `<h2>What did they say?</h2><p class="m">We can only see replies sent through the link in your message. Record anything else here.</p>${total(x, 'disputed') ? alt(`They agreed to all ${R(a)}`, 'heard', 'all') + alt('They agreed to part of it', 'sheet', 'part') : ''}${alt('They rejected it', 'heard', 'rejected')}${alt('They asked for a document', 'heard', 'info')}${alt('Cancel', 'shut')}`; },
  part(err) { const x = cur(), a = total(x, 'disputed', 'asked'); return `<h2>How much did they agree to?</h2><p class="m" id="hint">Out of ${R(a)}</p><label class="srch" style="margin-top:10px">₹<input id="amt" type="number" inputmode="numeric" min="1" max="${a - 1}" aria-describedby="hint" aria-label="Amount agreed in rupees"></label>${err ? `<p style="color:var(--red);margin-top:6px" role="alert">Enter an amount between ₹1 and ${R(a - 1)}.</p>` : ''}${go('Save', 'part')}${alt('Back', 'sheet', 'heard')}`; },
  adjust() { const x = cur(), a = total(x, 'agreed'); return `<h2>Check this adjustment</h2><div class="paper"><b>Adjustment note from ${x.c}</b><div><span>For</span><span>${x.id}</span></div><div><span>Amount</span><mark>${R(a)}</mark></div><div><span>Applied to</span><span>Your next invoice</span></div></div><p style="margin-top:10px">The amount matches the ${R(a)} they agreed to. Ask your accountant how to record it for GST.</p>${go('Record as adjusted', 'manual', 'adjusted')}${alt('Not yet', 'shut')}`; },
  manual() { const x = cur(); return `<h2>How was the ${R(total(x, 'agreed'))} settled?</h2><p class="m">The activity list will show that you recorded it.</p>${alt('Paid to another bank account', 'manual', 'recovered')}${alt('Adjusted on a later invoice', 'manual', 'adjusted')}${alt('Not settled yet', 'shut')}`; }
};
const MENU = [['Home', '#23b5e8'], ['Transactions', '#5490f0', 'tx', 'swap'], ['Settlements', '#2fc274', 'settle', 'tt'], ['Invoices', '#f7d154', 'home', 'file'], ['Payment Links', '#5490f0'], ['Payment Pages', '#f0965a'], ['Payment Button', '#f7d154'], ['Route', '#2fc274'], ['Subscriptions', '#23b5e8'], ['QR Codes', '#f0965a'], ['Smart Collect', '#ef5350'], ['Magic Checkout', '#c9cedb'], ['Customers', '#f7d154'], ['Offers', '#2fc274'], ['Reports', '#ef5350'], ['Account & Settings', '#f7d154']];
const drawer = () => `<div class="drawer" data-a="scrim"><nav aria-label="Main menu"><h2>Ramesh Packaging</h2>${MENU.map(([n, c, k, i]) => `<button ${k ? `data-a="nav" data-v="${k}"` : 'disabled'} ${k === S.scr ? 'aria-current="page"' : ''}><span style="color:${c};display:flex">${icon(I[i || 'box'], 20)}</span>${n}${n === 'Invoices' && S.inv.filter(needsYou).length ? `<i class="new">${S.inv.filter(needsYou).length}</i>` : ''}</button>`).join('')}</nav></div>`;

/* ---------- lists ---------- */
const rows = () => S.inv.filter(x => (S.f === 'all' || status(x) === S.f) && (x.c + ' ' + x.id).toLowerCase().includes(S.q.trim().toLowerCase())).sort((a, b) => needsYou(b) - needsYou(a) || (status(a) === 'paid') - (status(b) === 'paid')).map(x => row(x)).join('') || '<p class="m" style="padding:14px 0">No invoices found.</p>';
const SETTLES = { '24 Dec': '28 Dec', '28 Dec': '30 Dec', '29 Dec': '31 Dec', '31 Dec': '4 Jan', '4 Jan': '6 Jan', '5 Jan': '7 Jan', '7 Jan': '11 Jan', '8 Jan': '12 Jan' };
const payments = () => [...S.extra, { c: 'Mega Foods', d: '23 Dec', t: '3 invoices', a: S.payment.got, id: 'pay', s: '28 Dec' }, { c: 'Zenith Retail', d: '21 Dec', t: 'INV-2038', a: 88415, id: 'INV-2038', s: '23 Dec' }, { c: 'Northline', d: '17 Dec', t: 'INV-2036', a: 294750, id: 'INV-2036', s: '21 Dec' }, { c: 'Nova Pharma', d: '12 Dec', t: 'INV-2031', a: 227800, id: 'INV-2031', s: '15 Dec' }, { c: 'Orbit Motors', d: '10 Dec', t: 'INV-2027', a: 184864, id: 'INV-2027', s: '14 Dec' }, { c: 'Kaveri Stores', d: '2 Dec', t: 'INV-2019', a: 173847, id: 'INV-2019', s: '4 Dec' }];

/* ---------- drawing ---------- */
function draw(top) {
  const p = $('phone'), y = p.querySelector('main')?.scrollTop || 0, [name, arg] = (S.sheet || '').split(':');
  p.innerHTML = V[S.scr]() + (S.nav ? drawer() : '') + (S.sheet ? `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">${SH[name](arg)}</div></div>` : '');
  if (!top) p.querySelector('main').scrollTop = y;
  if (S.sheet) p.querySelector('.sheet').focus({ preventScroll: true }); else if (top) p.querySelector('h2').focus({ preventScroll: true });
  $('toast').style.bottom = (p.querySelector('.foot')?.offsetHeight || 0) + 14 + 'px'; /* never over the main button */
  save();
}
const drawPush = () => { const n = S.push; $('push').innerHTML = n ? `<div class="push"><p class="m">Razorpay · ${n.d}</p><b>${n.t}</b><p>${n.s}</p><div class="acts"><button data-a="later">Later</button><button data-a="see">Open</button></div></div>` : ''; };
const show = (scr, id) => {
  S.scr = scr; if (id) S.id = id; S.sheet = null; S.nav = 0;
  if (scr === 'inv') { cur().unread = 0; S.notes.forEach(n => { if (n.id === S.id) n.read = 1; }); }
  if (scr === 'pay') S.notes.forEach(n => { if (n.id === 'open-pay') n.read = 1; });
  draw(1);
};
let toastT; const toast = t => { $('toast').textContent = t; $('toast').className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').className = ''; }, 3500); };

/* ---------- messages ---------- */
const picked = (x, k) => x.cuts.filter(c => c.status === 'open' && (c.dec || c.rec) === k);
const FIX = { next: 'Please reverse this cut and add %s to your next payment to us.', adjust: 'Please confirm that %s will be adjusted on our next invoice.' };
const REASON = {
  short: 'The attached delivery receipt, signed by S. Kulkarni on 5 December, shows 1,840 boxes received with no damage. Clause 9 of the order asks for a shortage report within 7 days, and we cannot find one. If you sent it, please share it with the count sheet.',
  crushed: 'The signed receipt says "no damage", and clause 9 of the order asks for photos of damage within 7 days.',
  late: 'We do not agree with this penalty.', tax: 'We do not agree with this amount.', dam: 'Our records do not show this damage.'
};
const thing = c => c.t.replace(/^Tax/, 'tax').replace(/^Price/, 'price');
function compose(x, kind, fix, by) {
  const end = '\n\nRegards,\nRamesh\nRamesh Packaging', doc = x.id === 'INV-2031' ? null : 1;
  if (kind === 'advice') return `Hello,\n\nThank you for the payment of ${R(x.got)}, ref MEGA-88214.\n\nCould you please send the payment advice? We need the invoice numbers and the reason for each cut.\n\nA reply by ${by} would help us close these invoices.` + end;
  if (kind === 'info' && doc) return `Hello,\n\nHere are the documents for ${x.id} that you asked for.\n\nOur question is about ${R(total(x, 'disputed', 'asked'))}. Could you please confirm by ${by}?` + end;
  if (kind === 'follow' && doc && x.id !== 'INV-2027') return `Hello,\n\nI am following up on ${R(total(x, 'disputed'))} on ${x.id}. Could you please reply by ${by}?` + end;
  if (kind === 'info') return `Hello,\n\nHere is page 2 of the signed order NP-771. It shows the rate of ₹59 a box, including GST.\n\nPlease reverse the cut of ${R(8000)} on ${x.id} and add it to your next payment. Could you confirm by ${by}?` + end;
  if (kind === 'follow') return `Hello,\n\nI wrote on 15 December about the late penalty of ${R(3776)} on ${x.id}. The attached receipt shows we delivered on 24 November, the due date in the order.\n\nCould you please reply by ${by}? If someone else handles this, please pass it on.` + end;
  const D = picked(x, 'dispute'), Q = picked(x, 'ask'), A = picked(x, 'accept'), sum = D.reduce((s, c) => s + c.a, 0), list = cs => cs.map(c => `- ${thing(c)}, ${R(c.a)}`).join('\n');
  return `Hello,\n\n${x.replied ? `Thank you for your reply about ${x.id}.` : `Thank you for the payment of ${R(x.got)} against ${x.id} for ${R(x.amt)}.`}`
    + (A.length ? `\n\nWe accept: ${A.map(c => `${thing(c)} ${R(c.a)}`).join(', ')}.` : '')
    + (D.length ? `\n\nWe do not agree with:\n${D.map(c => `- ${thing(c)}, ${R(c.a)}. ${REASON[c.k] || ''}`).join('\n')}\n\n${FIX[fix].replace('%s', R(sum))}` : '')
    + (Q.length ? `\n\nPlease send proof for:\n${list(Q)}${Q.some(c => c.k === 'crushed') ? '\n\nPhotos with their dates and your count sheet would be enough. The signed receipt says "no damage".' : ''}` : '')
    + `\n\nCould you please reply by ${by}?` + end;
}

/* ---------- the customer's side, scripted ---------- */
const enqueue = (id, type) => { S.queue.push({ id, type }); pump(); };
function pump() { clearTimeout(timer); if (S.queue.length && !S.push) timer = setTimeout(deliver, S.queue[0].type === 'hello' ? 2500 : 7000); }
function deliver() {
  if (S.push) return; if (S.sheet) return pump(); /* never change a case while he is choosing */ const e = S.queue.shift(); if (!e) return; save();
  if (e.type === 'hello') { if (S.payment.st !== 'new' || S.scr === 'pay') return; S.push = { id: 'open-pay', d: 'now', t: `${R(S.payment.got)} received from Mega Foods`, s: `${R(24000)} less than expected. Tap to see why` }; }
  else if (e.type === 'advice') S.push = { id: 'pay', d: '24 Dec', t: 'Mega Foods sent the payment advice', s: 'Open it to see what was cut' };
  else {
    const x = get(e.id); if (e.type === 'pay' && !total(x, 'agreed')) { save(); return pump(); }
    const day = DATES[Math.min(x.clock = (x.clock ?? -1) + 1, DATES.length - 1)], d = `${day}, 10:12 am`; x.min = 0; x.heard = 0;
    S.push = { id: x.id, d: day, ...(e.type === 'pay' ? (x.fix === 'adjust' ? note(x, d) : paid(x, d)) : reply(x, d)) };
  }
  if (S.push) { const x = get(S.push.id), here = S.scr === 'inv' && S.id === S.push.id; if (x && !here) x.unread = 1; S.notes.unshift({ id: S.push.id, t: S.push.t, s: S.push.s, d: S.push.d, read: here ? 1 : 0 }); }
  save(); drawPush();
  const typing = document.activeElement?.id === 'body';
  if (!typing && !S.sheet && ['home', 'cust', 'tx', 'settle', 'inv'].includes(S.scr) && document.activeElement?.id !== 'q') draw();
}
function paid(x, d, own) {
  const a = total(x, 'agreed'), to = own || 'recovered'; x.cuts.forEach(c => { if (c.status === 'agreed') c.status = to; });
  if (to === 'recovered') x.got += a; x.quote = null; x.flag = x.flag === 'confirm' ? null : x.flag;
  if (!own) S.extra.unshift({ c: x.c, d: d.split(',')[0], t: x.id, a, id: x.id, s: SETTLES[d.split(',')[0]] });
  x.log.push([d, own === 'adjusted' ? `You recorded ${R(a)} as adjusted on a later invoice` : own ? `You recorded ${R(a)} as paid to another account` : `${R(a)} received and matched to this invoice`]);
  return { t: `${R(a)} received from ${x.c}`, s: `Added to ${x.id}` };
}
function note(x, d) { const a = total(x, 'agreed'); if (!x.flag) x.flag = 'confirm'; x.quote = null; x.log.push([d, `${x.c} sent an adjustment note for ${R(a)}`]); return { t: `${x.c} sent an adjustment for ${R(a)}`, s: 'Check it before you record it' }; }
const reject = c => Object.assign(c, { status: 'open', dec: null, rec: 'ask', why: 'They rejected this, but we have not seen their proof.' });
const proofCut = (c, why, ev, doc) => Object.assign(c, { status: 'open', dec: null, rec: 'accept', blur: false, why, evidence: ev, doc });
function reply(x, d) {
  x.replied = 1;
  if (x.id === 'INV-2031') { x.cuts.forEach(c => { if (c.status === 'disputed') c.status = 'agreed'; }); x.quote = 'Thank you. The rate was wrong in our system. We agree to the amount in your message.'; x.log.push([d, `Nova Pharma agreed to ${R(total(x, 'agreed'))}`]); enqueue(x.id, 'pay'); return { t: `Nova Pharma agreed to ${R(total(x, 'agreed'))}`, s: 'Not settled yet' }; }
  if (x.id === 'INV-2027') { x.flag = 'stuck'; x.quote = null; x.say = 'You have written twice and no reply is recorded. A call may work better than a third email.'; x.log.push([d, 'No reply recorded to your follow-up']); return { t: 'Orbit Motors has not replied', s: 'A call may work better now' }; }
  const sent = x.cuts.filter(c => ['disputed', 'asked'].includes(c.status)), short = sent.find(c => c.k === 'short');
  if (short) {
    const i = x.cuts.indexOf(short), wrong = short.status;
    x.cuts.splice(i, 1, { ...short, k: 'short80', t: '80 boxes miscounted', a: 20000, status: 'agreed', why: 'They counted again and agreed these boxes arrived.', they: '80 boxes were our counting mistake' },
      { ...short, k: 'crushed', t: '16 boxes damaged', a: 4000, status: 'open', dec: null, rec: 'ask', they: '16 boxes were crushed, found on unpacking',
        why: 'This is a new reason. The receipt says “no damage”, but damage can be found later. They sent no photos.',
        evidence: [['ok', 'Receipt says 1,840 boxes, no damage', 'Delivery receipt, 5 Dec'], ['gap', 'A receipt at the gate may miss crushed boxes', 'Damage can be found on unpacking'], ['gap', 'No photos or damage report', 'Clause 9 asks for them within 7 days']] });
    x.quote = 'We counted again. 80 boxes were our mistake, so we agree to ₹20,000. The other 16 boxes were crushed, so we cannot pay for those.';
    x.outcome = 'partly'; x.say = 'They say 16 boxes were crushed, which is a new reason. They sent no photos, so we suggest asking for proof.';
    x.log.push([d, 'Mega Foods agreed to ₹20,000 and rejected ₹4,000']);
    sent.filter(c => c !== short).forEach(c => proofCut(c, 'They stand by this cut, and the order supports them.', c.evidence, c.doc));
    return { t: 'Mega Foods replied about ₹24,000', s: 'Agreed ₹20,000. Rejected ₹4,000' };
  }
  const again = sent.filter(c => c.proved && c.status === 'disputed');
  sent.forEach(c => {
    if (again.includes(c)) { c.status = 'unresolved'; return; }
    c.proved = 1;
    if (c.k === 'crushed') proofCut(c, 'They have now sent four photos dated 7 December, within the 7 days in the order. The boxes are crushed.', [['ok', 'Photos show 16 crushed boxes', 'Sent by Mega Foods'], ['ok', 'Dated 7 Dec, 2 days after delivery', 'Clause 9 allows 7 days'], ['no', 'Gate receipt says “no damage”', 'Damage was inside the stack']], 'photos');
    else if (c.k === 'dam') proofCut(c, 'They sent a clear copy of the receipt. Your driver noted 46 wet, torn boxes.', [['ok', 'Driver’s note: 46 boxes wet, torn', 'Receipt copy sent by Zenith Retail']], 'blurred');
    else proofCut(c, 'They stand by this cut, and the evidence supports them.', c.evidence, c.doc);
  });
  if (again.length) { x.flag = 'stuck'; x.quote = 'We have shared our proof and cannot change this.'; x.say = 'They refused again and sent no new proof. Another message is unlikely to help.'; x.log.push([d, `${x.c} rejected ${R(again.reduce((s, c) => s + c.a, 0))} again`]); if (total(x, 'agreed') && x.fix !== 'adjust') enqueue(x.id, 'pay'); return { t: `${x.c} said no again`, s: `${R(outstanding(x) - total(x, 'agreed'))} is not agreed` }; }
  x.quote = sent.some(c => c.k === 'crushed') ? 'Please see the attached photos of the 16 crushed boxes, taken on 7 December.' : 'Please see the attached proof. We cannot reverse this cut.';
  x.outcome = sent.some(c => c.ch && c.was === 'disputed') ? 'rejected' : 'proof'; x.say = sent[0].why + ' We now suggest accepting the cut.';
  x.log.push([d, `${x.c} ${x.outcome === 'rejected' ? 'rejected this and sent' : 'sent'} proof for ${R(sent.reduce((s, c) => s + c.a, 0))}`]);
  return { t: `${x.c} sent proof`, s: 'See what it means for your challenge' };
}

/* ---------- actions ---------- */
const today = x => { x.min = (x.min || 0) + 1; return `${x.clock >= 0 ? DATES[Math.min(x.clock, DATES.length - 1)] : '23 Dec'}, ${x.clock >= 0 ? 10 : 7}:${String((x.clock >= 0 ? 12 : 57) + Math.min(x.min, x.clock >= 0 ? 40 : 2)).padStart(2, '0')} ${x.clock >= 0 ? 'am' : 'pm'}`; };
const after = x => { x.acted = 1; if (total(x, 'agreed') && !S.queue.some(q => q.id === x.id && q.type === 'pay')) enqueue(x.id, 'pay'); show('inv', x.id); };
const A = {
  open(v) { S.from = S.scr; show('inv', v); }, pay() { S.pf = S.scr === 'cust' ? 'cust' : null; show('pay'); }, tab(v) { S.tab = v; draw(); $('phone').querySelector(`[role=tab][data-v=${v}]`).focus({ preventScroll: true }); }, cust(v) { S.cid = v; show('cust'); }, chip(v) { S.f = v; draw(); }, grp(v) { S.op = S.op === v ? null : v; draw(); }, nav(v) { S.root = v; S.tab = 'inv'; S.from = null; S.f = 'all'; S.q = ''; show(v); }, menu() { S.nav = 1; draw(); },
  home() { S.from = null; S.root = 'home'; S.tab = 'inv'; S.f = 'all'; S.q = ''; show('home'); },
  back() { clearInterval(stepper); const m = S.scr; if (m === 'mail') { toast('Draft saved. Continue any time from Invoices.'); }
    if (m === 'mail') return S.mail.kind === 'advice' ? show('pay') : show(S.mail.kind === 'dispute' ? 'check' : 'inv'); if (m === 'read') { split(); return show('pay'); } if (m === 'cust') return show('home'); if (m === 'inv' && ['pay', 'cust'].includes(S.from)) { const f = S.from; S.from = null; return show(f); } if (m === 'pay' && S.pf) { S.pf = null; return show('cust'); } show(m === 'check' && !cur().hidden && (cur().replied || S.payment.lines.indexOf(S.id) < 0) ? 'inv' : m === 'check' ? 'pay' : S.root); },
  sheet(v) { S.sheet = v; draw(); }, shut() { S.sheet = null; S.nav = 0; draw(); },
  file(v) { if (v === 'wrong') { S.sheet = 'wrong'; return draw(); } read(); },
  check(v) { show('check', v); },
  dec(v) { const [k, d] = v.split(':'); cur().cuts.find(c => c.k === k).dec = d; draw(); $('phone').querySelector(`[data-v="${v}"]`).focus({ preventScroll: true }); },
  photo(k) { const x = cur(), c = x.cuts.find(q => q.k === k); proofCut(c, 'Now we can read it. Your driver noted 46 wet, torn boxes, so the evidence supports this cut.', [['ok', 'Driver’s note: 46 boxes wet, torn', 'Clearer photo, shared by you'], ['gap', 'No purchase order for this invoice', 'We cannot check the damage terms']], 'blurred'); x.log.push([today(x), 'You added a clearer photo of the receipt']); draw(); },
  draft(kind) { const x = kind === 'advice' ? S.payment : cur(), by = REPLY_BY[(x.clock ?? -1) + 1], sig = kind === 'dispute' ? x.cuts.map(c => c.k + (c.dec || c.rec) + c.status).join() : kind;
    if (S.mail && S.mail.id === x.id && S.mail.kind === kind && S.mail.sig === sig) return show('mail'); /* keep his saved draft */
    S.mail = { id: x.id, sig, kind, fix: 'next', by, subject: kind === 'advice' ? 'Payment advice for ref MEGA-88214' : `${kind === 'dispute' && !picked(x, 'dispute').length ? 'Question about a cut on' : 'Please review a cut on'} ${x.id}`, txt: compose(x, kind, 'next', by) }; show('mail'); },
  fix(v) { const m = S.mail, a = R(picked(cur(), 'dispute').reduce((s, c) => s + c.a, 0)), old = FIX[m.fix].replace('%s', a), now = FIX[v].replace('%s', a); m.txt = m.txt.includes(old) ? m.txt.replace(old, now) : m.fix === v ? m.txt : m.txt + '\n\n' + now; m.fix = v; draw(); },
  send() {
    const m = S.mail; if (m.kind === 'advice') { S.payment.st = 'wait'; S.mail = null; enqueue('pay', 'advice'); return show('pay'); }
    const x = cur(), D = picked(x, 'dispute').reduce((s, c) => s + c.a, 0), Q = picked(x, 'ask').reduce((s, c) => s + c.a, 0);
    if (m.kind === 'dispute') { x.cuts.forEach(c => { if (c.status === 'open') { const p = c.dec || c.rec; c.status = { accept: 'accepted', dispute: 'disputed', ask: 'asked' }[p]; if (p !== 'accept') { c.ch = 1; c.was = c.status; } } }); x.fix = D ? m.fix : x.fix; x.log.push([today(x), D ? `You approved a challenge of ${R(D)}` : `You approved a question about ${R(Q)}`]); }
    else x.log.push([today(x), m.kind === 'info' ? 'You approved a reply with the document' : 'You approved a follow-up']);
    x.log.push([today(x), `Message sent to ${x.to}`]);
    x.flag = null; x.by = m.by; x.acted = 1; x.quote = null; S.mail = null; enqueue(x.id, 'reply'); show('inv');
  },
  accept() { if (S.mail && S.mail.id === cur().id) S.mail = null; const x = cur(), a = total(x, 'open'); x.cuts.forEach(c => { if (c.status === 'open') c.status = 'accepted'; }); x.log.push([today(x), `You accepted the ${R(a)} cut`]); x.quote = null; after(x); },
  heard(v) {
    if (S.mail && S.mail.id === cur().id) S.mail = null; const x = cur(), cs = x.cuts.filter(c => ['disputed', 'asked'].includes(c.status)), a = cs.reduce((s, c) => s + c.a, 0), d = today(x);
    S.queue = S.queue.filter(q => !(q.id === x.id && q.type === 'reply')); x.flag = null; x.replied = 1; x.quote = null; x.heard = 1; x.acted = 1;
    if (v === 'all') { cs.forEach(c => { c.status = 'agreed'; }); x.log.push([d, `You recorded that they agreed to ${R(a)}`]); return after(x); }
    if (v === 'info') { x.flag = 'info'; x.need = 'They asked for a document'; x.say = 'You recorded this from an email or call. Choose what to send in the next step.'; x.log.push([d, 'You recorded that they asked for a document']); return show('inv'); }
    cs.forEach(reject); x.outcome = 'rejected'; x.say = 'You recorded this from an email or call. We have not seen any proof, so we suggest asking for it.'; x.log.push([d, `You recorded that they rejected ${R(a)}`]); show('inv');
  },
  part() {
    if (S.mail && S.mail.id === cur().id) S.mail = null; const x = cur(), cs = x.cuts.filter(c => ['disputed', 'asked'].includes(c.status)), all = cs.reduce((s, c) => s + c.a, 0), amt = Math.floor(+$('amt').value); let left = amt;
    if (!(amt >= 1 && amt < all)) { S.sheet = 'part:err'; return draw(); }
    S.queue = S.queue.filter(q => !(q.id === x.id && q.type === 'reply'));
    x.cuts = x.cuts.flatMap(c => { if (!cs.includes(c)) return [c]; const y = Math.min(left, c.a); left -= y; if (y === c.a) { c.status = 'agreed'; return [c]; } if (!y) { reject(c); return [c]; }
      const rest = reject({ ...c, k: c.k + '-rest', t: `${c.t}, rest`, a: c.a - y }); return [{ ...c, k: c.k + '-ok', t: `${c.t}, agreed part`, a: y, status: 'agreed' }, rest]; });
    x.flag = null; x.replied = 1; x.quote = null; x.heard = 1; x.acted = 1; x.outcome = 'partly'; x.say = 'You recorded this from an email or call. Decide whether to challenge the rest again, ask for proof or accept it.';
    x.log.push([today(x), `You recorded that they agreed to ${R(amt)} of ${R(all)}`]); show('inv');
  },
  outcome(v) { if (S.mail && S.mail.id === cur().id) S.mail = null; const x = cur(), cs = x.cuts.filter(c => ['disputed', 'unresolved'].includes(c.status)), a = cs.reduce((s, c) => s + c.a, 0); cs.forEach(c => { c.status = v; }); x.flag = null; x.quote = null; x.log.push([today(x), { agreed: `You recorded that they agreed to ${R(a)} on a call`, accepted: `You accepted the ${R(a)} cut`, unresolved: `You left ${R(a)} open` }[v]]); after(x); },
  manual(v) { const x = cur(); S.queue = S.queue.filter(q => !(q.id === x.id && q.type === 'pay')); paid(x, today(x), v); x.acted = 1; show('inv'); },
  reopen() { const x = cur(); x.cuts.forEach(c => { if (c.status === 'accepted' && c.k !== 'tax') { c.status = 'open'; c.dec = null; } }); x.log.push([today(x), 'You reopened a cut']); show('check'); },
  later() { S.push = null; drawPush(); save(); toast('Saved. Find it at the top of Invoices or under Notifications.'); pump(); },
  note(i) { S.from = S.pf = null; const n = S.notes[i]; n.read = 1; if (n.id === 'open-pay') show('pay'); else if (n.id === 'pay') S.payment.st === 'split' ? show('pay') : read(); else show('inv', n.id); },
  resume() { const m = S.mail; if (m.kind !== 'advice') S.id = m.id; A.draft(m.kind); },
  wn(v) { S.wn = +v; draw(); }, wnx() { S.sheet = null; draw(); pump(); },
  tour() { S.wn = 0; S.sheet = 'new'; draw(); },
  see() { S.from = S.pf = null; const id = S.push.id; S.push = null; drawPush(); if (id === 'open-pay') show('pay'); else if (id === 'pay') read(); else show('inv', id); pump(); }
};
function split() { if (S.mail && S.mail.kind === 'advice') S.mail = null; if (S.payment.st !== 'split') { const x = get('INV-2041'); x.log.push([today(x), 'You shared the payment advice'], [today(x), 'AI compared 3 cuts with your documents']); } S.payment.st = 'split'; S.payment.lines.forEach(id => { get(id).hidden = false; }); S.queue = S.queue.filter(q => q.type !== 'advice'); }
function read() { S.n = 0; show('read'); clearInterval(stepper); stepper = setInterval(() => { if (++S.n > 4) { clearInterval(stepper); split(); show('pay'); } else draw(); }, 550); }

const click = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; $('toast').className = ''; if (b.dataset.a === 'scrim') { if (e.target === b) A.shut(); return; } A[b.dataset.a](b.dataset.v); };
$('phone').addEventListener('click', click); $('push').addEventListener('click', click);
$('phone').addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; $('rows').innerHTML = rows(); save(); } if (e.target.id === 'body') { S.mail.txt = e.target.value; save(); } });
addEventListener('keydown', e => {
  const g = e.target.closest?.('[role=radiogroup]'), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (g && step) { const b = [...g.children], n = b[(b.indexOf(e.target) + step + b.length) % b.length]; e.preventDefault(); return A.dec(n.dataset.v); } if (e.key === 'Escape' && (S.sheet || S.nav)) A.shut(); });
$('restart').addEventListener('click', () => { clearTimeout(timer); clearInterval(stepper); S = fresh(); $('toast').className = ''; drawPush(); draw(1); pump(); });
window.__check = () => S.inv.filter(x => !balances(x) || asked(x) !== chTotal(x, 'open', 'accepted', 'disputed', 'asked', 'agreed', 'recovered', 'adjusted', 'unresolved')).map(x => x.id); /* used by the tests: must be empty */

/* On a laptop the phone keeps its shape and scales down to fit a short window */
const fit = () => { document.querySelector('.device').style.zoom = innerWidth > 700 ? Math.max(.78, Math.min(1, (innerHeight - 76) / 800)) : 1; };
addEventListener('resize', fit); fit();

if (S.scr === 'read') read(); else draw(1);
drawPush(); pump();
})();
