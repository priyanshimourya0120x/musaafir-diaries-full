import { NextResponse } from 'next/server';
import { createServerSupabase, createServiceRoleClient } from './server';
import type { AdminRole } from '@/types/database';

export interface VerifiedAdmin {
  userId: string;
  role: AdminRole;
  name: string;
  service: NonNullable<ReturnType<typeof createServiceRoleClient>>;
}

export async function requireAdmin(
  allowedRoles?: AdminRole[]
): Promise<{ admin?: VerifiedAdmin; error?: NextResponse }> {
  const supabase = await createServerSupabase();
  const service = createServiceRoleClient();

  if (!supabase || !service) {
    return {
      error: NextResponse.json(
        { error: 'Supabase environment variables are not configured' },
        { status: 501 }
      ),
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  const { data: adminRow } = await service
    .from('admin_users')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (!adminRow) {
    return {
      error: NextResponse.json(
        { error: 'Forbidden: Staff access required' },
        { status: 403 }
      ),
    };
  }

  const role = adminRow.role as AdminRole;
  if (allowedRoles && !allowedRoles.includes(role)) {
    return {
      error: NextResponse.json(
        { error: `Forbidden: Requires one of [${allowedRoles.join(', ')}]` },
        { status: 403 }
      ),
    };
  }

  return {
    admin: {
      userId: user.id,
      role,
      name: adminRow.name,
      service,
    },
  };
}
