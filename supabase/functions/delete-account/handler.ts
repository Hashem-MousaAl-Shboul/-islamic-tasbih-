// قواعد حذف الحساب: لا يُحذف إلا حساب صاحب الرمز المرسل، ولا يُقرأ أي معرّف من جسم الطلب.
export type Deps = {
  getUserId: (token: string) => Promise<string | null>;
  deleteUser: (userId: string) => Promise<boolean>;
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

export async function handleDeleteAccount(req: Request, deps: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const token = req.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: 'unauthorized' });

  const userId = await deps.getUserId(token);
  if (!userId) return json(401, { error: 'unauthorized' });

  // صف profiles يُحذف تلقائيًا (ON DELETE CASCADE)
  if (!(await deps.deleteUser(userId))) return json(500, { error: 'delete_failed' });
  return json(200, { deleted: true });
}
