'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Calendar,
  Heart,
  LogOut,
  RotateCcw,
  Star,
  User,
} from 'lucide-react';
import {
  cancelBooking,
  computeRefundPercent,
  fetchCatalogBundle,
  fetchMyBookings,
  fetchWishlistTripIds,
  getCurrentSession,
  resetDemoState,
  setDemoUserId,
  submitReview,
  toggleWishlist,
  updateCurrentProfile,
  type CatalogBundle,
} from '@/lib/data/store';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  BOOKING_STATUS_META,
  formatDateRange,
  formatINRPrecise,
  formatShortDate,
} from '@/lib/format';
import { TripCard } from '@/components/TripCard';
import type { EnrichedBooking, Profile } from '@/types/database';

export default function AccountPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'bookings' | 'wishlist' | 'profile'>('bookings');
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<EnrichedBooking[]>([]);
  const [catalog, setCatalog] = useState<CatalogBundle | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  // Cancel Modal
  const [cancelTarget, setCancelTarget] = useState<EnrichedBooking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Review state
  const [reviewTargetId, setReviewTargetId] = useState<string | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Profile form
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  const reload = async () => {
    const sess = await getCurrentSession();
    if (!sess.user) {
      router.push('/login?next=/account');
      return;
    }
    setUser(sess.user);
    setFullName(sess.user.full_name || '');
    setEmail(sess.user.email || '');

    const [bList, cat, wIds] = await Promise.all([
      fetchMyBookings(),
      fetchCatalogBundle(),
      fetchWishlistTripIds(),
    ]);
    setBookings(bList);
    setCatalog(cat);
    setWishlistIds(wIds);
    setLoading(false);
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSignOut = async () => {
    if (isSupabaseConfigured()) {
      await createClient()?.auth.signOut();
    } else {
      setDemoUserId(null);
    }
    router.push('/');
    router.refresh();
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelBooking(cancelTarget.id, cancelReason);
      setCancelTarget(null);
      setCancelReason('');
      await reload();
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitReview = async (bookingId: string) => {
    await submitReview(bookingId, reviewRating, reviewComment);
    setReviewTargetId(null);
    setReviewComment('');
    await reload();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateCurrentProfile(fullName, email);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2000);
    await reload();
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-sm text-ink-muted">
        Loading your account...
      </div>
    );
  }

  const wishlistedTrips = (catalog?.trips ?? []).filter((t) =>
    wishlistIds.includes(t.id)
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-hairline pb-6">
        <div>
          <p className="font-mono-code text-xs uppercase tracking-widest text-terracotta">
            Traveller Dashboard
          </p>
          <h1 className="font-serif-display text-3xl font-semibold text-ink">
            Welcome, {user?.full_name || user?.phone || 'Musaafir'}
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            {user?.phone} {user?.email ? `· ${user.email}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {!isSupabaseConfigured() && (
            <button
              type="button"
              onClick={() => {
                resetDemoState();
                reload();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-sand hover:bg-hairline text-xs font-semibold text-ink cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Data
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-hairline bg-ivory hover:bg-sand text-xs font-semibold text-ink cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-hairline pb-3">
        {[
          { id: 'bookings', label: `My Bookings (${bookings.length})` },
          { id: 'wishlist', label: `Wishlist (${wishlistedTrips.length})` },
          { id: 'profile', label: 'Profile' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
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

      {/* Tab 1: Bookings */}
      {tab === 'bookings' && (
        <div className="space-y-5">
          {bookings.length === 0 ? (
            <div className="bg-ivory border border-hairline rounded-3xl p-12 text-center space-y-3">
              <p className="font-serif-display text-xl text-ink">
                No bookings yet
              </p>
              <p className="text-sm text-ink-muted">
                Browse upcoming fixed-date group tours and reserve your seat.
              </p>
              <Link
                href="/trips"
                className="inline-flex px-5 py-2.5 rounded-full bg-pine text-white text-xs font-semibold"
              >
                Explore Group Tours
              </Link>
            </div>
          ) : (
            bookings.map((b) => {
              const statusMeta = BOOKING_STATUS_META[b.status];
              const summary = b.payment_summary;
              const refundPct =
                b.departure && (b.status === 'confirmed' || b.status === 'pending')
                  ? computeRefundPercent(b, b.departure.start_date)
                  : null;

              return (
                <div
                  key={b.id}
                  className="bg-ivory border border-hairline rounded-3xl p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-hairline pb-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-code text-xs font-bold text-pine">
                          {b.booking_ref}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <h2 className="font-serif-display text-xl font-semibold text-ink">
                        {b.trip?.name || 'Group Tour'}
                      </h2>
                      {b.departure && (
                        <p className="text-xs text-ink-muted flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-terracotta" />
                          {formatDateRange(
                            b.departure.start_date,
                            b.departure.end_date
                          )}{' '}
                          · {b.seat_count} {b.seat_count === 1 ? 'seat' : 'seats'} (
                          {b.occupancy})
                        </p>
                      )}
                    </div>

                    <div className="text-left sm:text-right">
                      <span className="text-[11px] text-ink-subtle block">
                        Total Booking Value
                      </span>
                      <span className="font-serif-display text-xl font-semibold text-ink">
                        {formatINRPrecise(b.total_amount)}
                      </span>
                      {summary && (
                        <p className="text-xs text-ink-muted">
                          Paid: {formatINRPrecise(summary.amount_paid)} · Due:{' '}
                          <strong className="text-ink">
                            {formatINRPrecise(summary.amount_due)}
                          </strong>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Travelers & Actions */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="bg-white border border-hairline rounded-2xl p-4 space-y-2">
                      <p className="font-semibold text-ink">
                        Travelers ({b.travelers?.length ?? 0}/{b.seat_count})
                      </p>
                      {(b.travelers ?? []).length === 0 ? (
                        <p className="text-ink-subtle">
                          Traveler manifest not submitted yet.
                        </p>
                      ) : (
                        <ul className="space-y-1 text-ink-muted">
                          {b.travelers!.map((t) => (
                            <li key={t.id}>
                              {t.full_name} ({t.age}, {t.gender})
                              {t.is_lead ? ' · Lead' : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="bg-white border border-hairline rounded-2xl p-4 space-y-2">
                      <p className="font-semibold text-ink">
                        Locked Cancellation Policy
                      </p>
                      <p className="text-ink-muted">
                        {b.cancellation_policy_snapshot?.name || 'Standard'}:{' '}
                        {(b.cancellation_policy_snapshot?.rules ?? [])
                          .map(
                            (r) => `${r.min_days_before}d+: ${r.refund_percent}%`
                          )
                          .join(' · ')}
                      </p>
                      {b.balance_due_date &&
                        b.status === 'confirmed' &&
                        (summary?.amount_due ?? 0) > 0 && (
                          <p className="text-[#8a5300] font-medium">
                            Balance due by {formatShortDate(b.balance_due_date)}
                          </p>
                        )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {b.status === 'pending' && (
                      <Link
                        href={`/bookings/${b.id}/checkout`}
                        className="px-4 py-2 rounded-full bg-teal hover:bg-[#075773] text-white text-xs font-semibold"
                      >
                        Complete Travelers &amp; Pay Advance →
                      </Link>
                    )}

                    {b.status === 'confirmed' && (summary?.amount_due ?? 0) > 0 && (
                      <Link
                        href={`/bookings/${b.id}/checkout`}
                        className="px-4 py-2 rounded-full bg-pine hover:bg-pine-soft text-white text-xs font-semibold"
                      >
                        Pay Remaining Balance (
                        {formatINRPrecise(summary!.amount_due)})
                      </Link>
                    )}

                    {(b.status === 'pending' || b.status === 'confirmed') && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(b)}
                        className="px-4 py-2 rounded-full border border-[#f5bcbc] text-[#9b1c1c] hover:bg-[#fde8e8] text-xs font-semibold cursor-pointer"
                      >
                        Cancel Booking
                        {refundPct !== null ? ` (${refundPct}% refund)` : ''}
                      </button>
                    )}

                    {b.status === 'completed' && !b.review && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewTargetId(b.id);
                          setReviewRating(5);
                          setReviewComment('');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber text-ink text-xs font-semibold cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5" />
                        Leave Trip Review
                      </button>
                    )}

                    {b.review && (
                      <span className="inline-flex items-center gap-1 text-xs text-pine font-medium">
                        <Star className="w-3.5 h-3.5 fill-amber text-amber" />
                        Reviewed ({b.review.rating}/5)
                      </span>
                    )}
                  </div>

                  {/* Inline Review Composer */}
                  {reviewTargetId === b.id && (
                    <div className="bg-sand/60 border border-hairline rounded-2xl p-4 space-y-3">
                      <p className="text-xs font-semibold text-ink">
                        Rate your experience on {b.trip?.name}
                      </p>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setReviewRating(r)}
                            className="p-1 cursor-pointer"
                          >
                            <Star
                              className={`w-5 h-5 ${
                                r <= reviewRating
                                  ? 'fill-amber text-amber'
                                  : 'text-ink-subtle'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={3}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Share how the group, stays, and Trip Captain felt..."
                        className="w-full p-3 rounded-xl bg-white border border-hairline text-sm"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSubmitReview(b.id)}
                          className="px-4 py-2 rounded-full bg-pine text-white text-xs font-semibold cursor-pointer"
                        >
                          Publish Review
                        </button>
                        <button
                          type="button"
                          onClick={() => setReviewTargetId(null)}
                          className="px-4 py-2 rounded-full bg-white border border-hairline text-xs font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Wishlist */}
      {tab === 'wishlist' && (
        <div>
          {wishlistedTrips.length === 0 ? (
            <div className="bg-ivory border border-hairline rounded-3xl p-12 text-center space-y-3">
              <Heart className="w-6 h-6 text-ink-subtle mx-auto" />
              <p className="font-serif-display text-xl text-ink">
                Your wishlist is empty
              </p>
              <Link
                href="/trips"
                className="inline-flex px-5 py-2.5 rounded-full bg-pine text-white text-xs font-semibold"
              >
                Explore Trips
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {wishlistedTrips.map((trip) => (
                <TripCard
                  key={trip.id}
                  trip={trip}
                  departures={catalog?.departures ?? []}
                  wishlisted={true}
                  onToggleWishlist={async (id) => {
                    await toggleWishlist(id);
                    setWishlistIds((prev) => prev.filter((x) => x !== id));
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Profile */}
      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-ivory border border-hairline rounded-3xl p-6 sm:p-8 max-w-lg space-y-4"
        >
          <div className="flex items-center gap-2 text-ink">
            <User className="w-5 h-5 text-pine" />
            <h2 className="font-serif-display text-xl font-semibold">
              Traveller Profile
            </h2>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">
              Phone Number (Verified via OTP)
            </label>
            <input
              type="text"
              disabled
              value={user?.phone || ''}
              className="w-full px-3.5 py-2.5 rounded-xl bg-sand/60 border border-hairline text-sm text-ink-muted"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
            />
          </div>
          {profileSaved && (
            <p className="text-xs text-[#155e42] font-medium">
              Profile updated!
            </p>
          )}
          <button
            type="submit"
            className="px-6 py-2.5 rounded-full bg-pine hover:bg-pine-soft text-white text-xs font-semibold cursor-pointer"
          >
            Save Profile
          </button>
        </form>
      )}

      {/* Cancel Booking Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-ivory border border-hairline rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#cc0000] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-serif-display text-xl font-semibold text-ink">
                  Cancel {cancelTarget.booking_ref}?
                </h3>
                <p className="text-xs text-ink-muted mt-1">
                  Based on your frozen cancellation policy snapshot, cancelling
                  today qualifies for{' '}
                  <strong>
                    {cancelTarget.departure
                      ? `${computeRefundPercent(
                          cancelTarget,
                          cancelTarget.departure.start_date
                        )}%`
                      : '0%'}
                  </strong>{' '}
                  refund of captured payments.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Reason for cancellation (Optional)
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Change of travel dates"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-full bg-sand text-xs font-semibold cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-full bg-[#cc0000] text-white text-xs font-semibold cursor-pointer"
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
