Bertindaklah sebagai Senior Creative Frontend Developer & UI/UX Designer. Bangun aplikasi web dari nol (tanpa folder referensi lama) untuk kedai kopi bernama **"Kopi Ceban"** dengan judul sistem **"Aplikasi Web Self-Service Order & Digital Menu — Kopi Ceban"** menggunakan **HTML5, CSS3, dan Vanilla JavaScript (ES6+)** murni dengan struktur modular (`index.html`, `css/style.css`, `js/data.js`, `js/store.js`, `js/app.js`).

### 1. Arah Desain & Aturan Anti-"AI Slop"
Hindari tampilan template AI yang kaku, gradien ungu/biru generik, atau penggunaan emoji sebagai ikon. Terapkan gaya **Warm Editorial Specialty Roastery** yang akrab namun modern:
- **Palet Warna:** Background utama `#F6F2EA` (Warm Alabaster), permukaan kartu `#EFE9DE` (Oatmeal Cream), teks utama `#1A1512` (Deep Espresso), aksen utama `#C85A32` (Roasted Terracotta), dan aksen status sukses `#2E5A44` (Botanical Sage).
- **Tipografi:** Gunakan Google Fonts **`Fraunces`** (editorial serif untuk judul utama, branding *Kopi Ceban*, dan nama menu) dipadukan dengan **`Plus Jakarta Sans`** (clean sans-serif untuk harga, deskripsi, tombol, dan dashboard admin).
- **Aset Visual:** Gunakan URL foto kopi resolusi tinggi dari Unsplash yang valid dan stabil untuk setiap kartu menu (jangan gunakan path gambar lokal yang kosong) serta ikon **inline SVG** kustom yang tajam.

### 2. Motion Graphics & Animasi Interaktif saat Scroll
- **SVG Motion Graphics:** Buat ilustrasi vektor SVG animasi di bagian Hero berupa uap kopi mengepul halus (`@keyframes`) dan stempel/crest melingkar bertuliskan **"KOPI CEBAN • DAILY BREW •"** yang berputar lambat, serta animasi garis pemindai (*laser scan-line*) di dalam modal pembayaran QRIS.
- **Scroll-Triggered Animations:** Gunakan `IntersectionObserver` untuk memunculkan kartu menu secara bertahap (*staggered reveal* dengan transisi `cubic-bezier`), efek *parallax* halus pada visual hero saat halaman digulir, serta *sticky glassmorphic header* yang mengecil otomatis saat di-scroll.

### 3. Alur Kerja Sisi Pelanggan (Self-Service & QR Meja)
1. **Deteksi Meja via QR Code:** Aplikasi mendukung parameter URL (contoh: `index.html?table=04`). Saat pelanggan men-scan QR code di meja, nomor meja otomatis terdeteksi dan ditampilkan pada badge meja. Sediakan juga pilihan manual `Table 01` – `Table 12` jika dibuka tanpa parameter.
2. **Katalog Menu Kopi Ceban (Bahasa Inggris, Harga Rp 10.000 – Rp 13.000):** Tampilkan 6 menu utama berikut lengkap dengan foto, deskripsi singkat berbahasa Inggris, dan harga pas di rentang Rp 10.000 – Rp 13.000:
   - **Iced Americano** *(Americano)* — **Rp 10.000**
   - **Hot Artisan Americano** *(Hot Americano)* — **Rp 10.000**
   - **Classic Iced Milk Coffee** *(Es Kopi Susu)* — **Rp 11.000**
   - **Wildflower Honey Americano** *(Americano Madu)* — **Rp 12.000**
   - **Sparkling Citrus Americano** *(Americano Soda)* — **Rp 12.000**
   - **Aren Palm Sugar Latte** *(Es Kopi Susu + Gula Aren)* — **Rp 13.000**
3. **Keranjang & Checkout:** Pelanggan dapat mengatur jumlah item, menambahkan catatan (*less sugar / extra ice*), lalu melakukan checkout dengan mengisi:
   - **Nama Pelanggan**
   - **Tipe Pesanan:** *Dine-In* (otomatis terhubung ke nomor meja) atau *Takeaway*
   - **Metode Pembayaran:** *Cash* atau *QRIS*
4. **Simulasi Pembayaran QRIS & Konfirmasi:**
   - Jika memilih **QRIS**, tampilkan modal pembayaran khusus bertajuk **"QRIS Kopi Ceban"** berisi kode QRIS kedai (SVG QR crisp), total nominal pembayaran, animasi garis scan, dan tombol simulasi **"Saya Sudah Bayar / Konfirmasi Scan QRIS"**.
   - Setelah dikonfirmasi, tampilkan **alert/notifikasi utama**: *"Pembayaran dikonfirmasi, harap menunggu pesanan"* beserta kartu *Live Order Tracker* agar pelanggan bisa memantau status pesanannya secara langsung.

### 4. Alur Kerja Sisi Admin / Kasir
- **Akses Terpisah:** Tombol **"Admin / Kasir"** di pojok navigasi yang dilindungi PIN sederhana (`1234`).
- **Sinkronisasi Real-Time Antartab:** Gunakan `localStorage` yang dipadukan dengan `window.addEventListener('storage')` sehingga pesanan dari tab Pelanggan langsung muncul secara otomatis di Dashboard Admin tanpa *refresh*.
- **Manajemen & Konfirmasi Pesanan:**
  - Tampilkan daftar pesanan masuk lengkap dengan nomor meja / Takeaway, rincian menu, total harga, dan status pembayaran (Lunas via QRIS / Bayar Cash).
  - Admin memiliki tombol aksi berurutan: **Terima & Proses Pesanan** $\rightarrow$ **Konfirmasi Pesanan Selesai**. Saat admin mengonfirmasi selesai, status pada *Live Order Tracker* di sisi pelanggan ikut berubah menjadi siap disajikan.
- **Generator QR Meja:** Sediakan tab/modal kecil di Dashboard Admin untuk menghasilkan gambar QR Code otomatis untuk setiap meja Kopi Ceban (`?table=01` s/d `12`) agar fitur scan meja bisa langsung diuji coba.

### Instruksi Pengerjaan
Langsung bangun seluruh struktur file dan tulis kode lengkap yang siap dijalankan di Live Server (Port 5500) tanpa placeholder atau kode yang dipotong.