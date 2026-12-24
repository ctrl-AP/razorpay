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
  no: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>', gap: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>'
};

/* ---------- state, kept across screens and page reloads ---------- */
const KEY = 'short-payment-v6';
const fresh = () => ({ ...seed(), scr: 'home', root: 'home', f: 'all', q: '', op: null, extra: [], id: null, sheet: null, arg: null, nav: 0, mail: null, queue: [{ id: 'pay', type: 'hello' }], push: null });
let S = fresh(), timer, stepper;
try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && old.inv) S = old; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const get = id => S.inv.find(x => x.id === id), cur = () => get(S.id);

/* ---------- money: every figure is derived from the cuts, never typed in ---------- */
const total = (x, ...st) => x.cuts.filter(c => st.includes(c.status)).reduce((s, c) => s + c.a, 0);
const outstanding = x => x.amt - x.got - total(x, 'accepted');
const recovered = x => total(x, 'recovered');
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
const needsYou = x => !matched(x) ? S.payment.st === 'new' : ['open', 'info', 'noreply', 'stuck'].includes(state(x));
const line = x => {
  if (!matched(x)) return S.payment.st === 'wait' ? 'Paid today. Waiting for the payment advice' : `Part of today’s ${R(S.payment.got)} payment`;
  const d = total(x, 'disputed'), open = total(x, 'open'), cut = x.cuts.filter(c => c.k !== 'tax' && c.status === 'accepted').reduce((s, c) => s + c.a, 0);
  return {
    open: x.replied ? `They replied. ${R(open)} needs your decision` : `Check why ${R(open)} was cut`,
    info: `They asked for a document about ${R(d)}`, noreply: `No reply about ${R(d)}. Send a follow-up`, stuck: `Not agreed yet. Call them about ${R(d + total(x, 'unresolved'))}`,
    wait: d ? `You challenged ${R(d)}. Reply due by ${x.by}` : `You asked for proof. Reply due by ${x.by}`,
    pending: `They agreed to pay ${R(total(x, 'agreed'))}. Not received yet`, unresolved: `${R(outstanding(x))} is still unpaid`,
    due: `Due ${x.due}. Expect ${R(expected(x))} after tax`,
    done: recovered(x) ? `${R(recovered(x))} recovered after you challenged it` : cut ? `You accepted a cut of ${R(cut)}` : `Paid in full, after ${R(total(x, 'accepted'))} tax`
  }[state(x)];
};

/* ---------- shared pieces ---------- */
const clock = () => `<div class="clock" aria-hidden="true"><span>19:57</span><svg width="58" height="16" viewBox="0 0 58 16" fill="currentColor"><path d="M0 11h3v4H0zM5 8h3v7H5zM10 5h3v10h-3zM15 2h3v13h-3z"/><rect x="28" y="2" width="26" height="12" rx="4"/></svg></div>`;
const bar = t => clock() + `<div class="bar"><button data-a="back" aria-label="Back">${icon(I.back, 24)}</button><h2 tabindex="-1">${t}</h2></div>`;
const top = t => clock() + `<div class="bar top"><button data-a="menu" aria-label="Open menu">${icon(I.menu, 24)}</button><h2 tabindex="-1">${t}</h2><span class="ics" aria-hidden="true">${icon(I.horn)}${icon(I.pulse)}${icon(I.user)}</span><div class="find" aria-hidden="true">${icon(I.find, 18)}Search payment products, settings</div></div><div class="rib"><span>CONCEPT, SAMPLE DATA</span></div>`;
const row = x => `<button class="row" data-a="${matched(x) ? 'open' : 'pay'}" data-v="${x.id}"><span><b>${x.c}</b><span class="m">${x.id}</span></span><span class="e"><b class="n">${R(x.amt)}</b>${tag(x)}</span><span class="ln ${needsYou(x) ? 'do' : ''}">${line(x)}${needsYou(x) ? icon(I.next, 16) : ''}</span></button>`;
const kv = (k, v, c = '') => `<div class="kv ${c}"><span>${k}</span><span class="n">${v}</span></div>`;
const foot = (...b) => `<div class="foot">${b.join('')}</div>`;
const go = (t, a, v = '') => `<button class="go" data-a="${a}" data-v="${v}">${t}</button>`;
const alt = (t, a, v = '') => `<button class="alt" data-a="${a}" data-v="${v}">${t}</button>`;
const STAT = { open: ['red', 'To decide'], accepted: ['ok', 'Accepted'], disputed: ['', 'Challenged'], asked: ['', 'Asked for proof'], agreed: ['amb', 'Agreed, not received'], recovered: ['ok', 'Recovered'], unresolved: ['red', 'Unresolved'] };
const strength = c => { const [k, t] = { dispute: ['ok', 'Evidence is on your side'], ask: ['amb', 'Not enough evidence'], accept: ['', 'Evidence supports the cut'] }[c.rec]; return `<span class="tag ${k}">${t}</span>`; };

const amounts = x => {
  const rec = recovered(x), line = (n, st) => total(x, st) ? kv(n, R(total(x, st)), 'sub') : '';
  return `<div class="card">${kv('Invoice', R(x.amt))}${kv('Received', R(x.got))}${rec ? kv('Got back by challenging', R(rec), 'sub') : ''}
  ${x.cuts.length ? kv('Cut by customer', R(x.amt - x.got)) : ''}${line('To decide', 'open')}${line('Accepted by you', 'accepted')}${line('Challenged', 'disputed')}${line('Waiting for proof', 'asked')}${line('Agreed, not received yet', 'agreed')}${line('Unresolved', 'unresolved')}
  ${kv('Still outstanding', R(outstanding(x)), 't')}</div>`;
};

/* ---------- five screens ---------- */
const V = {
  home() {
    const all = S.inv, P = S.payment, sum = f => all.reduce((s, x) => s + f(x), 0);
    const billed = sum(x => x.amt), got = sum(x => x.got), due = sum(x => x.got ? 0 : x.amt), cut = billed - got - due, rec = sum(recovered), pc = n => (n / billed * 100).toFixed(1) + '%';
    return top('Invoices') + `<main class="under"><h3 class="first">Overview <span class="m">December</span></h3>
    <div class="card ov"><span class="lbl">Total invoiced</span><div class="amt">${R(billed)}</div><p class="m">from ${all.length} invoices</p>
      <div class="split" aria-hidden="true"><i style="width:${pc(got)};background:#0b8a53"></i><i style="width:${pc(due)};background:#c5ccd6"></i><i style="flex:1;background:#d9822b"></i></div>
      ${[['#0b8a53', 'Received', got], ['#c5ccd6', 'Not due yet', due], ['#d9822b', 'Cut by customers', cut]].map(([c, t, n]) => `<div class="kv"><span><i class="dot" style="background:${c}"></i>${t}</span><span class="n">${R(n)}</span></div>`).join('')}
      ${rec ? `<p class="over ok" style="margin-top:8px">Received includes ${R(rec)} you got back by challenging cuts.</p>` : ''}</div>
    ${P.st === 'new' ? `<button class="promo" data-a="pay"><b>Short payment</b><span>Mega Foods paid ${R(24000)} less than expected today, across 3 invoices. <u>Find out why</u></span></button>` : ''}
    <div class="tabs"><span class="on">Invoices</span><span class="dis">Items</span></div>
    <div class="card tbl"><label class="srch">${icon(I.find, 18)}<input id="q" value="${esc(S.q)}" placeholder="Search customer or invoice" aria-label="Search invoices" autocomplete="off"></label>
      <div class="chips" role="group" aria-label="Filter by status">${[['all', 'All'], ['due', 'Unpaid'], ['part', 'Partially paid'], ['paid', 'Paid']].map(([k, t]) => `<button data-a="chip" data-v="${k}" aria-pressed="${S.f === k}">${t}</button>`).join('')}</div>
      <div class="th"><span>Customer</span><span>Invoice amount</span></div><div id="rows">${rows()}</div></div></main>`;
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
    const sums = `<h3>How much should they have paid?</h3><div class="card" style="margin-top:0">${kv('3 invoices', R(billed))}${kv('Tax they deduct (TDS)', '− ' + R(tax))}${kv('Penalty, delivered 3 days late', '− ' + R(late))}${kv('Expected', R(want), 't')}${kv('Received', R(P.got))}${kv('Missing', `<span style="color:var(--red)">${R(want - P.got)}</span>`, 't')}</div>`;
    if (!split) return bar('Mega Foods payment') + `<main>${head}${sums}
      <h3>Likely invoices</h3><div class="card list" style="margin-top:0">${xs.map(x => `<div class="row"><span><b>${x.id}</b><span class="m">Billed ${R(x.amt)}</span></span><span class="e"><span class="m">Expected</span><b class="n">${R(exp(x))}</b></span></div>`).join('')}</div>
      <p class="m" style="margin-top:12px">${P.st === 'wait' ? 'You asked Mega Foods for the payment advice. We will tell you when it arrives.' : 'The payment advice is the customer’s list of what they paid and what they cut. We need it to find the missing money.'}</p></main>`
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
    <p style="margin-top:8px">We picked a suggestion for each cut. Change any you disagree with.</p>
    ${x.pattern && !x.replied ? `<p class="over amb" style="margin-top:12px">${x.pattern}</p>` : ''}
    ${[...ds].sort((a, b) => order[a.rec] - order[b.rec]).map(c => `<div class="card cut"><div class="top"><span>${c.t}</span><span class="n">${R(c.a)}</span></div><p>${c.why}</p>
      <p style="display:flex;justify-content:space-between;align-items:center">${strength(c)}<button class="link" data-a="sheet" data-v="evidence:${c.k}">See evidence</button></p>
      <div class="seg" role="group" aria-label="Your decision on ${c.t}">${[['accept', 'Accept'], ['dispute', 'Challenge'], ['ask', 'Ask']].map(([k, n]) => `<button data-a="dec" data-v="${c.k}:${k}" aria-pressed="${pick(c) === k}">${n}</button>`).join('')}</div>
      ${pick(c) !== c.rec ? `<p class="over amb">Your choice. We suggested “${{ accept: 'Accept', dispute: 'Challenge', ask: 'Ask' }[c.rec]}” because of the evidence above.</p>` : ''}</div>`).join('')}</main>`
      + foot(D ? go(`Challenge ${R(D)}`, 'draft', 'dispute') : Q ? go('Ask for proof', 'draft', 'dispute') : go(`Accept ${R(all)}`, 'accept'));
  },

  mail() {
    const m = S.mail, x = m.kind === 'advice' ? S.payment : cur(), D = m.kind === 'dispute' ? picked(x, 'dispute').reduce((s, c) => s + c.a, 0) : 0;
    const files = m.kind === 'advice' ? [] : m.kind === 'info' ? ['Purchase order NP-771, page 2'] : m.kind === 'follow' ? x.docs.slice(0, 3) : D ? x.docs.filter(d => !/advice/.test(d)) : [x.docs[0]];
    return bar('Review before sending') + `<main><p><span class="m">To</span> ${x.to || 'accounts@megafoods.example'}</p><p style="margin-top:4px"><b>${m.subject}</b></p>
    ${D ? `<h3>How should they fix it?</h3>${[['next', 'Add it to the next payment', 'They reverse the cut'], ['adjust', 'Adjust it on a later invoice', 'If that is how you two settle']].map(([k, t, s]) => `<button class="opt" data-a="fix" data-v="${k}" aria-pressed="${m.fix === k}">${icon(m.fix === k ? I.tick : I.ring)}<span><b>${t}</b><span class="m">${s}</span></span></button>`).join('')}` : ''}
    <h3><label for="body">Message</label></h3><textarea id="body" style="margin-top:0">${esc(m.txt)}</textarea>
    ${files.length ? `<h3>Attached</h3><div class="card list" style="margin-top:0">${files.map(f => `<div class="row"><span>${f}</span></div>`).join('')}</div>` : ''}</main>`
    + foot('<p class="m" style="text-align:center">Nothing is sent until you approve it.</p>' + go('Approve and send', 'send'));
  },

  inv() {
    const x = cur(), s = state(x);
    return bar(x.c) + `<main><p style="display:flex;justify-content:space-between"><span class="lbl">${x.id}, ${R(x.amt)}</span>${tag(x)}</p><div class="amt">${{ open: `${R(total(x, 'open'))} to decide`, pending: `${R(total(x, 'agreed'))} on its way`, wait: total(x, 'disputed') ? `${R(total(x, 'disputed'))} challenged` : 'Waiting for proof', done: recovered(x) ? `${R(recovered(x))} recovered` : `${R(x.got)} received`, due: R(x.amt) }[s] || `${R(outstanding(x))} still open`}</div>${track(x, s)}
    ${next(x, s)}<h3>Amounts</h3>${amounts(x).replace('class="card"', 'class="card" style="margin-top:0"')}
    ${x.cuts.length ? `<h3>Cuts</h3><div class="card list" style="margin-top:0">${x.cuts.map(q => `<button class="row" data-a="sheet" data-v="evidence:${q.k}"><span><b>${q.t}</b><span class="tag ${STAT[q.status][0]}">${STAT[q.status][1]}</span></span><span class="e"><b class="n">${R(q.a)}</b><span class="link m" style="color:var(--blue)">Evidence</span></span></button>`).join('')}</div>` : ''}
    ${x.log.length ? `<h3>History</h3><div class="card" style="margin-top:0"><ul class="log">${[...x.log].reverse().map(l => `<li><span class="m">${l[0]}</span><span>${l[1]}</span></li>`).join('')}</ul></div>` : ''}</main>` + act(x, s);
  }
};

/* Where a challenged cut stands, in order */
function track(x, s) {
  const at = { open: x.replied ? 2 : 0, wait: 2, info: 2, noreply: 2, stuck: 2, pending: 3, unresolved: 3, done: 4 }[s];
  if (at === undefined || (s === 'done' && !recovered(x))) return '';
  return `<ol class="track">${['Cuts checked', 'Message sent', 'They reply', 'Money received'].map((t, i) => `<li class="${i < at ? 'did' : i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}>${t}</li>`).join('')}</ol>`;
}

/* One next step per invoice */
function next(x, s) {
  const box = (t, q) => `<div class="card next"><b>${t}</b>${q || ''}</div>`, quote = x.quote ? `<p class="quote">${x.quote}</p><p class="m" style="margin-top:6px">From ${x.to}</p>` : '';
  if (s === 'due') return `<div class="card">${kv('Expect to receive', R(expected(x)))}<p class="m">After ${R(x.expTax)} tax. If they pay less, we will tell you.</p></div>`;
  if (s === 'open') return x.replied ? box('Their reply', quote) : box('Some cuts need your decision');
  if (s === 'wait') return box(`Waiting for ${x.c}`, `<p>Reply due by ${x.by}. If they miss it, this comes back to you with a follow-up ready.</p>`);
  if (s === 'info') return box('They need one more document', quote + '<p style="margin-top:8px">You shared this page with the order, so it is ready to attach.</p>');
  if (s === 'noreply') return box('No reply by 22 December', '<p>A short follow-up is ready, with the receipt attached again.</p>');
  if (s === 'stuck') return box('An email may not settle this now', (x.quote ? quote : '') + '<p style="margin-top:8px">Call their accounts team or your buyer, then record what you agreed.</p>');
  if (s === 'pending') return box('They agreed. The money has not come yet', `${quote}<p style="margin-top:8px">We will match it when it reaches your Razorpay account. It counts as recovered only then.</p>`);
  if (s === 'unresolved') return box('Left open by you', `<p>${R(outstanding(x))} stays outstanding until you settle it or accept the cut.</p>`);
  return x.tip && x.acted ? `<div class="card"><b>For next time</b><p style="margin-top:4px">${x.tip}</p></div>` : '';
}
function act(x, s) {
  if (s === 'open') return foot(go(x.replied ? `Decide on ${R(total(x, 'open'))}` : 'Check the cuts', 'check', x.id));
  if (s === 'info') return foot(go('Review reply', 'draft', 'info'));
  if (s === 'noreply') return foot(go('Review follow-up', 'draft', 'follow'));
  if (s === 'stuck') return foot(go('Record what was agreed', 'sheet', 'call'));
  if (s === 'pending') return foot(alt('It was paid another way', 'sheet', 'manual'));
  if (s === 'unresolved') return foot(go('Record what was agreed', 'sheet', 'call'));
  if (s === 'done' && x.acted) return foot(go('Back to invoices', 'home'), x.cuts.some(c => c.status === 'accepted' && c.k !== 'tax') ? alt('Reopen an accepted cut', 'reopen') : '');
  return '';
}

/* ---------- sheets ---------- */
const paper = k => { const [t, ...l] = DOCS[k]; return `<b>${t}</b>${l.map(([a, v]) => `<div><span>${a}</span>${v[0] === '*' ? `<mark>${v.slice(1)}</mark>` : v[0] === '~' ? `<span class="sign">${v.slice(1)}</span>` : `<span>${v}</span>`}</div>`).join('')}`; };
const SH = {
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
  call() { const x = cur(), a = x.cuts.filter(c => ['disputed', 'unresolved'].includes(c.status)).reduce((s, c) => s + c.a, 0); return `<h2>What did you agree on the call?</h2><p class="m">About ${R(a)} on ${x.id}</p>${alt(`They will pay ${R(a)}`, 'outcome', 'agreed')}${alt('I accept the cut', 'outcome', 'accepted')}${alt('Not settled, keep it open', 'outcome', 'unresolved')}`; },
  manual() { const x = cur(); return `<h2>Record ${R(total(x, 'agreed'))} as received?</h2><p>Use this if it came to another bank account or was adjusted on a later invoice. The history will show that you recorded it.</p>${go('Record as received', 'manual')}${alt('Not yet', 'shut')}`; }
};
const MENU = [['Home', '#23b5e8'], ['Transactions', '#5490f0', 'tx', 'swap'], ['Settlements', '#2fc274', 'settle', 'tt'], ['Invoices', '#f7d154', 'home', 'file'], ['Payment Links', '#5490f0'], ['Payment Pages', '#f0965a'], ['Payment Button', '#f7d154'], ['Route', '#2fc274'], ['Subscriptions', '#23b5e8'], ['QR Codes', '#f0965a'], ['Smart Collect', '#ef5350'], ['Magic Checkout', '#c9cedb'], ['Customers', '#f7d154'], ['Offers', '#2fc274'], ['Reports', '#ef5350'], ['Account & Settings', '#f7d154']];
const drawer = () => `<div class="drawer" data-a="scrim"><nav aria-label="Main menu"><h2>Ramesh Packaging</h2>${MENU.map(([n, c, k, i]) => `<button ${k ? `data-a="nav" data-v="${k}"` : 'disabled'} ${k === S.scr ? 'aria-current="page"' : ''}><span style="color:${c};display:flex">${icon(I[i || 'box'], 20)}</span>${n}</button>`).join('')}</nav></div>`;

/* ---------- lists ---------- */
const rows = () => S.inv.filter(x => (S.f === 'all' || status(x) === S.f) && (x.c + ' ' + x.id).toLowerCase().includes(S.q.trim().toLowerCase())).sort((a, b) => needsYou(b) - needsYou(a) || (status(a) === 'paid') - (status(b) === 'paid')).map(row).join('') || '<p class="m" style="padding:14px 0">No invoices found.</p>';
const SETTLES = { '24 Dec': '28 Dec', '28 Dec': '30 Dec', '29 Dec': '31 Dec', '31 Dec': '4 Jan', '4 Jan': '6 Jan', '5 Jan': '7 Jan', '7 Jan': '11 Jan', '8 Jan': '12 Jan' };
const payments = () => [...S.extra, { c: 'Mega Foods', d: '23 Dec', t: '3 invoices', a: S.payment.got, id: 'pay', s: '28 Dec' }, { c: 'Zenith Retail', d: '21 Dec', t: 'INV-2038', a: 88415, id: 'INV-2038', s: '23 Dec' }, { c: 'Sunrise', d: '17 Dec', t: 'INV-2036', a: 294750, id: 'INV-2036', s: '21 Dec' }, { c: 'Nova Pharma', d: '12 Dec', t: 'INV-2031', a: 227800, id: 'INV-2031', s: '15 Dec' }, { c: 'Orbit Motors', d: '10 Dec', t: 'INV-2027', a: 184864, id: 'INV-2027', s: '14 Dec' }, { c: 'Kaveri Stores', d: '2 Dec', t: 'INV-2019', a: 173847, id: 'INV-2019', s: '4 Dec' }];

/* ---------- drawing ---------- */
function draw(top) {
  const p = $('phone'), y = p.querySelector('main')?.scrollTop || 0, [name, arg] = (S.sheet || '').split(':');
  p.innerHTML = V[S.scr]() + (S.nav ? drawer() : '') + (S.sheet ? `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">${SH[name](arg)}</div></div>` : '');
  if (!top) p.querySelector('main').scrollTop = y;
  if (S.sheet) p.querySelector('.sheet').focus({ preventScroll: true }); else if (top) p.querySelector('h2').focus({ preventScroll: true });
  save();
}
const drawPush = () => { const n = S.push; $('push').innerHTML = n ? `<div class="push"><p class="m">Razorpay · ${n.d}</p><b>${n.t}</b><p>${n.s}</p><div class="acts"><button data-a="later">Later</button><button data-a="see">Open</button></div></div>` : ''; };
const show = (scr, id) => { S.scr = scr; if (id) S.id = id; S.sheet = null; S.nav = 0; draw(1); };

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
  const end = '\n\nRegards,\nRamesh\nRamesh Packaging';
  if (kind === 'advice') return `Hello,\n\nThank you for the payment of ${R(x.got)}, ref MEGA-88214.\n\nCould you please send the payment advice? We need the invoice numbers and the reason for each cut.\n\nA reply by ${by} would help us close these invoices.` + end;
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
function pump() { clearTimeout(timer); if (S.queue.length && !S.push) timer = setTimeout(deliver, S.queue[0].type === 'hello' ? 2500 : 4500); }
function deliver() {
  if (S.push) return; const e = S.queue.shift(); if (!e) return; save();
  if (e.type === 'hello') { if (S.payment.st !== 'new' || S.scr === 'pay') return; S.push = { id: 'open-pay', d: 'now', t: `${R(S.payment.got)} received from Mega Foods`, s: `${R(24000)} less than expected. Tap to see why` }; }
  else if (e.type === 'advice') S.push = { id: 'pay', d: '24 Dec', t: 'Mega Foods sent the payment advice', s: 'Open it to see what was cut' };
  else { const x = get(e.id), d = DATES[Math.min(x.clock = (x.clock ?? -1) + 1, DATES.length - 1)]; S.push = { id: x.id, d, ...(e.type === 'pay' ? paid(x, d) : reply(x, d)) }; }
  save(); drawPush();
  const typing = document.activeElement?.id === 'body';
  if (!typing && !S.sheet && ['home', 'tx', 'settle', 'inv'].includes(S.scr) && document.activeElement?.id !== 'q') draw();
}
function paid(x, d, own) {
  const a = total(x, 'agreed'); x.cuts.forEach(c => { if (c.status === 'agreed') c.status = 'recovered'; });
  x.got += a; x.quote = null; if (!own) S.extra.unshift({ c: x.c, d, t: x.id, a, id: x.id, s: SETTLES[d] }); x.log.push([d, own ? `You recorded ${R(a)} as received` : `${R(a)} received and matched to this invoice`]);
  return { t: `${R(a)} received from ${x.c}`, s: `Added to ${x.id}` };
}
const proofCut = (c, why, ev, doc) => Object.assign(c, { status: 'open', dec: null, rec: 'accept', blur: false, why, evidence: ev, doc });
function reply(x, d) {
  x.replied = 1;
  if (x.id === 'INV-2031') { x.cuts[0].status = 'agreed'; x.quote = 'Thank you. The rate was wrong in our system. We will add ₹8,000 to the next payment.'; x.log.push([d, 'Nova Pharma agreed to pay ₹8,000']); enqueue(x.id, 'pay'); return { t: 'Nova Pharma agreed to ₹8,000', s: 'It will come with their next payment' }; }
  if (x.id === 'INV-2027') { x.flag = 'stuck'; x.quote = null; x.log.push([d, 'No reply to your follow-up']); return { t: 'Orbit Motors has not replied', s: 'A call may work better now' }; }
  const sent = x.cuts.filter(c => ['disputed', 'asked'].includes(c.status)), short = sent.find(c => c.k === 'short');
  if (short) {
    const i = x.cuts.indexOf(short), wrong = short.status;
    x.cuts.splice(i, 1, { ...short, k: 'short80', t: '80 boxes miscounted', a: 20000, status: 'agreed', why: 'They counted again and agreed these boxes arrived.', they: '80 boxes were our counting mistake' },
      { ...short, k: 'crushed', t: '16 boxes damaged', a: 4000, status: 'open', dec: null, rec: 'ask', they: '16 boxes were crushed, found on unpacking',
        why: 'This is a new reason. The receipt says “no damage”, but damage can be found later. They sent no photos.',
        evidence: [['ok', 'Receipt says 1,840 boxes, no damage', 'Delivery receipt, 5 Dec'], ['gap', 'A receipt at the gate may miss crushed boxes', 'Damage can be found on unpacking'], ['gap', 'No photos or damage report', 'Clause 9 asks for them within 7 days']] });
    x.quote = 'We counted again. 80 boxes were our mistake, so we will add ₹20,000 to the next payment. The other 16 boxes were crushed, so we cannot pay for those.';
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
  if (again.length) { x.flag = 'stuck'; x.quote = 'We have shared our proof and cannot change this.'; x.log.push([d, `${x.c} rejected ${R(again.reduce((s, c) => s + c.a, 0))} again`]); if (total(x, 'agreed')) enqueue(x.id, 'pay'); return { t: `${x.c} said no again`, s: `${R(outstanding(x) - total(x, 'agreed'))} is not agreed` }; }
  x.quote = sent.some(c => c.k === 'crushed') ? 'Please see the attached photos of the 16 crushed boxes, taken on 7 December.' : 'Please see the attached proof. We cannot reverse this cut.';
  x.log.push([d, `${x.c} sent proof for ${R(sent.reduce((s, c) => s + c.a, 0))}`]);
  return { t: `${x.c} sent proof`, s: 'We have checked it. Our suggestion has changed' };
}

/* ---------- actions ---------- */
const today = x => x.clock >= 0 ? DATES[Math.min(x.clock, DATES.length - 1)] : '23 Dec';
const after = x => { x.acted = 1; if (total(x, 'agreed') && !S.queue.some(q => q.id === x.id && q.type === 'pay')) enqueue(x.id, 'pay'); show('inv', x.id); };
const A = {
  open(v) { S.from = S.scr; show('inv', v); }, pay() { show('pay'); }, chip(v) { S.f = v; draw(); }, grp(v) { S.op = S.op === v ? null : v; draw(); }, nav(v) { S.root = v; S.from = null; S.f = 'all'; S.q = ''; show(v); }, menu() { S.nav = 1; draw(); },
  home() { S.from = null; S.root = 'home'; S.f = 'all'; S.q = ''; show('home'); },
  back() { clearInterval(stepper); const m = S.scr; if (m === 'mail') return S.mail.kind === 'advice' ? show('pay') : show(S.mail.kind === 'dispute' ? 'check' : 'inv'); if (m === 'read') { split(); return show('pay'); } if (m === 'inv' && S.from === 'pay') { S.from = null; return show('pay'); } show(m === 'check' && !cur().hidden && (cur().replied || S.payment.lines.indexOf(S.id) < 0) ? 'inv' : m === 'check' ? 'pay' : S.root); },
  sheet(v) { S.sheet = v; draw(); }, shut() { S.sheet = null; S.nav = 0; draw(); },
  file(v) { if (v === 'wrong') { S.sheet = 'wrong'; return draw(); } read(); },
  check(v) { show('check', v); },
  dec(v) { const [k, d] = v.split(':'); cur().cuts.find(c => c.k === k).dec = d; draw(); $('phone').querySelector(`[data-v="${v}"]`).focus({ preventScroll: true }); },
  photo(k) { const x = cur(), c = x.cuts.find(q => q.k === k); proofCut(c, 'Now we can read it. Your driver noted 46 wet, torn boxes, so the evidence supports this cut.', [['ok', 'Driver’s note: 46 boxes wet, torn', 'Clearer photo, shared by you'], ['gap', 'No purchase order for this invoice', 'We cannot check the damage terms']], 'blurred'); x.log.push([today(x), 'You added a clearer photo of the receipt']); draw(); },
  draft(kind) { const x = kind === 'advice' ? S.payment : cur(), by = REPLY_BY[(x.clock ?? -1) + 1]; S.mail = { kind, fix: 'next', by, subject: kind === 'advice' ? 'Payment advice for ref MEGA-88214' : `${kind === 'dispute' && !picked(x, 'dispute').length ? 'Question about a cut on' : 'Please review a cut on'} ${x.id}`, txt: compose(x, kind, 'next', by) }; show('mail'); },
  fix(v) { const m = S.mail, a = R(picked(cur(), 'dispute').reduce((s, c) => s + c.a, 0)), old = FIX[m.fix].replace('%s', a), now = FIX[v].replace('%s', a); m.txt = m.txt.includes(old) ? m.txt.replace(old, now) : m.fix === v ? m.txt : m.txt + '\n\n' + now; m.fix = v; draw(); },
  send() {
    const m = S.mail; if (m.kind === 'advice') { S.payment.st = 'wait'; enqueue('pay', 'advice'); return show('pay'); }
    const x = cur(), D = picked(x, 'dispute').reduce((s, c) => s + c.a, 0), Q = picked(x, 'ask').reduce((s, c) => s + c.a, 0);
    if (m.kind === 'dispute') { x.cuts.forEach(c => { if (c.status === 'open') { const p = c.dec || c.rec; c.status = { accept: 'accepted', dispute: 'disputed', ask: 'asked' }[p]; } }); x.log.push([today(x), D ? `You challenged ${R(D)}` : `You asked for proof of ${R(Q)}`]); }
    else x.log.push([today(x), m.kind === 'info' ? 'You sent the signed order page' : 'You sent a follow-up']);
    x.flag = null; x.by = m.by; x.acted = 1; x.quote = null; S.mail = null; enqueue(x.id, 'reply'); show('inv');
  },
  accept() { const x = cur(), a = total(x, 'open'); x.cuts.forEach(c => { if (c.status === 'open') c.status = 'accepted'; }); x.log.push([today(x), `You accepted ${R(a)}`]); x.quote = null; after(x); },
  outcome(v) { const x = cur(), cs = x.cuts.filter(c => ['disputed', 'unresolved'].includes(c.status)), a = cs.reduce((s, c) => s + c.a, 0); cs.forEach(c => { c.status = v; }); x.flag = null; x.quote = null; x.log.push([today(x), { agreed: `On a call, they agreed to pay ${R(a)}`, accepted: `You accepted ${R(a)}`, unresolved: `${R(a)} left open` }[v]]); after(x); },
  manual() { const x = cur(); S.queue = S.queue.filter(q => !(q.id === x.id && q.type === 'pay')); paid(x, today(x), 1); x.acted = 1; show('inv'); },
  reopen() { const x = cur(); x.cuts.forEach(c => { if (c.status === 'accepted' && c.k !== 'tax') { c.status = 'open'; c.dec = null; } }); x.log.push([today(x), 'You reopened a cut']); show('check'); },
  later() { S.push = null; drawPush(); save(); pump(); }, see() { const id = S.push.id; S.push = null; drawPush(); if (id === 'open-pay') show('pay'); else if (id === 'pay') read(); else show('inv', id); pump(); }
};
function split() { S.payment.st = 'split'; S.payment.lines.forEach(id => { get(id).hidden = false; }); S.queue = S.queue.filter(q => q.type !== 'advice'); }
function read() { S.n = 0; show('read'); clearInterval(stepper); stepper = setInterval(() => { if (++S.n > 4) { clearInterval(stepper); split(); show('pay'); } else draw(); }, 550); }

const click = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (b.dataset.a === 'scrim') { if (e.target === b) A.shut(); return; } A[b.dataset.a](b.dataset.v); };
$('phone').addEventListener('click', click); $('push').addEventListener('click', click);
$('phone').addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; $('rows').innerHTML = rows(); save(); } if (e.target.id === 'body') { S.mail.txt = e.target.value; save(); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && (S.sheet || S.nav)) A.shut(); });
$('restart').addEventListener('click', () => { clearTimeout(timer); clearInterval(stepper); S = fresh(); drawPush(); draw(1); pump(); });
window.__check = () => S.inv.filter(x => !balances(x)).map(x => x.id); /* used by the tests: must be empty */

/* On a laptop the phone keeps its shape and scales down to fit a short window */
const fit = () => { document.querySelector('.device').style.zoom = innerWidth > 700 ? Math.max(.78, Math.min(1, (innerHeight - 76) / 800)) : 1; };
addEventListener('resize', fit); fit();

if (S.scr === 'read') read(); else draw(1);
drawPush(); pump();
})();
