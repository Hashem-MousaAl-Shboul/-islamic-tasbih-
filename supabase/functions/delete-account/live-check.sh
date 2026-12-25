# فحص حي: ينشئ مستخدمًا مؤقتًا ويحذفه عبر الدالة. لا يلمس غيره.
# الاستخدام: rork env run -- sh supabase/functions/delete-account/live-check.sh
set -eu
U=$EXPO_PUBLIC_SUPABASE_URL; A=$EXPO_PUBLIC_SUPABASE_ANON_KEY; S=$SUPABASE_SERVICE_ROLE_KEY
E="delete-check-$(date +%s)@example.com"; P="Tmp-$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
json() { bun -e "const d=JSON.parse(await Bun.stdin.text());console.log($1)"; }
count() { curl -s -D - -o /dev/null "$U/rest/v1/profiles?select=id" -H "apikey: $S" -H "Authorization: Bearer $S" -H 'Prefer: count=exact' | grep -i content-range | tr -d '\r'; }
echo "no token: $(curl -s -o /dev/null -w '%{http_code}' -X POST "$U/functions/v1/delete-account" -H "apikey: $A")"
echo "before $(count)"
ID=$(curl -s -X POST "$U/auth/v1/admin/users" -H "apikey: $S" -H "Authorization: Bearer $S" -H 'Content-Type: application/json' -d "{\"email\":\"$E\",\"password\":\"$P\",\"email_confirm\":true}" | json d.id)
T=$(curl -s -X POST "$U/auth/v1/token?grant_type=password" -H "apikey: $A" -H 'Content-Type: application/json' -d "{\"email\":\"$E\",\"password\":\"$P\"}" | json d.access_token)
echo "profile insert: $(curl -s -o /dev/null -w '%{http_code}' -X POST "$U/rest/v1/profiles" -H "apikey: $A" -H "Authorization: Bearer $T" -H 'Content-Type: application/json' -d "{\"id\":\"$ID\",\"email\":\"$E\",\"name\":\"tmp\"}")"
echo "with profile $(count)"
echo "delete: $(curl -s -w ' %{http_code}' -X POST "$U/functions/v1/delete-account" -H "apikey: $A" -H "Authorization: Bearer $T")"
echo "user after: $(curl -s -o /dev/null -w '%{http_code}' "$U/auth/v1/admin/users/$ID" -H "apikey: $S" -H "Authorization: Bearer $S")"
echo "after $(count)"
