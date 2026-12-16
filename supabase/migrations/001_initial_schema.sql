-- Musaafir Diaries — Complete PostgreSQL / Supabase Schema, Views, RPCs & RLS
-- Run this in Supabase SQL Editor or via `supabase db push`

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. PROFILES & ADMIN USERS
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text,
  full_name text,
  email text,
  email_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.admin_users (
  id uuid primary key references public.profiles(id) on delete cascade,
  name text not null,
  role text not null check (role in ('super_admin', 'trip_manager', 'support')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, phone, email, full_name, email_verified)
  values (
    new.id,
    new.phone,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', null),
    coalesce((new.email_confirmed_at is not null), false)
  )
  on conflict (id) do update
    set phone = coalesce(excluded.phone, public.profiles.phone),
        email = coalesce(excluded.email, public.profiles.email),
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.get_admin_role(p_uid uuid default auth.uid())
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.admin_users where id = p_uid limit 1;
$$;

-- ============================================================================
-- 2. CATALOG: DESTINATIONS, POLICIES, CAPTAINS, TRIPS, DEPARTURES
-- ============================================================================

create table if not exists public.destinations (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  state text,
  country text not null default 'India',
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.cancellation_policies (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cancellation_policy_rules (
  id text primary key default gen_random_uuid()::text,
  policy_id text not null references public.cancellation_policies(id) on delete cascade,
  min_days_before integer not null check (min_days_before >= 0),
  refund_percent numeric(5,2) not null check (refund_percent >= 0 and refund_percent <= 100)
);

create table if not exists public.captains (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.trips (
  id text primary key default gen_random_uuid()::text,
  slug text not null unique,
  name text not null,
  destination_id text references public.destinations(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  summary text,
  description text,
  difficulty text check (difficulty in ('easy', 'moderate', 'challenging')),
  duration_days integer not null default 1 check (duration_days > 0),
  tax_percent numeric(5,2) not null default 5.00,
  advance_percent numeric(5,2) not null default 25.00,
  balance_due_days integer not null default 7,
  cancellation_policy_id text references public.cancellation_policies(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.trip_media (
  id text primary key default gen_random_uuid()::text,
  trip_id text not null references public.trips(id) on delete cascade,
  storage_path text not null,
  kind text not null default 'image' check (kind in ('image', 'video')),
  caption text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.itinerary_days (
  id text primary key default gen_random_uuid()::text,
  trip_id text not null references public.trips(id) on delete cascade,
  day_no integer not null check (day_no > 0),
  title text not null,
  description text
);

create table if not exists public.trip_inclusions (
  id text primary key default gen_random_uuid()::text,
  trip_id text not null references public.trips(id) on delete cascade,
  item text not null,
  is_included boolean not null default true,
  sort_order integer not null default 0
);

create table if not exists public.departures (
  id text primary key default gen_random_uuid()::text,
  trip_id text not null references public.trips(id) on delete cascade,
  captain_id text references public.captains(id) on delete set null,
  start_date date not null,
  end_date date not null,
  total_seats integer not null check (total_seats > 0),
  booking_cutoff timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'open', 'closed', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.departure_prices (
  id text primary key default gen_random_uuid()::text,
  departure_id text not null references public.departures(id) on delete cascade,
  occupancy text not null check (occupancy in ('solo', 'couple', 'triple', 'quad')),
  price_per_person numeric(12,2) not null check (price_per_person >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  updated_at timestamptz not null default now(),
  unique (departure_id, occupancy)
);

create table if not exists public.pickup_points (
  id text primary key default gen_random_uuid()::text,
  departure_id text not null references public.departures(id) on delete cascade,
  city text not null,
  location text,
  pickup_time text,
  sort_order integer not null default 0
);

-- ============================================================================
-- 3. COUPONS
-- ============================================================================

create table if not exists public.coupons (
  id text primary key default gen_random_uuid()::text,
  code text not null unique,
  title text not null,
  description text,
  image_path text,
  discount_type text not null check (discount_type in ('percent', 'flat')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  max_discount numeric(12,2),
  min_order_amount numeric(12,2) not null default 0,
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  total_usage_limit integer,
  per_user_limit integer not null default 1,
  is_public boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.coupon_trips (
  coupon_id text not null references public.coupons(id) on delete cascade,
  trip_id text not null references public.trips(id) on delete cascade,
  primary key (coupon_id, trip_id)
);

-- ============================================================================
-- 4. BOOKINGS, TRAVELERS, PAYMENTS, REFUNDS
-- ============================================================================

create table if not exists public.bookings (
  id text primary key default gen_random_uuid()::text,
  booking_ref text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  departure_id text not null references public.departures(id) on delete restrict,
  coupon_id text references public.coupons(id) on delete set null,
  occupancy text not null check (occupancy in ('solo', 'couple', 'triple', 'quad')),
  seat_count integer not null check (seat_count > 0 and seat_count <= 20),
  unit_price numeric(12,2) not null,
  subtotal numeric(12,2) not null,
  discount_amount numeric(12,2) not null default 0,
  tax_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null,
  advance_amount numeric(12,2) not null,
  balance_due_date date,
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled', 'expired', 'completed')),
  hold_expires_at timestamptz,
  cancellation_policy_snapshot jsonb not null default '{}'::jsonb,
  accepted_terms_at timestamptz,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bookings_user on public.bookings(user_id);
create index if not exists idx_bookings_departure on public.bookings(departure_id);

create table if not exists public.booking_status_history (
  id text primary key default gen_random_uuid()::text,
  booking_id text not null references public.bookings(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.travelers (
  id text primary key default gen_random_uuid()::text,
  booking_id text not null references public.bookings(id) on delete cascade,
  full_name text not null,
  age integer,
  gender text check (gender in ('male', 'female', 'other')),
  phone text,
  email text,
  emergency_name text,
  emergency_phone text,
  id_type text check (id_type in ('aadhaar', 'passport', 'driving_license', 'voter_id', 'pan', 'other')),
  id_number text,
  pickup_point_id text references public.pickup_points(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id text primary key default gen_random_uuid()::text,
  booking_id text not null references public.bookings(id) on delete cascade,
  kind text not null check (kind in ('advance', 'balance', 'full')),
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  gateway text not null default 'razorpay',
  gateway_order_id text,
  gateway_payment_id text,
  status text not null default 'initiated' check (status in ('initiated', 'captured', 'failed')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.refunds (
  id text primary key default gen_random_uuid()::text,
  payment_id text not null references public.payments(id) on delete cascade,
  booking_id text not null references public.bookings(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  reason text,
  status text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  gateway_refund_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 5. WISHLISTS, REVIEWS, STORIES, AUDIT LOGS
-- ============================================================================

create table if not exists public.wishlists (
  user_id uuid not null references public.profiles(id) on delete cascade,
  trip_id text not null references public.trips(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, trip_id)
);

create table if not exists public.reviews (
  id text primary key default gen_random_uuid()::text,
  booking_id text not null unique references public.bookings(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stories (
  id text primary key default gen_random_uuid()::text,
  slug text not null unique,
  title text not null,
  trip_id text references public.trips(id) on delete set null,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.story_media (
  id text primary key default gen_random_uuid()::text,
  story_id text not null references public.stories(id) on delete cascade,
  storage_path text not null,
  kind text not null default 'image' check (kind in ('image', 'video')),
  caption text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id text primary key default gen_random_uuid()::text,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 6. VIEWS: DEPARTURE AVAILABILITY & BOOKING PAYMENT SUMMARY
-- ============================================================================

create or replace view public.departure_availability as
select
  d.id as departure_id,
  d.total_seats,
  coalesce(
    sum(b.seat_count) filter (
      where b.status in ('confirmed', 'completed')
         or (b.status = 'pending' and b.hold_expires_at > now())
    ),
    0
  )::integer as seats_taken,
  greatest(
    d.total_seats - coalesce(
      sum(b.seat_count) filter (
        where b.status in ('confirmed', 'completed')
           or (b.status = 'pending' and b.hold_expires_at > now())
      ),
      0
    ),
    0
  )::integer as seats_available
from public.departures d
left join public.bookings b on b.departure_id = d.id
group by d.id, d.total_seats;

create or replace view public.booking_payment_summary as
select
  b.id as booking_id,
  b.total_amount,
  coalesce((
    select sum(p.amount)
    from public.payments p
    where p.booking_id = b.id and p.status = 'captured'
  ), 0)::numeric(12,2) as amount_paid,
  coalesce((
    select sum(r.amount)
    from public.refunds r
    where r.booking_id = b.id and r.status in ('pending', 'processed')
  ), 0)::numeric(12,2) as amount_refunded,
  greatest(
    b.total_amount
    - coalesce((
        select sum(p.amount)
        from public.payments p
        where p.booking_id = b.id and p.status = 'captured'
      ), 0)
    + coalesce((
        select sum(r.amount)
        from public.refunds r
        where r.booking_id = b.id and r.status in ('pending', 'processed')
      ), 0),
    0
  )::numeric(12,2) as amount_due
from public.bookings b;

-- ============================================================================
-- 7. RPC FUNCTIONS: CREATE / CONFIRM / CANCEL BOOKING
-- ============================================================================

create or replace function public.create_booking(
  p_departure_id text,
  p_occupancy text,
  p_seat_count integer,
  p_accept_terms boolean,
  p_coupon_code text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_dep public.departures%rowtype;
  v_trip public.trips%rowtype;
  v_price numeric(12,2);
  v_taken integer;
  v_pending_count integer;
  v_subtotal numeric(12,2);
  v_discount numeric(12,2) := 0;
  v_coupon public.coupons%rowtype;
  v_coupon_id text := null;
  v_tax numeric(12,2);
  v_total numeric(12,2);
  v_advance numeric(12,2);
  v_policy_snap jsonb := '{"name":"Standard Policy","rules":[]}'::jsonb;
  v_booking public.bookings%rowtype;
  v_ref text;
begin
  if v_uid is null then
    raise exception 'Please sign in to hold seats';
  end if;

  if not coalesce(p_accept_terms, false) then
    raise exception 'Please accept the booking & cancellation terms';
  end if;

  if p_seat_count < 1 or p_seat_count > 20 then
    raise exception 'Seat count must be between 1 and 20';
  end if;

  select count(*) into v_pending_count
  from public.bookings
  where user_id = v_uid
    and status = 'pending'
    and hold_expires_at > now();

  if v_pending_count >= 2 then
    raise exception 'You already have 2 pending seat holds. Complete or cancel one first.';
  end if;

  select * into v_dep
  from public.departures
  where id = p_departure_id and deleted_at is null
  for update;

  if not found then
    raise exception 'Departure not found';
  end if;

  if v_dep.status <> 'open' then
    raise exception 'Departure is not open for booking';
  end if;

  if v_dep.start_date <= (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'Departure has already started';
  end if;

  if v_dep.booking_cutoff is not null and v_dep.booking_cutoff < now() then
    raise exception 'Booking window has closed for this departure';
  end if;

  select * into v_trip
  from public.trips
  where id = v_dep.trip_id and status = 'published' and deleted_at is null;

  if not found then
    raise exception 'Trip is not available';
  end if;

  select price_per_person into v_price
  from public.departure_prices
  where departure_id = v_dep.id and occupancy = p_occupancy;

  if not found then
    raise exception 'This departure is not open for % occupancy', p_occupancy;
  end if;

  select coalesce(sum(seat_count), 0) into v_taken
  from public.bookings
  where departure_id = v_dep.id
    and (
      status in ('confirmed', 'completed')
      or (status = 'pending' and hold_expires_at > now())
    );

  if v_taken + p_seat_count > v_dep.total_seats then
    raise exception 'Not enough seats available on this departure';
  end if;

  v_subtotal := round(v_price * p_seat_count, 2);

  if p_coupon_code is not null and btrim(p_coupon_code) <> '' then
    select * into v_coupon
    from public.coupons
    where lower(code) = lower(btrim(p_coupon_code))
      and is_active = true
      and deleted_at is null
      and valid_from <= now()
      and (valid_until is null or valid_until >= now());

    if not found then
      raise exception 'Invalid or expired coupon code';
    end if;

    if v_subtotal < v_coupon.min_order_amount then
      raise exception 'Minimum order amount of INR % required for this coupon', v_coupon.min_order_amount;
    end if;

    v_coupon_id := v_coupon.id;
    if v_coupon.discount_type = 'percent' then
      v_discount := round((v_subtotal * v_coupon.discount_value) / 100.0, 2);
      if v_coupon.max_discount is not null then
        v_discount := least(v_discount, v_coupon.max_discount);
      end if;
    else
      v_discount := least(v_coupon.discount_value, v_subtotal);
    end if;
  end if;

  v_tax := round(((v_subtotal - v_discount) * v_trip.tax_percent) / 100.0, 2);
  v_total := round((v_subtotal - v_discount) + v_tax, 2);
  v_advance := round((v_total * v_trip.advance_percent) / 100.0, 2);

  if v_trip.cancellation_policy_id is not null then
    select jsonb_build_object(
      'name', cp.name,
      'rules', coalesce((
        select jsonb_agg(jsonb_build_object('min_days_before', r.min_days_before, 'refund_percent', r.refund_percent) order by r.min_days_before desc)
        from public.cancellation_policy_rules r
        where r.policy_id = cp.id
      ), '[]'::jsonb)
    )
    into v_policy_snap
    from public.cancellation_policies cp
    where cp.id = v_trip.cancellation_policy_id;
  end if;

  v_ref := 'MD-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.bookings (
    booking_ref, user_id, departure_id, coupon_id, occupancy, seat_count,
    unit_price, subtotal, discount_amount, tax_amount, total_amount, advance_amount,
    balance_due_date, currency, status, hold_expires_at, cancellation_policy_snapshot, accepted_terms_at
  )
  values (
    v_ref, v_uid, v_dep.id, v_coupon_id, p_occupancy, p_seat_count,
    v_price, v_subtotal, v_discount, v_tax, v_total, v_advance,
    (v_dep.start_date - v_trip.balance_due_days), 'INR', 'pending', now() + interval '15 minutes',
    v_policy_snap, now()
  )
  returning * into v_booking;

  insert into public.booking_status_history (booking_id, from_status, to_status, changed_by)
  values (v_booking.id, null, 'pending', v_uid);

  return v_booking;
end;
$$;

create or replace function public.confirm_booking(p_booking_id text)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booking public.bookings%rowtype;
  v_paid numeric(12,2);
begin
  select * into v_booking
  from public.bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'Booking not found';
  end if;

  select coalesce(sum(amount), 0) into v_paid
  from public.payments
  where booking_id = p_booking_id and status = 'captured';

  if v_paid < v_booking.advance_amount then
    raise exception 'Minimum advance payment not captured yet';
  end if;

  if v_booking.status = 'pending' then
    update public.bookings
    set status = 'confirmed',
        confirmed_at = now(),
        hold_expires_at = null,
        updated_at = now()
    where id = p_booking_id
    returning * into v_booking;

    insert into public.booking_status_history (booking_id, from_status, to_status, changed_by)
    values (p_booking_id, 'pending', 'confirmed', v_booking.user_id);
  end if;

  return v_booking;
end;
$$;

create or replace function public.cancel_booking(
  p_booking_id text,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_booking public.bookings%rowtype;
  v_dep public.departures%rowtype;
  v_paid numeric(12,2);
  v_days_before integer;
  v_refund_pct numeric(5,2) := 0;
  v_refund_amt numeric(12,2);
  v_first_pay_id text;
  v_old_status text;
begin
  select * into v_booking
  from public.bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'Booking not found';
  end if;

  if v_uid is not null and v_booking.user_id <> v_uid and public.get_admin_role(v_uid) is null then
    raise exception 'Unauthorized to cancel this booking';
  end if;

  if v_booking.status in ('cancelled', 'completed') then
    raise exception 'Booking cannot be cancelled in current status';
  end if;

  v_old_status := v_booking.status;

  update public.bookings
  set status = 'cancelled',
      cancelled_at = now(),
      cancelled_by = v_uid,
      cancellation_reason = coalesce(p_reason, 'Cancelled by traveller'),
      hold_expires_at = null,
      updated_at = now()
  where id = p_booking_id
  returning * into v_booking;

  insert into public.booking_status_history (booking_id, from_status, to_status, changed_by)
  values (p_booking_id, v_old_status, 'cancelled', v_uid);

  select * into v_dep from public.departures where id = v_booking.departure_id;

  select coalesce(sum(amount), 0) into v_paid
  from public.payments
  where booking_id = p_booking_id and status = 'captured';

  if v_paid > 0 and found then
    v_days_before := v_dep.start_date - (now() at time zone 'Asia/Kolkata')::date;

    select coalesce((r->>'refund_percent')::numeric, 0)
    into v_refund_pct
    from jsonb_array_elements(coalesce(v_booking.cancellation_policy_snapshot->'rules', '[]'::jsonb)) r
    where (r->>'min_days_before')::integer <= v_days_before
    order by (r->>'min_days_before')::integer desc
    limit 1;

    v_refund_amt := round((v_paid * coalesce(v_refund_pct, 0)) / 100.0, 2);

    if v_refund_amt > 0 then
      select id into v_first_pay_id
      from public.payments
      where booking_id = p_booking_id and status = 'captured'
      order by created_at asc
      limit 1;

      if v_first_pay_id is not null then
        insert into public.refunds (payment_id, booking_id, amount, reason, status)
        values (v_first_pay_id, p_booking_id, v_refund_amt, 'Policy refund (' || coalesce(v_refund_pct, 0) || '%)', 'pending');
      end if;
    end if;
  end if;

  return v_booking;
end;
$$;

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;
alter table public.destinations enable row level security;
alter table public.cancellation_policies enable row level security;
alter table public.cancellation_policy_rules enable row level security;
alter table public.captains enable row level security;
alter table public.trips enable row level security;
alter table public.trip_media enable row level security;
alter table public.itinerary_days enable row level security;
alter table public.trip_inclusions enable row level security;
alter table public.departures enable row level security;
alter table public.departure_prices enable row level security;
alter table public.pickup_points enable row level security;
alter table public.coupons enable row level security;
alter table public.coupon_trips enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.travelers enable row level security;
alter table public.payments enable row level security;
alter table public.refunds enable row level security;
alter table public.wishlists enable row level security;
alter table public.reviews enable row level security;
alter table public.stories enable row level security;
alter table public.story_media enable row level security;
alter table public.audit_logs enable row level security;

-- Public catalog read policies
create policy "Public read destinations" on public.destinations for select using (deleted_at is null);
create policy "Public read cancellation_policies" on public.cancellation_policies for select using (true);
create policy "Public read cancellation_policy_rules" on public.cancellation_policy_rules for select using (true);
create policy "Public read captains" on public.captains for select using (deleted_at is null);
create policy "Public read published trips" on public.trips for select using (status = 'published' and deleted_at is null);
create policy "Public read trip_media" on public.trip_media for select using (true);
create policy "Public read itinerary_days" on public.itinerary_days for select using (true);
create policy "Public read trip_inclusions" on public.trip_inclusions for select using (true);
create policy "Public read departures" on public.departures for select using (deleted_at is null);
create policy "Public read departure_prices" on public.departure_prices for select using (true);
create policy "Public read pickup_points" on public.pickup_points for select using (true);
create policy "Public read active public coupons" on public.coupons for select using (is_public = true and is_active = true and deleted_at is null);
create policy "Public read published stories" on public.stories for select using (is_published = true and deleted_at is null);
create policy "Public read story_media" on public.story_media for select using (true);
create policy "Public read published reviews" on public.reviews for select using (is_published = true);

-- Authenticated user policies
create policy "Users read own profile" on public.profiles for select using (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users insert own profile" on public.profiles for insert with check (auth.uid() = id);

create policy "Users read own admin row" on public.admin_users for select using (auth.uid() = id);

create policy "Users read own bookings" on public.bookings for select using (auth.uid() = user_id);
create policy "Users read own booking history" on public.booking_status_history for select using (
  exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid())
);
create policy "Users manage own travelers" on public.travelers for all using (
  exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid())
) with check (
  exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid())
);
create policy "Users read own payments" on public.payments for select using (
  exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid())
);
create policy "Users read own refunds" on public.refunds for select using (
  exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid())
);
create policy "Users manage own wishlists" on public.wishlists for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users upsert own review" on public.reviews for all using (
  exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid())
) with check (
  exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid())
);

-- Admin audit log read for super_admin
create policy "Super admin read audit logs" on public.audit_logs for select using (
  public.get_admin_role(auth.uid()) = 'super_admin'
);
