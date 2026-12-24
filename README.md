# Short payment check

A clickable concept for the Razorpay mobile app. When a large customer pays less than expected, a small supplier can see why, check each cut against the evidence, and challenge the ones that look wrong.

Built for a campus product assignment. This is not an official Razorpay product.

## Main path (about two minutes of taps)

1. Open the payment notification, or tap "Find out why" on Invoices. It also starts from Transactions. Mega Foods sent one transfer for three invoices, Rs 24,000 less than expected
2. Share payment advice > choose the Mega Foods file. Two invoices match, one does not
3. See what was cut on INV-2041. Open the evidence for each cut
4. Challenge Rs 24,000: review the message, then approve and send
5. After about five seconds, open the reply: Rs 20,000 agreed, Rs 4,000 rejected
6. Ask for proof. When the photos arrive, the suggestion changes to Accept
7. The invoice shows Rs 20,000 recovered only after that money is received

## Other cases

| Customer | Case |
| --- | --- |
| Zenith Retail | Blurred receipt, so the app does not guess |
| Nova Pharma | Customer asks for one more document |
| Orbit Motors | No reply, follow-up, then a call |
| Kaveri Stores (Paid) | Challenge rejected, nothing recovered |
| Mega Foods, wrong file | Choosing the Zenith advice is refused |

## What is real and what is simulated

- Real: every total, balance and status is calculated from the cuts in `app.js`.
- Simulated: document reading, evidence matching, suggestions and customer replies are scripted in `data.js` and `app.js`. No AI model is called.
- Not connected: email, Tally, bank accounts or any Razorpay API. Nothing is sent and no money moves.
- Progress is kept in this browser only. "Start again" clears it.

## Run it

Static files, no build step. Open `index.html`, or run `npx serve .`

## Design reference

Layout and component patterns follow screenshots of the Razorpay app in test mode, taken from the author's own account. The Razorpay logo is not used.
