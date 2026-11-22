# KelasKu

Aplikasi manajemen kelas, denah tempat duduk, acak nama, absensi harian, rekap nilai kuis, dan panel Superadmin berbasis **React + Vite + Firebase**.

## Isolasi Firebase (Anti Bentrok Login Antar Web App di GitHub Pages)
- Aplikasi ini menggunakan instance Firebase bernama khusus (`kelasku-app`) dan kunci `localStorage` terisolasi (`kelasku_<projectId>_*`) sehingga tidak bentrok sesi login dengan repo lain pada domain `username.github.io` yang sama.
- Gunakan **Firebase Project terpisah** (bukan satu project untuk beberapa web app) agar daftar user Authentication tidak tercampur dengan web app lain.

## Cara Deploy ke GitHub Pages
1. Push repository ini ke branch `main` di GitHub kamu.
2. Buka **Repository → Settings → Pages**, lalu pada **Source** pilih **GitHub Actions**.
3. (Opsional — jika ingin memakai Firebase project sendiri) Tambahkan Repository Secrets di **Settings → Secrets and variables → Actions**:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_DATABASE_ID` (isi `(default)` untuk Firestore database default)
   - `VITE_SUPERADMIN_EMAIL` (email akun superadmin utama)
   - `VITE_AI_API_URL` (opsional: URL server Node/Cloud Run yang menjalankan `server.ts` jika ingin fitur **Deteksi Gender Gemini AI** aktif di hosting statis GitHub Pages)
4. Buka **Firebase Console → Authentication → Settings → Authorized domains**, lalu tambahkan domain GitHub Pages kamu (`<username>.github.io`).
5. Untuk mengaktifkan login Email & Password selain Google Sign-In, buka **Firebase Console → Authentication → Sign-in method** dan aktifkan **Email/Password**.
6. Deploy security rules terbaru dari `firestore.rules` ke Firebase project kamu (`firebase deploy --only firestore:rules`).

## Fitur Tambahan
- **Meja Guru Fleksibel**: Seret (drag & drop) Meja Guru atau gunakan tombol posisi (`Kiri`, `Tengah`, `Kanan`, `Atas/Bawah`) untuk menempatkan Meja Guru di 6 posisi ruangan, otomatis menyesuaikan saat POV Guru/Siswa dibalik.
- **Deteksi Gender Gemini AI**: Tidak lagi bergantung pada daftar nama statis; server `/api/detect-gender` menggunakan Gemini AI (`gemini-4-hydrogen`) untuk menentukan jenis kelamin siswa (satuan, massal, maupun perbaiki semua) tanpa menaruh API key di browser.

