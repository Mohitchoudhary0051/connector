# Connector

A private, installable web app (PWA) for engineering college friends to share study notes, discover who is working in which domain, get guidance from seniors and peers, and chat in domain-wise rooms or 1-to-1.

## What's Inside

- **Invite-code access:** Only friends with your secret `INVITE_CODE` can sign up. The very first person to sign up automatically becomes the campus **Admin**.
- **Student Profiles & Domains:** Year/semester, branch, main engineering domain, skills, bio, *"What I can help with"*, *"What I want to learn"*, and **Open to mentoring** / **Looking for guidance** badges.
- **Custom Domains:** Anyone can add a missing domain (case-insensitive duplicate blocking + similar-domain suggestions while typing). Every new domain automatically gets its own chat room and materials library.
- **Find People:** Search by name or skill and filter by domain, year, branch, or mentoring status, with a direct **Message** button on every profile.
- **Realtime Chat:** General room, domain rooms, and 1-to-1 DMs with images, files, reply-to-message, emoji reactions, timestamps, and unread indicators.
- **Materials Library & Safety:** Upload PDFs, written notes, images, or links with topic tags, search, filter, download, and bookmark. Includes reporting and an Admin console to remove content or suspend users.
- **Installable PWA:** Works on Android, iPhone, and desktop with offline-readable cached chats and notes, custom linked-nodes icons, and Web Push notifications.

---

## Tech Stack

- **Frontend & Server:** Next.js (App Router), React, TypeScript, Tailwind CSS
- **Backend & Auth:** Supabase (PostgreSQL, Auth, Realtime, Storage, Row Level Security)
- **PWA:** Serwist (`@serwist/turbopack`) + Web Push (`web-push`)
- **Hosting:** Vercel

---

## Local Setup (Step by Step)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up Supabase:**
   - Create a free project named `connector` at [supabase.com](https://supabase.com).
   - Open **SQL Editor → New query**, paste the entire contents of `supabase/schema.sql`, and click **Run**.
   - Under **Authentication → Sign In / Providers → User Signups**, turn **OFF** *"Allow new users to sign up"* so nobody can bypass the invite gate by calling Supabase Auth directly.

3. **Create `.env.local`:**
   Copy `.env.example` to `.env.local` and fill in your values (never commit `.env.local`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   INVITE_CODE=your-secret-invite-code
   NEXT_PUBLIC_VAPID_PUBLIC_KEY=your-vapid-public-key
   VAPID_PRIVATE_KEY=your-vapid-private-key
   VAPID_SUBJECT=mailto:admin@connector.local
   ```
   To generate new Web Push VAPID keys anytime, run:
   ```bash
   npx web-push generate-vapid-keys
   ```

4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## Deploying to Vercel

1. Push this repository to a **private GitHub repo** (`.env.local` is already in `.gitignore`).
2. Import the repo in [vercel.com](https://vercel.com) and add the exact same 7 environment variables from `.env.local` under **Project Settings → Environment Variables**.
3. Deploy, copy your live `https://your-app.vercel.app` link, and paste it into **Supabase → Authentication → URL Configuration → Site URL** (and add `https://your-app.vercel.app/**` to **Redirect URLs**).
