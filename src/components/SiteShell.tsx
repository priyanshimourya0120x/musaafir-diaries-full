'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Globe,
  Mail,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { getCurrentSession } from '@/lib/data/store';
import type { AdminRole, Profile } from '@/types/database';

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [bannerVisible, setBannerVisible] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [waName, setWaName] = useState('');
  const [waPhone, setWaPhone] = useState('');
  const [waTrip, setWaTrip] = useState('Tirthan & Jibhi Slow Escape');
  const [session, setSession] = useState<{
    user: Profile | null;
    adminRole: AdminRole | null;
  }>({ user: null, adminRole: null });

  useEffect(() => {
    let active = true;
    getCurrentSession().then((s) => {
      if (active) setSession({ user: s.user, adminRole: s.adminRole });
    });
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleOpenWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    const msg = encodeURIComponent(
      `Hi Musaafir Diaries! I'm ${waName || 'a traveller'} (${waPhone || 'no phone provided'}). I'd like to ask about ${waTrip}.`
    );
    window.open(`https://wa.me/919006146119?text=${msg}`, '_blank');
    setWhatsappOpen(false);
  };

  const navLinks = [
    { href: '/trips', label: 'Expeditions' },
    { href: '/destinations', label: 'Regions' },
    { href: '/diaries', label: 'Journals' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-linen text-ink">
      {/* Top Announcement Strip */}
      {bannerVisible && (
        <div className="bg-pine-deep text-white text-xs py-2 px-4 border-b border-white/10">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-crimson text-white font-mono-code text-[11px] font-bold tracking-wide">
                <Sparkles className="w-3 h-3 text-amber" />
                EARLY1500
              </span>
              <span className="text-slate-300">
                Flat ₹1,500 off on 2027 fixed-date batches. Lock your seat with 25% advance.
              </span>
              <Link
                href="/trips"
                className="text-amber hover:text-amber-soft font-semibold underline underline-offset-4"
              >
                Browse batches →
              </Link>
            </div>
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={() => setBannerVisible(false)}
              className="text-slate-400 hover:text-white p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Sleek Crisp White Header */}
      <header className="sticky top-0 z-40 h-18 bg-white/95 backdrop-blur-md border-b border-hairline shadow-[0_1px_12px_rgba(15,23,42,0.04)]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center shrink-0">
            <img
              src="/images/brand/musaafir-diaries-adventure-banner.png"
              alt="Musaafir Diaries"
              className="h-12 sm:h-13 w-auto object-contain"
            />
          </Link>

          {/* Center Pill Nav */}
          <nav className="hidden md:flex items-center gap-1 bg-sand/80 p-1 rounded-full border border-hairline">
            {navLinks.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    active
                      ? 'bg-pine text-white shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {session.adminRole && (
              <Link
                href="/admin"
                className={`inline-flex items-center gap-1 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  pathname.startsWith('/admin')
                    ? 'bg-crimson text-white shadow-xs'
                    : 'text-crimson hover:bg-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin
              </Link>
            )}
          </nav>

          {/* Right Action Buttons */}
          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setWhatsappOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-hairline text-xs font-semibold text-ink hover:border-slate-300 transition-colors cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5 text-crimson" />
              Advisor
            </button>

            <Link
              href={session.user ? '/account' : '/login'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sand hover:bg-slate-200 text-xs font-semibold text-ink transition-colors"
            >
              <User className="w-3.5 h-3.5 text-ink" />
              {session.user
                ? session.user.full_name?.split(' ')[0] || 'Account'
                : 'Sign In'}
            </Link>

            <Link
              href="/trips"
              className="inline-flex items-center px-4 py-2 rounded-xl bg-crimson hover:bg-[#b91c1c] text-white text-xs font-semibold shadow-sm transition-colors"
            >
              Book a Batch
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl border border-hairline bg-white text-ink"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-hairline px-4 py-4 space-y-3 shadow-xl">
            <div className="flex flex-col space-y-1.5">
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-ink hover:bg-sand"
                >
                  {item.label}
                </Link>
              ))}
              {session.adminRole && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-crimson hover:bg-red-50 flex items-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin Portal ({session.adminRole})
                </Link>
              )}
            </div>
            <div className="pt-2 border-t border-hairline flex gap-2">
              <Link
                href={session.user ? '/account' : '/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center px-4 py-2.5 rounded-xl bg-sand text-xs font-semibold"
              >
                {session.user ? 'My Account' : 'Sign In'}
              </Link>
              <Link
                href="/trips"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center px-4 py-2.5 rounded-xl bg-crimson text-white text-xs font-semibold"
              >
                Book a Batch
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Obsidian Footer */}
      <footer className="bg-pine-deep text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Link
              href="/"
              className="inline-flex items-center bg-white/95 rounded-xl px-3 py-2 shadow-sm"
            >
              <img
                src="/images/brand/musaafir-diaries-adventure-banner.png"
                alt="Musaafir Diaries"
                className="h-11 w-auto object-contain"
              />
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed">
              Small-batch, fixed-date group expeditions across India. Built for
              travellers who prefer real road miles over rushed checklists.
            </p>
            <button
              type="button"
              onClick={() => setWhatsappOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber hover:bg-amber-soft text-ink text-xs font-bold transition-colors cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Chat with Trip Advisor
            </button>
          </div>

          <div>
            <h4 className="font-mono-code text-xs uppercase tracking-wider text-slate-500 mb-4">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/trips" className="hover:text-white transition-colors">
                  All Expeditions
                </Link>
              </li>
              <li>
                <Link href="/destinations" className="hover:text-white transition-colors">
                  Regions &amp; Seasons
                </Link>
              </li>
              <li>
                <Link href="/diaries" className="hover:text-white transition-colors">
                  Travel Journals
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white transition-colors inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber" />
                  Admin Panel
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono-code text-xs uppercase tracking-wider text-slate-500 mb-4">
              Routes
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/trips?destination=himachal-tirthan" className="hover:text-white transition-colors">
                  Himachal &amp; Tirthan
                </Link>
              </li>
              <li>
                <Link href="/trips?destination=spiti-valley" className="hover:text-white transition-colors">
                  Spiti Valley
                </Link>
              </li>
              <li>
                <Link href="/trips?destination=kashmir-valleys" className="hover:text-white transition-colors">
                  Kashmir Valleys
                </Link>
              </li>
              <li>
                <Link href="/trips?destination=meghalaya" className="hover:text-white transition-colors">
                  Meghalaya
                </Link>
              </li>
              <li>
                <Link href="/trips?destination=konkan-gokarna" className="hover:text-white transition-colors">
                  Konkan &amp; Gokarna
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-mono-code text-xs uppercase tracking-wider text-slate-500 mb-4">
              Support &amp; Connect
            </h4>
            <ul className="space-y-3 text-sm text-slate-300">
              <li>
                <a
                  href="tel:+919006146119"
                  className="inline-flex items-center gap-2.5 hover:text-white transition-colors"
                >
                  <Phone className="w-4 h-4 text-amber shrink-0" />
                  <span>+91 90061 46119</span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:musafirhuyar93@gmail.com"
                  className="inline-flex items-center gap-2.5 hover:text-white transition-colors"
                >
                  <Mail className="w-4 h-4 text-amber shrink-0" />
                  <span>musafirhuyar93@gmail.com</span>
                </a>
              </li>
              <li>
                <a
                  href="https://musaafirdiaries.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 hover:text-white transition-colors"
                >
                  <Globe className="w-4 h-4 text-amber shrink-0" />
                  <span>musaafirdiaries.in</span>
                </a>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/musaafirdiaries"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 hover:text-white transition-colors"
                >
                  <InstagramIcon className="w-4 h-4 text-amber shrink-0" />
                  <span>@musaafirdiaries</span>
                </a>
              </li>
              <li className="pt-2 text-xs text-slate-500">
                INR-only pricing · 15-min atomic seat holds · Snapshot cancellation terms.
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800/80 py-5 px-4 sm:px-6 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <p>© 2026 Musaafir Diaries. All rights reserved.</p>
            <div className="flex items-center gap-5">
              <Link href="/policies" className="hover:text-white">
                Cancellation Policy
              </Link>
              <Link href="/policies#privacy" className="hover:text-white">
                Privacy &amp; Data
              </Link>
              <Link href="/admin" className="hover:text-white">
                Admin Panel
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp & Instagram Buttons */}
      <div className="fixed bottom-5 right-5 z-40 flex flex-col gap-3">
        <a
          href="https://www.instagram.com/musaafirdiaries"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Follow Musaafir Diaries on Instagram"
          title="Instagram @musaafirdiaries"
          className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white shadow-lg hover:scale-105 active:scale-95 transition-transform flex items-center justify-center"
        >
          <InstagramIcon className="w-5 h-5" />
        </a>
        <a
          href="https://wa.me/919006146119?text=Hi%20Musaafir%20Diaries!%20I%27d%20like%20to%20know%20more%20about%20upcoming%20expeditions."
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          title="WhatsApp Us"
          className="w-12 h-12 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white shadow-lg hover:scale-105 active:scale-95 transition-transform flex items-center justify-center"
        >
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            className="w-6 h-6"
            aria-hidden="true"
          >
            <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.016-1.297-4.984-4.344-5.141-4.547-.141-.203-1.234-1.641-1.234-3.125 0-1.484.781-2.219 1.063-2.516.281-.297.609-.375.813-.375.203 0 .406 0 .578.016.188.016.438-.078.688.531.25.609.859 2.094.938 2.25.078.156.125.344.016.547-.109.203-.156.328-.313.5-.156.172-.328.391-.469.531-.156.156-.328.328-.141.656.188.328.844 1.391 1.813 2.25 1.25 1.109 2.297 1.453 2.625 1.609.328.156.516.125.703-.078.188-.203.813-.953 1.031-1.281.219-.328.438-.266.734-.156.297.109 1.875.891 2.203 1.047.328.156.547.234.625.375.078.141.078.813-.172 1.516z" />
          </svg>
        </a>
      </div>

      {/* Advisor Modal */}
      {whatsappOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-hairline rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-code text-[11px] uppercase tracking-wider text-crimson font-semibold">
                  Trip Advisor Desk
                </p>
                <h3 className="font-serif-display text-xl font-bold text-ink mt-1">
                  Message a Trip Captain
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWhatsappOpen(false)}
                className="p-1.5 rounded-lg hover:bg-sand text-ink-muted cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleOpenWhatsApp} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={waName}
                  onChange={(e) => setWaName(e.target.value)}
                  placeholder="e.g. Aarav Mehta"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-linen border border-hairline text-sm focus:outline-none focus:border-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  WhatsApp Number
                </label>
                <input
                  type="tel"
                  required
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-linen border border-hairline text-sm focus:outline-none focus:border-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  Expedition
                </label>
                <select
                  value={waTrip}
                  onChange={(e) => setWaTrip(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-linen border border-hairline text-sm focus:outline-none focus:border-ink"
                >
                  <option>Tirthan &amp; Jibhi Slow Escape</option>
                  <option>Spiti Valley High-Pass Circuit</option>
                  <option>Kashmir Valleys &amp; Alpine Meadows</option>
                  <option>Meghalaya Living Roots &amp; Canyons</option>
                  <option>Gokarna &amp; Honnavar Coastal Trail</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-crimson hover:bg-[#b91c1c] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Open WhatsApp Chat →
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
