# Deliver Once

**00:00 · Did the reader pay twice?**  
A reader pays for one book in two parts. How many passes should the shop issue?  
_Simulated checkout_

**00:09 · A repeat notice**  
The same payout notice arrives again. The reader keeps one pass.  
_Simulated checkout_

**00:18 · A second payment**  
A third deposit pays for the whole book again. This time the shop has extra money.  
_Simulated checkout_

**00:27 · Three deposits, two payouts**  
The first two deposits settled together. The third produced a separate credit.  
_Simulated checkout_

**00:36 · One pass, one review**  
The shop flags the extra payment for review. It does not issue another pass.  
_Simulated checkout_

**00:45 · A notice without a receipt**  
Remove the receipt. A message saying the order was paid cannot unlock the book.  
_Missing receipt test_

**00:54 · Restore the credit**  
The shop matches the payout to a confirmed credit. Now the book opens.  
_Simulated checkout_

**01:03 · Check the signed lists**  
Hinkal’s signed lists pass. Reusing one test credit on a second order fails.  
_Saved Hinkal data_

**01:12 · What the shop checks**  
Hinkal supplies the payout record in this design. The shop decides when to deliver.  
_Design review_

**01:21 · Why payments are off**  
The hardware report differed from the reference. We kept live payments disabled.  
_Saved hardware check_

**01:30 · Two independent reads**  
Two nodes agreed on the token details. We made no mainnet payment.  
_Saved BNB records_

**01:39 · What remains visible**  
Both services see the order. Timing can still give other observers clues.  
_Privacy limits_

**01:48 · One event arrives twice**  
Watch all four totals as the same notice returns. None of them changes.  
_Simulated checkout_

**01:57 · A second credit**  
Now add a separate test payment. The review count rises. Access stays the same.  
_Simulated checkout_

**02:06 · Open the book**  
Choose Replay this order. Can you spot the moment the reader pays twice?  
_Interactive demo_

[Try the app](https://deliver-once-kyuminkim.vercel.app/)
