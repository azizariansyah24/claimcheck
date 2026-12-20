# ClaimCheck — Pemeriksa Sinyal Klaim Viral (On-Device)

> Tempel klaim viral dari WhatsApp/TikTok/X/grup keluarga, lalu lihat **sinyal bahasa manipulatifnya** — dengan bukti teks untuk setiap poin — sebelum ikut menyebarkannya.

**Jujur dulu:** ClaimCheck adalah **heuristik NLP berbasis aturan yang transparan dan berjalan 100% lokal di perangkat**. Ini **bukan LLM**, **bukan pemeriksa fakta final**, dan **tidak mengakses internet**. Skor tinggi berarti *"bahasanya memakai banyak pola manipulasi"*, bukan *"klaim ini pasti bohong"*. Skor rendah juga bukan bukti klaim benar. Keputusan akhir tetap verifikasi manusia — aplikasi ini membantu langkah pertamanya: berhenti, melihat alasannya, lalu mengikuti checklist verifikasi.

*English summary: ClaimCheck is a transparent, rule-based, on-device NLP heuristic that flags manipulation signals in viral claims (Indonesian + English), explains every point with text evidence, and generates a tailored verification checklist. No LLM, no API, no tracking, no network calls.*

![ClaimCheck demo (ID)](screenshots/claimcheck-demo-id.png)

## Fitur

- **Skor risiko bahasa 0–100** dengan tingkat Rendah/Sedang/Tinggi/Sangat tinggi. Bila total sinyal melebihi 100, angka mentahnya ditampilkan apa adanya (mis. "total sinyal 104, dibatasi 100").
- **8 sinyal risiko**, masing-masing dengan poin, penjelasan, dan bukti frasa yang cocok:
  1. Bahasa sensasional / clickbait (`VIRAL`, `TERBONGKAR`, `shocking`, `doctors are shocked`)
  2. Ajakan menyebar / urgensi (`sebarkan sebelum dihapus`, `share before it's deleted`)
  3. Angka tanpa sumber (angka ada, tapi tidak ada sumber bernama/tautan)
  4. Klaim mutlak / janji ajaib (`100%`, `dijamin`, `tanpa efek samping`, `guaranteed`)
  5. Atribusi anonim / konspirasi (`katanya`, `sumber terpercaya`, `they don't want you to know`)
  6. Muatan emosi / permusuhan
  7. Format berteriak (rasio HURUF BESAR, `!!!`, emoji beruntun)
  8. Tanpa konteks yang bisa dicek (hanya menguatkan sinyal lain — pengumuman netral tanpa sumber tidak dihukum)
- **Sinyal baik mengurangi skor**: sumber bernama (BMKG, BPS, Reuters, jurnal, kementerian…), tautan/DOI, tanggal spesifik, bahasa terukur (`diperkirakan`, `mungkin`, `preliminary`). Kata "sumber" saja **tidak** dihitung — itu justru trik anonimnya.
- **Bukti ter-highlight** pada teks asli (di-escape dulu, aman dari XSS tempelan).
- **Checklist verifikasi yang menyesuaikan isi**: klaim kesehatan → cek Kemenkes/WHO; investasi → cek izin OJK/BI; bencana → info resmi BMKG/BNPB; ada angka → cek data resmi; ada ajakan share → jangan bagikan dulu.
- **5 contoh siap klik** (obat ajaib viral, berita bersumber BMKG, investasi pasti untung, clickbait Inggris, pengumuman netral) dengan skor teruji: 100 / 0 / 81 / 79 / 0.
- **Riwayat localStorage** (maks. 20, bisa dihapus, tidak dikirim ke mana pun), **salin ringkasan**, **UI dua bahasa ID/EN**, mode gelap, responsif mobile, aksesibel (label, `aria-live`, fokus terlihat).
- **Deep-link demo** untuk juri: `index.html?demo=1` (contoh ID) atau `index.html?demo=en` (UI + contoh Inggris).

## Menjalankan

Tidak ada build, tidak ada dependensi, tidak ada server wajib:

```bash
# Opsi 1: buka langsung
open index.html            # atau klik dua kali file-nya

# Opsi 2: server statis lokal
python3 -m http.server 8000
# lalu buka http://localhost:8000/?demo=1
```

## Uji (3 putaran)

Kode analisis yang sama (`analyzer.js`, UMD) berjalan di browser **dan** diuji di Node:

```bash
node --test "tests/*.test.js"
```

- `tests/round1-function.test.js` — fungsi inti: contoh hoax vs berita bersumber vs netral, angka bersumber vs tidak, checklist per topik, highlight bukti.
- `tests/round2-edge.test.js` — edge & keamanan: input kosong/null/raksasa (dipotong 20.000 karakter), XSS di-escape, tahun bukan statistik, peringatan darurat resmi bersumber tidak dihukum, fuzz 300 kasus skor selalu 0–100.
- `tests/round3-presentation.test.js` — presentasi/privasi: nol panggilan jaringan, nol resource eksternal (jalan offline/`file://`), copy kejujuran ada di halaman, aksesibilitas, responsif + dark mode, localStorage ter-guard.

## Struktur

```
index.html      UI (ID default, toggle EN)
styles.css      responsif, dark mode, tanpa framework
analyzer.js     mesin heuristik transparan (browser + Node, tanpa dependensi)
app.js          UI logic, riwayat localStorage, i18n, deep-link demo
tests/          3 putaran uji otomatis (node:test)
screenshots/    demo ID, demo EN, mobile
SUBMISSION.md   draf isian Devpost (Inggris) + skrip demo — BELUM disubmit
```

## Keterbatasan (sengaja dinyatakan)

- Leksikon frasa tidak menangkap sarkasme, konteks gambar/video, atau klaim salah yang ditulis dengan bahasa sangat rapi dan bersumber palsu. Itu sebabnya checklist verifikasi adalah bagian inti, bukan hiasan.
- Nama sumber yang disebut belum tentu benar-benar mengatakan hal itu — tetap buka sumbernya.
- Bobot poin adalah pilihan desain yang transparan dan bisa diperdebatkan; semua bobot terlihat di `analyzer.js`.

## Lisensi

MIT — lihat `LICENSE`.

Dibangun dengan bantuan tools AI; kode, leksikon, dan bobot skor ditinjau dan diuji manusia (33 tes otomatis).
