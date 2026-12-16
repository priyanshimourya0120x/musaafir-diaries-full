import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/supabase/adminAuth';

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, error } = await requireAdmin(['super_admin', 'support']);
  if (error || !admin) return error!;

  const { id } = await context.params;
  const { service, userId } = admin;

  const { data: existing } = await service
    .from('refunds')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Refund not found' }, { status: 404 });
  }

  const { data: updated, error: updErr } = await service
    .from('refunds')
    .update({ status: 'processed', updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 });
  }

  await service.from('audit_logs').insert({
    actor_id: userId,
    action: 'process_refund',
    table_name: 'refunds',
    record_id: id,
    old_data: { status: existing.status },
    new_data: { status: 'processed' },
  });

  return NextResponse.json({ refund: updated });
}
