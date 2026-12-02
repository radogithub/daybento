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

## 2. Connect Lemon Squeezy (\$0 Upfront)
1. Create a free store on **Lemon Squeezy** and add a **\$12** product with **Generate license keys** enabled.
2. Update `CHECKOUT_URL` in `src/components/ProModal.tsx` with your product checkout URL.
3. *(Optional)* In Cloudflare Pages → Settings → Environment variables, set `LEMONSQUEEZY_STORE_ID` to lock validation strictly to your store ID.
