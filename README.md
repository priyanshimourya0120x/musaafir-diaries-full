# Musaafir Diaries — Full-Stack Travel Expedition Platform

Full-stack Next.js 16 (App Router + TypeScript + Tailwind CSS v4) + Supabase (PostgreSQL, Auth, RLS, RPCs) + Razorpay platform for small-batch, fixed-date group expeditions across India.

## Features Included

- **Compact Cinematic Home Banner**: Auto-crossfading Ken Burns motion reel of Indian destinations (`Himachal & Tirthan`, `Spiti Valley`, `Kashmir Valleys`, `Meghalaya`, `Konkan & Gokarna`), animated route & region typography (`Outfit`, `Playfair Display`, `JetBrains Mono`), and quick batch search.
- **Navigation & Footer**:
  - Public navbar without `My Bookings` exposure; `Admin Panel` linked in the footer.
  - Footer includes the Musaafir Diaries logo, contact icons (Phone, Email, Website, Instagram), and `Admin Panel` link.
  - Floating **WhatsApp** & **Instagram** quick-action buttons on all pages.
- **Full Backend & Database (`supabase/`)**:
  - `supabase/migrations/001_initial_schema.sql`: Complete PostgreSQL schema (`profiles`, `admin_users`, `destinations`, `trips`, `departures`, `bookings`, `travelers`, `payments`, `refunds`, `coupons`, `reviews`, `stories`, `wishlists`, `audit_logs`), `departure_availability` & `booking_payment_summary` views, `create_booking` / `confirm_booking` / `cancel_booking` atomic RPCs, and Row Level Security (RLS) policies.
  - `supabase/seed.sql`: Seed data for Indian destinations, trips, departures, pricing tiers, pickup points, coupons, and stories.
- **API Routes (`src/app/api/`)**:
  - `GET /api/health`: Runtime & integration status.
  - `POST /api/payments/create-order` & `POST /api/payments/verify`: Razorpay INR order creation + HMAC-SHA256 signature verification & booking confirmation.
  - `GET /api/admin/snapshot`, `PATCH /api/admin/coupons/[id]`, `PATCH /api/admin/departures/[id]`, `PATCH /api/admin/refunds/[id]`, `PATCH /api/admin/reviews/[id]`: Role-verified (`super_admin`, `trip_manager`, `support`) admin backend endpoints with audit logging.

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Run in Demo Mode** (no external keys needed):
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

3. **Connect Live Supabase + Razorpay Backend**:
   - Create a Supabase project and run `supabase/migrations/001_initial_schema.sql` in the SQL Editor.
   - Run `supabase/seed.sql` in the SQL Editor to populate trips, departures, and coupons.
   - Copy `.env.example` to `.env.local` and fill in your Supabase & Razorpay keys:
     ```env
     NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
     NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
     SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
     NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxx
     RAZORPAY_KEY_SECRET=your-razorpay-secret
     ```
   - To grant yourself Admin access in live mode, insert your Supabase `auth.users` UUID into `public.admin_users` with `role = 'super_admin'`.
