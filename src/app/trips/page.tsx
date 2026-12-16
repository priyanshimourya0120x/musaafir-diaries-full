'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Filter, RotateCcw } from 'lucide-react';
import {
  fetchCatalogBundle,
  fetchWishlistTripIds,
  toggleWishlist,
  type CatalogBundle,
} from '@/lib/data/store';
import { formatINR } from '@/lib/format';
import { TripCard } from '@/components/TripCard';
import type { TripDifficulty } from '@/types/database';

function TripsCatalogInner() {
  const searchParams = useSearchParams();
  const initialDest = searchParams.get('destination') || 'all';

  const [catalog, setCatalog] = useState<CatalogBundle | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [selectedDest, setSelectedDest] = useState<string>(initialDest);
  const [selectedDifficulty, setSelectedDifficulty] = useState<
    TripDifficulty | 'all'
  >('all');
  const [maxPrice, setMaxPrice] = useState<number>(35000);

  useEffect(() => {
    fetchCatalogBundle().then(setCatalog);
    fetchWishlistTripIds().then(setWishlistIds);
  }, []);

  useEffect(() => {
    const param = searchParams.get('destination');
    if (param) setSelectedDest(param);
  }, [searchParams]);

  const handleToggleWishlist = async (tripId: string) => {
    try {
      const added = await toggleWishlist(tripId);
      setWishlistIds((prev) =>
        added ? [...prev, tripId] : prev.filter((id) => id !== tripId)
      );
    } catch {
      window.location.href = '/login';
    }
  };

  const filteredTrips = useMemo(() => {
    if (!catalog) return [];
    return catalog.trips.filter((trip) => {
      if (selectedDest !== 'all' && trip.destination?.slug !== selectedDest) {
        return false;
      }
      if (
        selectedDifficulty !== 'all' &&
        trip.difficulty !== selectedDifficulty
      ) {
        return false;
      }
      const openDeps = catalog.departures.filter(
        (d) => d.trip_id === trip.id && d.status === 'open'
      );
      const prices = openDeps.flatMap((d) =>
        (d.prices ?? []).map((p) => p.price_per_person)
      );
      if (prices.length > 0 && Math.min(...prices) > maxPrice) {
        return false;
      }
      return true;
    });
  }, [catalog, selectedDest, selectedDifficulty, maxPrice]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2">
        <p className="font-mono-code text-xs uppercase tracking-widest text-terracotta">
          Fixed-Date Group Tours
        </p>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-ink">
          All Group Tour Packages
        </h1>
        <p className="text-sm text-ink-muted max-w-2xl">
          Every trip runs in small batches of 10–12 travellers with published
          occupancy pricing, live seat counts, and transparent advance schedules.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="bg-ivory border border-hairline rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-ink-muted mb-1.5">
            Destination
          </label>
          <select
            value={selectedDest}
            onChange={(e) => setSelectedDest(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm focus:outline-none focus:border-pine"
          >
            <option value="all">All regions</option>
            {(catalog?.destinations ?? []).map((d) => (
              <option key={d.id} value={d.slug}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-ink-muted mb-1.5">
            Pace / Difficulty
          </label>
          <select
            value={selectedDifficulty}
            onChange={(e) =>
              setSelectedDifficulty(e.target.value as TripDifficulty | 'all')
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-hairline text-sm focus:outline-none focus:border-pine"
          >
            <option value="all">Any difficulty</option>
            <option value="easy">Easy · Relaxed pace</option>
            <option value="moderate">Moderate · Light trails</option>
            <option value="challenging">Challenging · High altitude</option>
          </select>
        </div>

        <div>
          <label className="flex items-center justify-between text-xs font-medium text-ink-muted mb-1.5">
            <span>Max Starting Price</span>
            <span className="font-mono-code text-ink font-semibold">
              {formatINR(maxPrice)}
            </span>
          </label>
          <input
            type="range"
            min={9000}
            max={35000}
            step={1000}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="w-full accent-pine"
          />
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
            <Filter className="w-3.5 h-3.5" />
            {filteredTrips.length} packages
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedDest('all');
              setSelectedDifficulty('all');
              setMaxPrice(35000);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-sand hover:bg-hairline text-xs font-semibold text-ink cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Results */}
      {filteredTrips.length === 0 ? (
        <div className="bg-ivory border border-hairline rounded-3xl p-12 text-center space-y-3">
          <p className="font-serif-display text-xl text-ink">
            No trips match those filters
          </p>
          <p className="text-sm text-ink-muted">
            Try increasing your max starting price or clearing the destination filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTrips.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              departures={catalog?.departures ?? []}
              wishlisted={wishlistIds.includes(trip.id)}
              onToggleWishlist={handleToggleWishlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function TripsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-16 text-sm text-ink-muted">
          Loading group tours...
        </div>
      }
    >
      <TripsCatalogInner />
    </Suspense>
  );
}
