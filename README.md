# ☕ POS Kopi Ceban — Self-Service Order & Digital Menu

Aplikasi web **Self-Service Ordering**, **QR Table Digital Menu**, dan **Point-of-Sale (POS)** berbasis web untuk memodernisasi alur pemesanan dan operasional kasir kedai kopi.

🔗 **Live Demo:** [pos-kopi-ceban.netlify.app](https://pos-kopi-ceban.netlify.app)

![Preview Aplikasi](./docs/preview.png)

---

## ✨ Fitur Utama

- **QR Table Self-Service Ordering:** Pelanggan dapat memindai kode QR di meja, menjelajahi menu digital, mengatur jumlah pesanan, dan mengirim pesanan langsung ke dapur tanpa antre di kasir.
- **Barista & Cashier POS Dashboard:** Pemantauan pesanan masuk secara *real-time*, pembaruan status pesanan (*Pending*, *In Progress*, *Completed*), serta pencatatan transaksi kasir.
- **Manajemen Menu & Kategori:** Pengelolaan daftar menu, harga, gambar produk, dan status ketersediaan stok secara dinamis.
- **Responsive Mobile-First UI:** Antarmuka pemesanan dirancang optimal untuk layar ponsel pelanggan maupun layar tablet/desktop kasir.

---

## 🛠️ Tech Stack

- **Frontend:** JavaScript / React, Tailwind CSS, Zustand (State Management)
- **Backend & Database:** Supabase (PostgreSQL & Real-time Subscriptions)
- **Deployment:** Netlify

---

## 🚀 Instalasi & Menjalankan Secara Lokal

1. **Clone repositori ini:**
   ```bash
   git clone [https://github.com/argabayu-cloud/pos-kopi-ceban.git](https://github.com/argabayu-cloud/pos-kopi-ceban.git)
   cd pos-kopi-ceban
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Konfigurasi Environment Variables:**
   Salin file `.env.example` menjadi `.env` (atau buat file `.env` baru) dan isi kredensial Supabase milikmu:
   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. **Jalankan server development:**
   ```bash
   npm run dev
   ```
