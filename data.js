/* Sample data only. Every company, document and reply here is invented.
   In a real product: `why`, `evidence` and `rec` would come from the AI step;
   every amount and total is calculated by plain code in app.js.

   Status belongs to each cut, not the invoice:
     open -> accepted
     open -> disputed | asked -> agreed | open again (rejected or proof sent) | unresolved
     agreed -> recovered (money received) | adjusted (on a later invoice)
   `ch` marks a cut he questioned, so the money card can always add up. */
const DATES = ['24 Dec', '28 Dec', '29 Dec', '31 Dec', '4 Jan', '5 Jan', '7 Jan', '8 Jan'];
const REPLY_BY = ['28 December', '31 December', '4 January', '7 January', '8 January', '11 January'];

const taxCut = (id, base, tax, status = 'open') => ({
  k: 'tax', t: 'Tax (TDS)', a: tax, status, rec: 'accept',
  they: 'TDS on purchase of goods, 0.1%',
  why: 'The rate and amount match. It is not a loss: it should become your tax credit.',
  term: 'Tax rule: 0.1% of the value before GST, once a buyer has bought over ₹50 lakh from you in the year.',
  evidence: [
    ['ok', `0.1% of ₹${base.toLocaleString('en-IN')} is ₹${tax}`, `Calculated from invoice ${id}`],
    ['ok', 'You have billed this customer over ₹50 lakh this year', 'Your invoices in this app'],
    ['gap', 'We cannot see if they have paid this tax to the government', 'Check your tax credit statement']],
  doc: 'invoice'
});

const seed = () => ({
  payment: { id: 'PAY-7731', c: 'Mega Foods', got: 930179, st: 'new', lines: ['INV-2041', 'INV-2039', 'INV-2051'] },
  inv: [
    { id: 'INV-2041', c: 'Mega Foods', to: 'accounts@megafoods.example', amt: 460000, got: 421810, on: '23 Dec', hidden: true,
      pattern: 'Mega Foods has cut for missing boxes on 4 of your last 6 invoices.',
      tip: 'Mega Foods often cuts for missing boxes. At the next delivery, photograph the signed receipt and the stacked boxes.',
      docs: ['Invoice INV-2041', 'Purchase order MF-4471', 'Signed delivery receipt, 5 Dec', 'Payment advice, 23 Dec'],
      log: [['5 Dec, 6:20 pm', 'You added the order and the delivery receipt'], ['23 Dec, 11:05 am', '₹4,21,810 received']],
      cuts: [
        { k: 'short', t: '96 boxes short', a: 24000, status: 'open', rec: 'dispute',
          they: 'Received 1,744 of 1,840 boxes',
          why: 'Their store signed for all 1,840 boxes. The first mention of a shortage we can see is this payment advice, 18 days after delivery.',
          term: 'Order MF-4471, clause 9: report shortages or damage within 7 days, with a count sheet or photos.',
          evidence: [
            ['ok', 'Receipt signed by S. Kulkarni: 1,840 boxes, no damage', 'Delivery receipt, 5 Dec, shared by you'],
            ['no', 'Their advice says 1,744 were received', 'Payment advice, 23 Dec, shared by you'],
            ['gap', 'No shortage report or count sheet in your files', 'If they sent one by 12 Dec, this could change']],
          doc: 'receipt' },
        { k: 'late', t: '3 days late', a: 13800, status: 'open', rec: 'accept',
          they: 'Late delivery penalty, 3 days at 1%',
          why: 'The order allows this penalty, and the dates and the sum both match.',
          term: 'Order MF-4471, clause 7: 1% of order value for each day late, up to 5%.',
          evidence: [
            ['ok', 'Due 2 Dec, delivered 5 Dec', 'Purchase order and delivery receipt'],
            ['ok', '3 days at 1% of ₹4,60,000 is ₹13,800', 'Calculated'],
            ['gap', 'No message agreeing a later date in your files', 'If they agreed one, challenge this cut']],
          doc: 'order' },
        taxCut('INV-2041', 389831, 390)] },
    { id: 'INV-2039', c: 'Mega Foods', amt: 188800, got: 188640, on: '23 Dec', hidden: true, docs: ['Invoice INV-2039', 'Payment advice, 23 Dec'],
      log: [['23 Dec, 11:05 am', '₹1,88,640 received, as expected']], cuts: [taxCut('INV-2039', 160000, 160, 'accepted')] },
    { id: 'INV-2051', c: 'Mega Foods', amt: 320000, got: 319729, on: '23 Dec', hidden: true, docs: ['Invoice INV-2051', 'Payment advice, 23 Dec'],
      log: [['23 Dec, 11:05 am', '₹3,19,729 received, as expected']], cuts: [taxCut('INV-2051', 271186, 271, 'accepted')] },
    { id: 'INV-2038', c: 'Zenith Retail', to: 'payables@zenithretail.example', amt: 100000, got: 88415, on: '21 Dec',
      tip: 'Ask your driver for a clear, close photo of the signed receipt.',
      docs: ['Invoice INV-2038', 'Delivery receipt, 3 Dec', 'Payment advice, 21 Dec'],
      log: [['21 Dec, 2:40 pm', '₹88,415 received'], ['21 Dec, 6:15 pm', 'You shared the payment advice'], ['21 Dec, 6:16 pm', 'AI compared 2 cuts with your documents']],
      cuts: [
        { k: 'dam', t: '46 boxes damaged', a: 11500, status: 'open', rec: 'ask', blur: true,
          they: 'Damaged on arrival, 46 boxes',
          why: 'We cannot tell. The note on your delivery receipt is too blurred to read.',
          term: 'We have no purchase order for this invoice, so we cannot check the damage terms.',
          evidence: [
            ['gap', 'Receipt has a handwritten note we cannot read', 'Delivery receipt, 3 Dec, shared by you'],
            ['gap', 'They sent no photos of the damage', 'Payment advice, 21 Dec']],
          doc: 'blurred' },
        taxCut('INV-2038', 84746, 85)] },
    { id: 'INV-2031', c: 'Nova Pharma', to: 'ap@novapharma.example', amt: 236000, got: 227800, on: '12 Dec', flag: 'info', turn: 1,
      tip: 'Nova Pharma asks for the signed order each time. We will attach it from the start.',
      quote: 'Please send the signed order page that shows the ₹59 rate. Our system has ₹57.',
      docs: ['Invoice INV-2031', 'Purchase order NP-771', 'Payment advice, 12 Dec'],
      log: [['12 Dec, 1:10 pm', '₹2,27,800 received'], ['14 Dec, 9:30 am', 'You approved a challenge of ₹8,000'], ['14 Dec, 9:30 am', 'Message sent to ap@novapharma.example'], ['22 Dec, 4:05 pm', 'Nova Pharma asked for the signed order page']],
      by: '21 December', fix: 'next', need: 'They want the signed order page', say: 'Their system shows ₹57 a box. Your signed order shows ₹59, so this page should settle it.',
      cuts: [
        { k: 'rate', ch: 1, was: 'disputed', t: 'Price difference', a: 8000, status: 'disputed', rec: 'dispute',
          they: 'Paid at ₹57 a box, not ₹59', why: 'The signed order shows ₹59 a box for 4,000 boxes.',
          term: 'Order NP-771, page 2: ₹59 a box including GST.',
          evidence: [['ok', 'Signed order shows ₹59 a box', 'Purchase order NP-771, shared by you'], ['ok', '4,000 boxes at ₹2 less is ₹8,000', 'Calculated']], doc: 'rate' },
        taxCut('INV-2031', 200000, 200, 'accepted')] },
    { id: 'INV-2027', c: 'Orbit Motors', to: 'finance@orbitmotors.example', amt: 188800, got: 184864, on: '10 Dec', by: '22 December', fix: 'next', flag: 'noreply', turn: 1,
      docs: ['Invoice INV-2027', 'Purchase order OM-208', 'Signed delivery receipt, 24 Nov', 'Payment advice, 10 Dec'],
      log: [['10 Dec, 12:30 pm', '₹1,84,864 received'], ['15 Dec, 8:45 pm', 'You approved a challenge of ₹3,776'], ['15 Dec, 8:45 pm', 'Message sent to finance@orbitmotors.example'], ['23 Dec, 9:00 am', 'No reply recorded by 22 December']],
      cuts: [
        { k: 'late2', ch: 1, was: 'disputed', t: '2 days late', a: 3776, status: 'disputed', rec: 'dispute',
          they: 'Late delivery, 2 days at 1%', why: 'The receipt shows delivery on 24 Nov, the due date in the order.',
          term: 'Order OM-208, clause 5: 1% for each day after 24 Nov.',
          evidence: [['ok', 'Receipt signed on 24 Nov', 'Delivery receipt, shared by you'], ['ok', 'Order due date is 24 Nov', 'Purchase order OM-208']], doc: 'ontime' },
        taxCut('INV-2027', 160000, 160, 'accepted')] },
    { id: 'INV-2049', c: 'Kaveri Stores', amt: 177000, got: 0, due: '2 Jan', expTax: 150, cuts: [], log: [], docs: ['Invoice INV-2049'] },
    { id: 'INV-2052', c: 'Northline', amt: 141600, got: 0, due: '7 Jan', expTax: 120, cuts: [], log: [], docs: ['Invoice INV-2052'] },
    { id: 'INV-2019', c: 'Kaveri Stores', amt: 180000, got: 173847, on: '2 Dec', docs: ['Invoice INV-2019', 'Payment advice, 2 Dec', 'Their count sheet, 28 Nov'],
      log: [['2 Dec, 3:20 pm', '₹1,73,847 received'], ['4 Dec, 7:10 pm', 'You approved a challenge of ₹6,000'], ['9 Dec, 11:25 am', 'Kaveri Stores rejected it. Their count sheet was signed by your driver'], ['9 Dec, 5:50 pm', 'You accepted the cut and closed the invoice']],
      cuts: [{ k: 'short', ch: 1, was: 'disputed', t: '24 boxes short', a: 6000, status: 'accepted', rec: 'accept', they: 'Received 696 of 720 boxes',
        why: 'Their count sheet, signed by your driver, shows 24 boxes missing.', term: 'Order KS-118: pay for boxes received.',
        evidence: [['no', 'Your receipt showed 720 boxes', 'Delivery receipt'], ['ok', 'Their count sheet shows 696, signed by your driver', 'Sent by Kaveri Stores, 9 Dec']], doc: 'count' },
        taxCut('INV-2019', 152542, 153, 'accepted')] },
    { id: 'INV-2036', c: 'Northline', amt: 295000, got: 294750, on: '17 Dec', docs: ['Invoice INV-2036', 'Payment advice, 17 Dec'],
      log: [['17 Dec, 10:35 am', '₹2,94,750 received, as expected']], cuts: [taxCut('INV-2036', 250000, 250, 'accepted')] }
  ]
});

/* Mock documents shown in the viewer: title, then label / value lines. '*' marks the highlighted value. */
const DOCS = {
  receipt: ['Delivery receipt, 5 Dec', ['Order', 'MF-4471'], ['Boxes received', '*1,840'], ['Condition', '*No damage'], ['Signed', '~S. Kulkarni']],
  order: ['Purchase order MF-4471', ['Deliver by', '*2 Dec'], ['Clause 7', '*1% a day late, up to 5%'], ['Clause 9', 'Report shortages in 7 days']],
  invoice: ['Your invoice', ['TDS rate on advice', '0.1%'], ['Worked out on', '*Value before GST']],
  blurred: ['Delivery receipt, 3 Dec', ['Boxes', '400'], ['Driver note', '*46 boxes wet, torn'], ['Signed', '~A. Rao']],
  rate: ['Purchase order NP-771, page 2', ['Boxes', '4,000'], ['Rate including GST', '*₹59 a box'], ['Signed', '~Nova Pharma']],
  ontime: ['Delivery receipt, 24 Nov', ['Order', 'OM-208'], ['Delivered', '*24 Nov'], ['Signed', '~P. Nair']],
  count: ['Kaveri Stores count sheet, 28 Nov', ['Boxes counted', '*696 of 720'], ['Signed by driver', '~Raju']],
  photos: ['Damage report, 7 Dec', ['Boxes crushed', '*16'], ['Found', 'On unpacking'], ['Photos attached', '*4']],
  reply: ['Reply from customer', ['Document', '*Sent as proof']]
};
