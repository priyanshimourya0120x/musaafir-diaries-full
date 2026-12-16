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
    .from('reviews')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Review not found' }, { status: 404 });
  }

  const nextPublished = !existing.is_published;
  const { data: updated, error: updErr } = await service
    .from('reviews')
    .update({ is_published: nextPublished, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 });
  }

  await service.from('audit_logs').insert({
    actor_id: userId,
    action: 'toggle_review_publish',
    table_name: 'reviews',
    record_id: id,
    old_data: { is_published: existing.is_published },
    new_data: { is_published: nextPublished },
  });

  return NextResponse.json({ review: updated });
}
