'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { fetchCatalogBundle, type CatalogBundle } from '@/lib/data/store';

const REGION_IMAGES: Record<string, string> = {
  'himachal-tirthan': '/images/tirthan-cabin.jpg',
  'spiti-valley': '/images/spiti-valley.jpg',
  'kashmir-valleys': '/images/kashmir-meadow.jpg',
  meghalaya: '/images/meghalaya-mist.jpg',
  'konkan-gokarna': '/images/gokarna-coast.jpg',
};

const REGION_NOTES: Record<string, { season: string; idealFor: string }> = {
  'himachal-tirthan': {
    season: 'Mar–Jun & Oct–Jan',
    idealFor: 'First-time solo travellers, pine forest walks & riverside calm',
  },
  'spiti-valley': {
    season: 'Mar–Oct',
    idealFor: 'High-altitude overland circuits, monasteries & stargazing',
  },
  'kashmir-valleys': {
    season: 'Feb–Jun & Sep–Nov',
    idealFor: 'Heritage houseboats, alpine meadows & gentle valley hikes',
  },
  meghalaya: {
    season: 'Oct–Apr',
    idealFor: 'Living root bridges, canyon trails & crystal-clear rivers',
  },
  'konkan-gokarna': {
    season: 'Oct–Mar',
    idealFor: 'Headland beach treks, mangrove backwaters & coastal sunsets',
  },
};

export default function DestinationsPage() {
  const [catalog, setCatalog] = useState<CatalogBundle | null>(null);

  useEffect(() => {
    fetchCatalogBundle().then(setCatalog);
  }, []);

  const destinations = catalog?.destinations ?? [];
  const trips = catalog?.trips ?? [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <p className="font-mono-code text-xs uppercase tracking-widest text-terracotta">
          Regional Field Guide
        </p>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-ink">
          Destinations we travel through slowly
        </h1>
        <p className="text-sm text-ink-muted">
          We run fixed-date group batches only in regions where our Trip Captains
          and local homestay partners live and know every bend of the road.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {destinations.map((dest, idx) => {
          const tripCount = trips.filter(
            (t) => t.destination_id === dest.id
          ).length;
          const note = REGION_NOTES[dest.slug];
          const img = REGION_IMAGES[dest.slug] || '/images/hero-himalayas.jpg';
          return (
            <div
              key={dest.id}
              className="bg-ivory border border-hairline rounded-3xl overflow-hidden flex flex-col sm:flex-row"
            >
              <div className="sm:w-52 h-52 sm:h-auto shrink-0 bg-sand">
                <img
                  src={img}
                  alt={dest.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <span className="font-mono-code text-[11px] uppercase tracking-wider text-terracotta">
                    Region 0{idx + 1} · {dest.state || dest.country}
                  </span>
                  <h2 className="font-serif-display text-2xl font-semibold text-ink">
                    {dest.name}
                  </h2>
                  {note && (
                    <>
                      <p className="text-xs text-pine font-medium">
                        Best window: {note.season}
                      </p>
                      <p className="text-sm text-ink-muted">{note.idealFor}</p>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-hairline">
                  <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                    <MapPin className="w-3.5 h-3.5 text-pine" />
                    {tripCount} active {tripCount === 1 ? 'package' : 'packages'}
                  </span>
                  <Link
                    href={`/trips?destination=${dest.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline"
                  >
                    View tours <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
