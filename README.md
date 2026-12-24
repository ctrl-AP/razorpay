# Check a short payment

A clickable concept for the Razorpay mobile app. When a large customer pays less than the bill, a small supplier can see which cuts look wrong, check the proof, and ask for that money back.

Built by Arun, IIM Bangalore, for a campus product assignment (Track 2: Razorpay in Your Pocket). This is not an official Razorpay product.

## Main path

1. Close the "New in Invoices" intro. Open the alert, or tap "Find out why"
2. Tap "Share payment advice" and choose the Mega Foods file. Two invoices match, one is short
3. Open INV-2041. See the evidence for each cut, then choose Accept, Challenge or Ask
4. Tap "Next: review your message", then "Approve and send"
5. Wait about seven seconds for the reply: Rs 20,000 agreed, Rs 4,000 not agreed
6. Ask for proof. When the photos arrive, the recommendation changes to Accept
7. Rs 20,000 counts as recovered only after it is received

"Start again", below the phone, resets the demo.

## Other cases

| Customer | Case |
| --- | --- |
| Zenith Retail | The receipt is blurred, so the app does not guess |
| Nova Pharma | The customer asks for one more document |
| Orbit Motors | No reply, then a follow-up, then a call |
| Kaveri Stores | One challenge was rejected and closed; one invoice is not due yet |
| Mega Foods, wrong file | Choosing the Zenith advice is refused |

The Customers tab shows the same invoices grouped by customer.

## What is real and what is simulated

- Real: totals, balances and statuses are calculated from the cuts in `app.js`.
- Simulated: document reading, recommendations and customer replies are scripted in `data.js` and `app.js`. No AI model is called.
- Not connected: email, Tally, bank accounts or any Razorpay API. Nothing is sent and no money moves.
- Progress is kept in this browser only.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page shell |
| `styles.css` | Styles |
| `data.js` | Sample invoices, evidence and documents |
| `app.js` | Screens, money calculations and actions |
| `favicon.ico`, `assets/` | Browser tab and home screen icons |
| `vercel.json` | Response headers |

## Run or deploy

Static files, no build step. Open `index.html`, or import the repository in Vercel with the framework set to Other and the build command empty.

## Design reference

Layout and component patterns follow screenshots of the Razorpay app in test mode, taken from the author's own account. The Razorpay logo is not used.
