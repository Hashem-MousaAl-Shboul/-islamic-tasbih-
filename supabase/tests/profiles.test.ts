import { afterAll, beforeAll, expect, test } from "bun:test";
import { createTestDatabase } from "./rls-harness";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

// Minimal copy of the live table and policies, then the migration.
const setup = `
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text, email text, photo_url text, provider text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
alter table public.profiles enable row level security;
create policy "view own" on public.profiles for select using (auth.uid() = id);
create policy "insert own" on public.profiles for insert with check (auth.uid() = id);
create policy "update own" on public.profiles for update using (auth.uid() = id);
insert into auth.users (id) values ('${A}'), ('${B}');
`;

let db: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  db = await createTestDatabase({ auth: "supabase", setup, only: ["0001_profiles_avatar_url_compat.sql"] });
});
afterAll(async () => { await db.close?.(); });

const upsert = (column: "avatar_url" | "photo_url", id: string, url: string | null) =>
  `insert into public.profiles (id, name, ${column}) values ('${id}', 'n', ${url ? `'${url}'` : "null"})
   on conflict (id) do update set name = excluded.name, ${column} = excluded.${column}
   returning photo_url, avatar_url`;

test("old and new builds stay in step, including photo removal", async () => {
  await db.as({ userId: A }, async (q: any) => {
    const rows = async (sql: string) => { const r: any = await q(sql); return r.rows ?? r; };
    for (const [column, url] of [["avatar_url", "a"], ["avatar_url", "b"], ["photo_url", "c"], ["photo_url", null], ["photo_url", "d"], ["avatar_url", null]] as const) {
      expect(await rows(upsert(column, A, url))).toEqual([{ photo_url: url, avatar_url: url }]);
    }
  });
});

test("ownership is unchanged", async () => {
  await db.admin(`insert into public.profiles (id, avatar_url) values ('${A}', 'a')`);
  for (const who of [{ userId: B }, "anon"] as const) {
    await db.as(who as any, async (q: any) => {
      const r: any = await q(`update public.profiles set avatar_url = 'x' where id = '${A}' returning id`);
      expect(r.rows ?? r).toEqual([]);
    });
  }
  await expect(db.as({ userId: B }, async (q: any) => q(upsert("avatar_url", A, "x")))).rejects.toThrow();
});
