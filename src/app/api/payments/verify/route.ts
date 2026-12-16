import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = (await request.json()) as {
      bookingId: string;
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    };

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const service = createServiceRoleClient();
    if (!keySecret || !service) {
      return NextResponse.json(
        { error: 'Server payment configuration missing' },
        { status: 501 }
      );
    }

    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expected !== razorpay_signature) {
      return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
    }

    const { error: payErr } = await service
      .from('payments')
      .update({
        gateway_payment_id: razorpay_payment_id,
        status: 'captured',
        paid_at: new Date().toISOString(),
      })
      .eq('gateway_order_id', razorpay_order_id)
      .eq('booking_id', bookingId);

    if (payErr) {
      return NextResponse.json({ error: payErr.message }, { status: 500 });
    }

    const { data: booking, error: confErr } = await service.rpc(
      'confirm_booking',
      { p_booking_id: bookingId }
    );

    if (confErr) {
      return NextResponse.json({ error: confErr.message }, { status: 400 });
    }

    return NextResponse.json({ booking });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Verification error' },
      { status: 500 }
    );
  }
}
