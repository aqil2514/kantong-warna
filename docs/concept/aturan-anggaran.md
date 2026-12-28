# Aturan anggaran

Aturan ini berlaku sama di desktop, mobile, dan worker. `budget-rules.ts` disalin di `apps/desktop/src/shared/budgets/`, `apps/mobile/src/shared/budgets/`, dan `apps/worker/src/modules/budgets/`, beserta test-nya. MCP punya salinan keempat di `apps/mcp-server/src/lib/budget-rules.ts` yang harus sama persis dengan milik worker (dijaga test). Ubah semuanya bersamaan. Nomor di bawah dipakai di nama test.

## Anggaran

1. Nama wajib diisi, batas harus lebih dari 0.
2. Jenisnya "Tiap bulan" atau "Sekali pakai".
3. Satu kategori hanya boleh jadi bawaan satu anggaran.

## Yang dihitung

4. Hanya pengeluaran yang punya anggaran.
5. Pemasukan, transfer, transaksi tanpa kas, dan akun titipan tidak dihitung.
6. Sisa = batas − total terpakai. Boleh minus, dan transaksi tetap bisa disimpan.
7. Tiap bulan: dihitung dari tanggal transaksi (waktu lokal), sisa tidak terbawa ke bulan depan.
8. Sekali pakai: semua transaksinya dijumlah, tanpa reset.

## Isian otomatis

9. Terisi dari kategori bawaan. Subkategori ikut induknya, kecuali punya anggaran sendiri.
10. Pilihan manual, termasuk "Tanpa anggaran", tidak tertimpa saat kategori diganti.
11. Ganti tipe ke pemasukan atau transfer mengosongkan anggaran.
12. MCP: isian yang tidak dikirim diisi otomatis, "tanpa anggaran" yang dikirim dihormati.

## Ubah dan hapus

13. Ubah atau hapus transaksi, sisa ikut terhitung ulang.
14. Ubah batas berlaku mulai bulan ini, bulan lalu tetap. Bisa juga untuk satu bulan saja.
15. Hapus anggaran: transaksinya tetap ada, jadi tanpa anggaran.
16. "Masukkan transaksi bulan ini" hanya mengisi yang belum punya anggaran.

## Sinkronisasi

- Batas dan kategori bawaan dikirim di dalam payload anggarannya (`POST /budgets/push`) dan selalu diganti seluruhnya. Kategori yang diklaim dua anggaran jatuh ke yang datang belakangan.
- Transaksi membawa `budgetId`. Kiriman tanpa `budgetId` (aplikasi versi lama) tidak menghapus isian yang tersimpan.
- Melepas transaksi karena anggarannya dihapus tidak menaikkan `updated_at` transaksinya.
