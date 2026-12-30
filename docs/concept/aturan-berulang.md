# Aturan transaksi berulang

Aturan ini berlaku sama di desktop dan mobile; worker hanya menyimpan dan meneruskan jadwalnya. `recurring-rules.ts` disalin di `apps/desktop/src/shared/recurring/` dan `apps/mobile/src/shared/recurring/` beserta test-nya, dan harus diubah bersamaan.

## Jadwal

1. Jadwal menghasilkan transaksi biasa: pemasukan, pengeluaran, atau transfer antar akun kas/bank. Akun utang, valas, investasi, dan titipan tidak bisa dipakai.
2. Ulangan: tiap minggu, tiap bulan, atau tiap tahun, dihitung dari tanggal pertama. Tanggal yang tidak ada di bulan itu (31, atau 29 Februari) jatuh di hari terakhir bulan itu.
3. Tanggal selesai boleh kosong. Jadwal baru tidak boleh mulai sebelum hari ini.
4. `nextDate` adalah jatuh tempo tertua yang belum dicatat atau dilewati.

## Saat jatuh tempo

5. "Tanya dulu" (bawaan): muncul di Beranda, nominal bisa diubah untuk kali itu saja, atau dilewati.
6. "Catat otomatis": dicatat saat aplikasi dibuka, setelah sync, dan bisa dibatalkan. Membatalkan menghapus transaksinya; jadwalnya tetap maju.
7. Yang terlewat dicatat satu per satu, tertua dulu, pada tanggal jatuh temponya jam 08.00 (paling banyak 60 sekaligus).
8. Id transaksi dihitung dari id jadwal dan tanggal, jadi PC dan HP yang mencatat jatuh tempo yang sama menghasilkan satu transaksi.
9. Anggaran mengikuti kategori saat dicatat, kecuali jadwalnya memilih anggaran sendiri atau "Tanpa anggaran".

## Ubah, jeda, hapus

10. Ubah nominal atau catatan tidak menghapus jatuh tempo yang sedang menunggu. Ubah tanggal pertama atau ulangan menghitung ulang jadwal mulai hari ini.
11. Jeda lalu lanjutkan tidak menagih masa jeda.
12. Hapus jadwal: transaksi yang sudah tercatat tetap ada.

## Belum ada

Jadwal untuk utang, valas, dan investasi, serta membuat jadwal lewat chat AI (MCP).
