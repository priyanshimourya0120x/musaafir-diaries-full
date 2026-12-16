import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/adminAuth';
import type { DepartureStatus } from '@/types/database';

const VALID_STATUSES: DepartureStatus[] = [
  'scheduled',
  'open',
  'closed',
  'completed',
  'cancelled',
];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, error } = await requireAdmin(['super_admin', 'trip_manager']);
  if (error || !admin) return error!;

  const { id } = await context.params;
  const { status } = (await request.json()) as { status: DepartureStatus };

  if (!VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'Invalid departure status' }, { status: 400 });
  }

  const { service, userId } = admin;
  const { data: existing } = await service
    .from('departures')
    .select('id, status')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Departure not found' }, { status: 404 });
  }

  const { data: updated, error: updErr } = await service
    .from('departures')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 });
  }

  await service.from('audit_logs').insert({
    actor_id: userId,
    action: 'update_departure_status',
    table_name: 'departures',
    record_id: id,
    old_data: { status: existing.status },
    new_data: { status },
  });

  return NextResponse.json({ departure: updated });
}
