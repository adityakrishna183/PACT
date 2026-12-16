# PACT | Supplier negotiation with a memory

A purchasing team can review an old invoice and still miss the most expensive detail. The supplier delivered late. PACT puts the last agreed price, the tactic that worked and the delivery record beside the next offer. The buyer reviews every decision. The demo never contacts a supplier or places a purchase.

## Live walkthrough

1. Open **Memory replay**. Select **Verify bank now** in the cloud version. The saved report covers 150 fictional orders from 20 suppliers. Verification checks the live bank independently. The bank can contain additional agreements or a verification record.
2. Open **Negotiations** and choose **Vertex Electronics**. If the quote is closed, select **New quote for supplier**. The quote is ₹60,000 each for 500 laptops. Turn memory off to see the generic ₹57,000 target. Switching on starts the review. Wait for **Hindsight** before presenting its result.
3. For a fresh dataset, open **PO-004** in the explanation. The last 400 laptops cost ₹54,000 each. Delivery was 12 days late. **PO-003** was eight days late. PACT tests a 2% discount for higher volume and rounds to ₹52,900. The initial bid is ₹51,300. The AI suggests how to negotiate, while the calculation and the source records are inspectable.
4. Select **Simulate offer**. The seller receives the structured offer, tactic and commercial terms. It chooses a concession without seeing the private budget. The reply changes between runs. A response marked as a rule fallback means the AI response was unavailable or invalid.
5. Select **Record deal** and enter a fictional lesson. For pending deliveries, leave days late blank. Start **New quote for supplier**, save it, and show the new order ID in the evidence. A higher target may be more realistic. The learning is the new evidence and resulting decision, not a promise of a lower price.
6. Return to **Memory replay**. Compare targets with the recorded outcomes and point out where history made the estimate worse. Change the supplier or open any reference. If the network is unavailable, use the recorded replay and clearly identify it as a past run.

## What Hindsight does

The initial import assigns each synthetic purchase a stable order ID and a supplier/product tag. Preload verifies the exact source text, scope and presence of extracted memory units. Hindsight retrieves candidate IDs for the supplier and item. The app checks those IDs against source records and rejects quantities outside half to double the quote. A missing result is shown honestly. When the service fails, the app labels any local fallback. Hindsight reflects on the orders, and Groq receives the reviewed facts for advice. A separate Groq request takes the seller's side. Closing the deal adds a new locally recorded outcome to Hindsight. This is persistent memory, not training new model weights.

## How to read the results

For each of the 20 suppliers, the replay requests order IDs from Hindsight. It uses the same price rules as the negotiation room. Each target sees only earlier comparable records. The agreed price for that order is used only to score the target. This is a retrospective replay over a preloaded bank, not 150 time-isolated AI sessions. No seller replies or generated commentary enter the arithmetic.

| Sample | Orders | Average gap without memory | Average gap with memory |
| --- | ---: | ---: | ---: |
| All fictional orders | 150 | ₹829.50 | ₹750.53 |
| Orders with comparable history | 107 | ₹827.06 | ₹716.36 |

Across all orders, 58 estimates were closer, 44 were unchanged and 48 were worse. The average absolute gap per unit fell by 9.5%. This is target accuracy on a synthetic dataset. It does not establish savings, causation or effectiveness with real suppliers. There is no live email, tax handling or automated contracting. A real deployment would need authentication, access controls, comparable specifications and approval policies.

The captioned video replays two actual service tests. The Vertex price comparison uses the seeded supplier. The supplier and repeat-order segment uses a separate fictional verification account to avoid altering the demo. The video is a visual reconstruction of those results.
