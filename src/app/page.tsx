'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  Compass,
  Copy,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Users,
} from 'lucide-react';
import {
  fetchCatalogBundle,
  fetchWishlistTripIds,
  toggleWishlist,
  type CatalogBundle,
} from '@/lib/data/store';
import { formatDateRange, formatINR } from '@/lib/format';
import { TripCard } from '@/components/TripCard';

const HERO_SLIDES = [
  {
    image: '/images/hero-himalayas.jpg',
    region: 'Himachal & Tirthan',
    route: 'Delhi → Aut → Jibhi',
    caption: 'Cedar cabins & river trails',
  },
  {
    image: '/images/spiti-valley.jpg',
    region: 'Spiti High-Pass',
    route: 'Chandigarh → Kaza · 4,270m',
    caption: 'Ancient monasteries & starlit skies',
  },
  {
    image: '/images/kashmir-meadow.jpg',
    region: 'Kashmir Valleys',
    route: 'Srinagar → Pahalgam → Gulmarg',
    caption: 'Alpine meadows & shikara mornings',
  },
  {
    image: '/images/meghalaya-mist.jpg',
    region: 'Meghalaya Canyons',
    route: 'Guwahati → Cherrapunji → Dawki',
    caption: 'Living root bridges & misty cliffs',
  },
  {
    image: '/images/gokarna-coast.jpg',
    region: 'Konkan & Gokarna',
    route: 'Bengaluru → Gokarna → Honnavar',
    caption: 'Coastal trails & cliffside sunsets',
  },
];

export default function HomePage() {
  const router = useRouter();
  const [catalog, setCatalog] = useState<CatalogBundle | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [heroDest, setHeroDest] = useState<string>('all');
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    fetchCatalogBundle().then(setCatalog);
    fetchWishlistTripIds().then(setWishlistIds);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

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

  const handleCopyCoupon = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (heroDest === 'all') {
      router.push('/trips');
    } else {
      router.push(`/trips?destination=${heroDest}`);
    }
  };

  const trips = catalog?.trips ?? [];
  const departures = catalog?.departures ?? [];
  const openDepartures = departures
    .filter((d) => d.status === 'open')
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  const coupons = catalog?.coupons ?? [];
  const stories = catalog?.stories ?? [];
  const reviews = catalog?.reviews ?? [];
  const tripById = new Map(trips.map((t) => [t.id, t]));

  const regionCards = [
    {
      slug: 'himachal-tirthan',
      name: 'Himachal & Tirthan',
      best: 'Mar–Jun · Oct–Jan',
      image: '/images/tirthan-cabin.jpg',
      span: 'md:col-span-2',
    },
    {
      slug: 'spiti-valley',
      name: 'Spiti Valley',
      best: 'Mar–Oct',
      image: '/images/spiti-valley.jpg',
      span: 'md:col-span-1',
    },
    {
      slug: 'kashmir-valleys',
      name: 'Kashmir Valleys',
      best: 'Feb–Jun · Sep–Nov',
      image: '/images/kashmir-meadow.jpg',
      span: 'md:col-span-1',
    },
    {
      slug: 'meghalaya',
      name: 'Meghalaya',
      best: 'Oct–Apr',
      image: '/images/meghalaya-mist.jpg',
      span: 'md:col-span-1',
    },
    {
      slug: 'konkan-gokarna',
      name: 'Konkan & Gokarna',
      best: 'Oct–Mar',
      image: '/images/gokarna-coast.jpg',
      span: 'md:col-span-1',
    },
  ];

  const currentSlide = HERO_SLIDES[slideIndex];

  return (
    <div>
      {/* 1. Compact Cinematic Animated Hero Banner */}
      <section className="relative bg-pine-deep text-white overflow-hidden border-b border-slate-800">
        {/* Ken Burns Motion Reel Background */}
        <div className="absolute inset-0 overflow-hidden">
          {HERO_SLIDES.map((slide, idx) => (
            <div
              key={slide.image}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                idx === slideIndex ? 'opacity-45' : 'opacity-0'
              }`}
            >
              <img
                src={slide.image}
                alt={slide.region}
                className="w-full h-full object-cover animate-kenburns"
              />
            </div>
          ))}
          <div className="absolute inset-0 bg-gradient-to-r from-pine-deep via-pine-deep/90 to-pine-deep/65" />
          <div className="absolute inset-0 bg-gradient-to-t from-pine-deep via-transparent to-pine-deep/40" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-mono-code text-amber">
              <span className="w-2 h-2 rounded-full bg-crimson animate-pulse" />
              <span>INDIA · NH8 0 KM · FROM DELHI, MUMBAI &amp; BENGALURU</span>
            </div>

            <h1 className="font-serif-display text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-[1.08] tracking-tight">
              Road Trips Across{' '}
              <span
                key={currentSlide.region}
                className="font-editorial italic font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber via-amber-soft to-crimson inline-block animate-text-rise"
              >
                {currentSlide.region}
              </span>
              <span className="block text-xl sm:text-2xl font-semibold text-slate-200 mt-1">
                Small-batch fixed-date expeditions · 10–12 travellers only.
              </span>
            </h1>

            {/* Quick Batch Finder Bar */}
            <form
              onSubmit={handleHeroSearch}
              className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-1.5 flex flex-col sm:flex-row gap-2 max-w-xl"
            >
              <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-slate-950/70 rounded-xl border border-white/10">
                <MapPin className="w-4 h-4 text-amber shrink-0" />
                <select
                  value={heroDest}
                  onChange={(e) => setHeroDest(e.target.value)}
                  className="w-full bg-transparent text-sm text-white focus:outline-none [&>option]:text-ink"
                >
                  <option value="all">All Indian Regions (Himachal, Spiti, Kashmir...)</option>
                  {(catalog?.destinations ?? []).map((d) => (
                    <option key={d.id} value={d.slug}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-crimson hover:bg-[#b91c1c] text-white text-sm font-bold transition-colors cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" />
                Explore Batches
              </button>
            </form>

            {/* Trust Stats */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber" />
                10–12 travellers max
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-sky" />
                25% advance · INR only
              </span>
              <span className="flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-crimson" />
                Captain-led batches
              </span>
            </div>
          </div>

          {/* Right Compact Live Reel Preview Card */}
          <div className="lg:col-span-4">
            <div className="relative h-48 sm:h-52 rounded-2xl overflow-hidden border border-white/20 shadow-2xl bg-slate-950">
              <img
                key={currentSlide.image}
                src={currentSlide.image}
                alt={currentSlide.region}
                className="w-full h-full object-cover animate-kenburns"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/75 backdrop-blur-xs text-[10px] font-mono-code text-white border border-white/15">
                  <span className="w-1.5 h-1.5 rounded-full bg-crimson animate-ping" />
                  LIVE REEL
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber text-ink font-mono-code text-[10px] font-bold">
                  {slideIndex + 1} / {HERO_SLIDES.length}
                </span>
              </div>
              <div className="absolute bottom-3 left-3.5 right-3.5 space-y-1.5">
                <p
                  key={currentSlide.route}
                  className="font-mono-code text-[11px] text-amber font-semibold animate-text-rise"
                >
                  {currentSlide.route}
                </p>
                <p className="font-serif-display text-sm font-bold text-white">
                  {currentSlide.caption}
                </p>
                <div className="flex items-center gap-1.5 pt-1">
                  {HERO_SLIDES.map((s, idx) => (
                    <button
                      key={s.region}
                      type="button"
                      aria-label={`Show ${s.region}`}
                      onClick={() => setSlideIndex(idx)}
                      className={`h-1 rounded-full transition-all cursor-pointer ${
                        idx === slideIndex
                          ? 'w-6 bg-amber'
                          : 'w-2 bg-white/35 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Live Departure Board */}
      <section className="bg-white py-14 border-b border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="font-mono-code text-xs uppercase tracking-widest text-crimson font-bold">
                Live Departure Board
              </span>
              <h2 className="font-serif-display text-2xl sm:text-3xl font-bold text-ink mt-1">
                Next Open Fixed-Date Batches
              </h2>
            </div>
            <Link
              href="/trips"
              className="inline-flex items-center gap-1 text-xs font-bold text-sky hover:underline"
            >
              View all schedules <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {openDepartures.slice(0, 4).map((dep) => {
              const trip = tripById.get(dep.trip_id);
              if (!trip) return null;
              const minPrice = Math.min(
                ...(dep.prices ?? []).map((p) => p.price_per_person)
              );
              const left = dep.seats_available ?? dep.total_seats;
              const takenPct = Math.min(
                100,
                Math.round(((dep.total_seats - left) / dep.total_seats) * 100)
              );
              return (
                <Link
                  key={dep.id}
                  href={`/trips/${trip.slug}?departure=${dep.id}`}
                  className="group bg-linen border border-hairline hover:border-crimson rounded-2xl p-4 space-y-3 transition-all"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono-code font-bold text-ink">
                      <Calendar className="w-3.5 h-3.5 text-crimson" />
                      {formatDateRange(dep.start_date, dep.end_date)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber/20 text-ink font-mono-code text-[11px] font-bold">
                      {left} left
                    </span>
                  </div>

                  <h3 className="font-serif-display text-base font-bold text-ink group-hover:text-crimson transition-colors">
                    {trip.name}
                  </h3>

                  <div className="space-y-1">
                    <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-crimson rounded-full"
                        style={{ width: `${Math.max(takenPct, 12)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-ink-muted pt-1">
                      <span>From {formatINR(minPrice)}</span>
                      <span className="font-bold text-ink group-hover:text-crimson">
                        Reserve →
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Signature Group Expeditions */}
      <section className="bg-linen py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="font-mono-code text-xs uppercase tracking-widest text-crimson font-bold">
                Curated Routes
              </span>
              <h2 className="font-serif-display text-3xl sm:text-4xl font-bold text-ink mt-1">
                Signature Group Expeditions
              </h2>
            </div>
            <Link
              href="/trips"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-hairline text-xs font-bold text-ink hover:border-slate-300"
            >
              All {trips.length} Expeditions <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {trips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                departures={departures}
                wishlisted={wishlistIds.includes(trip.id)}
                onToggleWishlist={handleToggleWishlist}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Ticket-Style Promo Vault */}
      {coupons.length > 0 && (
        <section className="bg-pine-deep text-white py-16 border-y border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono-code text-xs uppercase tracking-widest text-amber font-bold">
                  Promo Vault
                </span>
                <h2 className="font-serif-display text-2xl sm:text-3xl font-bold mt-1">
                  Unlock instant savings on your batch
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-mono-code text-slate-300">
                <Ticket className="w-3.5 h-3.5 text-amber" />
                Apply at checkout
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {coupons.slice(0, 3).map((c) => (
                <div
                  key={c.id}
                  className="bg-pine-soft/80 border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-5"
                >
                  <div className="space-y-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-crimson text-white font-mono-code text-[11px] font-bold">
                      {c.discount_type === 'flat'
                        ? `SAVE ${formatINR(c.discount_value)}`
                        : `${c.discount_value}% OFF`}
                    </span>
                    <h3 className="font-serif-display text-xl font-bold text-white">
                      {c.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300">
                      {c.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-dashed border-white/20">
                    <span className="font-mono-code text-sm font-bold tracking-wider text-amber">
                      {c.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyCoupon(c.code)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-ink hover:bg-amber text-xs font-bold transition-colors cursor-pointer"
                    >
                      {copiedCode === c.code ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Code
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. Regions Bento Mosaic */}
      <section className="bg-white py-16 sm:py-20 border-b border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="font-mono-code text-xs uppercase tracking-widest text-crimson font-bold">
                Explore by Region
              </span>
              <h2 className="font-serif-display text-3xl font-bold text-ink mt-1">
                Five Landscapes, One Community
              </h2>
            </div>
            <Link
              href="/destinations"
              className="text-xs font-bold text-sky hover:underline"
            >
              Region guide →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {regionCards.map((r) => (
              <Link
                key={r.slug}
                href={`/trips?destination=${r.slug}`}
                className={`group relative h-64 rounded-2xl overflow-hidden border border-hairline ${r.span}`}
              >
                <img
                  src={r.image}
                  alt={r.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-md bg-white/15 backdrop-blur-xs text-[11px] font-mono-code mb-1.5 text-amber">
                      {r.best}
                    </span>
                    <h3 className="font-serif-display text-2xl font-bold">
                      {r.name}
                    </h3>
                  </div>
                  <span className="w-9 h-9 rounded-xl bg-crimson flex items-center justify-center shrink-0 group-hover:bg-amber group-hover:text-ink transition-colors">
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Journals & Reviews */}
      <section className="bg-sand py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex items-end justify-between">
            <div>
              <span className="font-mono-code text-xs uppercase tracking-widest text-crimson font-bold">
                From the Road
              </span>
              <h2 className="font-serif-display text-3xl font-bold text-ink mt-1">
                Captain Journals &amp; Traveller Notes
              </h2>
            </div>
            <Link
              href="/diaries"
              className="text-xs font-bold text-sky hover:underline"
            >
              Read all journals →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {stories.slice(0, 3).map((story) => (
              <Link
                key={story.id}
                href="/diaries"
                className="bg-white border border-hairline rounded-2xl overflow-hidden hover:shadow-lg transition-shadow"
              >
                <div className="h-44 bg-sand overflow-hidden">
                  <img
                    src={
                      story.media?.[0]?.storage_path ||
                      '/images/hero-himalayas.jpg'
                    }
                    alt={story.title || 'Story'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-2">
                  <span className="font-mono-code text-[11px] text-crimson font-bold uppercase">
                    {story.trip?.name || 'Journal'}
                  </span>
                  <h3 className="font-serif-display text-lg font-bold text-ink">
                    {story.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-ink-muted line-clamp-2">
                    {story.details}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          {reviews.length > 0 && (
            <div className="bg-white border border-hairline rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="flex items-center gap-1 text-amber">
                  {Array.from({ length: reviews[0].rating }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber" />
                  ))}
                  <span className="ml-2 text-xs font-mono-code font-bold text-ink">
                    VERIFIED TRAVELLER
                  </span>
                </div>
                <p className="font-serif-display text-xl font-semibold text-ink">
                  “{reviews[0].comment}”
                </p>
                <p className="text-xs text-ink-muted font-medium">
                  — {reviews[0].reviewer_name || 'Verified Traveller'} ·{' '}
                  {reviews[0].trip_name || 'Musaafir Group Batch'}
                </p>
              </div>
              <Link
                href="/trips"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-pine hover:bg-crimson text-white text-xs font-bold shrink-0 transition-colors"
              >
                <Sparkles className="w-4 h-4 text-amber" />
                Join the next batch
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
