'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CreditCard,
  FileText,
  Layers,
  ShieldCheck,
  Tag,
  Users,
} from 'lucide-react';
import {
  adminToggleCoupon,
  adminToggleReviewPublish,
  fetchAdminSnapshot,
  getCurrentSession,
  type AdminSnapshot,
} from '@/lib/data/store';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import {
  BOOKING_STATUS_META,
  DEPARTURE_STATUS_META,
  formatDateRange,
  formatINRPrecise,
  formatShortDate,
} from '@/lib/format';
import type { AdminRole } from '@/types/database';

type AdminTab = 'overview' | 'catalog' | 'bookings' | 'payments' | 'audit';

export default function AdminPortalPage() {
  const [role, setRole] = useState<AdminRole | null>(null);
  const [adminName, setAdminName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AdminTab>('overview');
  const [snapshot, setSnapshot] = useState<AdminSnapshot | null>(null);

  const loadAll = async (overrideRole?: AdminRole) => {
    const sess = await getCurrentSession();
    const effectiveRole = overrideRole ?? sess.adminRole;
    setRole(effectiveRole);
    setAdminName(sess.adminName);
    if (effectiveRole) {
      const snap = await fetchAdminSnapshot();
      setSnapshot(snap);
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      const sess = await getCurrentSession();
      if (!active) return;
      setRole(sess.adminRole);
      setAdminName(sess.adminName);
      if (sess.adminRole) {
        const snap = await fetchAdminSnapshot();
        if (active) setSnapshot(snap);
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const canManageCatalog = role === 'super_admin' || role === 'trip_manager';
  const canSeeMoney = role === 'super_admin' || role === 'support';
  const canSeeAudit = role === 'super_admin';

  const handleToggleCoupon = async (couponId: string) => {
    if (!canManageCatalog) return;
    await adminToggleCoupon(couponId);
    await loadAll(role ?? undefined);
  };

  const handleToggleReviewPublish = async (reviewId: string) => {
    if (!canSeeMoney) return;
    await adminToggleReviewPublish(reviewId);
    await loadAll(role ?? undefined);
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-sm text-ink-muted">
        Checking staff permissions...
      </div>
    );
  }

  if (!role) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-terracotta mx-auto" />
        <h1 className="font-serif-display text-3xl font-semibold text-ink">
          Staff Access Required
        </h1>
        <p className="text-sm text-ink-muted">
          Only users listed in <code>admin_users</code> (super_admin,
          trip_manager, or support) can access the operations portal.
        </p>
        <Link
          href="/login?next=/admin"
          className="inline-flex px-6 py-3 rounded-full bg-pine text-white text-xs font-semibold"
        >
          Sign in as Staff / Demo Super Admin
        </Link>
      </div>
    );
  }

  const totalCaptured = (snapshot?.payments ?? [])
    .filter((p) => p.status === 'captured')
    .reduce((s, p) => s + p.amount, 0);

  const visibleTabs: Array<{ id: AdminTab; label: string; show: boolean }> = [
    { id: 'overview', label: 'Overview', show: true },
    { id: 'catalog', label: 'Trips & Departures', show: canManageCatalog },
    { id: 'bookings', label: 'Bookings & Manifests', show: true },
    { id: 'payments', label: 'Payments, Refunds & Reviews', show: canSeeMoney },
    { id: 'audit', label: 'Audit Logs & Staff', show: canSeeAudit },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <p className="font-mono-code text-xs uppercase tracking-widest text-terracotta">
            Musaafir Operations · Role: {role}
          </p>
          <h1 className="font-serif-display text-3xl font-semibold text-ink">
            Admin Portal
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Signed in as {adminName || role}
          </p>
        </div>

        {!isSupabaseConfigured() && (
          <div className="flex items-center gap-2 bg-ivory border border-hairline rounded-full px-3 py-1.5 text-xs">
            <span className="text-ink-muted">Preview Role:</span>
            {(['super_admin', 'trip_manager', 'support'] as AdminRole[]).map(
              (r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setTab('overview');
                    loadAll(r);
                  }}
                  className={`px-2.5 py-1 rounded-full font-mono-code text-[11px] cursor-pointer ${
                    role === r
                      ? 'bg-pine text-white font-semibold'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {r}
                </button>
              )
            )}
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {visibleTabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-pine text-white'
                  : 'bg-ivory border border-hairline text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
      </div>

      {/* Overview */}
      {tab === 'overview' && snapshot && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-ivory border border-hairline rounded-2xl p-5 space-y-1">
            <Layers className="w-5 h-5 text-pine" />
            <p className="text-xs text-ink-muted pt-2">Published Trips</p>
            <p className="font-serif-display text-3xl font-semibold text-ink">
              {snapshot.trips.filter((t) => t.status === 'published').length}
            </p>
          </div>
          <div className="bg-ivory border border-hairline rounded-2xl p-5 space-y-1">
            <Calendar className="w-5 h-5 text-teal" />
            <p className="text-xs text-ink-muted pt-2">Open Departures</p>
            <p className="font-serif-display text-3xl font-semibold text-ink">
              {snapshot.departures.filter((d) => d.status === 'open').length}
            </p>
          </div>
          <div className="bg-ivory border border-hairline rounded-2xl p-5 space-y-1">
            <Users className="w-5 h-5 text-terracotta" />
            <p className="text-xs text-ink-muted pt-2">Total Bookings</p>
            <p className="font-serif-display text-3xl font-semibold text-ink">
              {snapshot.bookings.length}
            </p>
          </div>
          {canSeeMoney ? (
            <div className="bg-ivory border border-hairline rounded-2xl p-5 space-y-1">
              <CreditCard className="w-5 h-5 text-[#155e42]" />
              <p className="text-xs text-ink-muted pt-2">Captured Revenue</p>
              <p className="font-serif-display text-3xl font-semibold text-ink">
                {formatINRPrecise(totalCaptured)}
              </p>
            </div>
          ) : (
            <div className="bg-sand/60 border border-hairline rounded-2xl p-5 space-y-1">
              <ShieldCheck className="w-5 h-5 text-ink-muted" />
              <p className="text-xs text-ink-muted pt-2">Payments Visibility</p>
              <p className="text-xs text-ink-subtle pt-1">
                Restricted to Support &amp; Super Admin roles per RLS.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Catalog Tab */}
      {tab === 'catalog' && canManageCatalog && snapshot && (
        <div className="space-y-8">
          <div className="bg-ivory border border-hairline rounded-3xl p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold text-ink">
              Departures &amp; Live Seat Occupancy
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-hairline text-ink-muted">
                  <tr>
                    <th className="py-2.5 pr-4">Dates</th>
                    <th className="py-2.5 pr-4">Trip</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Seats Taken</th>
                    <th className="py-2.5">Starting Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {snapshot.departures.map((d) => {
                    const trip = snapshot.trips.find((t) => t.id === d.trip_id);
                    const minP = Math.min(
                      ...(d.prices ?? []).map((p) => p.price_per_person)
                    );
                    const st = DEPARTURE_STATUS_META[d.status];
                    return (
                      <tr key={d.id}>
                        <td className="py-3 pr-4 font-medium text-ink">
                          {formatDateRange(d.start_date, d.end_date)}
                        </td>
                        <td className="py-3 pr-4 text-ink-muted">
                          {trip?.name || d.trip_id}
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${st.className}`}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-mono-code">
                          {d.seats_taken ?? 0} / {d.total_seats}
                        </td>
                        <td className="py-3 font-mono-code">
                          {Number.isFinite(minP) ? formatINRPrecise(minP) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-ivory border border-hairline rounded-3xl p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold text-ink flex items-center gap-2">
              <Tag className="w-4 h-4 text-terracotta" />
              Coupons
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {snapshot.coupons.map((c) => (
                <div
                  key={c.id}
                  className="bg-white border border-hairline rounded-2xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-code text-sm font-bold text-pine">
                      {c.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleCoupon(c.id)}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                        c.is_active
                          ? 'bg-[#e3f3ec] text-[#155e42]'
                          : 'bg-sand text-ink-muted'
                      }`}
                    >
                      {c.is_active ? 'Active' : 'Paused'}
                    </button>
                  </div>
                  <p className="text-xs text-ink-muted">{c.title}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bookings Tab */}
      {tab === 'bookings' && snapshot && (
        <div className="bg-ivory border border-hairline rounded-3xl p-6 space-y-4">
          <h2 className="font-serif-display text-xl font-semibold text-ink">
            All Bookings &amp; Traveler Manifests
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline text-ink-muted">
                <tr>
                  <th className="py-2.5 pr-4">Ref</th>
                  <th className="py-2.5 pr-4">Trip</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Seats</th>
                  <th className="py-2.5 pr-4">Travelers</th>
                  <th className="py-2.5">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {snapshot.bookings.map((b) => {
                  const st = BOOKING_STATUS_META[b.status];
                  return (
                    <tr key={b.id}>
                      <td className="py-3 pr-4 font-mono-code font-bold text-pine">
                        {b.booking_ref}
                      </td>
                      <td className="py-3 pr-4 text-ink">
                        {b.trip?.name || 'Group Tour'}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${st.className}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        {b.seat_count} ({b.occupancy})
                      </td>
                      <td className="py-3 pr-4 text-ink-muted">
                        {(b.travelers ?? []).map((t) => t.full_name).join(', ') ||
                          'Pending'}
                      </td>
                      <td className="py-3 font-mono-code">
                        {formatINRPrecise(b.total_amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Payments, Refunds & Reviews Tab */}
      {tab === 'payments' && canSeeMoney && snapshot && (
        <div className="space-y-8">
          <div className="bg-ivory border border-hairline rounded-3xl p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold text-ink">
              Captured &amp; Initiated Payments
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-hairline text-ink-muted">
                  <tr>
                    <th className="py-2.5 pr-4">Gateway Payment ID</th>
                    <th className="py-2.5 pr-4">Kind</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Paid At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {snapshot.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 font-mono-code">
                        {p.gateway_payment_id || p.gateway_order_id || p.id}
                      </td>
                      <td className="py-3 pr-4 capitalize">{p.kind}</td>
                      <td className="py-3 pr-4 font-mono-code font-semibold">
                        {formatINRPrecise(p.amount)}
                      </td>
                      <td className="py-3 pr-4 capitalize">{p.status}</td>
                      <td className="py-3 text-ink-muted">
                        {p.paid_at ? formatShortDate(p.paid_at) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-ivory border border-hairline rounded-3xl p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold text-ink">
              Traveller Reviews Moderation
            </h2>
            <div className="space-y-3">
              {snapshot.reviews.map((r) => (
                <div
                  key={r.id}
                  className="bg-white border border-hairline rounded-2xl p-4 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-ink">
                      {r.reviewer_name || 'Traveller'} · {r.rating}/5 stars
                    </p>
                    <p className="text-xs text-ink-muted">{r.comment}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleReviewPublish(r.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${
                      r.is_published
                        ? 'bg-[#e3f3ec] text-[#155e42]'
                        : 'bg-sand text-ink-muted'
                    }`}
                  >
                    {r.is_published ? 'Published' : 'Hidden'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Audit Logs & Staff Tab */}
      {tab === 'audit' && canSeeAudit && snapshot && (
        <div className="space-y-8">
          <div className="bg-ivory border border-hairline rounded-3xl p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold text-ink flex items-center gap-2">
              <FileText className="w-4 h-4 text-pine" />
              Catalog &amp; Pricing Audit Logs
            </h2>
            <div className="space-y-2 text-xs">
              {snapshot.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="bg-white border border-hairline rounded-xl p-3 flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="font-mono-code font-bold text-pine">
                      {log.action}
                    </span>{' '}
                    on <code>{log.table_name}</code> ({log.row_id})
                  </div>
                  <span className="text-ink-subtle">
                    {formatShortDate(log.changed_at)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-ivory border border-hairline rounded-3xl p-6 space-y-4">
            <h2 className="font-serif-display text-xl font-semibold text-ink">
              Admin Users
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {snapshot.adminUsers.map((au) => (
                <div
                  key={au.id}
                  className="bg-white border border-hairline rounded-2xl p-4 space-y-1"
                >
                  <p className="font-semibold text-sm text-ink">{au.name}</p>
                  <span className="inline-block font-mono-code text-[11px] px-2 py-0.5 rounded-full bg-sand text-pine">
                    {au.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
