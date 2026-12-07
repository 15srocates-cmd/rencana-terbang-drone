# OrthoGrid Planner

Aplikasi web open-source untuk merencanakan misi **grid fotogrametri nadir (-90°)** guna pengambilan foto udara orthophoto, dilengkapi profil kamera sensor 1/2" 4:3 FOV 79.4° (profil komunitas drone micro <250g seperti seri Atom 2, 3 baterai), kalkulasi GSD & overlap presisi, serta ekspor format terbuka (**KML**, **GeoJSON**, **CSV**) dan **ZIP JSON Komunitas (Eksperimental)**.

> **Pernyataan Non-Afiliasi:** OrthoGrid Planner adalah proyek open-source independen berlisensi **Apache License 2.0**. Proyek ini **tidak berafiliasi dengan, tidak disponsori oleh, dan tidak didukung oleh Potensic** maupun produsen drone lainnya. Seluruh nama produk atau merek dagang disebut semata-mata secara deskriptif untuk interoperabilitas komunitas.

---

## Fitur Utama
- **Kalkulasi Fotogrametri Presisi:** Profil sensor 1/2" CMOS (6.4 × 4.8 mm, 4:3, FOV 79.4° / ≈26 mm eq., opsi 12 MP & 48 MP), menghitung **GSD (cm/px)**, cakupan foto (*footprint*), jarak antar jalur (*side overlap*), jarak antar foto (*front overlap*), margin/overshoot tepi, dan arah jalur optimal otomatis.
- **3 Preset Cepat Orthophoto:** Lahan Terbuka (`80m · 75/70%`), Bangunan (`60m · 80/75%`), dan Vegetasi (`100m · 85/80%`).
- **2 Mode Pengambilan Foto:**
  - **Mode Interval:** Waypoint di ujung jalur grid + kalkulasi kecepatan terbang otomatis berdasarkan interval *Timed Photo* (2–5 detik).
  - **Mode Titik Foto:** Menempatkan `action: "PHOTO"` (`gimbalPitch: -90`, `hoverTime: 0`) di tiap titik pemotretan dan otomatis memecah sub-misi tiap ≤ 30 waypoint.
- **Pembagian Otomatis Multi-Baterai:** Memperhitungkan durasi terbang efektif per baterai (default 20 menit × 3 baterai) termasuk transit dari/ke titik Home tanpa celah jalur.
- **Input & Ekspor Fleksibel:** Gambar/edit poligon di peta satelit, impor **KML / GeoJSON**, pratinjau kotak *footprint* foto, ekspor standar **KML**, **GeoJSON**, **CSV**, serta **ZIP JSON Komunitas (Eksperimental)**.
- **Dukungan URL Peta Kustom (XYZ):** Mendukung URL *tile* sendiri (ArcGIS Location Platform, MapTiler, Mapbox, dll.) untuk kebutuhan produksi / trafik tinggi.

---

## Cara Menjalankan Lokal
```bash
npm install
npm run dev
```
Untuk build produksi statis (`dist/`):
```bash
npm run build
```

---

## Keselamatan, Regulasi & Ketentuan Peta
- **Keselamatan Penerbangan:** Ketinggian misi dihitung relatif terhadap titik Takeoff (bukan *terrain following*). Pilot bertanggung jawab penuh memeriksa kontur medan, pohon, gedung, kabel, pratinjau rute, dan mematuhi regulasi penerbangan setempat (di Indonesia: **PM 37 Tahun 2020** — batas 120 m AGL di *uncontrolled airspace*, terbang VLOS, dilarang di KKOP bandara/zona terlarang tanpa izin, serta perizinan pemetaan/privasi bila dipersyaratkan).
- **Ketentuan Peta Satelit:** Layer peta bawaan menggunakan Esri World Imagery dan OpenStreetMap dengan atribusi resmi. Untuk pemakaian publik bertrafik tinggi atau komersial, gunakan **URL Peta Kustom (XYZ)** dengan API key penyedia peta Anda sendiri sesuai ketentuan layanan penyedia masing-masing.
- **Lisensi:** Dirilis di bawah [Apache License 2.0](./LICENSE) — perangkat lunak disediakan *"AS IS"* tanpa garansi apa pun.
