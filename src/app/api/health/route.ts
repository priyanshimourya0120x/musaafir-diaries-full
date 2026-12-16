import { NextResponse } from 'next/server';

export async function GET() {
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const razorpayConfigured = Boolean(
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );

  return NextResponse.json({
    ok: true,
    service: 'musaafir-diaries',
    mode: supabaseConfigured ? 'live' : 'demo',
    supabaseConfigured,
    razorpayConfigured,
    timestamp: new Date().toISOString(),
  });
}
