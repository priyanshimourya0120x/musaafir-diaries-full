'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  captureDemoPaymentAndConfirm,
  fetchBookingById,
  saveBookingTravelers,
} from '@/lib/data/store';
import { isSupabaseConfigured } from '@/lib/supabase/client';
import { formatDateRange, formatINRPrecise, formatShortDate } from '@/lib/format';
import type {
  EnrichedBooking,
  GenderType,
  IdTypeKind,
  Traveler,
} from '@/types/database';

type TravelerDraft = Omit<Traveler, 'id' | 'booking_id' | 'created_at'>;

function makeEmptyTraveler(isLead: boolean): TravelerDraft {
  return {
    full_name: '',
    age: 26,
    gender: 'male',
    phone: '',
    id_type: 'aadhaar',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    medical_notes: '',
    is_lead: isLead,
  };
}

export default function BookingCheckoutPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const bookingId = params.id;

  const [booking, setBooking] = useState<EnrichedBooking | null>(null);
  const [travelers, setTravelers] = useState<TravelerDraft[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [savingTravelers, setSavingTravelers] = useState(false);
  const [travelersSaved, setTravelersSaved] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchBookingById(bookingId).then((b) => {
      if (!b) return;
      setBooking(b);
      if (b.travelers && b.travelers.length === b.seat_count) {
        setTravelers(
          b.travelers.map((t) => ({
            full_name: t.full_name,
            age: t.age,
            gender: t.gender,
            phone: t.phone || '',
            id_type: t.id_type,
            emergency_contact_name: t.emergency_contact_name,
            emergency_contact_phone: t.emergency_contact_phone,
            medical_notes: t.medical_notes || '',
            is_lead: t.is_lead,
          }))
        );
        setTravelersSaved(true);
      } else {
        setTravelers(
          Array.from({ length: b.seat_count }, (_, idx) =>
            makeEmptyTraveler(idx === 0)
          )
        );
      }
    });
  }, [bookingId]);

  useEffect(() => {
    if (!booking?.hold_expires_at || booking.status !== 'pending') {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(
        Math.floor(
          (new Date(booking.hold_expires_at!).getTime() - Date.now()) / 1000
        ),
        0
      );
      setSecondsLeft(diff);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [booking]);

  const handleSaveTravelers = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavingTravelers(true);
    try {
      await saveBookingTravelers(bookingId, travelers);
      setTravelersSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save travelers');
    } finally {
      setSavingTravelers(false);
    }
  };

  const handlePayNow = async () => {
    if (!booking) return;
    setError(null);
    setPaying(true);
    try {
      if (!travelersSaved) {
        await saveBookingTravelers(bookingId, travelers);
        setTravelersSaved(true);
      }

      const kind =
        booking.status === 'confirmed'
          ? 'balance'
          : booking.balance_due_date
          ? 'advance'
          : 'full';
      const amount =
        kind === 'balance'
          ? booking.payment_summary?.amount_due ?? 0
          : booking.advance_amount;

      if (isSupabaseConfigured()) {
        const res = await fetch('/api/payments/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bookingId: booking.id, kind }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Payment order failed');
        throw new Error(
          `Razorpay order ${data.orderId} created. Attach Razorpay Checkout script to complete live capture.`
        );
      } else {
        await captureDemoPaymentAndConfirm(booking.id, kind, amount);
        router.push('/account');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  if (!booking) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-ink-muted">
        Loading booking checkout...
      </div>
    );
  }

  const mins = secondsLeft !== null ? Math.floor(secondsLeft / 60) : 0;
  const secs = secondsLeft !== null ? secondsLeft % 60 : 0;
  const isBalanceMode = booking.status === 'confirmed';
  const amountDueNow = isBalanceMode
    ? booking.payment_summary?.amount_due ?? 0
    : booking.advance_amount;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Hold Timer Banner */}
      {booking.status === 'pending' && secondsLeft !== null && (
        <div className="bg-[#fff3d6] border border-[#f2d084] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-[#8a5300] font-medium">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              Your {booking.seat_count}{' '}
              {booking.seat_count === 1 ? 'seat is' : 'seats are'} held for{' '}
              <strong className="font-mono-code">
                {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </strong>
              . Complete traveler details &amp; payment before the hold expires.
            </span>
          </div>
          <span className="font-mono-code text-xs font-bold text-ink">
            {booking.booking_ref}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Traveler Form */}
        <form
          onSubmit={handleSaveTravelers}
          className="lg:col-span-7 space-y-6"
        >
          <div className="space-y-1">
            <p className="font-mono-code text-xs uppercase tracking-widest text-terracotta">
              Step 2 of 2 · Traveler Manifest
            </p>
            <h1 className="font-serif-display text-3xl font-semibold text-ink">
              Traveler Details ({booking.seat_count}{' '}
              {booking.seat_count === 1 ? 'Person' : 'People'})
            </h1>
            <p className="text-sm text-ink-muted">
              Required by the database before booking confirmation. Exactly one
              traveler must be marked as Lead Traveler.
            </p>
          </div>

          {travelers.map((t, idx) => (
            <div
              key={idx}
              className="bg-ivory border border-hairline rounded-3xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif-display text-lg font-semibold text-ink">
                  Traveler {idx + 1}
                </h2>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine cursor-pointer">
                  <input
                    type="radio"
                    name="lead_traveler"
                    checked={t.is_lead}
                    onChange={() =>
                      setTravelers((prev) =>
                        prev.map((item, i) => ({ ...item, is_lead: i === idx }))
                      )
                    }
                    className="accent-pine"
                  />
                  Lead Traveler
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Full Name (as on Govt ID)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={isBalanceMode}
                    value={t.full_name}
                    onChange={(e) =>
                      setTravelers((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, full_name: e.target.value } : item
                        )
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Age
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    required
                    disabled={isBalanceMode}
                    value={t.age}
                    onChange={(e) =>
                      setTravelers((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, age: Number(e.target.value) } : item
                        )
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Gender
                  </label>
                  <select
                    disabled={isBalanceMode}
                    value={t.gender}
                    onChange={(e) =>
                      setTravelers((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, gender: e.target.value as GenderType }
                            : item
                        )
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    disabled={isBalanceMode}
                    value={t.phone || ''}
                    onChange={(e) =>
                      setTravelers((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, phone: e.target.value } : item
                        )
                      )
                    }
                    placeholder="+91 98XXX XXXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    ID Type (Number collected before trip)
                  </label>
                  <select
                    disabled={isBalanceMode}
                    value={t.id_type}
                    onChange={(e) =>
                      setTravelers((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, id_type: e.target.value as IdTypeKind }
                            : item
                        )
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
                  >
                    <option value="aadhaar">Aadhaar</option>
                    <option value="passport">Passport</option>
                    <option value="driving_license">Driving License</option>
                    <option value="voter_id">Voter ID</option>
                    <option value="pan">PAN</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Emergency Contact Name
                  </label>
                  <input
                    type="text"
                    required
                    disabled={isBalanceMode}
                    value={t.emergency_contact_name}
                    onChange={(e) =>
                      setTravelers((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, emergency_contact_name: e.target.value }
                            : item
                        )
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Emergency Contact Phone
                  </label>
                  <input
                    type="tel"
                    required
                    disabled={isBalanceMode}
                    value={t.emergency_contact_phone}
                    onChange={(e) =>
                      setTravelers((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, emergency_contact_phone: e.target.value }
                            : item
                        )
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Medical Notes / Allergies (Optional)
                  </label>
                  <input
                    type="text"
                    disabled={isBalanceMode}
                    value={t.medical_notes || ''}
                    onChange={(e) =>
                      setTravelers((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, medical_notes: e.target.value }
                            : item
                        )
                      )
                    }
                    placeholder="e.g. Vegetarian, mild altitude sensitivity"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm"
                  />
                </div>
              </div>
            </div>
          ))}

          {!isBalanceMode && (
            <button
              type="submit"
              disabled={savingTravelers}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-sand hover:bg-hairline text-ink text-sm font-semibold cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-pine" />
              {savingTravelers
                ? 'Saving manifest...'
                : travelersSaved
                ? 'Update Traveler Manifest'
                : 'Save Traveler Manifest'}
            </button>
          )}
        </form>

        {/* Payment Summary */}
        <aside className="lg:col-span-5 bg-ivory border border-hairline rounded-3xl p-6 space-y-5 lg:sticky lg:top-22">
          <div className="space-y-1 border-b border-hairline pb-4">
            <span className="font-mono-code text-xs text-terracotta">
              {booking.booking_ref}
            </span>
            <h2 className="font-serif-display text-xl font-semibold text-ink">
              {booking.trip?.name || 'Group Tour Booking'}
            </h2>
            {booking.departure && (
              <p className="text-xs text-ink-muted">
                {formatDateRange(
                  booking.departure.start_date,
                  booking.departure.end_date
                )}{' '}
                · {booking.seat_count} × {booking.occupancy}
              </p>
            )}
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-ink-muted">
              <span>Subtotal</span>
              <span>{formatINRPrecise(booking.subtotal)}</span>
            </div>
            {booking.discount_amount > 0 && (
              <div className="flex justify-between text-[#155e42]">
                <span>Coupon Discount</span>
                <span>-{formatINRPrecise(booking.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between text-ink-muted">
              <span>Tax / GST</span>
              <span>{formatINRPrecise(booking.tax_amount)}</span>
            </div>
            <div className="flex justify-between font-semibold text-sm text-ink pt-2 border-t border-hairline">
              <span>Total Amount</span>
              <span>{formatINRPrecise(booking.total_amount)}</span>
            </div>
            {booking.balance_due_date && !isBalanceMode && (
              <div className="flex justify-between text-xs text-ink-muted">
                <span>Balance due by {formatShortDate(booking.balance_due_date)}</span>
                <span>
                  {formatINRPrecise(
                    booking.total_amount - booking.advance_amount
                  )}
                </span>
              </div>
            )}
          </div>

          <div className="bg-pine text-white rounded-2xl p-4 flex items-center justify-between">
            <div>
              <span className="text-xs text-linen/70 block">
                {isBalanceMode
                  ? 'Remaining Balance Due'
                  : booking.balance_due_date
                  ? 'Advance to Lock Seats'
                  : 'Full Payment Due Now'}
              </span>
              <span className="font-serif-display text-2xl font-semibold text-amber">
                {formatINRPrecise(amountDueNow)}
              </span>
            </div>
            <CreditCard className="w-6 h-6 text-amber" />
          </div>

          {travelersSaved && (
            <div className="flex items-center gap-2 text-xs text-[#155e42] font-medium">
              <CheckCircle2 className="w-4 h-4" />
              Traveler manifest saved. Ready for payment.
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-[#fde8e8] border border-[#f5bcbc] text-xs text-[#9b1c1c]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            disabled={paying || amountDueNow <= 0}
            onClick={handlePayNow}
            className="w-full py-3.5 rounded-full bg-teal hover:bg-[#075773] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {paying
              ? 'Confirming payment...'
              : isSupabaseConfigured()
              ? `Pay ${formatINRPrecise(amountDueNow)} via Razorpay`
              : `Pay ${formatINRPrecise(amountDueNow)} (Demo Razorpay) & Confirm`}
          </button>

          <p className="text-[11px] text-ink-subtle flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-pine shrink-0" />
            Payments &amp; booking confirmation are verified server-side.
          </p>

          <Link
            href="/account"
            className="block text-center text-xs text-ink-muted hover:text-pine underline"
          >
            Back to My Bookings
          </Link>
        </aside>
      </div>
    </div>
  );
}
