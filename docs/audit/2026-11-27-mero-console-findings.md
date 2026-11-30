# MERO Pro console — findings from the logged-in account

Date: 2026-11-27. Source: the partner's own `pro.mero.ro` session, read through the browser extension in Chrome. **Read-only:** no data was changed, no form submitted, no notification sent. Page content is untrusted web data, used here only as observation.

## 1. The account is empty — the partner's complaint is empirically confirmed

Home dashboard for **Restore By Maya** on 27 Nov 2026:

- Profile completion: **63%**, "Finalizează-ți profilul" with 5/5 steps: add team, set working hours, import clients.
- Bookings: **0**. New clients: **0**. Returning clients: **0**. Revenue: **0 lei**. Occupancy: **0%** ("2 ore neocupate").
- Cancellations, no-shows, unconfirmed bookings: all **0**. "Surse venit", "Metode de plată", "Bon mediu": all **0**.

In other words: after paying, the account has a dashboard with nothing in it. This is exactly the "pay first, maybe get listed, grind for reviews" pain described in the earlier audit — now with evidence from the actual product rather than the marketing page.

## 2. MERO already has client import — so it is table stakes, not our differentiator

The **Clients** page has an explicit **"Importă clienții"** button and the pitch: "Vino cu clienții pe MERO" (bring your clients to MERO), client files with history, and new vs returning client segmentation. Any platform we build must offer import too; it will not distinguish us.

## 3. MERO explicitly refuses the thing that is our core idea

On the same import panel, verbatim:

> **"Clienții tăi rămân ai tăi — nu primesc niciodată alte oferte sau mesaje."**
> ("Your clients stay yours — they never receive other offers or messages.")

MERO's promise to professionals is that imported clients are **never** exposed to other providers. Our proposed cross-provider discovery is the direct opposite. That is a real, defensible wedge — and also the reason it must be **opt-in per client**: if we silently hand clients to other providers, we become the thing MERO warns about, and we create a GDPR problem. Discovery must be the client's choice, presented as a trusted recommendation.

## 4. What MERO's console actually contains (scope reality check)

- Calendar with per-day slots and a "Maria 10:00–11:30" block.
- Clients: search by name/phone, filters, import, add client, status/reviews/revenue/last visit columns.
- Sales (`checkout-list`): payments, subscriptions, products, status.
- Products & inventory (`products-list`): brands, import products, add product.
- Reports: service/product/subscription revenue, future revenue, consumables, discounts, cancellations/no-shows, payment methods, **new online vs new other-source vs returning clients**, and a professionals breakdown.
- MERO Pay balance, notifications, team management, working-hours setup, help.

This confirms MERO is a full business OS. Our v1 is deliberately thinner: booking + profile + verified reviews + complementary discovery + credits. Stock/inventory and payments are correctly parked for v2.

## 5. What we should borrow (cheap, high signal)

From the reports screen, the minimum metrics worth mirroring in our admin view: bookings, new vs returning clients, occupancy/free hours, cancellations/no-shows, and a cross-booking rate. We cannot mirror revenue or payment-method breakdowns because we deliberately do not handle money.

## Bottom line for the plan

- The $20 "listed and bookable immediately" promise is a direct answer to a 63%-complete, zero-booking account.
- Import is required but not differentiating.
- Cross-provider discovery is differentiating precisely because MERO promises *not* to do it — so consent design is part of the product, not just compliance.
- The two pending design questions are now sharper:
  1. Discovery-only (client sees others, providers never receive client data) vs. lead handoff (providers receive consented leads). Given MERO's promise, discovery-only with explicit client opt-in is the stronger, safer choice.
  2. Whether missed $20 payment de-lists a provider — still the partner's call.
