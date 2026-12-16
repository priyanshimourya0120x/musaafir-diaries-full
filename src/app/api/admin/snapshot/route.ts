import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/adminAuth';
import type { Departure, EnrichedBooking, Payment, Refund } from '@/types/database';

export async function GET() {
  const { admin, error } = await requireAdmin();
  if (error || !admin) return error!;

  const { service, role } = admin;
  const canSeeMoney = role === 'super_admin' || role === 'support';
  const canSeeAudit = role === 'super_admin';

  const [
    { data: trips },
    { data: departures },
    { data: availability },
    { data: bookings },
    { data: coupons },
    { data: reviews },
    { data: payments },
    { data: refunds },
    { data: auditLogs },
    { data: adminUsers },
  ] = await Promise.all([
    service.from('trips').select('*').is('deleted_at', null),
    service
      .from('departures')
      .select('*, captain:captains(*), prices:departure_prices(*), pickup_points(*)')
      .is('deleted_at', null)
      .order('start_date', { ascending: true }),
    service.from('departure_availability').select('*'),
    service
      .from('bookings')
      .select('*, travelers(*), payments(*), refunds(*), status_history:booking_status_history(*), review:reviews(*)')
      .order('created_at', { ascending: false }),
    service.from('coupons').select('*').is('deleted_at', null),
    service.from('reviews').select('*').order('created_at', { ascending: false }),
    canSeeMoney
      ? service.from('payments').select('*').order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as Payment[] }),
    canSeeMoney
      ? service.from('refunds').select('*').order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as Refund[] }),
    canSeeAudit
      ? service.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(100)
      : Promise.resolve({ data: [] }),
    canSeeAudit
      ? service.from('admin_users').select('*')
      : Promise.resolve({ data: [] }),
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

  const depMap = new Map(enrichedDepartures.map((d) => [d.id, d]));
  const tripMap = new Map((trips ?? []).map((t: { id: string }) => [t.id, t]));

  const enrichedBookings: EnrichedBooking[] = (bookings ?? []).map((b: EnrichedBooking) => {
    const dep = depMap.get(b.departure_id);
    const trip = dep ? tripMap.get(dep.trip_id) : undefined;
    const paid = (b.payments ?? [])
      .filter((p) => p.status === 'captured')
      .reduce((s, p) => s + Number(p.amount), 0);
    const refunded = (b.refunds ?? [])
      .filter((r) => r.status === 'pending' || r.status === 'processed')
      .reduce((s, r) => s + Number(r.amount), 0);
    return {
      ...b,
      departure: dep,
      trip: trip as EnrichedBooking['trip'],
      payment_summary: {
        booking_id: b.id,
        total_amount: Number(b.total_amount),
        amount_paid: paid,
        amount_refunded: refunded,
        amount_due: Math.max(Number(b.total_amount) - paid + refunded, 0),
      },
    };
  });

  return NextResponse.json({
    trips: trips ?? [],
    departures: enrichedDepartures,
    bookings: enrichedBookings,
    payments: payments ?? [],
    refunds: refunds ?? [],
    coupons: coupons ?? [],
    reviews: reviews ?? [],
    auditLogs: auditLogs ?? [],
    adminUsers: adminUsers ?? [],
  });
}
