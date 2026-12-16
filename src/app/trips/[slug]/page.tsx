'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  Tag,
  Users,
  XCircle,
} from 'lucide-react';
import {
  createBooking,
  fetchCatalogBundle,
  fetchWishlistTripIds,
  getCurrentSession,
  toggleWishlist,
  type CatalogBundle,
} from '@/lib/data/store';
import {
  addDaysISO,
  DIFFICULTY_LABELS,
  formatDateRange,
  formatINR,
  formatINRPrecise,
  formatShortDate,
  istTodayISO,
  OCCUPANCY_LABELS,
} from '@/lib/format';
import type { OccupancyType } from '@/types/database';

function TripDetailInner() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params.slug;

  const [catalog, setCatalog] = useState<CatalogBundle | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [selectedDepId, setSelectedDepId] = useState<string>('');
  const [selectedOccupancy, setSelectedOccupancy] =
    useState<OccupancyType>('triple');
  const [seatCount, setSeatCount] = useState<number>(1);
  const [couponInput, setCouponInput] = useState<string>('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>('');
  const [acceptTerms, setAcceptTerms] = useState<boolean>(false);
  const [openDay, setOpenDay] = useState<number | null>(1);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  useEffect(() => {
    fetchCatalogBundle().then((bundle) => {
      setCatalog(bundle);
      const t = bundle.trips.find((x) => x.slug === slug);
      if (t) {
        const deps = bundle.departures.filter(
          (d) => d.trip_id === t.id && d.status === 'open'
        );
        const qDep = searchParams.get('departure');
        const matched = deps.find((d) => d.id === qDep) || deps[0];
        if (matched) {
          setSelectedDepId(matched.id);
          const firstPrice = matched.prices?.[0]?.occupancy;
          if (firstPrice) setSelectedOccupancy(firstPrice);
        }
      }
    });
    fetchWishlistTripIds().then(setWishlistIds);
  }, [slug, searchParams]);

  const trip = useMemo(
    () => catalog?.trips.find((t) => t.slug === slug) ?? null,
    [catalog, slug]
  );

  const openDepartures = useMemo(
    () =>
      (catalog?.departures ?? [])
        .filter((d) => d.trip_id === trip?.id && d.status === 'open')
        .sort((a, b) => a.start_date.localeCompare(b.start_date)),
    [catalog, trip]
  );

  const selectedDep = useMemo(
    () => openDepartures.find((d) => d.id === selectedDepId) ?? openDepartures[0],
    [openDepartures, selectedDepId]
  );

  const availablePrices = selectedDep?.prices ?? [];
  const activePriceRow =
    availablePrices.find((p) => p.occupancy === selectedOccupancy) ??
    availablePrices[0];

  const maxBookableSeats = Math.min(
    20,
    Math.max(selectedDep?.seats_available ?? selectedDep?.total_seats ?? 1, 1)
  );

  // Live price preview matching create_booking() SQL math
  const pricing = useMemo(() => {
    if (!trip || !selectedDep || !activePriceRow) return null;
    const unitPrice = activePriceRow.price_per_person;
    const subtotal = unitPrice * seatCount;

    let discount = 0;
    let couponError: string | null = null;
    if (appliedCouponCode) {
      const c = (catalog?.coupons ?? []).find(
        (x) => x.code.toLowerCase() === appliedCouponCode.toLowerCase()
      );
      if (!c) {
        couponError = 'Coupon not found';
      } else if (subtotal < c.min_order_amount) {
        couponError = `Minimum order ${formatINR(c.min_order_amount)} required`;
      } else if (
        c.trip_ids &&
        c.trip_ids.length > 0 &&
        !c.trip_ids.includes(trip.id)
      ) {
        couponError = 'Coupon not valid for this trip';
      } else {
        discount =
          c.discount_type === 'percent'
            ? Math.round(((subtotal * c.discount_value) / 100) * 100) / 100
            : c.discount_value;
        if (c.discount_type === 'percent' && c.max_discount !== null) {
          discount = Math.min(discount, c.max_discount);
        }
        discount = Math.min(discount, subtotal);
      }
    }

    const tax =
      Math.round((((subtotal - discount) * trip.tax_percent) / 100) * 100) /
      100;
    const total = Math.round((subtotal - discount + tax) * 100) / 100;

    let balanceDueDate: string | null = addDaysISO(
      selectedDep.start_date,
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

    return {
      unitPrice,
      subtotal,
      discount,
      tax,
      total,
      advance,
      balanceDueDate,
      couponError,
    };
  }, [trip, selectedDep, activePriceRow, seatCount, appliedCouponCode, catalog]);

  const handleToggleWishlist = async () => {
    if (!trip) return;
    try {
      const added = await toggleWishlist(trip.id);
      setWishlistIds((prev) =>
        added ? [...prev, trip.id] : prev.filter((id) => id !== trip.id)
      );
    } catch {
      router.push('/login');
    }
  };

  const handleReserveSeats = async () => {
    if (!selectedDep || !activePriceRow) return;
    setBookingError(null);
    const session = await getCurrentSession();
    if (!session.user) {
      router.push(`/login?next=/trips/${slug}`);
      return;
    }
    if (!acceptTerms) {
      setBookingError('Please accept the cancellation & booking terms first.');
      return;
    }

    setBookingLoading(true);
    try {
      const booking = await createBooking({
        departureId: selectedDep.id,
        occupancy: activePriceRow.occupancy,
        seatCount,
        acceptTerms,
        couponCode: pricing?.couponError ? undefined : appliedCouponCode || undefined,
      });
      router.push(`/bookings/${booking.id}/checkout`);
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : 'Unable to hold seats'
      );
    } finally {
      setBookingLoading(false);
    }
  };

  if (!catalog) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-sm text-ink-muted">
        Loading trip details...
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif-display text-3xl font-semibold text-ink">
          Trip not found
        </h1>
        <Link
          href="/trips"
          className="inline-flex px-5 py-2.5 rounded-full bg-pine text-white text-sm font-semibold"
        >
          Back to all group tours
        </Link>
      </div>
    );
  }

  const coverImg = trip.media?.[0]?.storage_path || '/images/hero-himalayas.jpg';
  const wishlisted = wishlistIds.includes(trip.id);
  const inclusions = (trip.inclusions ?? []).filter((i) => i.is_included);
  const exclusions = (trip.inclusions ?? []).filter((i) => !i.is_included);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Breadcrumb & Header */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Link href="/trips" className="hover:text-pine">
              Group Tours
            </Link>
            <span>/</span>
            <span className="text-ink font-medium">{trip.name}</span>
          </div>

          <button
            type="button"
            onClick={handleToggleWishlist}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-ivory border border-hairline text-xs font-semibold hover:border-pine/30 cursor-pointer"
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                wishlisted ? 'fill-[#cc0000] text-[#cc0000]' : 'text-ink'
              }`}
            />
            {wishlisted ? 'Saved' : 'Save trip'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-3 py-1 rounded-full bg-pine text-white font-mono-code text-xs font-semibold">
            {trip.duration_days}D / {Math.max(trip.duration_days - 1, 1)}N
          </span>
          {trip.destination && (
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sand text-xs font-medium text-ink">
              <MapPin className="w-3.5 h-3.5 text-terracotta" />
              {trip.destination.name}
            </span>
          )}
          {trip.difficulty && (
            <span className="px-3 py-1 rounded-full bg-ivory border border-hairline text-xs text-ink-muted">
              {DIFFICULTY_LABELS[trip.difficulty]}
            </span>
          )}
        </div>

        <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold text-ink">
          {trip.name}
        </h1>
        <p className="text-base text-ink-muted max-w-3xl leading-relaxed">
          {trip.description || trip.summary}
        </p>
      </div>

      {/* Main Grid: Content Left + Booking Card Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-10">
          {/* Gallery */}
          <div className="rounded-3xl overflow-hidden border border-hairline bg-sand h-72 sm:h-96">
            <img
              src={coverImg}
              alt={trip.name}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Upcoming Fixed Batches */}
          <section className="space-y-4">
            <h2 className="font-serif-display text-2xl font-semibold text-ink">
              1. Upcoming Fixed Batches
            </h2>
            {openDepartures.length === 0 ? (
              <div className="p-6 rounded-2xl bg-ivory border border-hairline text-sm text-ink-muted">
                No open batches right now. Check back soon or chat with us on WhatsApp.
              </div>
            ) : (
              <div className="space-y-3">
                {openDepartures.map((dep) => {
                  const selected = selectedDep?.id === dep.id;
                  const seatsLeft = dep.seats_available ?? dep.total_seats;
                  const minP = Math.min(
                    ...(dep.prices ?? []).map((p) => p.price_per_person)
                  );
                  return (
                    <button
                      key={dep.id}
                      type="button"
                      onClick={() => {
                        setSelectedDepId(dep.id);
                        const firstOcc = dep.prices?.[0]?.occupancy;
                        if (firstOcc) setSelectedOccupancy(firstOcc);
                        setSeatCount(1);
                      }}
                      className={`w-full text-left p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer ${
                        selected
                          ? 'bg-ivory border-pine ring-2 ring-pine/20'
                          : 'bg-ivory/70 border-hairline hover:border-pine/40'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-pine" />
                          <span className="font-semibold text-sm text-ink">
                            {formatDateRange(dep.start_date, dep.end_date)}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#e3f3ec] text-[#155e42] text-[11px] font-semibold">
                            {seatsLeft} / {dep.total_seats} seats left
                          </span>
                        </div>
                        <p className="text-xs text-ink-muted">
                          Trip Captain: {dep.captain?.name || 'TBA'} ·{' '}
                          {dep.booking_cutoff
                            ? `Closes ${formatShortDate(dep.booking_cutoff)}`
                            : 'Open until full'}
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <span className="text-[11px] text-ink-subtle block">
                          Starting
                        </span>
                        <span className="font-serif-display text-lg font-semibold text-ink">
                          {formatINR(minP)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Day-by-Day Itinerary */}
          <section className="space-y-4">
            <h2 className="font-serif-display text-2xl font-semibold text-ink">
              The Journey, Day by Day
            </h2>
            <div className="space-y-2.5">
              {(trip.itinerary_days ?? [])
                .sort((a, b) => a.day_no - b.day_no)
                .map((day) => {
                  const isOpen = openDay === day.day_no;
                  return (
                    <div
                      key={day.id}
                      className="bg-ivory border border-hairline rounded-2xl overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenDay(isOpen ? null : day.day_no)
                        }
                        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono-code text-xs font-bold px-2.5 py-1 rounded-full bg-sand text-pine">
                            Day {String(day.day_no).padStart(2, '0')}
                          </span>
                          <span className="font-semibold text-sm sm:text-base text-ink">
                            {day.title}
                          </span>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4 text-ink-muted shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" />
                        )}
                      </button>
                      {isOpen && day.description && (
                        <div className="px-5 pb-4 text-sm text-ink-muted leading-relaxed border-t border-hairline/60 pt-3">
                          {day.description}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>

          {/* Pickup Points for Selected Departure */}
          {selectedDep && (selectedDep.pickup_points?.length ?? 0) > 0 && (
            <section className="space-y-4">
              <h2 className="font-serif-display text-2xl font-semibold text-ink">
                Reporting &amp; Pickup Points
              </h2>
              <div className="bg-ivory border border-hairline rounded-2xl divide-y divide-hairline">
                {selectedDep.pickup_points!.map((pp) => (
                  <div
                    key={pp.id}
                    className="p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-semibold text-sm text-ink">
                        {pp.city}
                      </p>
                      <p className="text-xs text-ink-muted">{pp.location}</p>
                    </div>
                    {pp.pickup_time && (
                      <span className="inline-flex items-center gap-1 font-mono-code text-xs text-pine font-semibold">
                        <Clock className="w-3.5 h-3.5" />
                        {pp.pickup_time.slice(0, 5)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Inclusions & Exclusions */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="bg-ivory border border-hairline rounded-2xl p-5 space-y-3">
              <h3 className="font-serif-display text-lg font-semibold text-ink">
                What&apos;s Included
              </h3>
              <ul className="space-y-2 text-sm text-ink-muted">
                {inclusions.map((inc) => (
                  <li key={inc.id} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#155e42] shrink-0 mt-0.5" />
                    <span>{inc.item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-ivory border border-hairline rounded-2xl p-5 space-y-3">
              <h3 className="font-serif-display text-lg font-semibold text-ink">
                Not Included
              </h3>
              <ul className="space-y-2 text-sm text-ink-muted">
                {exclusions.map((exc) => (
                  <li key={exc.id} className="flex items-start gap-2">
                    <XCircle className="w-4 h-4 text-ink-subtle shrink-0 mt-0.5" />
                    <span>{exc.item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        {/* Right Sticky Booking Card */}
        <aside className="lg:col-span-5 lg:sticky lg:top-22 bg-ivory border border-hairline rounded-3xl p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-hairline pb-4">
            <div>
              <p className="font-mono-code text-[11px] uppercase tracking-wider text-terracotta">
                Reserve Your Seats
              </p>
              <h3 className="font-serif-display text-xl font-semibold text-ink">
                {selectedDep
                  ? formatDateRange(selectedDep.start_date, selectedDep.end_date)
                  : 'Select a departure'}
              </h3>
            </div>
            {selectedDep && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-pine">
                <Users className="w-3.5 h-3.5" />
                {selectedDep.seats_available ?? selectedDep.total_seats} left
              </span>
            )}
          </div>

          {/* Occupancy Selector */}
          {availablePrices.length > 0 && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink-muted">
                Room Sharing (Per Person)
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {availablePrices.map((p) => {
                  const active = activePriceRow?.occupancy === p.occupancy;
                  const meta = OCCUPANCY_LABELS[p.occupancy];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedOccupancy(p.occupancy)}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-pine text-white border-pine'
                          : 'bg-white border-hairline hover:border-pine/40'
                      }`}
                    >
                      <span className="block text-xs font-semibold">
                        {meta.label}
                      </span>
                      <span
                        className={`block font-serif-display text-base font-semibold mt-0.5 ${
                          active ? 'text-amber' : 'text-ink'
                        }`}
                      >
                        {formatINR(p.price_per_person)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Seat Count */}
          <div className="flex items-center justify-between bg-white border border-hairline rounded-2xl px-4 py-3">
            <div>
              <span className="block text-xs font-semibold text-ink">
                Travellers (Seats)
              </span>
              <span className="text-[11px] text-ink-subtle">
                Max {maxBookableSeats} seats in this batch
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSeatCount((c) => Math.max(1, c - 1))}
                className="w-8 h-8 rounded-full border border-hairline flex items-center justify-center hover:bg-sand cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono-code text-sm font-bold w-5 text-center">
                {seatCount}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSeatCount((c) => Math.min(maxBookableSeats, c + 1))
                }
                className="w-8 h-8 rounded-full border border-hairline flex items-center justify-center hover:bg-sand cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Coupon Code */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-ink-muted">
              Promo / Coupon Code
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="e.g. EARLY1500"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-hairline font-mono-code text-xs uppercase focus:outline-none focus:border-pine"
                />
              </div>
              <button
                type="button"
                onClick={() => setAppliedCouponCode(couponInput.trim())}
                className="px-4 py-2 rounded-xl bg-sand hover:bg-hairline text-xs font-semibold text-ink cursor-pointer"
              >
                Apply
              </button>
            </div>
            {pricing?.couponError && (
              <p className="text-xs text-[#cc0000]">{pricing.couponError}</p>
            )}
            {appliedCouponCode && !pricing?.couponError && (
              <p className="text-xs text-[#155e42] font-medium">
                Code {appliedCouponCode} applied! Saving{' '}
                {formatINRPrecise(pricing?.discount ?? 0)}.
              </p>
            )}
          </div>

          {/* Breakdown */}
          {pricing && (
            <div className="bg-sand/60 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>
                  {formatINR(pricing.unitPrice)} × {seatCount}{' '}
                  {seatCount === 1 ? 'traveller' : 'travellers'}
                </span>
                <span>{formatINRPrecise(pricing.subtotal)}</span>
              </div>
              {pricing.discount > 0 && (
                <div className="flex justify-between text-[#155e42] font-medium">
                  <span>Coupon Discount</span>
                  <span>-{formatINRPrecise(pricing.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-ink-muted">
                <span>GST / Tax ({trip.tax_percent}%)</span>
                <span>{formatINRPrecise(pricing.tax)}</span>
              </div>
              <div className="border-t border-hairline pt-2 flex justify-between text-sm font-semibold text-ink">
                <span>Total Trip Amount</span>
                <span>{formatINRPrecise(pricing.total)}</span>
              </div>

              <div className="mt-2 pt-2 border-t border-hairline/80 space-y-1">
                <div className="flex justify-between text-xs font-semibold text-pine">
                  <span>
                    {pricing.balanceDueDate
                      ? `Advance Due Now (${trip.advance_percent}%)`
                      : 'Full Payment Due Now'}
                  </span>
                  <span>{formatINRPrecise(pricing.advance)}</span>
                </div>
                {pricing.balanceDueDate && (
                  <p className="text-[11px] text-ink-muted">
                    Remaining{' '}
                    {formatINRPrecise(pricing.total - pricing.advance)} due by{' '}
                    <strong>{formatShortDate(pricing.balanceDueDate)}</strong>.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Cancellation Policy Snapshot Notice */}
          {trip.cancellation_policy && (
            <div className="text-[11px] text-ink-muted bg-white border border-hairline rounded-xl p-3 space-y-1">
              <p className="font-semibold text-ink flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-pine" />
                {trip.cancellation_policy.name} Cancellation Policy
              </p>
              <p>
                {(trip.cancellation_policy.rules ?? [])
                  .map((r) => `${r.min_days_before}d+: ${r.refund_percent}%`)
                  .join(' · ')}
              </p>
            </div>
          )}

          {/* Terms Checkbox */}
          <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 accent-pine"
            />
            <span>
              I accept the{' '}
              <Link href="/policies" className="underline text-pine">
                cancellation policy &amp; travel terms
              </Link>{' '}
              for this fixed-date departure.
            </span>
          </label>

          {bookingError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-[#fde8e8] border border-[#f5bcbc] text-xs text-[#9b1c1c]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{bookingError}</span>
            </div>
          )}

          <button
            type="button"
            disabled={!selectedDep || bookingLoading}
            onClick={handleReserveSeats}
            className="w-full py-3.5 rounded-full bg-teal hover:bg-[#075773] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {bookingLoading
              ? 'Locking seats...'
              : 'Hold Seats (15 mins) & Add Travelers →'}
          </button>
        </aside>
      </div>
    </div>
  );
}

export default function TripDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-16 text-sm text-ink-muted">
          Loading trip...
        </div>
      }
    >
      <TripDetailInner />
    </Suspense>
  );
}
