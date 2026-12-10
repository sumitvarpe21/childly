# childly — Scheduled Character-Building Short-Form Video Web App

Live website: **[https://www.childly.in](https://www.childly.in)** ([Kids Mode](https://www.childly.in/watch) • [Parent Hub](https://www.childly.in/parent))

**childly** gives parents intentional control over short-form videos watched by children using public **YouTube Shorts** and **Instagram Reels**—without open feeds, random recommendations, or unapproved content.

## Features
- **Parent-Controlled Weekly Schedule (Monday–Sunday):** Map each day to character-building themes, allowed languages (`MARATHI`, `HINDI`, `ENGLISH`), and platforms (`YOUTUBE`, `INSTAGRAM`).
- **Unlimited Real-Time Filtered Shorts:** Combines parent-approved catalog Shorts & Reels with live-discovered YouTube Shorts matching today's scheduled theme and filtered by active blocklist rules and child-safety rules.
- **Swipeable Kids Mode (`/`):** Mobile-first 9:16 vertical Shorts/Reels player with full-screen swipe/scroll navigation, zero search bar, and a locked **Parent** button (PIN `1234`).
- **Parent Dashboard (`/parent`):** Protected by a 4–6 digit Parent PIN, featuring a **Test-Day Simulator**, Weekly Schedule Builder, Shorts & Reels URL Normalizer, Blocklist Rules manager, and Watch Activity Log with 1-click blocking.

## Deploying to Vercel + Custom Domain (`childly.in` on GoDaddy)

1. **Create a PostgreSQL Database** (e.g. [Neon](https://neon.tech), [Supabase](https://supabase.com), or Vercel Postgres) and copy your `DATABASE_URL` (`postgresql://...`).
2. **Deploy to Vercel** (via GitHub import or `npx vercel`):
   - Set environment variables in Vercel:
     - `DATABASE_URL` = your PostgreSQL connection string
     - `CHILDLY_SESSION_SECRET` = a random 32+ character string
   - `vercel-build` automatically runs `prisma generate && prisma db push && next build`, and the app auto-seeds all 7 weekly schedules, default PIN (`1234`), blocklist rules, and curated Shorts on first request.
3. **Connect `childly.in` from GoDaddy:**
   - In **Vercel → Project Settings → Domains**, add `childly.in` and `www.childly.in`.
   - In **GoDaddy → DNS Management**, configure the `A` record (`@` → `76.76.21.21`) and `CNAME` record (`www` → `cname.vercel-dns.com`) shown by Vercel.
