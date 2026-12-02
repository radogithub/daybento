# DayBento — \$0 Deployment & Monetization Guide

## 1. Deploy to Cloudflare Pages (\$0/month, HTTPS + Commercial Use Allowed)

### Option A: 1-Command CLI Deploy
```bash
npm run build
npx wrangler pages deploy dist --project-name daybento
```
*(First time only: Wrangler opens a browser tab to log into your free Cloudflare account.)*

### Option B: Auto-Deploy via GitHub
1. Push this repo to GitHub.
2. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Cloudflare automatically mounts `functions/api/validate-license.ts` at `/api/validate-license`.

## 2. Connect Polar.sh (\$0/month Starter Plan, Merchant of Record)
1. Create a free account & organization on **Polar.sh** (`Starter` tier is \$0/month; 5% + \$0.50 per sale, +1.5% for international non-US cards).
   *(Alternative if Polar isn't available in your country: **Dodo Payments** or **Gumroad**.)*
2. Create a **\$12 one-time** product (**DayBento Pro Chef Pass**) and add a **License Keys** benefit to it.
3. Copy your Polar Checkout Link and paste it into `CHECKOUT_URL` inside `src/components/ProModal.tsx`.
4. Copy your **Organization ID** from Polar Settings and add it in **Cloudflare Pages → Settings → Environment variables** as `POLAR_ORGANIZATION_ID`.
