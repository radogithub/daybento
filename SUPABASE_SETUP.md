# DayBento — Supabase Free Tier Setup ($0/month)

DayBento is **local-first**: it works 100% offline in IndexedDB with zero backend required. Adding Supabase enables optional **Email Magic Link** and **Google Sign-In** plus real-time multi-device cloud sync on the Supabase Free Tier ($0/month).

## 1. Create a Free Supabase Project
1. Go to [supabase.com](https://supabase.com) and create a new Free Tier project.
2. Open **SQL Editor** in your Supabase Dashboard and run the contents of [`supabase/schema.sql`](./supabase/schema.sql).
   - Creates `public.user_bento_state` (1 JSONB row per user).
   - Enables Row-Level Security (RLS) so users can only access their own Bento.
   - Enables Realtime for instant multi-device sync.

## 2. Configure Authentication Providers
In **Authentication → Providers**:
- **Email**: Enabled by default (Magic Link / OTP works out of the box).
- **Google** (optional): Enable Google provider and paste your Google OAuth Client ID & Secret.

In **Authentication → URL Configuration**:
- Set **Site URL** to your production URL (e.g. `https://daybento.pages.dev`) or `http://localhost:5173` for local dev.
- Add both `http://localhost:5173` and your production URL to **Redirect URLs**.

## 3. Add Environment Variables
Copy `.env.example` to `.env.local` and fill in your **Project URL** and **anon public key** from **Project Settings → API**:

```bash
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

For **Cloudflare Pages**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Settings → Environment variables** and redeploy.
