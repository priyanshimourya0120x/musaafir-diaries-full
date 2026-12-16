'use client';

import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { addDaysISO, daysBetweenISO, istTodayISO } from '@/lib/format';
import { SEED_DATA, type SeedState } from './seed';
import type {
  AdminRole,
  AdminUser,
  AuditLog,
  Booking,
  BookingPaymentSummary,
  CancellationPolicy,
  Coupon,
  Departure,
  Destination,
  EnrichedBooking,
  OccupancyType,
  Payment,
  PaymentKind,
  Profile,
  Refund,
  Review,
  Story,
  Traveler,
  Trip,
} from '@/types/database';

const STORAGE_KEY = 'musaafir_diaries_demo_state_v1';
const DEMO_USER_KEY = 'musaafir_diaries_demo_user_id';

function cloneSeed(): SeedState {
  return JSON.parse(JSON.stringify(SEED_DATA)) as SeedState;
}

export function loadDemoState(): SeedState {
  if (typeof window === 'undefined') return cloneSeed();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = cloneSeed();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as SeedState;
  } catch {
    return cloneSeed();
  }
}

export function saveDemoState(state: SeedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function resetDemoState(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function getDemoUserId(): string | null {
  if (typeof window === 'undefined') return 'user-demo-1';
  return window.localStorage.getItem(DEMO_USER_KEY);
}

export function setDemoUserId(userId: string | null): void {
  if (typeof window === 'undefined') return;
  if (userId) {
    window.localStorage.setItem(DEMO_USER_KEY, userId);
  } else {
    window.localStorage.removeItem(DEMO_USER_KEY);
  }
}

export function computeSeatsTaken(state: SeedState, departureId: string): number {
  const nowMs = Date.now();
  return state.bookings
    .filter((b) => {
      if (b.departure_id !== departureId) return false;
      if (b.status === 'confirmed' || b.status === 'completed') return true;
      if (b.status === 'pending' && b.hold_expires_at) {
        return new Date(b.hold_expires_at).getTime() > nowMs;
      }
      return false;
    })
    .reduce((sum, b) => sum + b.seat_count, 0);
}

export function computePaymentSummary(
  state: SeedState,
  booking: Booking
): BookingPaymentSummary {
  const amountPaid = state.payments
    .filter((p) => p.booking_id === booking.id && p.status === 'captured')
    .reduce((sum, p) => sum + p.amount, 0);
  const amountRefunded = state.refunds
    .filter(
      (r) =>
        r.booking_id === booking.id &&
        (r.status === 'pending' || r.status === 'processed')
    )
    .reduce((sum, r) => sum + r.amount, 0);
  const amountDue = Math.max(
    Math.round((booking.total_amount - amountPaid + amountRefunded) * 100) / 100,
    0
  );
  return {
    booking_id: booking.id,
    total_amount: booking.total_amount,
    amount_paid: Math.round(amountPaid * 100) / 100,
    amount_refunded: Math.round(amountRefunded * 100) / 100,
    amount_due: amountDue,
  };
}

export function computeRefundPercent(
  booking: Booking,
  departureStartDate: string
): number {
  const rules = booking.cancellation_policy_snapshot?.rules ?? [];
  const daysBefore = daysBetweenISO(istTodayISO(), departureStartDate);
  const sorted = [...rules].sort(
    (a, b) => b.min_days_before - a.min_days_before
  );
  const match = sorted.find((r) => r.min_days_before <= daysBefore);
  return match ? match.refund_percent : 0;
}

export interface CatalogBundle {
  destinations: Destination[];
  trips: Trip[];
  departures: Departure[];
  coupons: Coupon[];
  policies: CancellationPolicy[];
  stories: Story[];
  reviews: Review[];
}

export async function fetchCatalogBundle(): Promise<CatalogBundle> {
  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    const [
      { data: destinations },
      { data: trips },
      { data: departures },
      { data: availability },
      { data: coupons },
      { data: policies },
      { data: stories },
      { data: reviews },
    ] = await Promise.all([
      supabase.from('destinations').select('*').is('deleted_at', null),
      supabase
        .from('trips')
        .select(
          '*, destination:destinations(*), media:trip_media(*), itinerary_days(*), inclusions:trip_inclusions(*), cancellation_policy:cancellation_policies(*, rules:cancellation_policy_rules(*))'
        )
        .eq('status', 'published')
        .is('deleted_at', null),
      supabase
        .from('departures')
        .select(
          '*, captain:captains(*), prices:departure_prices(*), pickup_points(*)'
        )
        .is('deleted_at', null)
        .order('start_date', { ascending: true }),
      supabase.from('departure_availability').select('*'),
      supabase.from('coupons').select('*').eq('is_public', true).eq('is_active', true),
      supabase
        .from('cancellation_policies')
        .select('*, rules:cancellation_policy_rules(*)'),
      supabase
        .from('stories')
        .select('*, media:story_media(*)')
        .eq('is_published', true)
        .is('deleted_at', null),
      supabase.from('reviews').select('*').eq('is_published', true),
    ]);

    const availMap = new Map(
      (availability ?? []).map((a: { departure_id: string; seats_taken: number; seats_available: number }) => [
        a.departure_id,
        a,
      ])
    );

    const enrichedDepartures: Departure[] = (departures ?? []).map((d: Departure) => {
      const av = availMap.get(d.id);
      return {
        ...d,
        seats_taken: av?.seats_taken ?? 0,
        seats_available: av?.seats_available ?? d.total_seats,
      };
    });

    return {
      destinations: (destinations as Destination[]) ?? [],
      trips: (trips as Trip[]) ?? [],
      departures: enrichedDepartures,
      coupons: (coupons as Coupon[]) ?? [],
      policies: (policies as CancellationPolicy[]) ?? [],
      stories: (stories as Story[]) ?? [],
      reviews: (reviews as Review[]) ?? [],
    };
  }

  const state = loadDemoState();
  const destMap = new Map(state.destinations.map((d) => [d.id, d]));
  const polMap = new Map(state.cancellation_policies.map((p) => [p.id, p]));
  const capMap = new Map(state.captains.map((c) => [c.id, c]));

  const trips = state.trips
    .filter((t) => t.status === 'published' && !t.deleted_at)
    .map((t) => ({
      ...t,
      destination: t.destination_id ? destMap.get(t.destination_id) ?? null : null,
      cancellation_policy: t.cancellation_policy_id
        ? polMap.get(t.cancellation_policy_id) ?? null
        : null,
    }));

  const tripMap = new Map(trips.map((t) => [t.id, t]));

  const departures = state.departures
    .filter((d) => !d.deleted_at)
    .map((d) => {
      const taken = computeSeatsTaken(state, d.id);
      return {
        ...d,
        captain: d.captain_id ? capMap.get(d.captain_id) ?? null : null,
        seats_taken: taken,
        seats_available: Math.max(d.total_seats - taken, 0),
      };
    });

  const depMap = new Map(departures.map((d) => [d.id, d]));

  const stories = state.stories
    .filter((s) => s.is_published && !s.deleted_at)
    .map((s) => {
      const dep = depMap.get(s.departure_id) ?? null;
      const trip = dep ? tripMap.get(dep.trip_id) ?? null : null;
      return { ...s, departure: dep, trip };
    });

  return {
    destinations: state.destinations.filter((d) => !d.deleted_at),
    trips,
    departures,
    coupons: state.coupons.filter((c) => c.is_public && c.is_active && !c.deleted_at),
    policies: state.cancellation_policies,
    stories,
    reviews: state.reviews.filter((r) => r.is_published),
  };
}

export async function getCurrentSession(): Promise<{
  user: Profile | null;
  adminRole: AdminRole | null;
  adminName: string | null;
}> {
  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { user: null, adminRole: null, adminName: null };

    const [{ data: profile }, { data: adminUser }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('admin_users').select('*').eq('id', user.id).maybeSingle(),
    ]);

    return {
      user: (profile as Profile) ?? null,
      adminRole: (adminUser as AdminUser | null)?.role ?? null,
      adminName: (adminUser as AdminUser | null)?.name ?? null,
    };
  }

  const uid = getDemoUserId();
  if (!uid) return { user: null, adminRole: null, adminName: null };
  const state = loadDemoState();
  const profile = state.profiles.find((p) => p.id === uid && !p.deleted_at) ?? null;
  const admin = state.admin_users.find((a) => a.id === uid) ?? null;
  return {
    user: profile,
    adminRole: admin?.role ?? null,
    adminName: admin?.name ?? null,
  };
}

export async function updateCurrentProfile(
  fullName: string,
  email: string
): Promise<Profile> {
  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    const { data, error } = await supabase
      .from('profiles')
      .update({ full_name: fullName, email })
      .eq('id', user.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Profile;
  }

  const uid = getDemoUserId();
  if (!uid) throw new Error('Please sign in first');
  const state = loadDemoState();
  const idx = state.profiles.findIndex((p) => p.id === uid);
  if (idx === -1) throw new Error('Profile not found');
  state.profiles[idx] = {
    ...state.profiles[idx],
    full_name: fullName,
    email,
    updated_at: new Date().toISOString(),
  };
  saveDemoState(state);
  return state.profiles[idx];
}

export interface CreateBookingInput {
  departureId: string;
  occupancy: OccupancyType;
  seatCount: number;
  acceptTerms: boolean;
  couponCode?: string;
}

export async function createBooking(
  input: CreateBookingInput
): Promise<Booking> {
  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    const { data, error } = await supabase.rpc('create_booking', {
      p_departure_id: input.departureId,
      p_occupancy: input.occupancy,
      p_seat_count: input.seatCount,
      p_accept_terms: input.acceptTerms,
      p_coupon_code: input.couponCode?.trim() || null,
    });
    if (error) throw new Error(error.message);
    return data as Booking;
  }

  const uid = getDemoUserId();
  if (!uid) throw new Error('Please sign in to hold seats');
  if (!input.acceptTerms) throw new Error('Please accept the booking & cancellation terms');
  if (input.seatCount < 1 || input.seatCount > 20) {
    throw new Error('Seat count must be between 1 and 20');
  }

  const state = loadDemoState();
  const nowMs = Date.now();
  const activePending = state.bookings.filter(
    (b) =>
      b.user_id === uid &&
      b.status === 'pending' &&
      b.hold_expires_at &&
      new Date(b.hold_expires_at).getTime() > nowMs
  );
  if (activePending.length >= 2) {
    throw new Error('You already have 2 pending seat holds. Complete or cancel one first.');
  }

  const dep = state.departures.find(
    (d) => d.id === input.departureId && !d.deleted_at
  );
  if (!dep) throw new Error('Departure not found');
  if (dep.status !== 'open') throw new Error('Departure is not open for booking');
  if (dep.start_date <= istTodayISO()) {
    throw new Error('Departure has already started');
  }
  if (dep.booking_cutoff && new Date(dep.booking_cutoff).getTime() < nowMs) {
    throw new Error('Booking window has closed for this departure');
  }

  const trip = state.trips.find(
    (t) => t.id === dep.trip_id && t.status === 'published' && !t.deleted_at
  );
  if (!trip) throw new Error('Trip is not available');

  const priceRow = dep.prices?.find((p) => p.occupancy === input.occupancy);
  if (!priceRow) {
    throw new Error(`This departure is not open for ${input.occupancy} occupancy`);
  }

  const taken = computeSeatsTaken(state, dep.id);
  if (taken + input.seatCount > dep.total_seats) {
    throw new Error('Not enough seats available on this departure');
  }

  const subtotal = Math.round(priceRow.price_per_person * input.seatCount * 100) / 100;
  let discount = 0;
  let couponId: string | null = null;

  if (input.couponCode && input.couponCode.trim() !== '') {
    const code = input.couponCode.trim().toLowerCase();
    const coupon = state.coupons.find(
      (c) => c.code.toLowerCase() === code && c.is_active && !c.deleted_at
    );
    if (!coupon) throw new Error('Invalid coupon code');
    if (
      nowMs < new Date(coupon.valid_from).getTime() ||
      (coupon.valid_until && nowMs > new Date(coupon.valid_until).getTime())
    ) {
      throw new Error('Coupon is not valid at this time');
    }
    if (subtotal < coupon.min_order_amount) {
      throw new Error(
        `Order subtotal must be at least ₹${coupon.min_order_amount.toLocaleString('en-IN')} for this coupon`
      );
    }
    if (
      coupon.trip_ids &&
      coupon.trip_ids.length > 0 &&
      !coupon.trip_ids.includes(trip.id)
    ) {
      throw new Error('This coupon does not apply to the selected trip');
    }

    couponId = coupon.id;
    if (coupon.discount_type === 'percent') {
      discount = Math.round(((subtotal * coupon.discount_value) / 100) * 100) / 100;
      if (coupon.max_discount !== null) {
        discount = Math.min(discount, coupon.max_discount);
      }
    } else {
      discount = coupon.discount_value;
    }
    discount = Math.min(discount, subtotal);
  }

  const tax = Math.round(((subtotal - discount) * trip.tax_percent) / 100 * 100) / 100;
  const total = Math.round((subtotal - discount + tax) * 100) / 100;

  let balanceDueDate: string | null = addDaysISO(
    dep.start_date,
    -trip.balance_due_days
  );
  let advance = total;
  if (balanceDueDate > istTodayISO()) {
    advance = Math.min(
      total,
      Math.round(((total * trip.advance_percent) / 100) * 100) / 100
    );
  }
  if (advance >= total) {
    advance = total;
    balanceDueDate = null;
  }

  const policy = state.cancellation_policies.find(
    (p) => p.id === trip.cancellation_policy_id
  );
  const snapshot = policy
    ? {
        name: policy.name,
        rules: [...(policy.rules ?? [])]
          .sort((a, b) => b.min_days_before - a.min_days_before)
          .map((r) => ({
            min_days_before: r.min_days_before,
            refund_percent: r.refund_percent,
          })),
      }
    : null;

  const nowIso = new Date().toISOString();
  const holdIso = new Date(nowMs + 15 * 60 * 1000).toISOString();
  const ref = `BK-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;

  const booking: Booking = {
    id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    booking_ref: ref,
    user_id: uid,
    departure_id: dep.id,
    coupon_id: couponId,
    occupancy: input.occupancy,
    seat_count: input.seatCount,
    unit_price: priceRow.price_per_person,
    subtotal,
    discount_amount: discount,
    tax_amount: tax,
    total_amount: total,
    advance_amount: advance,
    balance_due_date: balanceDueDate,
    currency: 'INR',
    cancellation_policy_snapshot: snapshot,
    terms_accepted_at: nowIso,
    status: 'pending',
    hold_expires_at: holdIso,
    confirmed_at: null,
    cancelled_at: null,
    cancelled_by: null,
    cancellation_reason: null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  state.bookings.unshift(booking);
  state.booking_status_history.push({
    id: `bsh-${Date.now()}`,
    booking_id: booking.id,
    from_status: null,
    to_status: 'pending',
    changed_by: uid,
    created_at: nowIso,
  });
  saveDemoState(state);
  return booking;
}

export async function saveBookingTravelers(
  bookingId: string,
  travelers: Omit<Traveler, 'id' | 'booking_id' | 'created_at'>[]
): Promise<Traveler[]> {
  if (travelers.length === 0) throw new Error('At least one traveler is required');
  if (travelers.filter((t) => t.is_lead).length !== 1) {
    throw new Error('Exactly one traveler must be marked as Lead Traveler');
  }

  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    await supabase.from('travelers').delete().eq('booking_id', bookingId);
    const payload = travelers.map((t) => ({ ...t, booking_id: bookingId }));
    const { data, error } = await supabase
      .from('travelers')
      .insert(payload)
      .select();
    if (error) throw new Error(error.message);
    return data as Traveler[];
  }

  const state = loadDemoState();
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) throw new Error('Booking not found');
  if (booking.status !== 'pending') {
    throw new Error('Travelers can only be edited while the booking is pending');
  }
  if (travelers.length !== booking.seat_count) {
    throw new Error(`Please provide details for all ${booking.seat_count} travelers`);
  }

  state.travelers = state.travelers.filter((t) => t.booking_id !== bookingId);
  const nowIso = new Date().toISOString();
  const inserted: Traveler[] = travelers.map((t, idx) => ({
    ...t,
    id: `trav-${Date.now()}-${idx}`,
    booking_id: bookingId,
    created_at: nowIso,
  }));
  state.travelers.push(...inserted);
  saveDemoState(state);
  return inserted;
}

export async function captureDemoPaymentAndConfirm(
  bookingId: string,
  kind: PaymentKind,
  amount: number
): Promise<Booking> {
  const state = loadDemoState();
  const idx = state.bookings.findIndex((b) => b.id === bookingId);
  if (idx === -1) throw new Error('Booking not found');
  const booking = state.bookings[idx];

  const travelers = state.travelers.filter((t) => t.booking_id === bookingId);
  if (travelers.length !== booking.seat_count) {
    throw new Error('Please save all traveler details before paying');
  }

  const nowIso = new Date().toISOString();
  const payment: Payment = {
    id: `pay-${Date.now()}`,
    booking_id: bookingId,
    kind,
    amount,
    currency: 'INR',
    gateway: 'razorpay',
    gateway_order_id: `order_demo_${booking.booking_ref}`,
    gateway_payment_id: `pay_demo_${Date.now()}`,
    status: 'captured',
    failure_reason: null,
    paid_at: nowIso,
    raw_payload: { mode: 'demo' },
    created_at: nowIso,
    updated_at: nowIso,
  };
  state.payments.push(payment);

  if (booking.status === 'pending') {
    state.bookings[idx] = {
      ...booking,
      status: 'confirmed',
      confirmed_at: nowIso,
      hold_expires_at: null,
      updated_at: nowIso,
    };
    state.booking_status_history.push({
      id: `bsh-${Date.now()}`,
      booking_id: bookingId,
      from_status: 'pending',
      to_status: 'confirmed',
      changed_by: null,
      created_at: nowIso,
    });
  }

  saveDemoState(state);
  return state.bookings[idx];
}

export async function fetchMyBookings(): Promise<EnrichedBooking[]> {
  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];

    const { data: bookings } = await supabase
      .from('bookings')
      .select(
        '*, travelers(*), payments(*), refunds(*), status_history:booking_status_history(*), review:reviews(*)'
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    const bundle = await fetchCatalogBundle();
    const depMap = new Map(bundle.departures.map((d) => [d.id, d]));
    const tripMap = new Map(bundle.trips.map((t) => [t.id, t]));

    return ((bookings as EnrichedBooking[]) ?? []).map((b) => {
      const dep = depMap.get(b.departure_id);
      const trip = dep ? tripMap.get(dep.trip_id) : undefined;
      const amountPaid = (b.payments ?? [])
        .filter((p) => p.status === 'captured')
        .reduce((s, p) => s + p.amount, 0);
      const amountRefunded = (b.refunds ?? [])
        .filter((r) => r.status === 'pending' || r.status === 'processed')
        .reduce((s, r) => s + r.amount, 0);
      return {
        ...b,
        departure: dep,
        trip,
        payment_summary: {
          booking_id: b.id,
          total_amount: b.total_amount,
          amount_paid: amountPaid,
          amount_refunded: amountRefunded,
          amount_due: Math.max(b.total_amount - amountPaid + amountRefunded, 0),
        },
      };
    });
  }

  const uid = getDemoUserId();
  if (!uid) return [];
  const state = loadDemoState();
  const depMap = new Map(state.departures.map((d) => [d.id, d]));
  const tripMap = new Map(state.trips.map((t) => [t.id, t]));

  return state.bookings
    .filter((b) => b.user_id === uid)
    .map((b) => {
      const dep = depMap.get(b.departure_id);
      const trip = dep ? tripMap.get(dep.trip_id) : undefined;
      return {
        ...b,
        departure: dep,
        trip,
        travelers: state.travelers.filter((t) => t.booking_id === b.id),
        payments: state.payments.filter((p) => p.booking_id === b.id),
        refunds: state.refunds.filter((r) => r.booking_id === b.id),
        status_history: state.booking_status_history.filter(
          (h) => h.booking_id === b.id
        ),
        review: state.reviews.find((r) => r.booking_id === b.id) ?? null,
        payment_summary: computePaymentSummary(state, b),
      };
    });
}

export async function fetchBookingById(
  bookingId: string
): Promise<EnrichedBooking | null> {
  const list = await fetchMyBookings();
  return list.find((b) => b.id === bookingId) ?? null;
}

export async function cancelBooking(
  bookingId: string,
  reason: string
): Promise<Booking> {
  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    const { data, error } = await supabase.rpc('cancel_booking', {
      p_booking_id: bookingId,
      p_reason: reason || null,
    });
    if (error) throw new Error(error.message);
    return data as Booking;
  }

  const uid = getDemoUserId();
  const state = loadDemoState();
  const idx = state.bookings.findIndex((b) => b.id === bookingId);
  if (idx === -1) throw new Error('Booking not found');
  const booking = state.bookings[idx];
  const nowIso = new Date().toISOString();

  state.bookings[idx] = {
    ...booking,
    status: 'cancelled',
    cancelled_at: nowIso,
    cancelled_by: uid,
    cancellation_reason: reason || 'Cancelled by traveller',
    hold_expires_at: null,
    updated_at: nowIso,
  };
  state.booking_status_history.push({
    id: `bsh-${Date.now()}`,
    booking_id: bookingId,
    from_status: booking.status,
    to_status: 'cancelled',
    changed_by: uid,
    created_at: nowIso,
  });

  // Compute demo refund record if payments were captured
  const dep = state.departures.find((d) => d.id === booking.departure_id);
  const summary = computePaymentSummary(state, booking);
  if (dep && summary.amount_paid > 0) {
    const pct = computeRefundPercent(booking, dep.start_date);
    const refundAmt = Math.round(((summary.amount_paid * pct) / 100) * 100) / 100;
    const firstPay = state.payments.find(
      (p) => p.booking_id === bookingId && p.status === 'captured'
    );
    if (refundAmt > 0 && firstPay) {
      state.refunds.push({
        id: `ref-${Date.now()}`,
        payment_id: firstPay.id,
        booking_id: bookingId,
        amount: refundAmt,
        reason: `Policy refund (${pct}%)`,
        status: 'pending',
        gateway_refund_id: null,
        created_at: nowIso,
        updated_at: nowIso,
      });
    }
  }

  saveDemoState(state);
  return state.bookings[idx];
}

export async function fetchWishlistTripIds(): Promise<string[]> {
  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];
    const { data } = await supabase
      .from('wishlists')
      .select('trip_id')
      .eq('user_id', user.id);
    return (data ?? []).map((w: { trip_id: string }) => w.trip_id);
  }

  const uid = getDemoUserId();
  if (!uid) return [];
  const state = loadDemoState();
  return state.wishlists.filter((w) => w.user_id === uid).map((w) => w.trip_id);
}

export async function toggleWishlist(tripId: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Please sign in to save trips');
    const { data: existing } = await supabase
      .from('wishlists')
      .select('trip_id')
      .eq('user_id', user.id)
      .eq('trip_id', tripId)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('wishlists')
        .delete()
        .eq('user_id', user.id)
        .eq('trip_id', tripId);
      return false;
    } else {
      await supabase
        .from('wishlists')
        .insert({ user_id: user.id, trip_id: tripId });
      return true;
    }
  }

  const uid = getDemoUserId();
  if (!uid) throw new Error('Please sign in to save trips');
  const state = loadDemoState();
  const exists = state.wishlists.some(
    (w) => w.user_id === uid && w.trip_id === tripId
  );
  if (exists) {
    state.wishlists = state.wishlists.filter(
      (w) => !(w.user_id === uid && w.trip_id === tripId)
    );
  } else {
    state.wishlists.push({
      user_id: uid,
      trip_id: tripId,
      created_at: new Date().toISOString(),
    });
  }
  saveDemoState(state);
  return !exists;
}

export async function submitReview(
  bookingId: string,
  rating: number,
  comment: string
): Promise<Review> {
  if (isSupabaseConfigured()) {
    const supabase = createClient()!;
    const { data, error } = await supabase
      .from('reviews')
      .upsert({ booking_id: bookingId, rating, comment }, { onConflict: 'booking_id' })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Review;
  }

  const state = loadDemoState();
  const nowIso = new Date().toISOString();
  const idx = state.reviews.findIndex((r) => r.booking_id === bookingId);
  const booking = state.bookings.find((b) => b.id === bookingId);
  const profile = booking
    ? state.profiles.find((p) => p.id === booking.user_id)
    : undefined;
  const dep = booking
    ? state.departures.find((d) => d.id === booking.departure_id)
    : undefined;
  const trip = dep ? state.trips.find((t) => t.id === dep.trip_id) : undefined;

  if (idx >= 0) {
    state.reviews[idx] = {
      ...state.reviews[idx],
      rating,
      comment,
      updated_at: nowIso,
    };
    saveDemoState(state);
    return state.reviews[idx];
  }

  const rev: Review = {
    id: `rev-${Date.now()}`,
    booking_id: bookingId,
    rating,
    comment,
    is_published: true,
    created_at: nowIso,
    updated_at: nowIso,
    reviewer_name: profile?.full_name ?? 'Musaafir Traveller',
    trip_name: trip?.name,
    trip_slug: trip?.slug,
  };
  state.reviews.unshift(rev);
  saveDemoState(state);
  return rev;
}

export interface AdminSnapshot {
  trips: Trip[];
  departures: Departure[];
  bookings: EnrichedBooking[];
  payments: Payment[];
  refunds: Refund[];
  coupons: Coupon[];
  reviews: Review[];
  auditLogs: AuditLog[];
  adminUsers: AdminUser[];
}

export async function fetchAdminSnapshot(): Promise<AdminSnapshot> {
  if (isSupabaseConfigured()) {
    const res = await fetch('/api/admin/snapshot', { cache: 'no-store' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to load admin snapshot');
    }
    return (await res.json()) as AdminSnapshot;
  }

  const state = loadDemoState();
  const depMap = new Map(state.departures.map((d) => [d.id, d]));
  const tripMap = new Map(state.trips.map((t) => [t.id, t]));
  const enrichedBookings: EnrichedBooking[] = state.bookings.map((b) => {
    const dep = depMap.get(b.departure_id);
    const trip = dep ? tripMap.get(dep.trip_id) : undefined;
    return {
      ...b,
      departure: dep,
      trip,
      travelers: state.travelers.filter((t) => t.booking_id === b.id),
      payments: state.payments.filter((p) => p.booking_id === b.id),
      refunds: state.refunds.filter((r) => r.booking_id === b.id),
      payment_summary: computePaymentSummary(state, b),
    };
  });

  return {
    trips: state.trips,
    departures: state.departures.map((d) => ({
      ...d,
      seats_taken: computeSeatsTaken(state, d.id),
      seats_available: Math.max(d.total_seats - computeSeatsTaken(state, d.id), 0),
    })),
    bookings: enrichedBookings,
    payments: state.payments,
    refunds: state.refunds,
    coupons: state.coupons,
    reviews: state.reviews,
    auditLogs: state.audit_logs,
    adminUsers: state.admin_users,
  };
}

export async function adminToggleCoupon(couponId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const res = await fetch(`/api/admin/coupons/${couponId}`, { method: 'PATCH' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update coupon');
    }
    return;
  }
  const state = loadDemoState();
  const idx = state.coupons.findIndex((c) => c.id === couponId);
  if (idx >= 0) {
    state.coupons[idx].is_active = !state.coupons[idx].is_active;
    saveDemoState(state);
  }
}

export async function adminToggleReviewPublish(reviewId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const res = await fetch(`/api/admin/reviews/${reviewId}`, { method: 'PATCH' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update review');
    }
    return;
  }
  const state = loadDemoState();
  const idx = state.reviews.findIndex((r) => r.id === reviewId);
  if (idx >= 0) {
    state.reviews[idx].is_published = !state.reviews[idx].is_published;
    saveDemoState(state);
  }
}
