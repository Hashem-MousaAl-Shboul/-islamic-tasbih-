import { handleDeleteAccount, type Deps } from './handler.ts';

function eq(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} != ${JSON.stringify(b)}`);
}

function setup(ok = true) {
  const deleted: string[] = [];
  const deps: Deps = {
    getUserId: async (t) => (t === 'alice' ? 'id-alice' : null),
    deleteUser: async (id) => {
      deleted.push(id);
      return ok;
    },
  };
  return { deps, deleted };
}

const req = (token?: string, method = 'POST', body?: string) =>
  new Request('http://x', { method, body, headers: token ? { Authorization: `Bearer ${token}` } : {} });

Deno.test('deletes only the caller, ignoring ids in the body', async () => {
  const { deps, deleted } = setup();
  const res = await handleDeleteAccount(req('alice', 'POST', '{"userId":"id-bob"}'), deps);
  eq(res.status, 200);
  eq(deleted, ['id-alice']);
});

Deno.test('refuses no token, a bad token and GET', async () => {
  const { deps, deleted } = setup();
  eq((await handleDeleteAccount(req(), deps)).status, 401);
  eq((await handleDeleteAccount(req('forged'), deps)).status, 401);
  eq((await handleDeleteAccount(req('alice', 'GET'), deps)).status, 405);
  eq(deleted, []);
});

Deno.test('reports a failed delete', async () => {
  eq((await handleDeleteAccount(req('alice'), setup(false).deps)).status, 500);
});
