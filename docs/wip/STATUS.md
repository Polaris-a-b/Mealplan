# Status: paused on 16 December 2026

This branch is a safe copy of the work so far. It will move to its own repository later.

## What is here

- **The app** (Expo, for iPhone, Android and web). Every screen is built and linked. Without
  Supabase keys it runs on a built-in mock backend with sample data. See `README.md`.
- **The backend** (Supabase edge functions and SQL limits). It has never been deployed. See
  `docs/BACKEND.md` for the limits, the cost plan and how to deploy it.
- **The website** (`website/`): a landing page and the app demo. `npm run build:website` writes
  it to `dist-website/`.
- **The design**: the design notes in `design/DESIGN.md` and the clickable prototype boards in
  `design/prototype/`. The boards open in the Claude canvas, which provides `support.js`.
- **Screenshots** in `docs/screens/` and `docs/website-shots/`.

## Paused: "Plan my days" (supporter feature)

The AI plans several days of meals, so you shop once. Whatever you buy and don't use carries
over into the next plan.

- The spec is complete: `docs/plan-feature-spec.md`. It is the source of truth for the types,
  the planner rules, the screens, the copy and the backend limits.
- The build was stopped before it wrote any code. Its first two steps were still reading.
- The build script is `docs/wip/plan-my-days.workflow.js`. It runs these phases:
  1. Planner core and prototype boards.
  2. App and backend.
  3. Two reviews.
  4. Fixes.
  5. Website, then a full click-through.

  Its temporary-files paths point at the old session's scratch folder. Change them before you
  run it again.

## Still to decide

- The supporter price (`EXPO_PUBLIC_SUPPORTER_PRICE`, and `PRICE_LABEL` in `src/data/plan.ts`).
- The contact email (`CONTACT_EMAIL` in `src/data/plan.ts`).
- The font pairing. The prototype has three options: the `FontHand*`, `FontMaru*` and
  `FontPress*` boards.
- Where the code lives for good.
- The Supabase project, and the web address for potluck share links.
- Which AI model writes plans. It uses the low-cost one now. A stronger one costs more per plan.
