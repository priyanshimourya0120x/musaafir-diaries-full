import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/adminAuth';

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, error } = await requireAdmin(['super_admin', 'trip_manager']);
  if (error || !admin) return error!;

  const { id } = await context.params;
  const { service, userId } = admin;

  const { data: existing } = await service
    .from('coupons')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Coupon not found' }, { status: 404 });
  }

  const nextActive = !existing.is_active;
  const { data: updated, error: updErr } = await service
    .from('coupons')
    .update({ is_active: nextActive, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 });
  }

  await service.from('audit_logs').insert({
    actor_id: userId,
    action: 'toggle_coupon',
    table_name: 'coupons',
    record_id: id,
    old_data: { is_active: existing.is_active },
    new_data: { is_active: nextActive },
  });

  return NextResponse.json({ coupon: updated });
}
