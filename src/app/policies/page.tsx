'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { fetchCatalogBundle, type CatalogBundle } from '@/lib/data/store';

export default function PoliciesPage() {
  const [catalog, setCatalog] = useState<CatalogBundle | null>(null);

  useEffect(() => {
    fetchCatalogBundle().then(setCatalog);
  }, []);

  const policies = catalog?.policies ?? [];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="space-y-2">
        <p className="font-mono-code text-xs uppercase tracking-widest text-terracotta">
          Transparent Terms
        </p>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-ink">
          Cancellation, Payment &amp; Privacy Policies
        </h1>
        <p className="text-sm text-ink-muted">
          Every booking stores a frozen snapshot of the applicable cancellation
          policy at the time you reserve your seats, so later policy updates
          never alter terms you already accepted.
        </p>
      </div>

      {/* Cancellation Policy Tables */}
      <section className="space-y-4">
        <h2 className="font-serif-display text-2xl font-semibold text-ink flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-pine" />
          Cancellation &amp; Refund Schedules
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {policies.map((pol) => (
            <div
              key={pol.id}
              className="bg-ivory border border-hairline rounded-3xl p-6 space-y-3"
            >
              <h3 className="font-serif-display text-lg font-semibold text-ink">
                {pol.name} Policy
              </h3>
              <div className="divide-y divide-hairline text-sm">
                {[...(pol.rules ?? [])]
                  .sort((a, b) => b.min_days_before - a.min_days_before)
                  .map((rule) => (
                    <div
                      key={rule.id}
                      className="py-2.5 flex items-center justify-between"
                    >
                      <span className="text-ink-muted">
                        {rule.min_days_before === 0
                          ? 'Less than 7 days before departure'
                          : `${rule.min_days_before}+ days before departure`}
                      </span>
                      <span className="font-mono-code font-semibold text-pine">
                        {rule.refund_percent}% refund
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section
        id="terms"
        className="bg-ivory border border-hairline rounded-3xl p-6 sm:p-8 space-y-3"
      >
        <h2 className="font-serif-display text-xl font-semibold text-ink">
          Seat Holds, Advance &amp; Balance Due Rules
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-sm text-ink-muted leading-relaxed">
          <li>
            Creating a booking places a <strong>15-minute seat hold</strong> on
            the selected departure. Up to 2 active unpaid holds are permitted per
            account at one time.
          </li>
          <li>
            You must enter details for every traveler (including one Lead
            Traveler and emergency contact) before payment can confirm the
            booking.
          </li>
          <li>
            If you book before the balance-due window, only the trip advance
            percentage is due to lock your seats. Bookings made inside the
            balance-due window require 100% upfront payment.
          </li>
          <li>
            Confirmed bookings with unpaid balances past their{' '}
            <code>balance_due_date</code> are automatically cancelled and
            refunded per the booking&apos;s locked cancellation policy snapshot.
          </li>
        </ul>
      </section>

      <section
        id="privacy"
        className="bg-ivory border border-hairline rounded-3xl p-6 sm:p-8 space-y-3"
      >
        <h2 className="font-serif-display text-xl font-semibold text-ink">
          Privacy &amp; Traveler Data
        </h2>
        <p className="text-sm text-ink-muted leading-relaxed">
          We collect only the traveler details required for forest permits,
          homestay check-ins, and emergency response (full name, age, gender, ID
          type, and emergency contact). Payments are processed exclusively via
          server-verified Razorpay webhooks.
        </p>
      </section>
    </div>
  );
}
