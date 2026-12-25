/**
 * Konfigurasi Tailwind CSS (v3) untuk proyek Vite + React
 * Lokasi file: sejajar dengan package.json dan vite.config.js
 *
 * @type {import('tailwindcss').Config}
 */
export default {
  // Daftar path file yang dipindai Tailwind untuk mengambil class CSS yang dipakai.
  // Pastikan index.html dan seluruh file di dalam folder src ikut terdaftar
  // agar gaya tampilan (warna, layout, responsif) terbaca dengan lengkap.
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],

  theme: {
    extend: {
      // Penyesuaian font default agar tampilan korporat lebih rapi dan tajam
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },

  // Plugin tambahan Tailwind (dikosongkan karena semua komponen menggunakan utilitas inti)
  plugins: [],
};