'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Calendar, Heart, MapPin, Users } from 'lucide-react';
import { formatDateRange, formatINR } from '@/lib/format';
import type { Departure, Trip } from '@/types/database';

interface TripCardProps {
  trip: Trip;
  departures: Departure[];
  wishlisted?: boolean;
  onToggleWishlist?: (tripId: string) => void;
}

export function TripCard({
  trip,
  departures,
  wishlisted = false,
  onToggleWishlist,
}: TripCardProps) {
  const openDeps = departures
    .filter((d) => d.trip_id === trip.id && d.status === 'open')
    .sort((a, b) => a.start_date.localeCompare(b.start_date));

  const nextDep = openDeps[0];
  const allPrices = openDeps.flatMap((d) =>
    (d.prices ?? []).map((p) => p.price_per_person)
  );
  const startingPrice = allPrices.length > 0 ? Math.min(...allPrices) : null;
  const coverImage =
    trip.media?.[0]?.storage_path || '/images/hero-himalayas.jpg';
  const seatsLeft = nextDep?.seats_available ?? nextDep?.total_seats ?? null;

  return (
    <div className="group bg-white border border-hairline rounded-2xl overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative h-56 overflow-hidden bg-sand">
        <img
          src={coverImage}
          alt={trip.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />

        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-pine-deep/90 text-white font-mono-code text-[11px] font-semibold backdrop-blur-xs">
            {trip.duration_days}D / {Math.max(trip.duration_days - 1, 1)}N
          </span>
          {seatsLeft !== null && seatsLeft <= 5 && seatsLeft > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-amber text-ink text-[11px] font-bold">
              {seatsLeft} left
            </span>
          )}
        </div>

        {onToggleWishlist && (
          <button
            type="button"
            aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            onClick={(e) => {
              e.preventDefault();
              onToggleWishlist(trip.id);
            }}
            className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-white/90 hover:bg-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${
                wishlisted ? 'fill-crimson text-crimson' : 'text-ink'
              }`}
            />
          </button>
        )}

        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber">
              <MapPin className="w-3 h-3" />
              {trip.destination?.name || 'India'}
            </span>
            <h3 className="font-serif-display text-lg font-bold leading-snug">
              <Link href={`/trips/${trip.slug}`} className="hover:underline">
                {trip.name}
              </Link>
            </h3>
          </div>
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <p className="text-xs sm:text-sm text-ink-muted line-clamp-2 leading-relaxed">
          {trip.summary}
        </p>

        <div className="space-y-3 pt-3 border-t border-hairline">
          {nextDep ? (
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <Calendar className="w-3.5 h-3.5 text-crimson" />
                {formatDateRange(nextDep.start_date, nextDep.end_date)}
              </span>
              <span className="inline-flex items-center gap-1 font-mono-code text-[11px]">
                <Users className="w-3.5 h-3.5 text-sky" />
                Max {nextDep.total_seats}
              </span>
            </div>
          ) : (
            <p className="text-xs text-ink-subtle">Dates announcing soon</p>
          )}

          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="block text-[10px] uppercase tracking-wider font-mono-code text-ink-subtle">
                From / person
              </span>
              <span className="font-serif-display text-xl font-bold text-ink">
                {startingPrice !== null ? formatINR(startingPrice) : 'On request'}
              </span>
            </div>
            <Link
              href={`/trips/${trip.slug}`}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-pine hover:bg-crimson text-white text-xs font-semibold transition-colors"
            >
              View Batch
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
