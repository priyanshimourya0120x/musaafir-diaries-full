'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar } from 'lucide-react';
import { fetchCatalogBundle, type CatalogBundle } from '@/lib/data/store';
import { formatDateRange } from '@/lib/format';

export default function DiariesPage() {
  const [catalog, setCatalog] = useState<CatalogBundle | null>(null);

  useEffect(() => {
    fetchCatalogBundle().then(setCatalog);
  }, []);

  const stories = catalog?.stories ?? [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="space-y-2 max-w-2xl">
        <p className="font-mono-code text-xs uppercase tracking-widest text-terracotta">
          Musaafir Diaries · Field Notes
        </p>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-ink">
          Stories from past departures
        </h1>
        <p className="text-sm text-ink-muted">
          Notes, packing lists, and route reflections written by our Trip Captains
          after each fixed-date batch returns.
        </p>
      </div>

      <div className="space-y-8">
        {stories.map((story) => (
          <article
            key={story.id}
            className="bg-ivory border border-hairline rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
          >
            <div className="md:col-span-5 h-60 md:h-auto bg-sand">
              <img
                src={
                  story.media?.[0]?.storage_path || '/images/hero-himalayas.jpg'
                }
                alt={story.title || 'Story'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                  <span className="font-mono-code uppercase text-terracotta font-semibold">
                    {story.trip?.name || 'Batch Journal'}
                  </span>
                  {story.departure && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDateRange(
                        story.departure.start_date,
                        story.departure.end_date
                      )}
                    </span>
                  )}
                </div>
                <h2 className="font-serif-display text-2xl font-semibold text-ink">
                  {story.title}
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {story.details}
                </p>
              </div>

              {story.trip && (
                <div className="pt-4 border-t border-hairline flex items-center justify-between">
                  <span className="text-xs text-ink-subtle">
                    Related Group Trip
                  </span>
                  <Link
                    href={`/trips/${story.trip.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-pine hover:underline"
                  >
                    Explore {story.trip.name}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
