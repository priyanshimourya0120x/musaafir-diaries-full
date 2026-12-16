import { NextResponse } from 'next/server';
import { createServerSupabase, createServiceRoleClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const { bookingId, kind } = (await request.json()) as {
      bookingId: string;
      kind: 'advance' | 'balance' | 'full';
    };

    const supabase = await createServerSupabase();
    const service = createServiceRoleClient();

    if (!supabase || !service) {
      return NextResponse.json(
        { error: 'Live Supabase/Razorpay keys are not configured. Use Demo Payment mode.' },
        { status: 501 }
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: booking, error: bErr } = await service
      .from('bookings')
      .select('*')
      .eq('id', bookingId)
      .eq('user_id', user.id)
      .single();

    if (bErr || !booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
    }

    const { data: summary } = await service
      .from('booking_payment_summary')
      .select('*')
      .eq('booking_id', bookingId)
      .single();

    const amount =
      kind === 'balance'
        ? Number(summary?.amount_due ?? 0)
        : kind === 'full'
        ? Number(booking.total_amount)
        : Number(booking.advance_amount);

    if (amount <= 0) {
      return NextResponse.json({ error: 'Nothing due on this booking' }, { status: 400 });
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: 'Razorpay credentials missing' }, { status: 500 });
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(amount * 100),
        currency: 'INR',
        receipt: booking.booking_ref,
        notes: { booking_id: bookingId, kind },
      }),
    });

    if (!rzpRes.ok) {
      const text = await rzpRes.text();
      return NextResponse.json({ error: `Razorpay error: ${text}` }, { status: 502 });
    }

    const order = await rzpRes.json();

    await service.from('payments').insert({
      booking_id: bookingId,
      kind,
      amount,
      currency: 'INR',
      gateway: 'razorpay',
      gateway_order_id: order.id,
      status: 'initiated',
    });

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
