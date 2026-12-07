#!/usr/bin/env bash
# Uji fungsional end-to-end fitur manajemen akun (butuh dev server di :3000).
set -u
BASE=http://localhost:3001
J=/tmp/uji_akun
mkdir -p "$J"
PASS=0; FAIL=0

ceklis() { # $1 nama uji, $2 hasil(0=ok)
  if [ "$2" -eq 0 ]; then echo "PASS  $1"; PASS=$((PASS+1)); else echo "FAIL  $1"; FAIL=$((FAIL+1)); fi
}
jget() { python3 -c "
import json,sys
j=json.load(open('$1'))
k='$2'.split('.')
v=j
for x in k:
    v=v[x] if isinstance(v,dict) else v[int(x)]
print(v)
"; }

post() { # $1 path, $2 jar, $3 body, $4 out  → status http
  curl -s -o "$4" -w "%{http_code}" -X POST -H 'Content-Type: application/json' \
    ${2:+-b "$2" -c "$2"} -d "$3" "$BASE$1"
}
patch_() { curl -s -o "$4" -w "%{http_code}" -X PATCH -H 'Content-Type: application/json' -b "$2" -c "$2" -d "$3" "$BASE$1"; }
del_()   { curl -s -o "$3" -w "%{http_code}" -X DELETE -b "$2" -c "$2" "$BASE$1"; }
get_()   { curl -s -o "$4" -w "%{http_code}" -b "$2" -c "$2" "$BASE$1"; }

# 1. login admin
st=$(post /api/auth/login "$J/admin.jar" '{"username":"ppmunita","password":"unita2026"}' "$J/1.json")
[ "$st" = 200 ] && [ "$(jget "$J/1.json" ok)" = True ]; ceklis "login admin ppmunita" $?

# 2. daftar akun (admin)
st=$(get_ /api/users "$J/admin.jar" "" "$J/2.json")
n=$(python3 -c "import json;print(len(json.load(open('$J/2.json'))['users']))")
[ "$st" = 200 ] && [ "$n" -ge 7 ]; ceklis "GET /api/users admin → $n akun" $?

# 3. buat akun baru (sandi otomatis)
st=$(post /api/users "$J/admin.jar" '{"username":"testpic","label":"PIC Uji Coba","role":"user","kriteria":"Budaya Mutu"}' "$J/3.json")
P=$(jget "$J/3.json" password 2>/dev/null)
UID_=$(jget "$J/3.json" user.id 2>/dev/null)
[ "$st" = 200 ] && [ -n "$P" ] && [ -n "$UID_" ]; ceklis "POST /api/users → akun testpic, sandi otomatis ($P)" $?

# 4. duplicate username ditolak
st=$(post /api/users "$J/admin.jar" '{"username":"testpic","label":"Duplikat","role":"user","kriteria":"Akuntabilitas"}' "$J/3b.json")
[ "$st" = 409 ]; ceklis "username duplikat → 409" $?

# 5. role user tanpa kriteria ditolak
st=$(post /api/users "$J/admin.jar" '{"username":"testx","label":"Tanpa kriteria","role":"user","kriteria":"Kriteria ngawur"}' "$J/3c.json")
[ "$st" = 400 ]; ceklis "role user + kriteria tidak sah → 400" $?

# 6. login akun baru dengan sandi otomatis
rm -f "$J/pic.jar"
st=$(post /api/auth/login "$J/pic.jar" "{\"username\":\"testpic\",\"password\":\"$P\"}" "$J/4.json")
[ "$st" = 200 ]; ceklis "login testpic dengan sandi otomatis" $?

# 7. non-admin tidak boleh kelola akun
st=$(get_ /api/users "$J/pic.jar" "" "$J/5.json")
[ "$st" = 403 ]; ceklis "GET /api/users non-admin → 403" $?

# 8. ubah sandi sendiri (salah lama ditolak, benar diterima)
rm -f "$J/pic.jar"
st=$(post /api/auth/login "$J/pic.jar" "{\"username\":\"testpic\",\"password\":\"$P\"}" "$J/8e.json")
[ "$st" = 200 ]; ceklis "login ulang testpic (sesi untuk ubah sandi)" $?
st=$(post /api/auth/change-password "$J/pic.jar" '{"lama":"sandi-salah","baru":"sandibaru123"}' "$J/6.json")
[ "$st" = 400 ]; ceklis "ubah sandi: sandi lama salah → 400" $?
st=$(post /api/auth/change-password "$J/pic.jar" '{"lama":"'"$P"'","baru":"sandibaru123"}' "$J/6b.json")
[ "$st" = 200 ]; ceklis "ubah sandi: benar → 200" $?

# 9. sandi lama gugur, sandi baru hidup
rm -f "$J/pic.jar"
st=$(post /api/auth/login "" "{\"username\":\"testpic\",\"password\":\"$P\"}" "$J/7.json")
[ "$st" = 401 ]; ceklis "login sandi lama → 401" $?
st=$(post /api/auth/login "" '{"username":"testpic","password":"sandibaru123"}' "$J/7b.json")
[ "$st" = 200 ]; ceklis "login sandi baru → 200" $?

# 10. nonaktifkan → login 403 + sesi mati
st=$(patch_ "/api/users/$UID_" "$J/admin.jar" '{"aktif":false}' "$J/8.json")
[ "$st" = 200 ]; ceklis "PATCH aktif:false → 200" $?
st=$(post /api/auth/login "" '{"username":"testpic","password":"sandibaru123"}' "$J/8b.json")
[ "$st" = 403 ] && grep -q "nonaktif" "$J/8b.json"; ceklis "login akun nonaktif → 403 (pesan nonaktif)" $?
st=$(get_ /api/auth/me "$J/pic.jar" "" "$J/8c.json")
[ "$st" = 401 ]; ceklis "sesi lama akun nonaktif → 401" $?
st=$(patch_ "/api/users/$UID_" "$J/admin.jar" '{"aktif":true}' "$J/8d.json")
[ "$st" = 200 ]; ceklis "PATCH aktif:true (aktifkan lagi)" $?

# 11. reset sandi oleh admin
st=$(patch_ "/api/users/$UID_" "$J/admin.jar" '{"resetPassword":true}' "$J/9.json")
P2=$(jget "$J/9.json" password 2>/dev/null)
[ "$st" = 200 ] && [ -n "$P2" ] && [ "$P2" != "$P" ]; ceklis "reset sandi → sandi baru ($P2)" $?
st=$(post /api/auth/login "" "{\"username\":\"testpic\",\"password\":\"$P2\"}" "$J/9b.json")
[ "$st" = 200 ]; ceklis "login dengan sandi hasil reset" $?

# 12. pelindung admin terakhir & diri sendiri
# Catatan: penurunan ppmunita DILAKUKAN oleh sesi admintest2 (admin kedua),
# karena setelah sesi ppmunita sendiri diturunkan, sesi itu tidak lagi berwenang.
ADMIN_ID=$(python3 -c "
import sqlite3;con=sqlite3.connect('db/custom.db')
print(con.execute(\"SELECT id FROM User WHERE username='ppmunita'\").fetchone()[0])")
st=$(post /api/users "$J/admin.jar" '{"username":"admintest2","label":"Admin Uji Dua","role":"admin"}' "$J/10.json")
[ "$st" = 200 ]; ceklis "buat admin kedua admintest2" $?
A2ID=$(jget "$J/10.json" user.id 2>/dev/null)
rm -f "$J/t2.jar"
st=$(post /api/auth/login "$J/t2.jar" '{"username":"admintest2","password":"'"$(jget "$J/10.json" password 2>/dev/null)"'"}' "$J/10b.json")
[ "$st" = 200 ]; ceklis "login admintest2" $?
st=$(patch_ "/api/users/$ADMIN_ID" "$J/t2.jar" '{"role":"user","kriteria":"Budaya Mutu"}' "$J/11.json")
[ "$st" = 200 ]; ceklis "turunkan ppmunita saat ada admin lain → 200" $?
st=$(patch_ "/api/users/$ADMIN_ID" "$J/t2.jar" '{"role":"admin"}' "$J/11b.json")
[ "$st" = 200 ]; ceklis "angkat ppmunita jadi admin lagi" $?
st=$(del_ "/api/users/$A2ID" "$J/admin.jar" "$J/12.json")
[ "$st" = 200 ]; ceklis "hapus admintest2" $?
st=$(patch_ "/api/users/$ADMIN_ID" "$J/admin.jar" '{"role":"user","kriteria":"Budaya Mutu"}' "$J/13.json")
[ "$st" = 409 ]; ceklis "turunkan admin terakhir → 409" $?
st=$(patch_ "/api/users/$ADMIN_ID" "$J/admin.jar" '{"aktif":false}' "$J/13b.json")
[ "$st" = 400 ]; ceklis "nonaktifkan akun sendiri → 400" $?
st=$(del_ "/api/users/$ADMIN_ID" "$J/admin.jar" "$J/13c.json")
[ "$st" = 400 ]; ceklis "hapus akun sendiri → 400" $?

# 13. hapus akun uji
st=$(del_ "/api/users/$UID_" "$J/admin.jar" "$J/14.json")
[ "$st" = 200 ]; ceklis "hapus akun testpic" $?
st=$(post /api/auth/login "" '{"username":"testpic","password":"sandibaru123"}' "$J/14b.json")
[ "$st" = 401 ]; ceklis "login akun yang dihapus → 401" $?

# 14. keadaan akhir: daftar akun kembali 7 baris seed
st=$(get_ /api/users "$J/admin.jar" "" "$J/15.json")
n=$(python3 -c "import json;print(len(json.load(open('$J/15.json'))['users']))" 2>/dev/null)
[ "$st" = 200 ] && [ "$n" = 7 ]; ceklis "daftar akun bersih kembali (7 akun)" $?

echo "-----"
echo "PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
