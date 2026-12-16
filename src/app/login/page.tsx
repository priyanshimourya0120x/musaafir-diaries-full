'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Phone, ShieldCheck, Sparkles } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { setDemoUserId } from '@/lib/data/store';

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next') || '/account';

  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const live = isSupabaseConfigured();

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient()!;
      const { error: err } = await supabase.auth.signInWithOtp({ phone });
      if (err) throw err;
      setStep('otp');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const supabase = createClient()!;
      const { error: err } = await supabase.auth.verifyOtp({
        phone,
        token: otp,
        type: 'sms',
      });
      if (err) throw err;
      router.push(nextUrl);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = (userId: string) => {
    setDemoUserId(userId);
    router.push(nextUrl);
    router.refresh();
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-ivory border border-hairline rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="space-y-2 text-center">
          <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-pine text-amber">
            <Phone className="w-5 h-5" />
          </span>
          <h1 className="font-serif-display text-2xl font-semibold text-ink">
            Sign in to Musaafir Diaries
          </h1>
          <p className="text-xs text-ink-muted">
            Phone OTP authentication linked to your traveller profile &amp;
            bookings.
          </p>
        </div>

        {live ? (
          step === 'phone' ? (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  Mobile Number (with +91)
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919876543210"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-hairline text-sm"
                />
              </div>
              {error && <p className="text-xs text-[#cc0000]">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-full bg-pine hover:bg-pine-soft text-white text-sm font-semibold cursor-pointer"
              >
                {loading ? 'Sending OTP...' : 'Send OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">
                  Enter 6-digit OTP sent to {phone}
                </label>
                <input
                  type="text"
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  className="w-full px-4 py-2.5 rounded-xl bg-white border border-hairline font-mono-code text-center text-lg tracking-widest"
                />
              </div>
              {error && <p className="text-xs text-[#cc0000]">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-full bg-teal hover:bg-[#075773] text-white text-sm font-semibold cursor-pointer"
              >
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>
            </form>
          )
        ) : (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-sand/70 border border-hairline text-xs text-ink-muted space-y-1">
              <p className="font-semibold text-ink flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-terracotta" />
                Demo Mode Active
              </p>
              <p>
                Supabase env vars are not configured yet. Choose a demo account
                below to test bookings, traveler manifests, cancellations, and
                the role-based Admin Portal.
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleDemoLogin('user-demo-1')}
              className="w-full p-4 rounded-2xl bg-pine hover:bg-pine-soft text-white text-left transition-colors cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">Aarav Mehta</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber text-ink text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3" />
                  Super Admin + Traveller
                </span>
              </div>
              <p className="text-xs text-linen/75">
                +91 98765 43210 · Has confirmed &amp; completed demo bookings
              </p>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-md mx-auto px-4 py-16 text-sm text-ink-muted">
          Loading sign in...
        </div>
      }
    >
      <LoginInner />
    </Suspense>
  );
}
