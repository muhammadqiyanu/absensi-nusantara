import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  runTransaction,
} from 'firebase/firestore';
import {
  Home,
  Camera,
  MapPin,
  Calendar,
  CalendarDays,
  FileText,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
  Users,
  Building2,
  Settings,
  ShieldCheck,
  Bell,
  LogOut,
  Search,
  Download,
  Plus,
  Edit3,
  Trash2,
  RefreshCw,
  ChevronRight,
  X,
  BarChart3,
  Megaphone,
  History,
  KeyRound,
  Menu,
  Info,
  ExternalLink,
  ClipboardList,
  RotateCcw,
  Ban,
  CheckSquare,
  Shield,
  Printer,
  Crosshair,
  ZoomIn,
  ZoomOut,
  RefreshCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';

// ============================================================================
// 1. INISIALISASI FIREBASE (Mendukung Preview Otomatis & Deployment VS Code)
// ============================================================================
// Saat dipindah ke VS Code / Vercel / Netlify / Firebase Hosting, isi
// window.__FIREBASE_CONFIG di index.html atau ganti objek fallback di bawah
// dengan firebaseConfig asli dari Firebase Console Anda.
const FALLBACK_FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

function resolveFirebaseConfig() {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    return typeof __firebase_config === 'string'
      ? JSON.parse(__firebase_config)
      : __firebase_config;
  }
  if (typeof window !== 'undefined' && window.__FIREBASE_CONFIG) {
    return window.__FIREBASE_CONFIG;
  }
  return FALLBACK_FIREBASE_CONFIG;
}

const firebaseConfig = resolveFirebaseConfig();
const isFirebaseConfigured =
  firebaseConfig &&
  typeof firebaseConfig.apiKey === 'string' &&
  !firebaseConfig.apiKey.startsWith('GANTI_DENGAN');

const firebaseApp = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
const auth = firebaseApp ? getAuth(firebaseApp) : null;
const db = firebaseApp ? getFirestore(firebaseApp) : null;
const appId =
  typeof __app_id !== 'undefined'
    ? __app_id
    : typeof window !== 'undefined' && window.__APP_ID
      ? window.__APP_ID
      : 'nusantara-absensi-prod';

// Helper path Firestore terstandar: /artifacts/{appId}/public/data/{collectionName}
const publicCol = (name) => collection(db, 'artifacts', appId, 'public', 'data', name);
const publicDoc = (name, id) => doc(db, 'artifacts', appId, 'public', 'data', name, id);

// ============================================================================
// 2. KONSTANTA DOMAIN, UTILITAS GEOLOKASI, WAKTU & KRIPTO
// ============================================================================
const DEMO_DEFAULT_PASSWORD = 'Password123!';
const EARTH_RADIUS_METERS = 6371000;

const TIMEZONES = [
  { value: 'Asia/Jakarta', label: 'WIB (Asia/Jakarta)' },
  { value: 'Asia/Makassar', label: 'WITA (Asia/Makassar)' },
  { value: 'Asia/Jayapura', label: 'WIT (Asia/Jayapura)' },
];

const ROLE_LABELS = {
  SUPER_ADMIN: 'Super Admin',
  HR_ADMIN: 'HR Admin',
  MANAGER: 'Atasan / Manager',
  EMPLOYEE: 'Karyawan',
};

const WORK_MODE_LABELS = {
  STRICT_WFO: 'WFO Ketat',
  WFA_ALLOWED: 'Fleksibel / WFA',
  FIELD_WORKER: 'Pekerja Lapangan',
};

const RISK_FLAG_LABELS = {
  OUT_OF_RADIUS: 'Luar Radius Kantor',
  LOW_GPS_ACCURACY: 'Akurasi GPS Rendah',
  TIME_DRIFT_FLAG: 'Selisih Jam Perangkat',
  SUSPICIOUS_TRAVEL: 'Perpindahan Tidak Wajar',
  SUSPICIOUS_GPS_FLAG: 'Indikasi GPS Buatan',
  NEW_DEVICE_FLAG: 'Perangkat Berbeda',
  SIMULATED_CAMERA: 'Foto Simulasi (Tanpa Kamera)',
  MANUAL_BY_HR: 'Input Manual HR',
};

const LEAVE_TYPES = [
  { code: 'ANNUAL', name: 'Cuti Tahunan', deductsQuota: true, requiresAttachment: false },
  { code: 'SICK', name: 'Sakit', deductsQuota: false, requiresAttachment: true },
  { code: 'PERSONAL', name: 'Izin Pribadi', deductsQuota: false, requiresAttachment: false },
  { code: 'SPECIAL', name: 'Cuti Khusus (Menikah/Duka)', deductsQuota: false, requiresAttachment: false },
];

const DEPARTMENTS = [
  'Teknologi Informasi',
  'Sumber Daya Manusia',
  'Keuangan & Akuntansi',
  'Penjualan & Operasional',
  'Produk & Desain',
];

/**
 * Menghitung jarak antara dua koordinat menggunakan rumus Haversine (dalam meter).
 */
function calculateHaversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

function formatDistance(meters) {
  if (meters === null || meters === undefined || Number.isNaN(meters)) return '-';
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters)} m`;
}

function formatDateYMD(date, timeZone = 'Asia/Jakarta') {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const map = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function shiftDateYMD(ymd, deltaDays) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function formatTimeHM(isoOrDate, timeZone = 'Asia/Jakarta') {
  if (!isoOrDate) return '--:--';
  try {
    const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
    if (Number.isNaN(d.getTime())) return '--:--';
    return new Intl.DateTimeFormat('id-ID', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return '--:--';
  }
}

function formatTimeHMS(date, timeZone = 'Asia/Jakarta') {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return '--:--:--';
  }
}

function formatDateIndo(ymdOrIso, withDay = false) {
  if (!ymdOrIso) return '-';
  try {
    const d =
      ymdOrIso.length === 10
        ? new Date(`${ymdOrIso}T12:00:00+07:00`)
        : new Date(ymdOrIso);
    return new Intl.DateTimeFormat('id-ID', {
      weekday: withDay ? 'long' : undefined,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return ymdOrIso;
  }
}

function formatDateTimeIndo(iso) {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getMinutesOfDayInTz(date, timeZone = 'Asia/Jakarta') {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0) % 24;
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return h * 60 + m;
}

function parseHHMMToMinutes(hhmm) {
  const [h, m] = String(hhmm || '08:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Menghitung status masuk dan menit keterlambatan (mendukung shift lintas hari).
 */
function computeClockInStatus(nowDate, shift, timeZone) {
  const startMin = parseHHMMToMinutes(shift?.startTime || '08:00');
  const grace = Number(shift?.graceMinutes ?? 15);
  const nowMin = getMinutesOfDayInTz(nowDate, timeZone);
  let diff = nowMin - startMin;

  if (shift?.isOvernight && nowMin < 720 && startMin >= 720) {
    diff = nowMin + 1440 - startMin;
  }
  const lateMinutes = diff > grace ? diff : 0;
  return {
    status: lateMinutes > 0 ? 'TERLAMBAT' : 'HADIR',
    lateMinutes,
  };
}

function computeEarlyLeaveMinutes(nowDate, shift, timeZone) {
  const endMin = parseHHMMToMinutes(shift?.endTime || '17:00');
  const startMin = parseHHMMToMinutes(shift?.startTime || '08:00');
  const nowMin = getMinutesOfDayInTz(nowDate, timeZone);

  if (shift?.isOvernight) {
    const adjustedNow = nowMin >= startMin ? nowMin - 1440 : nowMin;
    return adjustedNow < endMin ? Math.max(0, endMin - adjustedNow) : 0;
  }
  return nowMin < endMin ? Math.max(0, endMin - nowMin) : 0;
}

function calculateWorkMinutes(clockInIso, clockOutIso, breakMinutes = 60) {
  if (!clockInIso || !clockOutIso) return 0;
  const total = Math.floor((new Date(clockOutIso) - new Date(clockInIso)) / 60000);
  if (total <= 0) return 0;
  return total > 240 ? Math.max(0, total - breakMinutes) : total;
}

function formatDurationMinutes(mins) {
  if (!mins || mins <= 0) return '0j 0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}j ${m}m`;
}

function calculateBusinessDays(startYmd, endYmd, holidays = []) {
  if (!startYmd || !endYmd || endYmd < startYmd) return 0;
  const holidaySet = new Set(holidays.map((h) => h.holidayDate));
  let count = 0;
  let cur = startYmd;
  let guard = 0;
  while (cur <= endYmd && guard < 366) {
    const dt = new Date(`${cur}T12:00:00Z`);
    const day = dt.getUTCDay();
    if (day !== 0 && day !== 6 && !holidaySet.has(cur)) {
      count += 1;
    }
    cur = shiftDateYMD(cur, 1);
    guard += 1;
  }
  return count;
}

function getTzShortLabel(timeZone) {
  if (timeZone === 'Asia/Makassar') return 'WITA';
  if (timeZone === 'Asia/Jayapura') return 'WIT';
  return 'WIB';
}

function getInitials(fullName) {
  return String(fullName || 'NK')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');
}

function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function sha256Hex(input) {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    h1 ^= input.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= input.charCodeAt(i) + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

async function hashPassword(plainPassword, salt) {
  return sha256Hex(`${salt}::nusantarakerja::${plainPassword}`);
}

function buildAvatarCardDataUrl(label, sublabel, bgColor = '#1e293b') {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 320, 240);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 296, 216);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.arc(160, 88, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(getInitials(label), 160, 97);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(label.slice(0, 26), 160, 155);
    ctx.fillStyle = 'rgba(226,232,240,0.9)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(sublabel.slice(0, 36), 160, 179);
    ctx.fillStyle = 'rgba(148,163,184,0.95)';
    ctx.font = '11px monospace';
    ctx.fillText('VERIFIKASI VISUAL DEMO', 160, 206);
    return canvas.toDataURL('image/jpeg', 0.65);
  } catch {
    return '';
  }
}

function downloadCsvFile(filename, headers, rows) {
  const escape = (val) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes(';')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvBody = [
    headers.map(escape).join(','),
    ...rows.map((row) => row.map(escape).join(',')),
  ].join('\n');
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function printReportTable(title, subtitle, headers, rows) {
  const win = window.open('', '_blank', 'width=1024,height=720');
  if (!win) return false;
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  const html = `<!doctype html>
  <html lang="id">
  <head>
    <meta charset="utf-8" />
    <title>${esc(title)}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; padding: 24px; }
      h1 { font-size: 18px; margin: 0 0 4px; }
      p { font-size: 12px; color: #475569; margin: 0 0 16px; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; }
      th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
      th { background: #f1f5f9; font-weight: 600; }
      .num { font-variant-numeric: tabular-nums; }
      .footer { margin-top: 24px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
      @media print { body { padding: 0; } }
    </style>
  </head>
  <body>
    <h1>${esc(title)}</h1>
    <p>${esc(subtitle)}</p>
    <table>
      <thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows
        .map(
          (r) =>
            `<tr>${r.map((cell) => `<td class="num">${esc(cell)}</td>`).join('')}</tr>`
        )
        .join('')}</tbody>
    </table>
    <div class="footer">
      <span>PT Nusantara Kerja Digital — Dicetak pada ${esc(formatDateTimeIndo(new Date().toISOString()))}</span>
      <span>Tanda Tangan HR: ______________________</span>
    </div>
    <script>window.onload = () => { window.print(); };</script>
  </body>
  </html>`;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

// ============================================================================
// 3. SEED DATA REALISTIS INDONESIA (Hanya Jalan Bila Database Masih Kosong)
// ============================================================================
async function seedInitialDataIfEmpty() {
  const empSnap = await getDocs(publicCol('employees'));
  if (!empSnap.empty) return;

  const today = formatDateYMD(new Date(), 'Asia/Jakarta');
  const demoSalt = 'nk-seed-2026';
  const defaultHash = await hashPassword(DEMO_DEFAULT_PASSWORD, demoSalt);

  await setDoc(publicDoc('settings', 'global'), {
    companyName: 'PT Nusantara Kerja Digital',
    cutoffStartDay: 26,
    cutoffEndDay: 25,
    approvalStages: 2,
    maxCorrectionDays: 3,
    defaultAnnualLeaveQuota: 12,
    requireSelfiePhoto: true,
    allowOutOfRadiusSubmission: true,
    retentionDays: 365,
    updatedAt: new Date().toISOString(),
  });

  const branches = [
    {
      id: 'branch-jkt',
      name: 'Kantor Pusat Jakarta',
      address: 'Jl. Jend. Sudirman Kav. 52, Senayan, Jakarta Selatan',
      latitude: -6.208763,
      longitude: 106.845599,
      radiusMeters: 100,
      maxAccuracyMeters: 100,
      timezone: 'Asia/Jakarta',
      isActive: true,
    },
    {
      id: 'branch-smg',
      name: 'Cabang Semarang',
      address: 'Jl. Pemuda No. 118, Sekayu, Kota Semarang, Jawa Tengah',
      latitude: -6.9932,
      longitude: 110.4203,
      radiusMeters: 120,
      maxAccuracyMeters: 100,
      timezone: 'Asia/Jakarta',
      isActive: true,
    },
  ];
  for (const b of branches) {
    await setDoc(publicDoc('branches', b.id), b);
  }

  const shifts = [
    {
      id: 'shift-reg',
      code: 'REG',
      name: 'Jam Kerja Tetap (08:00–17:00)',
      startTime: '08:00',
      endTime: '17:00',
      breakMinutes: 60,
      graceMinutes: 15,
      isOvernight: false,
      isActive: true,
    },
    {
      id: 'shift-pagi',
      code: 'PGI',
      name: 'Operasional Pagi',
      startTime: '07:00',
      endTime: '15:00',
      breakMinutes: 60,
      graceMinutes: 10,
      isOvernight: false,
      isActive: true,
    },
    {
      id: 'shift-malam',
      code: 'MLM',
      name: 'Shift Malam (Lintas Hari)',
      startTime: '22:00',
      endTime: '06:00',
      breakMinutes: 60,
      graceMinutes: 15,
      isOvernight: true,
      isActive: true,
    },
  ];
  for (const s of shifts) {
    await setDoc(publicDoc('shifts', s.id), s);
  }

  const employees = [
    {
      id: 'emp-nk001',
      nip: 'NK-001',
      fullName: 'Hendra Wijaya',
      email: 'hendra@nusantarakerja.co.id',
      phone: '081210000001',
      department: 'Sumber Daya Manusia',
      position: 'Direktur Operasional',
      role: 'SUPER_ADMIN',
      branchId: 'branch-jkt',
      shiftId: 'shift-reg',
      managerId: null,
      workMode: 'WFA_ALLOWED',
      employmentStatus: 'TETAP',
      joinDate: '2022-01-10',
      isActive: true,
      annualLeaveQuota: 12,
      annualLeaveUsed: 2,
      passwordSalt: demoSalt,
      passwordHash: defaultHash,
      deviceBindingId: 'DEV-NK001-WEB',
      privacyConsentAt: '2026-01-02T01:00:00.000Z',
    },
    {
      id: 'emp-nk002',
      nip: 'NK-002',
      fullName: 'Ratna Permata',
      email: 'hr@nusantarakerja.co.id',
      phone: '081210000002',
      department: 'Sumber Daya Manusia',
      position: 'HR Manager',
      role: 'HR_ADMIN',
      branchId: 'branch-jkt',
      shiftId: 'shift-reg',
      managerId: 'emp-nk001',
      workMode: 'STRICT_WFO',
      employmentStatus: 'TETAP',
      joinDate: '2022-03-01',
      isActive: true,
      annualLeaveQuota: 12,
      annualLeaveUsed: 3,
      passwordSalt: demoSalt,
      passwordHash: defaultHash,
      deviceBindingId: 'DEV-NK002-WEB',
      privacyConsentAt: '2026-01-02T01:15:00.000Z',
    },
    {
      id: 'emp-nk003',
      nip: 'NK-003',
      fullName: 'Dimas Prasetyo',
      email: 'manager@nusantarakerja.co.id',
      phone: '081210000003',
      department: 'Teknologi Informasi',
      position: 'Engineering Lead',
      role: 'MANAGER',
      branchId: 'branch-jkt',
      shiftId: 'shift-reg',
      managerId: 'emp-nk001',
      workMode: 'WFA_ALLOWED',
      employmentStatus: 'TETAP',
      joinDate: '2022-08-15',
      isActive: true,
      annualLeaveQuota: 12,
      annualLeaveUsed: 1,
      passwordSalt: demoSalt,
      passwordHash: defaultHash,
      deviceBindingId: 'DEV-NK003-WEB',
      privacyConsentAt: '2026-01-03T01:00:00.000Z',
    },
    {
      id: 'emp-nk101',
      nip: 'NK-101',
      fullName: 'Siti Rahmawati',
      email: 'siti@nusantarakerja.co.id',
      phone: '081210000101',
      department: 'Teknologi Informasi',
      position: 'Software Engineer',
      role: 'EMPLOYEE',
      branchId: 'branch-jkt',
      shiftId: 'shift-reg',
      managerId: 'emp-nk003',
      workMode: 'STRICT_WFO',
      employmentStatus: 'TETAP',
      joinDate: '2023-05-02',
      isActive: true,
      annualLeaveQuota: 12,
      annualLeaveUsed: 2,
      passwordSalt: demoSalt,
      passwordHash: defaultHash,
      deviceBindingId: 'DEV-NK101-MOB',
      privacyConsentAt: '2026-01-04T01:00:00.000Z',
    },
    {
      id: 'emp-nk102',
      nip: 'NK-102',
      fullName: 'Budi Santoso',
      email: 'budi@nusantarakerja.co.id',
      phone: '081210000102',
      department: 'Penjualan & Operasional',
      position: 'Field Sales Executive',
      role: 'EMPLOYEE',
      branchId: 'branch-smg',
      shiftId: 'shift-pagi',
      managerId: 'emp-nk003',
      workMode: 'FIELD_WORKER',
      employmentStatus: 'TETAP',
      joinDate: '2023-09-12',
      isActive: true,
      annualLeaveQuota: 12,
      annualLeaveUsed: 4,
      passwordSalt: demoSalt,
      passwordHash: defaultHash,
      deviceBindingId: 'DEV-NK102-MOB',
      privacyConsentAt: '2026-01-04T01:10:00.000Z',
    },
    {
      id: 'emp-nk103',
      nip: 'NK-103',
      fullName: 'Ayu Lestari',
      email: 'ayu@nusantarakerja.co.id',
      phone: '081210000103',
      department: 'Produk & Desain',
      position: 'UI/UX Designer',
      role: 'EMPLOYEE',
      branchId: 'branch-jkt',
      shiftId: 'shift-reg',
      managerId: 'emp-nk003',
      workMode: 'WFA_ALLOWED',
      employmentStatus: 'KONTRAK',
      joinDate: '2024-02-01',
      isActive: true,
      annualLeaveQuota: 12,
      annualLeaveUsed: 1,
      passwordSalt: demoSalt,
      passwordHash: defaultHash,
      deviceBindingId: 'DEV-NK103-WEB',
      privacyConsentAt: '2026-01-05T02:00:00.000Z',
    },
    {
      id: 'emp-nk104',
      nip: 'NK-104',
      fullName: 'Rizky Pratama',
      email: 'rizky@nusantarakerja.co.id',
      phone: '081210000104',
      department: 'Teknologi Informasi',
      position: 'QA Engineer',
      role: 'EMPLOYEE',
      branchId: 'branch-jkt',
      shiftId: 'shift-reg',
      managerId: 'emp-nk003',
      workMode: 'STRICT_WFO',
      employmentStatus: 'TETAP',
      joinDate: '2024-06-17',
      isActive: true,
      annualLeaveQuota: 12,
      annualLeaveUsed: 0,
      passwordSalt: demoSalt,
      passwordHash: defaultHash,
      deviceBindingId: 'DEV-NK104-MOB',
      privacyConsentAt: '2026-01-06T01:00:00.000Z',
    },
    {
      id: 'emp-nk105',
      nip: 'NK-105',
      fullName: 'Nadia Kusuma',
      email: 'nadia@nusantarakerja.co.id',
      phone: '081210000105',
      department: 'Keuangan & Akuntansi',
      position: 'Finance Staff',
      role: 'EMPLOYEE',
      branchId: 'branch-smg',
      shiftId: 'shift-reg',
      managerId: 'emp-nk002',
      workMode: 'STRICT_WFO',
      employmentStatus: 'TETAP',
      joinDate: '2023-11-20',
      isActive: true,
      annualLeaveQuota: 12,
      annualLeaveUsed: 2,
      passwordSalt: demoSalt,
      passwordHash: defaultHash,
      deviceBindingId: 'DEV-NK105-WEB',
      privacyConsentAt: '2026-01-06T01:20:00.000Z',
    },
  ];
  for (const e of employees) {
    await setDoc(publicDoc('employees', e.id), e);
  }

  const historyDays = [-5, -4, -3, -2, -1];
  for (const delta of historyDays) {
    const dStr = shiftDateYMD(today, delta);
    const dayOfWeek = new Date(`${dStr}T12:00:00Z`).getUTCDay();
   if (dayOfWeek === 0 || dayOfWeek === 6) continue;

    for (const emp of employees.slice(2, 8)) {
      const isLate =
        (emp.id === 'emp-nk104' && delta === -2) ||
        (emp.id === 'emp-nk102' && delta === -1);
      const clockInHour = isLate ? '08:28:00' : '07:54:00';
      const branch = branches.find((b) => b.id === emp.branchId) || branches[0];
      const logId = `att-${emp.id}-${dStr}`;
      await setDoc(publicDoc('attendance_logs', logId), {
        id: logId,
        employeeId: emp.id,
        branchId: branch.id,
        shiftId: emp.shiftId,
        attendanceDate: dStr,
        status: isLate ? 'TERLAMBAT' : 'HADIR',
        verificationStatus: 'AUTO_APPROVED',
        clockInAt: `${dStr}T${clockInHour}+07:00`,
        clockInLat: branch.latitude + 0.00018,
        clockInLng: branch.longitude + 0.00012,
        clockInAccuracyM: 18,
        clockInDistanceM: 24,
        clockInPhotoUrl: buildAvatarCardDataUrl(
          emp.fullName,
          `${dStr} ${clockInHour.slice(0, 5)} WIB`,
          '#0f172a'
        ),
        clockInPhotoHash: `seed-${emp.id}-${dStr}-in`,
        clockInNote: '',
        clockOutAt: `${dStr}T17:06:00+07:00`,
        clockOutLat: branch.latitude + 0.00015,
        clockOutLng: branch.longitude - 0.00011,
        clockOutAccuracyM: 21,
        clockOutDistanceM: 21,
        clockOutPhotoUrl: buildAvatarCardDataUrl(emp.fullName, `PULANG ${dStr}`, '#1e3a5f'),
        clockOutPhotoHash: `seed-${emp.id}-${dStr}-out`,
        lateMinutes: isLate ? 28 : 0,
        earlyLeaveMinutes: 0,
        workMinutes: isLate ? 458 : 492,
        riskFlags: [],
        deviceInfo: { userAgent: 'Mobile Safari / Chrome', deviceId: emp.deviceBindingId },
        clientTimeDriftSec: 4,
        verifiedBy: null,
        verifiedAt: null,
        rejectReason: '',
        isManualEntry: false,
        idempotencyKey: `idem-${logId}`,
        createdAt: `${dStr}T${clockInHour}+07:00`,
      });
    }
  }

  const todayLogs = [
    {
      id: `att-emp-nk002-${today}`,
      employeeId: 'emp-nk002',
      branchId: 'branch-jkt',
      shiftId: 'shift-reg',
      attendanceDate: today,
      status: 'HADIR',
      verificationStatus: 'AUTO_APPROVED',
      clockInAt: `${today}T07:49:00+07:00`,
      clockInLat: -6.20885,
      clockInLng: 106.84571,
      clockInAccuracyM: 14,
      clockInDistanceM: 16,
      clockInPhotoUrl: buildAvatarCardDataUrl('Ratna Permata', `MASUK ${today} 07:49 WIB`, '#065f46'),
      clockInPhotoHash: `seed-nk002-${today}-in`,
      clockInNote: '',
      clockOutAt: null,
      lateMinutes: 0,
      earlyLeaveMinutes: 0,
      workMinutes: 0,
      riskFlags: [],
      deviceInfo: { userAgent: 'Chrome Mobile Android', deviceId: 'DEV-NK002-WEB' },
      clientTimeDriftSec: 2,
      isManualEntry: false,
      idempotencyKey: `idem-nk002-${today}`,
      createdAt: `${today}T07:49:00+07:00`,
    },
    {
      id: `att-emp-nk105-${today}`,
      employeeId: 'emp-nk105',
      branchId: 'branch-smg',
      shiftId: 'shift-reg',
      attendanceDate: today,
      status: 'TERLAMBAT',
      verificationStatus: 'AUTO_APPROVED',
      clockInAt: `${today}T08:23:00+07:00`,
      clockInLat: -6.99335,
      clockInLng: 110.42048,
      clockInAccuracyM: 19,
      clockInDistanceM: 26,
      clockInPhotoUrl: buildAvatarCardDataUrl('Nadia Kusuma', `MASUK ${today} 08:23 WIB`, '#92400e'),
      clockInPhotoHash: `seed-nk105-${today}-in`,
      clockInNote: 'Hujan deras di Jl. Pemuda',
      clockOutAt: null,
      lateMinutes: 23,
      earlyLeaveMinutes: 0,
      workMinutes: 0,
      riskFlags: [],
      deviceInfo: { userAgent: 'Safari iOS', deviceId: 'DEV-NK105-WEB' },
      clientTimeDriftSec: 6,
      isManualEntry: false,
      idempotencyKey: `idem-nk105-${today}`,
      createdAt: `${today}T08:23:00+07:00`,
    },
    {
      id: `att-emp-nk102-${today}`,
      employeeId: 'emp-nk102',
      branchId: 'branch-smg',
      shiftId: 'shift-pagi',
      attendanceDate: today,
      status: 'TERLAMBAT',
      verificationStatus: 'PENDING_VERIFICATION',
      clockInAt: `${today}T07:18:00+07:00`,
      clockInLat: -6.9896,
      clockInLng: 110.4241,
      clockInAccuracyM: 24,
      clockInDistanceM: 580,
      clockInPhotoUrl: buildAvatarCardDataUrl('Budi Santoso', 'KUNJUNGAN KLIEN SIMPANG LIMA', '#1e40af'),
      clockInPhotoHash: `seed-nk102-${today}-in`,
      clockInNote: 'Kunjungan klien PT Maju Sejahtera di area Simpang Lima sebelum kembali ke cabang.',
      clockOutAt: null,
      lateMinutes: 18,
      earlyLeaveMinutes: 0,
      workMinutes: 0,
      riskFlags: ['OUT_OF_RADIUS'],
      deviceInfo: { userAgent: 'Chrome Android 132', deviceId: 'DEV-NK102-MOB' },
      clientTimeDriftSec: 5,
      isManualEntry: false,
      idempotencyKey: `idem-nk102-${today}`,
      createdAt: `${today}T07:18:00+07:00`,
    },
    {
      id: `att-emp-nk104-${today}`,
      employeeId: 'emp-nk104',
      branchId: 'branch-jkt',
      shiftId: 'shift-reg',
      attendanceDate: today,
      status: 'HADIR',
      verificationStatus: 'PENDING_VERIFICATION',
      clockInAt: `${today}T07:58:00+07:00`,
      clockInLat: -6.2111,
      clockInLng: 106.8479,
      clockInAccuracyM: 92,
      clockInDistanceM: 364,
      clockInPhotoUrl: buildAvatarCardDataUrl('Rizky Pratama', 'LUAR RADIUS + AKURASI RENDAH', '#9f1239'),
      clockInPhotoHash: `seed-nk104-${today}-in`,
      clockInNote: 'Sinyal GPS kurang stabil di lobby gedung parkir selatan.',
      clockOutAt: null,
      lateMinutes: 0,
      earlyLeaveMinutes: 0,
      workMinutes: 0,
      riskFlags: ['OUT_OF_RADIUS', 'TIME_DRIFT_FLAG', 'LOW_GPS_ACCURACY'],
      deviceInfo: { userAgent: 'Chrome Android 131', deviceId: 'DEV-NK104-BARU' },
      clientTimeDriftSec: 214,
      isManualEntry: false,
      idempotencyKey: `idem-nk104-${today}`,
      createdAt: `${today}T07:58:00+07:00`,
    },
  ];
  for (const log of todayLogs) {
    await setDoc(publicDoc('attendance_logs', log.id), log);
  }

  const requests = [
    {
      id: 'req-leave-1',
      employeeId: 'emp-nk103',
      type: 'LEAVE',
      leaveTypeCode: 'ANNUAL',
      leaveTypeName: 'Cuti Tahunan',
      startDate: shiftDateYMD(today, 4),
      endDate: shiftDateYMD(today, 5),
      totalDays: 2,
      reason: 'Acara pernikahan keluarga di Bandung.',
      status: 'PENDING_MANAGER',
      managerApprovedBy: null,
      hrApprovedBy: null,
      reviewNote: '',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'req-sick-1',
      employeeId: 'emp-nk101',
      type: 'LEAVE',
      leaveTypeCode: 'SICK',
      leaveTypeName: 'Sakit',
      startDate: shiftDateYMD(today, -3),
      endDate: shiftDateYMD(today, -3),
      totalDays: 1,
      reason: 'Demam tinggi & istirahat sesuai saran dokter klinik.',
      attachmentNote: 'surat_dokter_siti.pdf (terlampir di arsip HR)',
      status: 'PENDING_HR',
      managerApprovedBy: 'emp-nk003',
      hrApprovedBy: null,
      reviewNote: '',
      createdAt: new Date(Date.now() - 43200000).toISOString(),
    },
    {
      id: 'req-corr-1',
      employeeId: 'emp-nk104',
      type: 'CORRECTION',
      targetDate: shiftDateYMD(today, -1),
      requestedClockIn: '07:56',
      requestedClockOut: '17:10',
      reason: 'Lupa menekan tombol absen pulang karena langsung mendampingi deploy rilis malam.',
      status: 'PENDING_HR',
      managerApprovedBy: 'emp-nk003',
      hrApprovedBy: null,
      reviewNote: '',
      createdAt: new Date(Date.now() - 21600000).toISOString(),
    },
    {
      id: 'req-ot-1',
      employeeId: 'emp-nk101',
      type: 'OVERTIME',
      overtimeDate: shiftDateYMD(today, -1),
      category: 'WORKDAY',
      startTime: '18:00',
      endTime: '20:30',
      durationMinutes: 150,
      reason: 'Finalisasi migrasi API pembayaran dan pengujian regresi sebelum rilis.',
      status: 'PENDING_MANAGER',
      managerApprovedBy: null,
      hrApprovedBy: null,
      reviewNote: '',
      createdAt: new Date(Date.now() - 10800000).toISOString(),
    },
  ];
  for (const r of requests) {
    await setDoc(publicDoc('requests', r.id), r);
  }

  const holidays = [
    { id: 'hol-1', holidayDate: '2026-01-01', name: 'Tahun Baru Masehi', isCollectiveLeave: false },
    { id: 'hol-2', holidayDate: '2026-03-20', name: 'Hari Raya Nyepi', isCollectiveLeave: false },
    { id: 'hol-3', holidayDate: '2026-03-21', name: 'Hari Raya Idul Fitri 1447 H', isCollectiveLeave: false },
    { id: 'hol-4', holidayDate: '2026-05-01', name: 'Hari Buruh Internasional', isCollectiveLeave: false },
    { id: 'hol-5', holidayDate: '2026-08-17', name: 'Hari Kemerdekaan RI ke-81', isCollectiveLeave: false },
    { id: 'hol-6', holidayDate: '2026-12-25', name: 'Hari Raya Natal', isCollectiveLeave: false },
  ];
  for (const h of holidays) {
    await setDoc(publicDoc('holidays', h.id), h);
  }

  const announcements = [
    {
      id: 'ann-1',
      title: 'Kebijakan Cutoff Payroll Periode Desember 2026',
      content: 'Rekap kehadiran periode berjalan ditutup pada tanggal 25 pukul 17:00 WIB. Seluruh pengajuan koreksi absensi dan lembur wajib diselesaikan paling lambat H-2 sebelum cutoff.',
      category: 'Payroll',
      publishDate: today,
      createdBy: 'Ratna Permata',
    },
    {
      id: 'ann-2',
      title: 'Pembaruan Radius Presensi Cabang Semarang & Jakarta',
      content: 'Pastikan layanan lokasi akurasi tinggi (GPS) aktif dan Anda berada di area terbuka bila indikator akurasi melebihi 100 meter. Presensi di luar radius akan otomatis ditinjau HR.',
      category: 'Operasional',
      publishDate: shiftDateYMD(today, -2),
      createdBy: 'Hendra Wijaya',
    },
    {
      id: 'ann-3',
      title: 'Jadwal Cuti Bersama Akhir Tahun 2026',
      content: 'Karyawan yang membutuhkan piket dukungan sistem saat libur akhir tahun akan mendapat kompensasi lembur hari libur sesuai ketentuan perusahaan.',
      category: 'HRD',
      publishDate: shiftDateYMD(today, -5),
      createdBy: 'Ratna Permata',
    },
  ];
  for (const a of announcements) {
    await setDoc(publicDoc('announcements', a.id), a);
  }

  await setDoc(publicDoc('audit_logs', 'audit-init-1'), {
    id: 'audit-init-1',
    actorName: 'Sistem Inisialisasi',
    actorRole: 'SUPER_ADMIN',
    action: 'SEED_DATABASE',
    entityType: 'SYSTEM',
    entityId: 'global',
    reason: 'Inisialisasi master cabang, shift, karyawan, hari libur, dan log pengujian awal.',
    beforeJson: null,
    afterJson: { branches: 2, employees: 8, shifts: 3 },
    createdAt: new Date().toISOString(),
  });
}

// ============================================================================
// 4. KOMPONEN UI UMUM
// ============================================================================
function StatusBadge({ status, label }) {
  const styles = {
    HADIR: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    AUTO_APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    IN_RADIUS: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    TERLAMBAT: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_VERIFICATION: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_MANAGER: 'bg-amber-50 text-amber-800 border-amber-200',
    PENDING_HR: 'bg-sky-50 text-sky-800 border-sky-200',
    DITOLAK: 'bg-rose-50 text-rose-800 border-rose-200',
    REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
    OUT_OF_RADIUS: 'bg-rose-50 text-rose-800 border-rose-200',
    ALPHA: 'bg-rose-50 text-rose-800 border-rose-200',
    CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
    DEFAULT: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  const labelMap = {
    AUTO_APPROVED: 'Terverifikasi Otomatis',
    PENDING_VERIFICATION: 'Menunggu Verifikasi HR',
    PENDING_MANAGER: 'Menunggu Atasan',
    PENDING_HR: 'Menunggu HR',
    APPROVED: 'Disetujui',
    REJECTED: 'Ditolak',
    DITOLAK: 'Ditolak',
    CANCELLED: 'Dibatalkan',
    IN_RADIUS: 'Dalam Radius',
    OUT_OF_RADIUS: 'Luar Radius',
    HADIR: 'Hadir',
    TERLAMBAT: 'Terlambat',
    ALPHA: 'Alpha',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${
        styles[status] || styles.DEFAULT
      }`}
    >
      {label || labelMap[status] || status}
    </span>
  );
}

function AvatarBadge({ name, size = 'md', dark = false }) {
  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
  };
  return (
    <div
      className={`${sizes[size] || sizes.md} rounded-full flex items-center justify-center font-semibold shrink-0 select-none ${
        dark
          ? 'bg-slate-900 text-white'
          : 'bg-slate-100 text-slate-700 border border-slate-200'
      }`}
    >
      {getInitials(name)}
    </div>
  );
}

function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center bg-white border border-dashed border-slate-300 rounded-xl">
      <div className="w-11 h-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 mb-3">
        <Icon className="w-5 h-5" />
      </div>
      <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
      <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

function ToastContainer({ toasts, onDismiss }) {
  return (
    <div className="fixed top-4 right-4 z-[90] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none">
      {toasts.map((t) => {
        const tone =
          t.type === 'success'
            ? 'bg-white border-emerald-300 text-emerald-900'
            : t.type === 'error'
              ? 'bg-white border-rose-300 text-rose-900'
              : t.type === 'warning'
                ? 'bg-white border-amber-300 text-amber-900'
                : 'bg-white border-slate-300 text-slate-900';
        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error'
              ? XCircle
              : t.type === 'warning'
                ? AlertTriangle
                : Info;
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-xl border shadow-lg ${tone}`}
          >
            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              {t.title && <p className="text-xs font-semibold">{t.title}</p>}
              <p className="text-xs leading-relaxed opacity-90">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-slate-400 hover:text-slate-700 p-0.5"
              aria-label="Tutup notifikasi"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  danger = false,
  requireReason = false,
  reasonLabel = 'Alasan / Catatan (wajib)',
  onConfirm,
  onClose,
}) {
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (open) {
      setReason('');
      setErr('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = () => {
    if (requireReason && reason.trim().length < 5) {
      setErr('Mohon isi alasan minimal 5 karakter untuk keperluan audit log.');
      return;
    }
    onConfirm(reason.trim());
  };

  return (
    <div className="fixed inset-0 z-[80] bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">{description}</p>
        {requireReason && (
          <div className="mt-4">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              {reasonLabel}
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setErr('');
              }}
              placeholder="Tuliskan alasan yang jelas dan faktual..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-500"
            />
            {err && <p className="text-xs text-rose-600 mt-1">{err}</p>}
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className={`px-4 py-2 text-sm font-medium rounded-lg text-white ${
              danger ? 'bg-rose-700 hover:bg-rose-800' : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Peta Geofence berbasis OpenStreetMap Web Mercator tiles + overlay SVG radius.
 */
function InteractiveGeoMap({
  centerLat,
  centerLng,
  radiusMeters = 100,
  userLat = null,
  userLng = null,
  userAccuracyM = null,
  initialZoom = 16,
  heightClass = 'h-60',
  interactivePick = false,
  onPickCoords = null,
  branchName = 'Titik Kantor',
}) {
  const [zoom, setZoom] = useState(initialZoom);
  const [tileErrors, setTileErrors] = useState({});
  const containerRef = useRef(null);

  const safeLat = Number(centerLat) || -6.208763;
  const safeLng = Number(centerLng) || 106.845599;

  const worldScale = 256 * Math.pow(2, zoom);
  const lngToX = (lng) => ((lng + 180) / 360) * worldScale;
  const latToY = (lat) => {
    const rad = (lat * Math.PI) / 180;
    return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * worldScale;
  };
  const xToLng = (x) => (x / worldScale) * 360 - 180;
  const yToLat = (y) =>
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / worldScale))) * 180) / Math.PI;

  const focusLat = userLat !== null ? (safeLat + userLat) / 2 : safeLat;
  const focusLng = userLng !== null ? (safeLng + userLng) / 2 : safeLng;

  const focusX = lngToX(focusLng);
  const focusY = latToY(focusLat);

  const viewW = 640;
  const viewH = 360;
  const originX = focusX - viewW / 2;
  const originY = focusY - viewH / 2;

  const tileStartX = Math.floor(originX / 256);
  const tileEndX = Math.floor((originX + viewW) / 256);
  const tileStartY = Math.floor(originY / 256);
  const tileEndY = Math.floor((originY + viewH) / 256);
  const maxTileIdx = Math.pow(2, zoom) - 1;

  const tiles = [];
  for (let tx = tileStartX; tx <= tileEndX; tx += 1) {
    for (let ty = tileStartY; ty <= tileEndY; ty += 1) {
      if (ty < 0 || ty > maxTileIdx) continue;
      const wrappedX = ((tx % (maxTileIdx + 1)) + (maxTileIdx + 1)) % (maxTileIdx + 1);
      tiles.push({
        key: `${zoom}-${wrappedX}-${ty}-${tx}`,
        url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${ty}.png`,
        left: tx * 256 - originX,
        top: ty * 256 - originY,
      });
    }
  }

  const metersPerPixel =
    (156543.03392 * Math.cos((safeLat * Math.PI) / 180)) / Math.pow(2, zoom);
  const branchPxX = lngToX(safeLng) - originX;
  const branchPxY = latToY(safeLat) - originY;
  const radiusPx = Math.max(8, radiusMeters / metersPerPixel);

  const hasUser = userLat !== null && userLng !== null;
  const userPxX = hasUser ? lngToX(userLng) - originX : null;
  const userPxY = hasUser ? latToY(userLat) - originY : null;
  const accPx =
    hasUser && userAccuracyM ? Math.max(6, Math.min(200, userAccuracyM / metersPerPixel)) : 0;
  const distM = hasUser
    ? calculateHaversineMeters(userLat, userLng, safeLat, safeLng)
    : null;
  const inRadius = distM !== null && distM <= radiusMeters;

  const handleMapClick = (e) => {
    if (!interactivePick || !onPickCoords || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * viewW;
    const clickY = ((e.clientY - rect.top) / rect.height) * viewH;
    const pickedLng = xToLng(originX + clickX);
    const pickedLat = yToLat(originY + clickY);
    onPickCoords(Number(pickedLat.toFixed(6)), Number(pickedLng.toFixed(6)));
  };

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-100">
      <div
        ref={containerRef}
        onClick={handleMapClick}
        className={`relative w-full ${heightClass} overflow-hidden select-none ${
          interactivePick ? 'cursor-crosshair' : ''
        }`}
      >
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-full block bg-slate-100"
        >
          <defs>
            <pattern id="geoGrid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#e2e8f0" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width={viewW} height={viewH} fill="url(#geoGrid)" />

          {tiles.map((tile) =>
            !tileErrors[tile.key] ? (
              <image
                key={tile.key}
                href={tile.url}
                x={tile.left}
                y={tile.top}
                width={256}
                height={256}
                onError={() =>
                  setTileErrors((prev) => ({ ...prev, [tile.key]: true }))
                }
              />
            ) : null
          )}

          <circle
            cx={branchPxX}
            cy={branchPxY}
            r={radiusPx}
            fill="rgba(15, 23, 42, 0.12)"
            stroke="#0f172a"
            strokeWidth="2"
            strokeDasharray="6 4"
          />

          {hasUser && (
            <line
              x1={branchPxX}
              y1={branchPxY}
              x2={userPxX}
              y2={userPxY}
              stroke={inRadius ? '#047857' : '#be123c'}
              strokeWidth="2.5"
              strokeDasharray="4 3"
            />
          )}

          {hasUser && accPx > 0 && (
            <circle
              cx={userPxX}
              cy={userPxY}
              r={accPx}
              fill={inRadius ? 'rgba(16, 185, 129, 0.16)' : 'rgba(225, 29, 72, 0.14)'}
              stroke={inRadius ? '#059669' : '#e11d48'}
              strokeWidth="1"
            />
          )}

          <g transform={`translate(${branchPxX}, ${branchPxY})`}>
            <circle r="8" fill="#0f172a" stroke="#ffffff" strokeWidth="2.5" />
            <circle r="2.5" fill="#ffffff" />
          </g>

          {hasUser && (
            <g transform={`translate(${userPxX}, ${userPxY})`}>
              <circle
                r="7.5"
                fill={inRadius ? '#059669' : '#e11d48'}
                stroke="#ffffff"
                strokeWidth="2.5"
              />
            </g>
          )}
        </svg>

        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom((z) => Math.min(18, z + 1));
            }}
            className="w-7 h-7 bg-white border border-slate-300 rounded-md flex items-center justify-center text-slate-700 hover:bg-slate-50 shadow-sm"
            aria-label="Perbesar peta"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom((z) => Math.max(12, z - 1));
            }}
            className="w-7 h-7 bg-white border border-slate-300 rounded-md flex items-center justify-center text-slate-700 hover:bg-slate-50 shadow-sm"
            aria-label="Perkecil peta"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="absolute bottom-2 left-2 right-2 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="bg-white/95 border border-slate-200 rounded-md px-2 py-1 text-[11px] text-slate-700 flex items-center gap-3 shadow-sm tabular-nums">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-900 inline-block" />
              {branchName} ({radiusMeters} m)
            </span>
            {hasUser && (
              <span className="inline-flex items-center gap-1">
                <span
                  className={`w-2.5 h-2.5 rounded-full inline-block ${
                    inRadius ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                />
                Jarak {formatDistance(distM)}
              </span>
            )}
          </div>
          <a
            href={`https://www.google.com/maps?q=${hasUser ? `${userLat},${userLng}` : `${safeLat},${safeLng}`}`}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto bg-white/95 border border-slate-200 rounded-md px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1 shadow-sm"
          >
            Google Maps <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
      {interactivePick && (
        <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600">
          Klik pada area peta untuk memindahkan titik koordinat pusat kantor cabang.
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 5. KOMPONEN UTAMA APLIKASI (App)
// ============================================================================
export default function App() {
  const [fbUser, setFbUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState('');

  const [settings, setSettings] = useState({
    companyName: 'PT Nusantara Kerja Digital',
    cutoffStartDay: 26,
    cutoffEndDay: 25,
    approvalStages: 2,
    maxCorrectionDays: 3,
    defaultAnnualLeaveQuota: 12,
    requireSelfiePhoto: true,
    allowOutOfRadiusSubmission: true,
    retentionDays: 365,
  });
  const [branches, setBranches] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [requests, setRequests] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [sessionEmpId, setSessionEmpId] = useState(null);
  const [portalMode, setPortalMode] = useState('EMPLOYEE');
  const [activeTab, setActiveTab] = useState('emp_home');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sessionDeviceId] = useState(() => `DEV-${makeUuid().slice(0, 8).toUpperCase()}`);
  const [nowTick, setNowTick] = useState(() => new Date());

  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState({ open: false });
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);

  const seedStartedRef = useRef(false);

  const notify = useCallback((message, type = 'info', title = '') => {
    const id = makeUuid();
    setToasts((prev) => [...prev.slice(-3), { id, message, type, title }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Autentikasi Firebase terlebih dahulu sebelum membaca koleksi Firestore
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      setDataLoading(false);
      return;
    }

    let active = true;
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        if (active) {
          setDataError(
            `Gagal menghubungkan sesi keamanan Firebase: ${err?.message || 'periksa konfigurasi Auth'}`
          );
          setDataLoading(false);
        }
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      if (active) {
        setFbUser(u);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Seed data awal & subscribe real-time setelah sesi Firebase aktif
  useEffect(() => {
    if (!fbUser || !db) return;

    let mounted = true;
    const startSeed = async () => {
      if (seedStartedRef.current) return;
      seedStartedRef.current = true;
      try {
        await seedInitialDataIfEmpty();
      } catch (err) {
        if (mounted) {
          setDataError(`Gagal menyiapkan data awal database: ${err?.message || 'izin ditolak'}`);
        }
      }
    };
    startSeed();

    const handleErr = (label) => (err) => {
      if (mounted) {
        setDataError(`Gagal membaca ${label}: ${err?.message || 'periksa aturan Firestore'}`);
        setDataLoading(false);
      }
    };

    const unsubs = [
      onSnapshot(
        publicDoc('settings', 'global'),
        (snap) => {
          if (snap.exists()) setSettings((prev) => ({ ...prev, ...snap.data() }));
        },
        handleErr('pengaturan')
      ),
      onSnapshot(
        publicCol('branches'),
        (snap) => setBranches(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        handleErr('cabang')
      ),
      onSnapshot(
        publicCol('shifts'),
        (snap) => setShifts(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        handleErr('shift')
      ),
      onSnapshot(
        publicCol('employees'),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(a.nip).localeCompare(String(b.nip)));
          setEmployees(list);
          setDataLoading(false);
        },
        handleErr('data karyawan')
      ),
      onSnapshot(
        publicCol('attendance_logs'),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) =>
              String(b.clockInAt || b.attendanceDate).localeCompare(
                String(a.clockInAt || a.attendanceDate)
              )
            );
          setAttendanceLogs(list);
        },
        handleErr('log absensi')
      ),
      onSnapshot(
        publicCol('requests'),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
          setRequests(list);
        },
        handleErr('pengajuan')
      ),
      onSnapshot(
        publicCol('holidays'),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(a.holidayDate).localeCompare(String(b.holidayDate)));
          setHolidays(list);
        },
        handleErr('hari libur')
      ),
      onSnapshot(
        publicCol('announcements'),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.publishDate).localeCompare(String(a.publishDate)));
          setAnnouncements(list);
        },
        handleErr('pengumuman')
      ),
      onSnapshot(
        publicCol('notifications'),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
          setNotifications(list);
        },
        handleErr('notifikasi')
      ),
      onSnapshot(
        publicCol('audit_logs'),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
          setAuditLogs(list);
        },
        handleErr('audit log')
      ),
    ];

    return () => {
      mounted = false;
      unsubs.forEach((u) => u());
    };
  }, [fbUser]);

  const currentUser = useMemo(
    () => employees.find((e) => e.id === sessionEmpId) || null,
    [employees, sessionEmpId]
  );

  const branchMap = useMemo(
    () => Object.fromEntries(branches.map((b) => [b.id, b])),
    [branches]
  );
  const shiftMap = useMemo(
    () => Object.fromEntries(shifts.map((s) => [s.id, s])),
    [shifts]
  );
  const empMap = useMemo(
    () => Object.fromEntries(employees.map((e) => [e.id, e])),
    [employees]
  );

  const currentBranch = currentUser ? branchMap[currentUser.branchId] || branches[0] : null;
  const currentShift = currentUser ? shiftMap[currentUser.shiftId] || shifts[0] : null;
  const currentTz = currentBranch?.timezone || 'Asia/Jakarta';
  const todayStr = formatDateYMD(nowTick, currentTz);

  const isPrivileged =
    currentUser && ['SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'].includes(currentUser.role);
  const isHrOrSuper =
    currentUser && ['SUPER_ADMIN', 'HR_ADMIN'].includes(currentUser.role);

  const writeAudit = useCallback(
    async ({ action, entityType, entityId, reason, beforeJson = null, afterJson = null }) => {
      if (!db) return;
      const id = `audit-${makeUuid().slice(0, 12)}`;
      await setDoc(publicDoc('audit_logs', id), {
        id,
        actorId: currentUser?.id || 'system',
        actorName: currentUser?.fullName || 'Sistem',
        actorRole: currentUser?.role || 'SYSTEM',
        action,
        entityType,
        entityId,
        reason: reason || '-',
        beforeJson,
        afterJson,
        createdAt: new Date().toISOString(),
      });
    },
    [currentUser]
  );

  const pushNotification = useCallback(
    async ({ targetEmpId, title, body, category = 'INFO' }) => {
      if (!db || !targetEmpId) return;
      const id = `notif-${makeUuid().slice(0, 12)}`;
      await setDoc(publicDoc('notifications', id), {
        id,
        targetEmpId,
        title,
        body,
        category,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    },
    []
  );

  const myNotifications = useMemo(
    () => notifications.filter((n) => n.targetEmpId === currentUser?.id),
    [notifications, currentUser]
  );
  const unreadNotifCount = myNotifications.filter((n) => !n.isRead).length;

  const pendingVerifyCount = useMemo(
    () => attendanceLogs.filter((l) => l.verificationStatus === 'PENDING_VERIFICATION').length,
    [attendanceLogs]
  );

  const scopedPendingApprovalsCount = useMemo(() => {
    if (!currentUser) return 0;
    return requests.filter((r) => {
      if (isHrOrSuper) {
        return r.status === 'PENDING_HR' || r.status === 'PENDING_MANAGER';
      }
      if (currentUser.role === 'MANAGER') {
        const owner = empMap[r.employeeId];
        return r.status === 'PENDING_MANAGER' && owner?.managerId === currentUser.id;
      }
      return false;
    }).length;
  }, [requests, currentUser, isHrOrSuper, empMap]);

  const handleLogin = async (identifier, password) => {
    const cleanId = identifier.trim().toLowerCase();
    const matched = employees.find(
      (e) =>
        e.email.toLowerCase() === cleanId || e.nip.toLowerCase() === cleanId
    );
    if (!matched) {
      return { ok: false, message: 'Email atau NIP tidak ditemukan di sistem.' };
    }
    if (!matched.isActive) {
      return {
        ok: false,
        message: 'Akun Anda sudah dinonaktifkan. Hubungi HR Admin untuk bantuan.',
      };
    }
    const candidateHash = await hashPassword(password, matched.passwordSalt || 'nk-seed-2026');
    if (candidateHash !== matched.passwordHash) {
      return { ok: false, message: 'Kata sandi yang Anda masukkan salah.' };
    }
    setSessionEmpId(matched.id);
    if (['SUPER_ADMIN', 'HR_ADMIN', 'MANAGER'].includes(matched.role)) {
      setPortalMode('ADMIN');
      setActiveTab('admin_dashboard');
    } else {
      setPortalMode('EMPLOYEE');
      setActiveTab('emp_home');
    }
    notify(`Selamat bekerja, ${matched.fullName.split(' ')[0]}.`, 'success', 'Masuk Berhasil');
    if (!matched.privacyConsentAt) {
      setPrivacyModalOpen(true);
    }
    return { ok: true };
  };

  const handleLogout = () => {
    setSessionEmpId(null);
    setPortalMode('EMPLOYEE');
    setActiveTab('emp_home');
    setMobileSidebarOpen(false);
    setNotifDrawerOpen(false);
    notify('Anda telah keluar dari sesi aplikasi.', 'info');
  };

  const handleAcceptPrivacy = async () => {
    if (!currentUser) return;
    try {
      await updateDoc(publicDoc('employees', currentUser.id), {
        privacyConsentAt: new Date().toISOString(),
      });
      setPrivacyModalOpen(false);
      notify('Persetujuan privasi foto dan geolokasi telah dicatat.', 'success');
    } catch (err) {
      notify(`Gagal menyimpan persetujuan: ${err.message}`, 'error');
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-xl w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center mb-4">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">
            Konfigurasi Database Firebase Diperlukan
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Aplikasi sudah siap dijalankan secara fullstack. Silakan masukkan kredensial
            Firebase project Anda pada{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">index.html</code>{' '}
            (<code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">window.__FIREBASE_CONFIG</code>)
            atau di bagian{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">FALLBACK_FIREBASE_CONFIG</code>{' '}
            dalam file{' '}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">src/App.jsx</code>.
          </p>
          <p className="text-xs text-slate-500 mt-3 leading-relaxed">
            Ikuti panduan lengkap langkah demi langkah di dokumen{' '}
            <strong>Panduan VS Code, GitHub & Hosting</strong> untuk mengaktifkan Authentication,
            Firestore Database, GitHub, dan hosting HTTPS.
          </p>
        </div>
      </div>
    );
  }

  if (!authReady || (fbUser && dataLoading && !dataError)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-10 h-10 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-800">
            Menghubungkan ke server absensi...
          </p>
          <p className="text-xs text-slate-500">Menyiapkan data real-time perusahaan</p>
        </div>
      </div>
    );
  }

  if (dataError && employees.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-rose-200 rounded-xl p-6 text-center shadow-sm">
          <XCircle className="w-8 h-8 text-rose-600 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-slate-900">Koneksi Database Bermasalah</h2>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">{dataError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            Muat Ulang Halaman
          </button>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <LoginScreen
          companyName={settings.companyName}
          employees={employees}
          onLogin={handleLogin}
        />
      </>
    );
  }

  const employeeNav = [
    { id: 'emp_home', label: 'Beranda', icon: Home },
    { id: 'emp_clock', label: 'Absen', icon: Camera },
    { id: 'emp_history', label: 'Riwayat', icon: CalendarDays },
    { id: 'emp_requests', label: 'Pengajuan', icon: FileText },
    { id: 'emp_more', label: 'Menu', icon: Menu },
  ];

  const adminNav = [
    { id: 'admin_dashboard', label: 'Dashboard HR', icon: BarChart3 },
    {
      id: 'admin_verify',
      label: 'Verifikasi Absen',
      icon: ShieldCheck,
      badge: pendingVerifyCount,
      hrOnly: false,
    },
    {
      id: 'admin_approvals',
      label: 'Approval Center',
      icon: CheckSquare,
      badge: scopedPendingApprovalsCount,
    },
    { id: 'admin_matrix', label: 'Rekap Matriks', icon: ClipboardList },
    { id: 'admin_employees', label: 'Data Karyawan', icon: Users, hrOnly: true },
    { id: 'admin_branches', label: 'Cabang & Radius', icon: Building2, hrOnly: true },
    { id: 'admin_settings', label: 'Kebijakan & Libur', icon: Settings, hrOnly: true },
    { id: 'admin_reports', label: 'Laporan Payroll', icon: Download },
    { id: 'admin_audit', label: 'Audit Log', icon: History, hrOnly: true },
  ].filter((item) => !item.hrOnly || isHrOrSuper);

  const switchPortal = (target) => {
    setPortalMode(target);
    setActiveTab(target === 'ADMIN' ? 'admin_dashboard' : 'emp_home');
    setMobileSidebarOpen(false);
  };

  const renderMainContent = () => {
    const sharedCtx = {
      currentUser,
      currentBranch,
      currentShift,
      currentTz,
      todayStr,
      nowTick,
      settings,
      branches,
      shifts,
      employees,
      attendanceLogs,
      requests,
      holidays,
      announcements,
      auditLogs,
      branchMap,
      shiftMap,
      empMap,
      isHrOrSuper,
      sessionDeviceId,
      notify,
      writeAudit,
      pushNotification,
      setConfirmState,
      setActiveTab,
      openPrivacyModal: () => setPrivacyModalOpen(true),
      onLogout: handleLogout,
    };

    switch (activeTab) {
      case 'emp_home':
        return <EmployeeHomeView {...sharedCtx} />;
      case 'emp_clock':
        return <EmployeeClockView {...sharedCtx} />;
      case 'emp_history':
        return <EmployeeHistoryView {...sharedCtx} />;
      case 'emp_requests':
        return <EmployeeRequestsView {...sharedCtx} />;
      case 'emp_more':
        return <EmployeeMoreView {...sharedCtx} />;
      case 'admin_dashboard':
        return <AdminDashboardView {...sharedCtx} />;
      case 'admin_verify':
        return <AdminVerifyView {...sharedCtx} />;
      case 'admin_approvals':
        return <AdminApprovalsView {...sharedCtx} />;
      case 'admin_matrix':
        return <AdminMatrixView {...sharedCtx} />;
      case 'admin_employees':
        return <AdminEmployeesView {...sharedCtx} />;
      case 'admin_branches':
        return <AdminBranchesView {...sharedCtx} />;
      case 'admin_settings':
        return <AdminSettingsView {...sharedCtx} />;
      case 'admin_reports':
        return <AdminReportsView {...sharedCtx} />;
      case 'admin_audit':
        return <AdminAuditView {...sharedCtx} />;
      default:
        return <EmployeeHomeView {...sharedCtx} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <ConfirmModal
        {...confirmState}
        onClose={() => setConfirmState({ open: false })}
      />

      {privacyModalOpen && (
        <div className="fixed inset-0 z-[85] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-5">
            <div className="flex items-center gap-2.5 text-slate-900 mb-2">
              <Shield className="w-5 h-5" />
              <h3 className="text-base font-semibold">Persetujuan Privasi Presensi</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Sesuai prinsip perlindungan data pribadi (UU PDP No. 27/2022),{' '}
              <strong>{settings.companyName}</strong> hanya mengambil foto selfie langsung
              dan titik koordinat GPS pada saat Anda menekan <strong>Absen Masuk</strong>{' '}
              atau <strong>Absen Pulang</strong>. Sistem tidak melacak lokasi di latar belakang
              dan hanya digunakan untuk verifikasi kehadiran serta perhitungan payroll.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPrivacyModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Nanti Saja
              </button>
              <button
                type="button"
                onClick={handleAcceptPrivacy}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
              >
                Saya Memahami & Setuju
              </button>
            </div>
          </div>
        </div>
      )}

      {notifDrawerOpen && (
        <div className="fixed inset-0 z-[75] bg-slate-900/35 flex justify-end">
          <div className="w-full max-w-sm bg-white h-full border-l border-slate-200 shadow-xl flex flex-col">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Notifikasi</h3>
                <p className="text-xs text-slate-500">{unreadNotifCount} belum dibaca</p>
              </div>
              <div className="flex items-center gap-2">
                {unreadNotifCount > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      const unread = myNotifications.filter((n) => !n.isRead);
                      await Promise.all(
                        unread.map((n) =>
                          updateDoc(publicDoc('notifications', n.id), { isRead: true })
                        )
                      );
                    }}
                    className="text-xs text-slate-600 hover:text-slate-900 underline"
                  >
                    Tandai semua
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifDrawerOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {myNotifications.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-10">
                  Belum ada notifikasi baru.
                </p>
              ) : (
                myNotifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={async () => {
                      if (!n.isRead) {
                        await updateDoc(publicDoc('notifications', n.id), { isRead: true });
                      }
                    }}
                    className={`w-full text-left p-3 rounded-lg border transition-colors ${
                      n.isRead
                        ? 'bg-white border-slate-200'
                        : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.body}</p>
                    <p className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                      {formatDateTimeIndo(n.createdAt)}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {portalMode === 'ADMIN' && (
          <>
            <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
              <div className="px-5 py-4 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-xs">
                    NK
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {settings.companyName}
                    </p>
                    <p className="text-[11px] text-slate-500">Panel Admin & HR</p>
                  </div>
                </div>
              </div>

              <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                {adminNav.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge > 0 && (
                        <span
                          className={`px-1.5 py-0.5 text-[11px] rounded-full font-semibold tabular-nums ${
                            active
                              ? 'bg-white text-slate-900'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="p-3 border-t border-slate-200 space-y-2">
                <button
                  type="button"
                  onClick={() => switchPortal('EMPLOYEE')}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Buka Portal Absen Saya
                </button>
                <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <AvatarBadge name={currentUser.fullName} size="sm" dark />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {currentUser.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {ROLE_LABELS[currentUser.role]}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                    title="Keluar"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </aside>

            {mobileSidebarOpen && (
              <div className="fixed inset-0 z-[70] lg:hidden bg-slate-900/45 flex">
                <div className="w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200">
                  <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">Menu Admin & HR</span>
                    <button
                      type="button"
                      onClick={() => setMobileSidebarOpen(false)}
                      className="p-1 text-slate-500"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                    {adminNav.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setMobileSidebarOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                            active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4" />
                            {item.label}
                          </span>
                          {item.badge > 0 && (
                            <span className="px-1.5 py-0.5 text-[11px] rounded-full bg-amber-100 text-amber-800 font-semibold tabular-nums">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>
                  <div className="p-3 border-t border-slate-200 space-y-2">
                    <button
                      type="button"
                      onClick={() => switchPortal('EMPLOYEE')}
                      className="w-full py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700"
                    >
                      Buka Portal Absen Saya
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full py-2 text-xs font-medium rounded-lg bg-rose-50 text-rose-700"
                    >
                      Keluar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {portalMode === 'ADMIN' ? (
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700"
                  aria-label="Buka menu navigasi"
                >
                  <Menu className="w-4 h-4" />
                </button>
              ) : (
                <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  NK
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {portalMode === 'ADMIN'
                    ? adminNav.find((n) => n.id === activeTab)?.label || 'Panel Admin'
                    : settings.companyName}
                </p>
                <p className="text-[11px] text-slate-500 truncate tabular-nums">
                  {formatDateIndo(todayStr, true)} · {formatTimeHMS(nowTick, currentTz)}{' '}
                  {getTzShortLabel(currentTz)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isPrivileged && portalMode === 'EMPLOYEE' && (
                <button
                  type="button"
                  onClick={() => switchPortal('ADMIN')}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200"
                >
                  Panel Admin
                </button>
              )}
              <button
                type="button"
                onClick={() => setNotifDrawerOpen(true)}
                className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                aria-label="Buka notifikasi"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
              {portalMode === 'EMPLOYEE' && (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              )}
            </div>
          </header>

          <main
            className={`flex-1 w-full ${
              portalMode === 'EMPLOYEE'
                ? 'max-w-3xl mx-auto px-4 pt-4 pb-24'
                : 'px-4 lg:px-6 py-5 max-w-[1440px] mx-auto'
            }`}
          >
            {dataError && (
              <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{dataError}</span>
              </div>
            )}
            {renderMainContent()}
          </main>

          {portalMode === 'EMPLOYEE' && (
            <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 h-16">
              <div className="max-w-3xl mx-auto h-full grid grid-cols-5">
                {employeeNav.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                        active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      <div className={`p-1 rounded-lg ${active ? 'bg-slate-900 text-white' : ''}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 6. LAYAR LOGIN
// ============================================================================
function Login3DGlobe() {
  const mountRef = useRef(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    let disposed = false;
    let frameId = null;
    let cleanupFn = null;

    const initScene = () => {
      if (disposed || !mountRef.current || !window.THREE) return;
      const THREE = window.THREE;
      const container = mountRef.current;
      const width = container.clientWidth || 380;
      const height = container.clientHeight || 260;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
      camera.position.z = 4.6;

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const group = new THREE.Group();
      scene.add(group);

      const sphereGeo = new THREE.IcosahedronGeometry(1.32, 2);
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0xd4af37,
        wireframe: true,
        transparent: true,
        opacity: 0.22,
      });
      const wireSphere = new THREE.Mesh(sphereGeo, wireMat);
      group.add(wireSphere);

      const coreGeo = new THREE.SphereGeometry(1.24, 32, 32);
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0x0b192c,
        transparent: true,
        opacity: 0.85,
      });
      const coreSphere = new THREE.Mesh(coreGeo, coreMat);
      group.add(coreSphere);

      const ringGeo1 = new THREE.TorusGeometry(1.78, 0.015, 16, 100);
      const ringMat1 = new THREE.MeshBasicMaterial({
        color: 0xd4af37,
        transparent: true,
        opacity: 0.55,
      });
      const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
      ring1.rotation.x = Math.PI / 2.4;
      ring1.rotation.y = 0.25;
      group.add(ring1);

      const ringGeo2 = new THREE.TorusGeometry(2.05, 0.01, 16, 100);
      const ringMat2 = new THREE.MeshBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.35,
      });
      const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
      ring2.rotation.x = -Math.PI / 3;
      ring2.rotation.y = 0.6;
      group.add(ring2);

      const sat1 = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xd4af37 })
      );
      ring1.add(sat1);

      const sat2 = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
      ring2.add(sat2);

      const dotPositions = [
        [1.1, 0.4, 0.65],
        [-0.9, 0.65, 0.72],
        [0.2, -0.7, 1.1],
        [-0.35, 0.2, 1.25],
        [0.75, -0.5, -0.95],
        [-0.85, -0.35, -0.88],
      ];
      const dotGeo = new THREE.SphereGeometry(0.048, 12, 12);
      dotPositions.forEach(([x, y, z], idx) => {
        const dot = new THREE.Mesh(
          dotGeo,
          new THREE.MeshBasicMaterial({
            color: idx % 2 === 0 ? 0xd4af37 : 0xf8fafc,
          })
        );
        dot.position.set(x, y, z).normalize().multiplyScalar(1.33);
        group.add(dot);
      });

      const pCount = 90;
      const pPositions = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i += 1) {
        pPositions[i * 3] = (Math.random() - 0.5) * 8;
        pPositions[i * 3 + 1] = (Math.random() - 0.5) * 5;
        pPositions[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1.5;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0x94a3b8,
        size: 0.035,
        transparent: true,
        opacity: 0.65,
      });
      scene.add(new THREE.Points(pGeo, pMat));

      let targetRotX = 0.2;
      let targetRotY = 0;
      const onPointerMove = (e) => {
        const rect = container.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
        targetRotY = nx * 1.1;
        targetRotX = 0.2 + ny * 0.55;
      };
      window.addEventListener('pointermove', onPointerMove);

      const onResize = () => {
        if (!mountRef.current || disposed) return;
        const w = mountRef.current.clientWidth || 380;
        const h = mountRef.current.clientHeight || 260;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      let t = 0;
      const animate = () => {
        if (disposed) return;
        frameId = requestAnimationFrame(animate);
        t += 0.01;
        wireSphere.rotation.y += 0.0035;
        group.rotation.y += (targetRotY + t * 0.25 - group.rotation.y) * 0.03;
        group.rotation.x += (targetRotX - group.rotation.x) * 0.04;
        ring1.rotation.z = t * 0.6;
        ring2.rotation.z = -t * 0.42;
        sat1.position.set(Math.cos(t * 1.8) * 1.78, Math.sin(t * 1.8) * 1.78, 0);
        sat2.position.set(Math.cos(-t * 1.3) * 2.05, Math.sin(-t * 1.3) * 2.05, 0);
        renderer.render(scene, camera);
      };
      animate();

      cleanupFn = () => {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        if (frameId) cancelAnimationFrame(frameId);
        renderer.dispose();
        sphereGeo.dispose();
        coreGeo.dispose();
        ringGeo1.dispose();
        ringGeo2.dispose();
        pGeo.dispose();
      };
    };

    if (window.THREE) {
      initScene();
    } else {
      const scriptId = 'three-js-cdn-script';
      let script = document.getElementById(scriptId);
      if (!script) {
        script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
        script.async = true;
        document.head.appendChild(script);
      }
      const onLoad = () => initScene();
      const onError = () => {
        if (!disposed) setFallbackMode(true);
      };
      script.addEventListener('load', onLoad);
      script.addEventListener('error', onError);
      return () => {
        disposed = true;
        script.removeEventListener('load', onLoad);
        script.removeEventListener('error', onError);
        if (cleanupFn) cleanupFn();
      };
    }

    return () => {
      disposed = true;
      if (cleanupFn) cleanupFn();
    };
  }, []);

  if (fallbackMode) {
    return (
      <div className="relative h-52 flex items-center justify-center">
        <div
          className="w-36 h-36 rounded-full border border-[#D4AF37]/40 animate-spin"
          style={{ animationDuration: '12s' }}
        />
        <div
          className="absolute w-24 h-24 rounded-full border border-[#94A3B8]/40 animate-ping"
          style={{ animationDuration: '3s' }}
        />
        <div className="absolute w-14 h-14 rounded-2xl bg-[#1E3A5F] border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] font-bold">
          GPS
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-56 sm:h-64 relative cursor-grab active:cursor-grabbing"
      aria-label="Animasi 3D Globe Geofencing"
    />
  );
}

function LoginScreen({ companyName, employees, onLogin }) {
  const [loginMode, setLoginMode] = useState('EMPLOYEE'); // 'EMPLOYEE' | 'ADMIN'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showRegisterInfo, setShowRegisterInfo] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotStatus, setForgotStatus] = useState({ type: '', message: '' });

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    const raw = forgotIdentifier.trim();
    if (!raw) {
      setForgotStatus({
        type: 'error',
        message: 'Masukkan email kantor atau NIP yang terdaftar.',
      });
      return;
    }

    setForgotBusy(true);
    setForgotStatus({ type: '', message: '' });
    try {
      const normalized = raw.toLowerCase();
      const matched = (employees || []).find(
        (emp) =>
          String(emp.email || '').toLowerCase() === normalized ||
          String(emp.nip || '').toLowerCase() === normalized
      );

      // Simpan tiket permintaan reset ke Firestore agar ditinjau Admin/HR
      // tanpa pernah menampilkan OTP atau sandi baru di layar pengguna.
      if (matched && typeof db !== 'undefined' && typeof publicDoc === 'function') {
        const reqId = `pwreset-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await setDoc(publicDoc('notifications', reqId), {
          id: reqId,
          targetEmpId: 'emp-nk002', // HR Admin
          title: 'Permintaan Reset Kata Sandi',
          body: `${matched.fullName} (${matched.nip}) meminta reset kata sandi dari halaman login. Verifikasi identitas karyawan lalu gunakan tombol Reset Sandi di menu Master Data Karyawan.`,
          category: 'SECURITY',
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }

      // Pesan generik untuk mencegah user enumeration & tidak menampilkan OTP di layar
      setForgotStatus({
        type: 'success',
        message:
          'Permintaan reset kata sandi telah diterima. Demi keamanan, kode OTP maupun tautan reset tidak ditampilkan di layar. Silakan periksa email kantor Anda atau hubungi Admin/HRD untuk verifikasi dan penerbitan sandi sementara.',
      });
      setForgotIdentifier('');
    } catch (err) {
      setForgotStatus({
        type: 'error',
        message: `Gagal mengirim permintaan reset: ${err?.message || 'coba lagi beberapa saat.'}`,
      });
    } finally {
      setForgotBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!identifier.trim() || !password) {
      setErrorMsg('Email/NIP dan kata sandi wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const normalized = identifier.trim().toLowerCase();
      const matched = (employees || []).find(
        (emp) =>
          String(emp.email || '').toLowerCase() === normalized ||
          String(emp.nip || '').toLowerCase() === normalized
      );

      // Validasi kecocokan mode login (Karyawan vs Admin) bila akun ditemukan
     if (matched) {
        // Hanya 1 akun Admin yang diizinkan masuk lewat tab Admin
        // (ganti email di bawah jika ingin memakai akun admin lain)
        const SINGLE_ADMIN_EMAIL = 'hr@nusantarakerja.co.id';
        const isAllowedAdmin =
          String(matched.email || '').toLowerCase() === SINGLE_ADMIN_EMAIL;

        if (loginMode === 'ADMIN' && !isAllowedAdmin) {
          setErrorMsg(
            'Akses ditolak. Hanya 1 akun Admin utama yang diizinkan masuk di menu ini.'
          );
          setSubmitting(false);
          return;
        }
        if (loginMode === 'EMPLOYEE' && isAllowedAdmin) {
          setErrorMsg(
            'Akun ini adalah Admin utama. Silakan pilih tab Admin untuk masuk.'
          );
          setSubmitting(false);
          return;
        }
      }

      const res = await onLogin(identifier, password);
      if (!res.ok) setErrorMsg(res.message);
    } catch (err) {
      setErrorMsg(`Terjadi kendala saat masuk: ${err?.message || 'coba lagi'}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#060E1A] flex flex-col justify-center py-8 px-4">
      <style>{`
        @keyframes nkFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes nkGlow {
          0%, 100% { opacity: 0.28; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(1.04); }
        }
        .nk-float { animation: nkFloat 5s ease-in-out infinite; }
        .nk-glow { animation: nkGlow 7s ease-in-out infinite; }
      `}</style>

      {/* Latar belakang atmosfer navy elegan */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="nk-glow absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#1E3A5F]/40 blur-3xl" />
        <div
          className="nk-glow absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#D4AF37]/15 blur-3xl"
          style={{ animationDelay: '2.5s' }}
        />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #cbd5e1 1px, transparent 1px), linear-gradient(to bottom, #cbd5e1 1px, transparent 1px)',
            backgroundSize: '42px 42px',
          }}
        />
      </div>

      <div className="relative z-10 max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.6)] bg-[#0B192C]">
        {/* Panel Kiri: Hero 3D Navy Klasik & Emas */}
        <div className="lg:col-span-6 relative p-7 sm:p-8 flex flex-col justify-between bg-[#0B192C] text-white border-b lg:border-b-0 lg:border-r border-white/10">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-xl bg-[#1E3A5F] border border-[#D4AF37]/40 flex items-center justify-center shadow-lg shrink-0"
                  aria-label="Logo Perusahaan"
                >
                  <svg
                    viewBox="0 0 32 32"
                    className="w-6 h-6"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M16 3C10.477 3 6 7.477 6 13c0 6.627 8.4 14.5 9.35 15.36a.96.96 0 0 0 1.3 0C17.6 27.5 26 19.627 26 13c0-5.523-4.477-10-10-10Z"
                      fill="#D4AF37"
                      fillOpacity="0.18"
                      stroke="#D4AF37"
                      strokeWidth="2"
                    />
                    <path
                      d="M12.2 13.2l2.6 2.6 5.2-5.4"
                      stroke="#F8FAFC"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <div>
                  <h1 className="text-base sm:text-lg font-bold tracking-tight leading-tight text-[#F8FAFC]">
                    {companyName}
                  </h1>
                  <p className="text-[11px] text-[#D4AF37] font-medium">
                    Sistem Kehadiran &amp; HR
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <Login3DGlobe />
            </div>

            <div className="text-center -mt-2 mb-4 space-y-1.5">
              <h2 className="text-sm sm:text-base font-semibold text-[#F8FAFC] tracking-tight">
                Presensi Lebih Akurat, Kerja Lebih Teratur.
              </h2>
              <p className="text-xs text-slate-300/90 max-w-sm mx-auto leading-relaxed">
                Satu platform terpadu untuk absensi real-time, pengajuan izin &amp;
                cuti, serta rekap kehadiran otomatis seluruh tim Anda.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
            {[
              { icon: Camera, title: 'Anti-Galeri', desc: 'Hash SHA-256 live' },
              { icon: MapPin, title: 'Geofencing', desc: 'Akurasi GPS meter' },
              { icon: ShieldCheck, title: 'Audit Log', desc: 'Approval 2 tahap' },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="nk-float rounded-xl bg-[#1E3A5F]/40 border border-[#D4AF37]/20 p-3"
                  style={{ animationDuration: feat.title === 'Geofencing' ? '6s' : '5s' }}
                >
                  <Icon className="w-4 h-4 text-[#D4AF37] mb-1.5" />
                  <p className="text-xs font-semibold text-[#F8FAFC]">{feat.title}</p>
                  <p className="text-[11px] text-slate-300/80">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Panel Kanan: Form Login Navy & Emas */}
        <div className="lg:col-span-6 bg-white p-7 sm:p-9 flex flex-col justify-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1E3A5F]">
              {loginMode === 'ADMIN' ? 'Akses Administrator & HR' : 'Portal Mandiri Karyawan'}
            </p>
            <h2 className="text-2xl font-bold text-[#0B192C] mt-1 tracking-tight">
              Masuk sebagai {loginMode === 'ADMIN' ? 'Admin' : 'Karyawan'}
            </h2>
            <p className="text-xs text-slate-500 mt-1.5">
              Gunakan email kantor atau Nomor Induk Pegawai (NIP) yang diberikan oleh Admin/HR.
            </p>
          </div>

          {/* Pilihan Mode Login: Karyawan / Admin */}
          <div className="mt-5 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setLoginMode('EMPLOYEE');
                setErrorMsg('');
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                loginMode === 'EMPLOYEE'
                  ? 'bg-[#1E3A5F] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Karyawan
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginMode('ADMIN');
                setErrorMsg('');
              }}
              className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                loginMode === 'ADMIN'
                  ? 'bg-[#0B192C] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Admin
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Kantor atau NIP
              </label>
              <div className="relative">
                <Users className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={
                    loginMode === 'ADMIN'
                      ? 'admin@nusantarakerja.co.id atau NK-001'
                      : 'nama@nusantarakerja.co.id atau NK-101'
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotOpen(true);
                    setForgotIdentifier(identifier);
                    setForgotStatus({ type: '', message: '' });
                  }}
                  className="text-[11px] font-semibold text-[#1E3A5F] hover:text-[#0B192C] hover:underline"
                >
                  Lupa kata sandi?
                </button>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 pl-10 pr-16 py-2.5 text-sm text-slate-900 transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-[11px] font-semibold text-slate-500 hover:text-slate-900 px-1.5 py-0.5 rounded"
                >
                  {showPassword ? 'Tutup' : 'Lihat'}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-xl bg-[#1E3A5F] hover:bg-[#0B192C] text-white text-sm font-semibold shadow-lg shadow-[#0B192C]/20 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  Masuk sebagai {loginMode === 'ADMIN' ? 'Admin' : 'Karyawan'}{' '}
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Info Pendaftaran Akun (hanya dibuat oleh Admin/HR) */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowRegisterInfo((v) => !v)}
              className="w-full py-2.5 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors flex items-center justify-between gap-2"
            >
              <span className="inline-flex items-center gap-1.5">
                <Info className="w-4 h-4 text-[#1E3A5F]" />
                Daftar Akun (Khusus diberikan Admin)
              </span>
              <ChevronRight
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  showRegisterInfo ? 'rotate-90' : ''
                }`}
              />
            </button>

            {showRegisterInfo && (
              <div className="mt-2.5 p-3.5 rounded-xl bg-[#0B192C]/[0.03] border border-[#1E3A5F]/20 text-xs text-slate-600 space-y-1.5 leading-relaxed">
                <p className="font-semibold text-[#0B192C]">
                  Pendaftaran akun mandiri dinonaktifkan.
                </p>
                <p>
                  Demi keamanan data absensi perusahaan, akun baru hanya dapat dibuat dan
                  didaftarkan oleh <strong>Admin / HR</strong> melalui menu{' '}
                  <strong>Master Data Karyawan</strong>.
                </p>
                <p className="text-slate-500">
                  Belum menerima email/NIP dan kata sandi awal? Silakan hubungi tim HRD
                  perusahaan Anda untuk mendapatkan akses resmi.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Lupa Kata Sandi — Tanpa Menampilkan OTP di Layar */}
      {forgotOpen && (
        <div className="fixed inset-0 z-[80] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0B192C]">
                  Permintaan Reset Kata Sandi
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Demi keamanan akun, kode OTP tidak ditampilkan langsung di layar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Tutup modal lupa kata sandi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleForgotSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Kantor atau NIP
                </label>
                <input
                  type="text"
                  value={forgotIdentifier}
                  onChange={(e) => setForgotIdentifier(e.target.value)}
                  placeholder="nama@nusantarakerja.co.id atau NK-101"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
                />
              </div>

              {forgotStatus.message && (
                <div
                  className={`p-3 rounded-xl border text-xs leading-relaxed flex items-start gap-2 ${
                    forgotStatus.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {forgotStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
                  )}
                  <span>{forgotStatus.message}</span>
                </div>
              )}

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
                Permintaan akan dikirimkan ke <strong>Admin / HRD</strong> untuk verifikasi
                identitas dan reset kata sandi melalui menu{' '}
                <strong>Master Data Karyawan → Reset Sandi &amp; Perangkat</strong>.
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={forgotBusy}
                  className="px-4 py-2 rounded-xl bg-[#1E3A5F] hover:bg-[#0B192C] text-white text-xs font-semibold disabled:opacity-60"
                >
                  {forgotBusy ? 'Mengirim...' : 'Kirim Permintaan Reset'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 7. PORTAL KARYAWAN: BERANDA
// ============================================================================
function EmployeeHomeView({
  currentUser,
  currentBranch,
  currentShift,
  currentTz,
  todayStr,
  nowTick,
  attendanceLogs,
  requests,
  announcements,
  setActiveTab,
}) {
  const myTodayLog = useMemo(
    () =>
      attendanceLogs.find(
        (l) => l.employeeId === currentUser.id && l.attendanceDate === todayStr
      ),
    [attendanceLogs, currentUser.id, todayStr]
  );

  const openOvernightLog = useMemo(() => {
    const yesterday = shiftDateYMD(todayStr, -1);
    return attendanceLogs.find(
      (l) =>
        l.employeeId === currentUser.id &&
        l.attendanceDate === yesterday &&
        l.clockInAt &&
        !l.clockOutAt
    );
  }, [attendanceLogs, currentUser.id, todayStr]);

  const activeSession = myTodayLog || openOvernightLog;

  const currentMonth = todayStr.slice(0, 7);
  const myMonthLogs = useMemo(
    () =>
      attendanceLogs.filter(
        (l) =>
          l.employeeId === currentUser.id &&
          String(l.attendanceDate).startsWith(currentMonth) &&
          l.status !== 'DITOLAK'
      ),
    [attendanceLogs, currentUser.id, currentMonth]
  );

  const monthPresent = myMonthLogs.length;
  const monthLate = myMonthLogs.filter((l) => l.status === 'TERLAMBAT');
  const totalLateMin = monthLate.reduce((sum, l) => sum + Number(l.lateMinutes || 0), 0);
  const myPendingReq = requests.filter(
    (r) =>
      r.employeeId === currentUser.id &&
      (r.status === 'PENDING_MANAGER' || r.status === 'PENDING_HR')
  ).length;
  const remainingLeave = Math.max(
    0,
    Number(currentUser.annualLeaveQuota || 12) - Number(currentUser.annualLeaveUsed || 0)
  );

  const liveWorkMins =
    activeSession?.clockInAt && !activeSession?.clockOutAt
      ? Math.max(0, Math.floor((nowTick - new Date(activeSession.clockInAt)) / 60000))
      : activeSession?.workMinutes || 0;

  let shiftStateLabel = 'Belum Absen Masuk';
  let shiftStateTone = 'bg-slate-100 text-slate-700 border-slate-200';
  if (activeSession?.clockOutAt) {
    shiftStateLabel = 'Presensi Hari Ini Selesai';
    shiftStateTone = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (activeSession?.clockInAt) {
    shiftStateLabel =
      activeSession.verificationStatus === 'PENDING_VERIFICATION'
        ? 'Sedang Bekerja (Menunggu Verifikasi)'
        : 'Sedang Bekerja';
    shiftStateTone =
      activeSession.verificationStatus === 'PENDING_VERIFICATION'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-sky-50 text-sky-800 border-sky-200';
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <AvatarBadge name={currentUser.fullName} size="lg" dark />
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-slate-900 truncate">
              {currentUser.fullName}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              {currentUser.position} · {currentBranch?.name || '-'}
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-600 shrink-0 tabular-nums">
          {currentUser.nip}
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500">Jam Server ({getTzShortLabel(currentTz)})</p>
            <p className="text-3xl font-bold text-slate-900 tracking-tight tabular-nums mt-0.5">
              {formatTimeHMS(nowTick, currentTz)}
            </p>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${shiftStateTone}`}>
            {shiftStateLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-4 text-xs">
          <div>
  <p className="text-xs text-slate-500">Jam Kerja</p>
  <p className="font-semibold text-slate-900 tabular-nums">
    08:00 – 17:00
  </p>
  <p className="text-xs text-slate-500">Senin – Jumat (Tanpa Shift)</p>
</div>
          <div>
            <p className="text-slate-500">Masuk / Pulang</p>
            <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
              {activeSession?.clockInAt ? formatTimeHM(activeSession.clockInAt, currentTz) : '--:--'}{' '}
              / {activeSession?.clockOutAt ? formatTimeHM(activeSession.clockOutAt, currentTz) : '--:--'}
            </p>
            <p className="text-[11px] text-slate-500">
              Mode: {WORK_MODE_LABELS[currentUser.workMode]}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-slate-500">Durasi Kerja</p>
            <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
              {formatDurationMinutes(liveWorkMins)}
            </p>
            <p className="text-[11px] text-slate-500">
              Radius kantor {currentBranch?.radiusMeters || 100} m
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('emp_clock')}
          className={`w-full min-h-[48px] px-4 py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
            activeSession?.clockOutAt
              ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              : activeSession?.clockInAt
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-blue-700 text-white hover:bg-blue-800'
          }`}
        >
          <Camera className="w-4 h-4" />
          {activeSession?.clockOutAt
            ? 'Lihat Status Presensi Hari Ini'
            : activeSession?.clockInAt
              ? 'Absen Pulang Sekarang'
              : 'Absen Masuk Sekarang'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Hadir Bulan Ini</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{monthPresent}</p>
          <p className="text-[11px] text-slate-500">hari tercatat</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Terlambat</p>
          <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {monthLate.length}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">{totalLateMin} menit total</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Sisa Cuti Tahunan</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
            {remainingLeave}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            dari {currentUser.annualLeaveQuota || 12} hari
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Pengajuan Aktif</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{myPendingReq}</p>
          <p className="text-[11px] text-slate-500">menunggu persetujuan</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { label: 'Ajukan Cuti / Sakit', tab: 'emp_requests', icon: Calendar },
          { label: 'Koreksi Absen', tab: 'emp_requests', icon: RotateCcw },
          { label: 'Riwayat Kehadiran', tab: 'emp_history', icon: CalendarDays },
          { label: 'Jadwal & Direktori', tab: 'emp_more', icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setActiveTab(item.tab)}
              className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-2.5 text-left hover:border-slate-400 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-xs font-medium text-slate-800 leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-slate-700" />
            <h2 className="text-sm font-semibold text-slate-900">Pengumuman Perusahaan</h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('emp_more')}
            className="text-xs text-slate-600 hover:text-slate-900 font-medium"
          >
            Semua
          </button>
        </div>
        {announcements.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada pengumuman aktif saat ini.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {announcements.slice(0, 3).map((a) => (
              <div key={a.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900">{a.title}</p>
                  <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {formatDateIndo(a.publishDate)}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{a.content}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 8. PORTAL KARYAWAN: ABSENSI LIVE CAMERA + GPS GEOFENCE
// ============================================================================
function EmployeeClockView({
  currentUser,
  currentBranch,
  currentShift,
  currentTz,
  todayStr,
  nowTick,
  settings,
  attendanceLogs,
  sessionDeviceId,
  notify,
  pushNotification,
  openPrivacyModal,
  setActiveTab,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [facingMode, setFacingMode] = useState('user');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [capturedPhoto, setCapturedPhoto] = useState(null);

  const [gpsState, setGpsState] = useState({
    loading: false,
    lat: null,
    lng: null,
    accuracy: null,
    timestamp: null,
    error: '',
    simulated: false,
  });

  const [outOfRadiusReason, setOutOfRadiusReason] = useState('Dinas Luar / Kunjungan Klien');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => makeUuid());

  const todayLog = useMemo(
    () =>
      attendanceLogs.find(
        (l) => l.employeeId === currentUser.id && l.attendanceDate === todayStr
      ),
    [attendanceLogs, currentUser.id, todayStr]
  );
  const openOvernightLog = useMemo(() => {
    const yesterday = shiftDateYMD(todayStr, -1);
    return attendanceLogs.find(
      (l) =>
        l.employeeId === currentUser.id &&
        l.attendanceDate === yesterday &&
        l.clockInAt &&
        !l.clockOutAt
    );
  }, [attendanceLogs, currentUser.id, todayStr]);

  const activeLog = todayLog || openOvernightLog;
  const isClockOutMode = Boolean(activeLog?.clockInAt && !activeLog?.clockOutAt);
  const isAlreadyCompleted = Boolean(activeLog?.clockInAt && activeLog?.clockOutAt);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (mode = facingMode) => {
      stopCamera();
      setCameraError('');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Browser atau koneksi tidak mendukung kamera langsung. Pastikan situs dibuka melalui HTTPS atau localhost.'
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch (err) {
        if (err?.name === 'NotAllowedError') {
          setCameraError(
            'Izin kamera ditolak oleh browser. Buka pengaturan situs di browser Anda, aktifkan izin Kamera, lalu tekan Muat Ulang Kamera.'
          );
        } else {
          setCameraError(
            `Kamera tidak ditemukan atau sedang dipakai aplikasi lain (${err?.message || 'perangkat tidak tersedia'}).`
          );
        }
      }
    },
    [facingMode, stopCamera]
  );

  const fetchGpsLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsState((prev) => ({
        ...prev,
        loading: false,
        error: 'Perangkat atau browser Anda tidak mendukung Geolocation API.',
      }));
      return;
    }
    setGpsState((prev) => ({ ...prev, loading: true, error: '', simulated: false }));

    let best = null;
    let samples = 0;
    let watchId = null;

    const finish = (finalErr = '') => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      if (best) {
        setGpsState({
          loading: false,
          lat: best.coords.latitude,
          lng: best.coords.longitude,
          accuracy: Math.round(best.coords.accuracy),
          timestamp: best.timestamp,
          error: '',
          simulated: false,
        });
      } else {
        setGpsState((prev) => ({
          ...prev,
          loading: false,
          error:
            finalErr ||
            'Gagal mengunci sinyal GPS. Pastikan GPS aktif dan pindah ke area terbuka lalu tekan Perbarui Lokasi.',
        }));
      }
    };

    const timer = setTimeout(() => finish(), 8000);

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        samples += 1;
        if (!best || pos.coords.accuracy < best.coords.accuracy) {
          best = pos;
        }
        if (pos.coords.accuracy <= 25 || samples >= 3) {
          clearTimeout(timer);
          finish();
        }
      },
      (err) => {
        clearTimeout(timer);
        if (err.code === 1) {
          finish(
            'Izin lokasi ditolak. Aktifkan izin Lokasi/GPS pada browser Anda agar posisi kantor bisa diverifikasi.'
          );
        } else if (err.code === 2) {
          finish('Sinyal GPS tidak tersedia saat ini. Pastikan layanan Lokasi HP aktif.');
        } else {
          finish('Waktu tunggu pencarian GPS habis. Coba pindah ke dekat jendela atau area terbuka.');
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  }, []);

  useEffect(() => {
    if (!isAlreadyCompleted) {
      fetchGpsLocation();
    }
    return () => {
      stopCamera();
    };
  }, [fetchGpsLocation, isAlreadyCompleted, stopCamera]);

  const handleCapturePhoto = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      notify('Aliran kamera belum siap. Tunggu sebentar lalu coba lagi.', 'warning');
      return;
    }
    const maxWidth = 320;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.58);
    const hash = await sha256Hex(dataUrl);
    const sizeKb = Math.round((dataUrl.length * 0.75) / 1024);

    setCapturedPhoto({ dataUrl, hash, sizeKb, simulated: false });
    stopCamera();
    notify(`Foto berhasil diambil (${sizeKb} KB).`, 'success');
  };

  const handleUseSimulatedCapture = async () => {
    const dataUrl = buildAvatarCardDataUrl(
      currentUser.fullName,
      `${isClockOutMode ? 'PULANG' : 'MASUK'} ${formatTimeHM(nowTick, currentTz)} WIB`,
      '#334155'
    );
    const hash = await sha256Hex(`${dataUrl}-${Date.now()}`);
    setCapturedPhoto({
      dataUrl,
      hash,
      sizeKb: Math.round((dataUrl.length * 0.75) / 1024),
      simulated: true,
    });
    notify('Foto simulasi lab digunakan. Log akan ditandai untuk verifikasi manual HR.', 'warning');
  };

  const handleUseBranchDemoGps = () => {
    if (!currentBranch) return;
    setGpsState({
      loading: false,
      lat: Number((currentBranch.latitude + 0.00012).toFixed(6)),
      lng: Number((currentBranch.longitude + 0.00009).toFixed(6)),
      accuracy: 16,
      timestamp: Date.now(),
      error: '',
      simulated: true,
    });
    notify('Koordinat simulasi area kantor diterapkan untuk pengujian.', 'warning');
  };

  const distanceM = useMemo(() => {
    if (gpsState.lat === null || !currentBranch) return null;
    return calculateHaversineMeters(
      gpsState.lat,
      gpsState.lng,
      currentBranch.latitude,
      currentBranch.longitude
    );
  }, [gpsState.lat, gpsState.lng, currentBranch]);

  const isInRadius =
    distanceM !== null && currentBranch && distanceM <= currentBranch.radiusMeters;
  const maxAcc = currentBranch?.maxAccuracyMeters || 100;
  const isAccuracyAcceptable = gpsState.accuracy !== null && gpsState.accuracy <= maxAcc;

  const handleSubmitAttendance = async () => {
    if (!currentUser.privacyConsentAt) {
      openPrivacyModal();
      return;
    }
    if (!currentBranch || !currentShift) {
      notify('Data cabang atau shift belum dikonfigurasi oleh HR.', 'error');
      return;
    }
    if (settings.requireSelfiePhoto && !capturedPhoto) {
      notify('Ambil foto selfie langsung terlebih dahulu.', 'warning');
      return;
    }
    if (gpsState.lat === null || gpsState.lng === null) {
      notify('Titik lokasi GPS belum berhasil didapatkan.', 'warning');
      return;
    }
    if (!isInRadius && currentUser.workMode === 'STRICT_WFO' && !settings.allowOutOfRadiusSubmission) {
      notify(
        `Anda berada di luar radius kantor (${formatDistance(distanceM)} > ${currentBranch.radiusMeters} m). Presensi diblokir.`,
        'error'
      );
      return;
    }
    if (!isInRadius && note.trim().length < 5) {
      notify(
        'Karena lokasi berada di luar radius kantor, isi alasan/keterangan minimal 5 karakter.',
        'warning'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (capturedPhoto?.hash) {
        const dup = attendanceLogs.find(
          (l) =>
            l.clockInPhotoHash === capturedPhoto.hash ||
            l.clockOutPhotoHash === capturedPhoto.hash
        );
        if (dup) {
          notify('Foto yang sama sudah pernah digunakan. Silakan ambil foto baru.', 'error');
          setSubmitting(false);
          return;
        }
      }

      const nowDate = new Date();
      const nowIso = nowDate.toISOString();
      const riskFlags = [];

      if (!isInRadius) riskFlags.push('OUT_OF_RADIUS');
      if (!isAccuracyAcceptable) riskFlags.push('LOW_GPS_ACCURACY');
      if (gpsState.accuracy <= 0) riskFlags.push('SUSPICIOUS_GPS_FLAG');
      if (capturedPhoto?.simulated || gpsState.simulated) riskFlags.push('SIMULATED_CAMERA');

      const driftSec = gpsState.timestamp
        ? Math.abs(Math.round((nowDate.getTime() - gpsState.timestamp) / 1000))
        : 0;
      if (driftSec > 120) riskFlags.push('TIME_DRIFT_FLAG');

      if (
        currentUser.deviceBindingId &&
        currentUser.deviceBindingId !== sessionDeviceId &&
        !currentUser.deviceBindingId.includes('SEED')
      ) {
        riskFlags.push('NEW_DEVICE_FLAG');
      }

      const myLastLog = attendanceLogs.find(
        (l) => l.employeeId === currentUser.id && l.clockInLat
      );
      if (myLastLog && myLastLog.clockInAt) {
        const prevTime = new Date(myLastLog.clockOutAt || myLastLog.clockInAt);
        const dtHours = (nowDate.getTime() - prevTime.getTime()) / 3600000;
        if (dtHours > 0.02 && dtHours < 6) {
          const prevLat = myLastLog.clockOutLat || myLastLog.clockInLat;
          const prevLng = myLastLog.clockOutLng || myLastLog.clockInLng;
          const movedKm =
            calculateHaversineMeters(prevLat, prevLng, gpsState.lat, gpsState.lng) / 1000;
          if (movedKm / dtHours > 250) {
            riskFlags.push('SUSPICIOUS_TRAVEL');
          }
        }
      }

      const needsVerification = riskFlags.length > 0;
      const finalNote = !isInRadius ? `[${outOfRadiusReason}] ${note.trim()}` : note.trim();

      if (isClockOutMode && activeLog) {
        const earlyLeaveMinutes = computeEarlyLeaveMinutes(nowDate, currentShift, currentTz);
        const workMinutes = calculateWorkMinutes(
          activeLog.clockInAt,
          nowIso,
          currentShift.breakMinutes || 60
        );
        const mergedFlags = Array.from(new Set([...(activeLog.riskFlags || []), ...riskFlags]));
        await updateDoc(publicDoc('attendance_logs', activeLog.id), {
          clockOutAt: nowIso,
          clockOutLat: gpsState.lat,
          clockOutLng: gpsState.lng,
          clockOutAccuracyM: gpsState.accuracy,
          clockOutDistanceM: distanceM,
          clockOutPhotoUrl: capturedPhoto?.dataUrl || '',
          clockOutPhotoHash: capturedPhoto?.hash || '',
          clockOutNote: finalNote,
          earlyLeaveMinutes,
          workMinutes,
          riskFlags: mergedFlags,
          verificationStatus:
            activeLog.verificationStatus === 'PENDING_VERIFICATION' || needsVerification
              ? 'PENDING_VERIFICATION'
              : activeLog.verificationStatus,
        });
        notify(
          `Absen pulang berhasil dicatat pukul ${formatTimeHM(nowIso, currentTz)} ${getTzShortLabel(currentTz)}.`,
          'success',
          'Absen Pulang Sukses'
        );
        setActiveTab('emp_home');
      } else {
        const logId = `att-${currentUser.id}-${todayStr}`;
        const existingCheck = attendanceLogs.find(
          (l) => l.id === logId || l.idempotencyKey === idempotencyKey
        );
        if (existingCheck) {
          notify('Anda sudah melakukan absen masuk hari ini.', 'warning');
          setSubmitting(false);
          return;
        }

        const { status, lateMinutes } = computeClockInStatus(nowDate, currentShift, currentTz);
        await setDoc(publicDoc('attendance_logs', logId), {
          id: logId,
          employeeId: currentUser.id,
          branchId: currentBranch.id,
          shiftId: currentShift.id,
          attendanceDate: todayStr,
          status,
          verificationStatus: needsVerification ? 'PENDING_VERIFICATION' : 'AUTO_APPROVED',
          clockInAt: nowIso,
          clockInLat: gpsState.lat,
          clockInLng: gpsState.lng,
          clockInAccuracyM: gpsState.accuracy,
          clockInDistanceM: distanceM,
          clockInPhotoUrl: capturedPhoto?.dataUrl || '',
          clockInPhotoHash: capturedPhoto?.hash || '',
          clockInNote: finalNote,
          clockOutAt: null,
          lateMinutes,
          earlyLeaveMinutes: 0,
          workMinutes: 0,
          riskFlags,
          deviceInfo: {
            userAgent: navigator.userAgent.slice(0, 120),
            deviceId: sessionDeviceId,
          },
          clientTimeDriftSec: driftSec,
          verifiedBy: null,
          verifiedAt: null,
          rejectReason: '',
          isManualEntry: false,
          idempotencyKey,
          createdAt: nowIso,
        });

        if (needsVerification) {
          await pushNotification({
            targetEmpId: 'emp-nk002',
            title: 'Antrean Verifikasi Absensi Baru',
            body: `${currentUser.fullName} melakukan absen masuk dengan tanda: ${riskFlags
              .map((f) => RISK_FLAG_LABELS[f] || f)
              .join(', ')}.`,
            category: 'VERIFY',
          });
          notify(
            'Absen masuk tercatat dan dikirim ke HR untuk konfirmasi lokasi/anomali.',
            'warning',
            'Menunggu Verifikasi HR'
          );
        } else {
          notify(
            status === 'TERLAMBAT'
              ? `Absen masuk tercatat (Terlambat ${lateMinutes} menit).`
              : `Absen masuk tepat waktu pukul ${formatTimeHM(nowIso, currentTz)} ${getTzShortLabel(currentTz)}.`,
            'success',
            'Absen Masuk Sukses'
          );
        }
        setIdempotencyKey(makeUuid());
        setActiveTab('emp_home');
      }
    } catch (err) {
      notify(`Gagal mengirim presensi: ${err?.message || 'periksa koneksi internet'}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (isAlreadyCompleted) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h2 className="text-base font-semibold text-slate-900">Presensi Hari Ini Selesai</h2>
        <p className="text-xs text-slate-600 tabular-nums">
          Masuk pukul <strong>{formatTimeHM(activeLog.clockInAt, currentTz)}</strong> · Pulang
          pukul <strong>{formatTimeHM(activeLog.clockOutAt, currentTz)}</strong> · Total kerja{' '}
          <strong>{formatDurationMinutes(activeLog.workMinutes)}</strong>
        </p>
        <div className="pt-2 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('emp_history')}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            Lihat Riwayat
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('emp_home')}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            {isClockOutMode ? 'Absen Pulang' : 'Absen Masuk'}
          </h1>
          <p className="text-xs text-slate-500">
            {currentBranch?.name} · {currentShift?.name} ({currentShift?.startTime}–
            {currentShift?.endTime})
          </p>
        </div>
        <span className="text-sm font-bold text-slate-900 tabular-nums bg-white border border-slate-200 px-3 py-1 rounded-lg">
          {formatTimeHMS(nowTick, currentTz)}
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-semibold flex items-center justify-center">
              1
            </span>
            <h2 className="text-sm font-semibold text-slate-900">Foto Selfie Langsung</h2>
          </div>
          {capturedPhoto && (
            <button
              type="button"
              onClick={() => {
                setCapturedPhoto(null);
                startCamera(facingMode);
              }}
              className="text-xs font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Foto Ulang
            </button>
          )}
        </div>

        {capturedPhoto ? (
          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
            <img
              src={capturedPhoto.dataUrl}
              alt="Hasil selfie presensi"
              className="w-full max-h-72 object-contain mx-auto"
            />
            <div className="px-3 py-2 bg-slate-900/90 text-white text-[11px] flex items-center justify-between tabular-nums">
              <span>
                {capturedPhoto.simulated
                  ? 'Foto simulasi lab (ditandai untuk HR)'
                  : `Foto live siap kirim · ${capturedPhoto.sizeKb} KB`}
              </span>
              <span>SHA-256: {capturedPhoto.hash.slice(0, 8)}</span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-200 aspect-[4/3] max-h-72 w-full flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                } ${cameraActive ? 'block' : 'hidden'}`}
              />
              {!cameraActive && (
                <div className="p-6 text-center text-slate-300 space-y-2">
                  <Camera className="w-8 h-8 mx-auto text-slate-400" />
                  <p className="text-xs leading-relaxed">
                    {cameraError ||
                      'Tekan tombol di bawah untuk mengaktifkan kamera perangkat. Unggah foto galeri dinonaktifkan untuk keamanan presensi.'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center justify-center gap-2"
                >
                  <Camera className="w-4 h-4" /> Aktifkan Kamera
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 inline-flex items-center justify-center gap-2"
                  >
                    <Camera className="w-4 h-4" /> Ambil Foto Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = facingMode === 'user' ? 'environment' : 'user';
                      setFacingMode(next);
                      startCamera(next);
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <RefreshCcw className="w-3.5 h-3.5" /> Balik
                  </button>
                </>
              )}
            </div>

            {cameraError && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] text-amber-900">
                  Tidak memiliki webcam pada perangkat pengujian ini? Gunakan mode simulasi
                  (otomatis masuk antrean verifikasi HR).
                </span>
                <button
                  type="button"
                  onClick={handleUseSimulatedCapture}
                  className="px-3 py-1.5 rounded-lg bg-amber-800 text-white text-[11px] font-medium hover:bg-amber-900 shrink-0"
                >
                  Gunakan Foto Simulasi Lab
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-semibold flex items-center justify-center">
              2
            </span>
            <h2 className="text-sm font-semibold text-slate-900">Verifikasi Lokasi GPS</h2>
          </div>
          <button
            type="button"
            onClick={fetchGpsLocation}
            disabled={gpsState.loading}
            className="text-xs font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-1 disabled:opacity-50"
          >
            <Crosshair className={`w-3.5 h-3.5 ${gpsState.loading ? 'animate-spin' : ''}`} />
            {gpsState.loading ? 'Mencari sinyal...' : 'Perbarui Lokasi'}
          </button>
        </div>

        {gpsState.error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 space-y-2">
            <p className="text-xs text-rose-800">{gpsState.error}</p>
            <button
              type="button"
              onClick={handleUseBranchDemoGps}
              className="px-3 py-1.5 rounded-md bg-white border border-rose-300 text-[11px] font-medium text-rose-800 hover:bg-rose-100"
            >
              Gunakan Koordinat Uji Coba Cabang (Ditandai HR)
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Jarak ke Kantor</p>
            <p
              className={`text-sm font-bold tabular-nums mt-0.5 ${
                distanceM === null
                  ? 'text-slate-400'
                  : isInRadius
                    ? 'text-emerald-700'
                    : 'text-rose-700'
              }`}
            >
              {distanceM === null ? '--' : formatDistance(distanceM)}
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Akurasi GPS</p>
            <p
              className={`text-sm font-bold tabular-nums mt-0.5 ${
                gpsState.accuracy === null
                  ? 'text-slate-400'
                  : isAccuracyAcceptable
                    ? 'text-slate-900'
                    : 'text-amber-700'
              }`}
            >
              {gpsState.accuracy === null ? '--' : `±${gpsState.accuracy} m`}
            </p>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] text-slate-500">Status Area</p>
            <div className="mt-0.5">
              {distanceM === null ? (
                <span className="text-xs text-slate-400">Menunggu</span>
              ) : (
                <StatusBadge status={isInRadius ? 'IN_RADIUS' : 'OUT_OF_RADIUS'} />
              )}
            </div>
          </div>
        </div>

        {!isAccuracyAcceptable && gpsState.accuracy !== null && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Akurasi GPS saat ini {gpsState.accuracy} m (batas cabang {maxAcc} m). Pindah ke area
            terbuka lalu tekan Perbarui Lokasi, atau presensi tetap akan ditinjau HR.
          </p>
        )}

        {currentBranch && (
          <InteractiveGeoMap
            centerLat={currentBranch.latitude}
            centerLng={currentBranch.longitude}
            radiusMeters={currentBranch.radiusMeters}
            userLat={gpsState.lat}
            userLng={gpsState.lng}
            userAccuracyM={gpsState.accuracy}
            branchName={currentBranch.name}
            heightClass="h-52"
          />
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        {distanceM !== null && !isInRadius && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Anda berada di luar radius <strong>{currentBranch?.name}</strong> (batas{' '}
            {currentBranch?.radiusMeters} m). Presensi tetap dapat diajukan dan otomatis
            masuk ke antrean <strong>Verifikasi Admin / HR</strong>.
          </div>
        )}

        {distanceM !== null && !isInRadius && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kategori Luar Radius
            </label>
            <select
              value={outOfRadiusReason}
              onChange={(e) => setOutOfRadiusReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option>Dinas Luar / Kunjungan Klien</option>
              <option>WFA / Kerja Jarak Jauh</option>
              <option>Kendala Sinyal GPS di Area Kantor</option>
              <option>Tugas Lapangan / Cabang Lain</option>
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Catatan Tambahan {distanceM !== null && !isInRadius ? '(wajib)' : '(opsional)'}
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              distanceM !== null && !isInRadius
                ? 'Jelaskan lokasi tugas atau alasan absen di luar radius kantor...'
                : 'Tambahkan catatan kehadiran bila diperlukan...'
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={handleSubmitAttendance}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
        >
          <CheckCircle2 className="w-4 h-4" />
          {submitting
            ? 'Menyimpan Presensi...'
            : isClockOutMode
              ? 'Konfirmasi & Kirim Absen Pulang'
              : 'Konfirmasi & Kirim Absen Masuk'}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 9. PORTAL KARYAWAN: RIWAYAT & KALENDER KEHADIRAN
// ============================================================================
function EmployeeHistoryView({ currentUser, currentTz, branchMap, attendanceLogs, todayStr }) {
  const [selectedMonth, setSelectedMonth] = useState(todayStr.slice(0, 7));
  const [viewMode, setViewMode] = useState('LIST');
  const [detailLog, setDetailLog] = useState(null);

  const monthLogs = useMemo(
    () =>
      attendanceLogs.filter(
        (l) =>
          l.employeeId === currentUser.id &&
          String(l.attendanceDate).startsWith(selectedMonth)
      ),
    [attendanceLogs, currentUser.id, selectedMonth]
  );

  const logByDate = useMemo(
    () => Object.fromEntries(monthLogs.map((l) => [l.attendanceDate, l])),
    [monthLogs]
  );

  const calendarDays = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const firstDay = new Date(Date.UTC(year, month - 1, 1));
    const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const offset = firstDay.getUTCDay();
    const cells = [];
    for (let i = 0; i < offset; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push(`${selectedMonth}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [selectedMonth]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Riwayat Kehadiran</h1>
          <p className="text-xs text-slate-500">Catatan jam masuk, pulang, foto, dan lokasi.</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums"
          />
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {['LIST', 'CALENDAR'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                  viewMode === mode ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                {mode === 'LIST' ? 'Daftar' : 'Kalender'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {viewMode === 'CALENDAR' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500 mb-2">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((ymd, idx) => {
              if (!ymd) return <div key={`empty-${idx}`} />;
              const log = logByDate[ymd];
              let cellTone = 'bg-slate-50 border-slate-200 text-slate-500';
              if (log) {
                if (log.status === 'DITOLAK') cellTone = 'bg-rose-50 border-rose-200 text-rose-800';
                else if (log.verificationStatus === 'PENDING_VERIFICATION')
                  cellTone = 'bg-amber-50 border-amber-300 text-amber-900';
                else if (log.status === 'TERLAMBAT')
                  cellTone = 'bg-amber-50 border-amber-200 text-amber-800';
                else cellTone = 'bg-emerald-50 border-emerald-200 text-emerald-800';
              }
              return (
                <button
                  key={ymd}
                  type="button"
                  disabled={!log}
                  onClick={() => log && setDetailLog(log)}
                  className={`aspect-square rounded-lg border flex flex-col items-center justify-center p-1 tabular-nums ${cellTone} ${
                    log ? 'hover:ring-2 hover:ring-slate-400 cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span className="text-xs font-semibold">{Number(ymd.slice(8))}</span>
                  {log && (
                    <span className="text-[9px] font-medium mt-0.5">
                      {log.verificationStatus === 'PENDING_VERIFICATION'
                        ? 'VERIF'
                        : log.status === 'TERLAMBAT'
                          ? 'TLT'
                          : log.status === 'DITOLAK'
                            ? 'TLK'
                            : 'HDR'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : monthLogs.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Belum ada log kehadiran bulan ini"
          description="Pilih bulan lain atau lakukan Absen Masuk untuk mulai merekam kehadiran Anda."
        />
      ) : (
        <div className="space-y-2.5">
          {monthLogs.map((log) => (
            <button
              key={log.id}
              type="button"
              onClick={() => setDetailLog(log)}
              className="w-full text-left bg-white border border-slate-200 rounded-xl p-3.5 hover:border-slate-400 transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-slate-900 tabular-nums">
                    {formatDateIndo(log.attendanceDate, true)}
                  </p>
                  <StatusBadge status={log.status} />
                  {log.verificationStatus === 'PENDING_VERIFICATION' && (
                    <StatusBadge status="PENDING_VERIFICATION" />
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1 tabular-nums">
                  Masuk {formatTimeHM(log.clockInAt, currentTz)} · Pulang{' '}
                  {log.clockOutAt ? formatTimeHM(log.clockOutAt, currentTz) : '--:--'} · Jarak{' '}
                  {formatDistance(log.clockInDistanceM)}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      )}

      {detailLog && (
        <div className="fixed inset-0 z-[75] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Detail Presensi {formatDateIndo(detailLog.attendanceDate)}
                </h3>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  <StatusBadge status={detailLog.status} />
                  <StatusBadge status={detailLog.verificationStatus} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailLog(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <p className="px-2.5 py-1 text-[11px] font-medium bg-white border-b border-slate-200 tabular-nums">
                  Masuk {formatTimeHM(detailLog.clockInAt, currentTz)}
                </p>
                {detailLog.clockInPhotoUrl ? (
                  <img
                    src={detailLog.clockInPhotoUrl}
                    alt="Foto masuk"
                    className="w-full h-36 object-cover"
                  />
                ) : (
                  <div className="h-36 flex items-center justify-center text-xs text-slate-400">
                    Tanpa foto
                  </div>
                )}
              </div>
              <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <p className="px-2.5 py-1 text-[11px] font-medium bg-white border-b border-slate-200 tabular-nums">
                  Pulang{' '}
                  {detailLog.clockOutAt ? formatTimeHM(detailLog.clockOutAt, currentTz) : '--:--'}
                </p>
                {detailLog.clockOutPhotoUrl ? (
                  <img
                    src={detailLog.clockOutPhotoUrl}
                    alt="Foto pulang"
                    className="w-full h-36 object-cover"
                  />
                ) : (
                  <div className="h-36 flex items-center justify-center text-xs text-slate-400">
                    Belum absen pulang
                  </div>
                )}
              </div>
            </div>

            {branchMap[detailLog.branchId] && (
              <InteractiveGeoMap
                centerLat={branchMap[detailLog.branchId].latitude}
                centerLng={branchMap[detailLog.branchId].longitude}
                radiusMeters={branchMap[detailLog.branchId].radiusMeters}
                userLat={detailLog.clockInLat}
                userLng={detailLog.clockInLng}
                userAccuracyM={detailLog.clockInAccuracyM}
                branchName={branchMap[detailLog.branchId].name}
                heightClass="h-44"
              />
            )}

            <div className="text-xs text-slate-600 space-y-1 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <p>
                <strong>Durasi Kerja:</strong> {formatDurationMinutes(detailLog.workMinutes)}
              </p>
              <p>
                <strong>Terlambat:</strong> {detailLog.lateMinutes || 0} menit ·{' '}
                <strong>Pulang Cepat:</strong> {detailLog.earlyLeaveMinutes || 0} menit
              </p>
              {detailLog.clockInNote && (
                <p>
                  <strong>Catatan Karyawan:</strong> {detailLog.clockInNote}
                </p>
              )}
              {detailLog.rejectReason && (
                <p className="text-rose-700">
                  <strong>Catatan HR:</strong> {detailLog.rejectReason}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 10. PORTAL KARYAWAN: PENGAJUAN CUTI / IZIN / SAKIT / KOREKSI / LEMBUR
// ============================================================================
function EmployeeRequestsView({
  currentUser,
  settings,
  holidays,
  requests,
  todayStr,
  notify,
  setConfirmState,
}) {
  const [subTab, setSubTab] = useState('LEAVE');
  const [submitting, setSubmitting] = useState(false);

  const [leaveCode, setLeaveCode] = useState('ANNUAL');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [leaveReason, setLeaveReason] = useState('');
  const [attachmentNote, setAttachmentNote] = useState('');
  const [attachmentFile, setAttachmentFile] = useState(null); 

  const [corrDate, setCorrDate] = useState(shiftDateYMD(todayStr, -1));
  const [reqIn, setReqIn] = useState('08:00');
  const [reqOut, setReqOut] = useState('17:00');
  const [corrReason, setCorrReason] = useState('');

  const [otDate, setOtDate] = useState(todayStr);
  const [otCategory, setOtCategory] = useState('WORKDAY');
  const [otStart, setOtStart] = useState('18:00');
  const [otEnd, setOtEnd] = useState('20:00');
  const [otReason, setOtReason] = useState('');

  const remainingQuota = Math.max(
    0,
    Number(currentUser.annualLeaveQuota || 12) - Number(currentUser.annualLeaveUsed || 0)
  );
  const computedDays = calculateBusinessDays(startDate, endDate, holidays);
  const myRequests = useMemo(
    () => requests.filter((r) => r.employeeId === currentUser.id),
    [requests, currentUser.id]
  );

  const initialStatus = () => 'PENDING_HR';
    Number(settings.approvalStages) === 2 && currentUser.managerId
      ? 'PENDING_MANAGER'
      : 'PENDING_HR';
      const handleAttachmentChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setAttachmentFile(null);
      return;
    }
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      notify('Format file harus PDF, JPG, PNG, atau WebP.', 'warning');
      e.target.value = '';
      return;
    }
    const maxBytes = 600 * 1024; // 600 KB agar aman dalam batas dokumen Firestore
    if (file.size > maxBytes) {
      notify('Ukuran file maksimal 600 KB. Silakan kompres file terlebih dahulu.', 'warning');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAttachmentFile({
        name: file.name,
        type: file.type,
        size: file.size,
        dataUrl: String(reader.result || ''),
      });
    };
    reader.onerror = () => {
      notify('Gagal membaca file lampiran.', 'error');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    const lt = LEAVE_TYPES.find((t) => t.code === leaveCode);
    if (!startDate || !endDate || endDate < startDate) {
      notify('Rentang tanggal tidak valid.', 'warning');
      return;
    }
    if (computedDays <= 0) {
      notify('Rentang yang dipilih hanya berisi akhir pekan atau hari libur.', 'warning');
      return;
    }
    if (lt?.deductsQuota && computedDays > remainingQuota) {
      notify(`Sisa cuti tahunan Anda hanya ${remainingQuota} hari.`, 'error');
      return;
    }
    if (leaveReason.trim().length < 5) {
      notify('Tuliskan alasan pengajuan minimal 5 karakter.', 'warning');
      return;
    }

    const overlap = myRequests.find(
      (r) =>
        r.type === 'LEAVE' &&
        !['REJECTED', 'CANCELLED'].includes(r.status) &&
        r.startDate <= endDate &&
        r.endDate >= startDate
    );
    if (overlap) {
      notify('Rentang tanggal tersebut bertumpuk dengan pengajuan aktif Anda.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const id = `req-${makeUuid().slice(0, 10)}`;
      await setDoc(publicDoc('requests', id), {
        id,
        employeeId: currentUser.id,
        type: 'LEAVE',
        leaveTypeCode: leaveCode,
        leaveTypeName: lt?.name || 'Izin',
        startDate,
        endDate,
        totalDays: computedDays,
        reason: leaveReason.trim(),
        attachmentNote: attachmentNote.trim(),
        attachmentName: attachmentFile?.name || '',
        attachmentType: attachmentFile?.type || '',
        attachmentDataUrl: attachmentFile?.dataUrl || '',
        status: initialStatus(),
        managerApprovedBy: null,
        hrApprovedBy: null,
        reviewNote: '',
        createdAt: new Date().toISOString(),
      });
      setLeaveReason('');
      setAttachmentNote('');
      setAttachmentFile(null);
      notify('Pengajuan berhasil dikirim.', 'success');
    } catch (err) {
      notify(`Gagal mengirim pengajuan: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    if (corrReason.trim().length < 5) {
      notify('Alasan koreksi wajib minimal 5 karakter.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const id = `req-${makeUuid().slice(0, 10)}`;
      await setDoc(publicDoc('requests', id), {
        id,
        employeeId: currentUser.id,
        type: 'CORRECTION',
        targetDate: corrDate,
        requestedClockIn: reqIn,
        requestedClockOut: reqOut,
        reason: corrReason.trim(),
        status: initialStatus(),
        managerApprovedBy: null,
        hrApprovedBy: null,
        reviewNote: '',
        createdAt: new Date().toISOString(),
      });
      setCorrReason('');
      notify('Pengajuan koreksi absensi berhasil dikirim.', 'success');
    } catch (err) {
      notify(`Gagal mengirim koreksi: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitOvertime = async (e) => {
    e.preventDefault();
    const duration = parseHHMMToMinutes(otEnd) - parseHHMMToMinutes(otStart);
    if (duration < 30) {
      notify('Durasi lembur minimal 30 menit.', 'warning');
      return;
    }
    if (otReason.trim().length < 5) {
      notify('Tuliskan uraian tugas lembur minimal 5 karakter.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const id = `req-${makeUuid().slice(0, 10)}`;
      await setDoc(publicDoc('requests', id), {
        id,
        employeeId: currentUser.id,
        type: 'OVERTIME',
        overtimeDate: otDate,
        category: otCategory,
        startTime: otStart,
        endTime: otEnd,
        durationMinutes: duration,
        reason: otReason.trim(),
        status: initialStatus(),
        managerApprovedBy: null,
        hrApprovedBy: null,
        reviewNote: '',
        createdAt: new Date().toISOString(),
      });
      setOtReason('');
      notify('Pengajuan lembur berhasil dikirim.', 'success');
    } catch (err) {
      notify(`Gagal mengirim lembur: ${err.message}`, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelRequest = (req) => {
    setConfirmState({
      open: true,
      title: 'Batalkan Pengajuan?',
      description: 'Pengajuan yang dibatalkan tidak akan diproses oleh atasan maupun HR.',
      confirmLabel: 'Batalkan Pengajuan',
      danger: true,
      onConfirm: async () => {
        try {
          await updateDoc(publicDoc('requests', req.id), { status: 'CANCELLED' });
          notify('Pengajuan berhasil dibatalkan.', 'info');
        } catch (err) {
          notify(`Gagal membatalkan: ${err.message}`, 'error');
        } finally {
          setConfirmState({ open: false });
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Pengajuan Administrasi</h1>
        <p className="text-xs text-slate-500">
          Sisa kuota cuti tahunan Anda saat ini:{' '}
          <strong className="text-slate-900 tabular-nums">{remainingQuota} hari</strong>
        </p>
      </div>

      <div className="grid grid-cols-3 gap-1 bg-slate-200/70 p-1 rounded-xl">
        {[
          { id: 'LEAVE', label: 'Cuti / Sakit' },
          { id: 'CORRECTION', label: 'Koreksi Absen' },
          { id: 'OVERTIME', label: 'Lembur' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
              subTab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        {subTab === 'LEAVE' && (
          <form onSubmit={handleSubmitLeave} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jenis Pengajuan
              </label>
              <select
                value={leaveCode}
                onChange={(e) => setLeaveCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {LEAVE_TYPES.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name} {t.deductsQuota ? '(Memotong kuota)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <p className="text-xs text-slate-600 tabular-nums">
              Estimasi hari kerja efektif (tidak termasuk Sabtu/Minggu/Libur Nasional):{' '}
              <strong className="text-slate-900">{computedDays} hari</strong>
            </p>                
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Lampirkan File Surat / Bukti Pendukung (opsional · PDF/JPG/PNG maks. 600 KB)
              </label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp"
                onChange={handleAttachmentChange}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-slate-800"
              />
              {attachmentFile && (
                <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-900">
                  <span className="truncate font-medium">
                    {attachmentFile.name} ({Math.ceil(attachmentFile.size / 1024)} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachmentFile(null)}
                    className="text-rose-700 hover:underline shrink-0 font-semibold"
                  >
                    Hapus
                  </button>
                </div>
              )}
              <input
                type="text"
                value={attachmentNote}
                onChange={(e) => setAttachmentNote(e.target.value)}
                placeholder="Catatan tambahan lampiran (opsional, mis. Surat dokter / surat izin)"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>           
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Alasan</label>
              <textarea
                rows={2}
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Tuliskan keterangan izin/cuti secara ringkas..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Mengirim...' : 'Kirim Pengajuan'}
            </button>
          </form>
        )}

        {subTab === 'CORRECTION' && (
          <form onSubmit={handleSubmitCorrection} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Absen
                </label>
                <input
                  type="date"
                  value={corrDate}
                  onChange={(e) => setCorrDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jam Masuk Usulan
                </label>
                <input
                  type="time"
                  value={reqIn}
                  onChange={(e) => setReqIn(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jam Pulang Usulan
                </label>
                <input
                  type="time"
                  value={reqOut}
                  onChange={(e) => setReqOut(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Koreksi
              </label>
              <textarea
                rows={2}
                value={corrReason}
                onChange={(e) => setCorrReason(e.target.value)}
                placeholder="Contoh: Lupa absen pulang atau kendala perangkat saat jam keluar..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Mengirim...' : 'Kirim Koreksi Absen'}
            </button>
          </form>
        )}

        {subTab === 'OVERTIME' && (
          <form onSubmit={handleSubmitOvertime} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Lembur
                </label>
                <input
                  type="date"
                  value={otDate}
                  onChange={(e) => setOtDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
                <select
                  value={otCategory}
                  onChange={(e) => setOtCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="WORKDAY">Lembur Hari Kerja</option>
                  <option value="HOLIDAY">Lembur Hari Libur / Akhir Pekan</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mulai</label>
                <input
                  type="time"
                  value={otStart}
                  onChange={(e) => setOtStart(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Selesai</label>
                <input
                  type="time"
                  value={otEnd}
                  onChange={(e) => setOtEnd(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Uraian Pekerjaan Lembur
              </label>
              <textarea
                rows={2}
                value={otReason}
                onChange={(e) => setOtReason(e.target.value)}
                placeholder="Tuliskan output atau deliverable yang dikerjakan..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Mengirim...' : 'Kirim Pengajuan Lembur'}
            </button>
          </form>
        )}
      </div>

      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-900">Status Pengajuan Saya</h2>
        {myRequests.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Belum ada pengajuan"
            description="Pengajuan cuti, izin, sakit, koreksi, maupun lembur Anda akan muncul di sini."
          />
        ) : (
          myRequests.map((r) => (
            <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    {r.type === 'LEAVE'
                      ? r.leaveTypeName
                      : r.type === 'CORRECTION'
                        ? 'Koreksi Absensi'
                        : 'Lembur'}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {r.type === 'LEAVE'
                    ? `${formatDateIndo(r.startDate)} – ${formatDateIndo(r.endDate)} (${r.totalDays} hari)`
                    : r.type === 'CORRECTION'
                      ? `${formatDateIndo(r.targetDate)} (${r.requestedClockIn}–${r.requestedClockOut})`
                      : `${formatDateIndo(r.overtimeDate)} (${r.startTime}–${r.endTime})`}
                </span>
              </div>
              <p className="text-xs text-slate-600">{r.reason}</p>
              {r.attachmentDataUrl && (
                <a
                  href={r.attachmentDataUrl}
                  download={r.attachmentName || 'lampiran-surat'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Lihat / Unduh Lampiran: {r.attachmentName || 'Surat Pendukung'}
                </a>
              )}
              {r.reviewNote && (
                <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5">
                  Catatan pemeriksa: {r.reviewNote}
                </p>
              )}
              {['PENDING_MANAGER', 'PENDING_HR'].includes(r.status) && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleCancelRequest(r)}
                    className="text-xs font-medium text-rose-700 hover:underline"
                  >
                    Batalkan Pengajuan
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 11. PORTAL KARYAWAN: MENU LAINNYA (Profil, Jadwal, Info, Direktori)
// ============================================================================
function EmployeeMoreView({
  currentUser,
  currentBranch,
  currentShift,
  holidays,
  announcements,
  employees,
  branchMap,
  empMap,
  notify,
  openPrivacyModal,
  onLogout,
}) {
  const [sub, setSub] = useState('PROFILE');
  const [searchDir, setSearchDir] = useState('');
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const filteredDir = useMemo(() => {
    const q = searchDir.trim().toLowerCase();
    return employees.filter(
      (e) =>
        e.isActive &&
        (!q ||
          e.fullName.toLowerCase().includes(q) ||
          e.department.toLowerCase().includes(q) ||
          e.position.toLowerCase().includes(q))
    );
  }, [employees, searchDir]);

  const handleChangePw = async (e) => {
    e.preventDefault();
    if (newPw.length < 8) {
      notify('Kata sandi baru minimal 8 karakter.', 'warning');
      return;
    }
    setPwBusy(true);
    try {
      const oldHash = await hashPassword(oldPw, currentUser.passwordSalt || 'nk-seed-2026');
      if (oldHash !== currentUser.passwordHash) {
        notify('Kata sandi lama tidak sesuai.', 'error');
        setPwBusy(false);
        return;
      }
      const newSalt = makeUuid().slice(0, 12);
      const newHash = await hashPassword(newPw, newSalt);
      await updateDoc(publicDoc('employees', currentUser.id), {
        passwordSalt: newSalt,
        passwordHash: newHash,
      });
      setOldPw('');
      setNewPw('');
      notify('Kata sandi berhasil diperbarui.', 'success');
    } catch (err) {
      notify(`Gagal mengubah kata sandi: ${err.message}`, 'error');
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1 bg-slate-200/70 p-1 rounded-xl">
        {[
          { id: 'PROFILE', label: 'Profil' },
          { id: 'SHIFT', label: 'Jadwal' },
          { id: 'ANNOUNCE', label: 'Info' },
          { id: 'DIR', label: 'Direktori' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSub(t.id)}
            className={`py-2 text-xs font-semibold rounded-lg ${
              sub === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {sub === 'PROFILE' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <AvatarBadge name={currentUser.fullName} size="lg" dark />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {currentUser.fullName}
                </h2>
                <p className="text-xs text-slate-500">
                  {currentUser.position} · {currentUser.department}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-4">
              <div>
                <p className="text-slate-500">NIP</p>
                <p className="font-medium text-slate-900 tabular-nums">{currentUser.nip}</p>
              </div>
              <div>
                <p className="text-slate-500">Email Kantor</p>
                <p className="font-medium text-slate-900">{currentUser.email}</p>
              </div>
              <div>
                <p className="text-slate-500">Cabang Penugasan</p>
                <p className="font-medium text-slate-900">{currentBranch?.name || '-'}</p>
              </div>
              <div>
                <p className="text-slate-500">Atasan Langsung</p>
                <p className="font-medium text-slate-900">
                  {currentUser.managerId ? empMap[currentUser.managerId]?.fullName || '-' : '-'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Mode Presensi</p>
                <p className="font-medium text-slate-900">
                  {WORK_MODE_LABELS[currentUser.workMode]}
                </p>
              </div>
              <div>
                <p className="text-slate-500">ID Pengguna Sistem</p>
                <p className="font-mono text-[11px] text-slate-700 break-all">{currentUser.id}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={openPrivacyModal}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
              >
                Persetujuan Privasi ({currentUser.privacyConsentAt ? 'Disetujui' : 'Belum'})
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
              >
                Keluar Akun
              </button>
            </div>
          </div>

          <form
            onSubmit={handleChangePw}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4" /> Ubah Kata Sandi
            </h3>
            <input
              type="password"
              value={oldPw}
              onChange={(e) => setOldPw(e.target.value)}
              placeholder="Kata sandi saat ini"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="Kata sandi baru (minimal 8 karakter)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={pwBusy}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              {pwBusy ? 'Menyimpan...' : 'Simpan Kata Sandi'}
            </button>
          </form>
        </div>
      )}

      {sub === 'SHIFT' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Jam Kerja Aktif</h3>
            <p className="text-sm font-medium text-slate-800 tabular-nums">
              Full Operasional · 08:00 – 17:00 (Tanpa Shift)
            </p>
            <p className="text-xs text-slate-500">
              Hari kerja: <strong>Senin – Jumat</strong> · Istirahat 60 menit · Toleransi
              keterlambatan 15 menit.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              Kalender Hari Libur Perusahaan 2026
            </h3>
            <div className="divide-y divide-slate-100">
              {holidays.map((h) => (
                <div key={h.id} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-900">{h.name}</span>
                  <span className="text-slate-500 tabular-nums">
                    {formatDateIndo(h.holidayDate)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {sub === 'ANNOUNCE' && (
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  {a.category || 'HRD'}
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {formatDateIndo(a.publishDate)}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mt-2">{a.title}</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{a.content}</p>
              <p className="text-[11px] text-slate-400 mt-2">Oleh: {a.createdBy}</p>
            </div>
          ))}
        </div>
      )}

      {sub === 'DIR' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchDir}
              onChange={(e) => setSearchDir(e.target.value)}
              placeholder="Cari nama, departemen, atau jabatan..."
              className="w-full bg-white rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {filteredDir.map((e) => (
              <div key={e.id} className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarBadge name={e.fullName} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{e.fullName}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {e.position} · {e.department}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {e.email} · {branchMap[e.branchId]?.name || '-'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 12. PANEL ADMIN: DASHBOARD KPI & TREN KEHADIRAN (RECHARTS)
// ============================================================================
function AdminDashboardView({
  employees,
  attendanceLogs,
  requests,
  todayStr,
  empMap,
  branchMap,
  setActiveTab,
}) {
  const activeEmployees = employees.filter((e) => e.isActive);
  const todayLogs = attendanceLogs.filter((l) => l.attendanceDate === todayStr);
  const presentOnTime = todayLogs.filter(
    (l) => l.status === 'HADIR' && l.status !== 'DITOLAK'
  ).length;
  const lateCount = todayLogs.filter((l) => l.status === 'TERLAMBAT').length;
  const pendingVerifications = attendanceLogs.filter(
    (l) => l.verificationStatus === 'PENDING_VERIFICATION'
  );
  const onLeaveToday = requests.filter(
    (r) =>
      r.type === 'LEAVE' &&
      r.status === 'APPROVED' &&
      r.startDate <= todayStr &&
      r.endDate >= todayStr
  ).length;
  const notYetIn = Math.max(0, activeEmployees.length - todayLogs.length - onLeaveToday);
  const pendingRequests = requests.filter((r) =>
    ['PENDING_MANAGER', 'PENDING_HR'].includes(r.status)
  );

  const chartData = useMemo(() => {
    const arr = [];
    for (let delta = -6; delta <= 0; delta += 1) {
      const dStr = shiftDateYMD(todayStr, delta);
      const dayLogs = attendanceLogs.filter((l) => l.attendanceDate === dStr);
      arr.push({
        tanggal: dStr.slice(5),
        Hadir: dayLogs.filter(
          (l) => l.status === 'HADIR' && l.verificationStatus !== 'PENDING_VERIFICATION'
        ).length,
        Terlambat: dayLogs.filter((l) => l.status === 'TERLAMBAT').length,
        Anomali: dayLogs.filter((l) => l.verificationStatus === 'PENDING_VERIFICATION').length,
      });
    }
    return arr;
  }, [attendanceLogs, todayStr]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Ringkasan Kehadiran Hari Ini</h1>
          <p className="text-xs text-slate-500">
            Data real-time seluruh cabang per {formatDateIndo(todayStr, true)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('admin_verify')}
          className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1.5"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          Tinjau Antrean ({pendingVerifications.length})
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { label: 'Karyawan Aktif', value: activeEmployees.length, tone: 'text-slate-900' },
          { label: 'Hadir Tepat Waktu', value: presentOnTime, tone: 'text-emerald-700' },
          { label: 'Terlambat', value: lateCount, tone: 'text-amber-700' },
          { label: 'Belum Absen', value: notYetIn, tone: 'text-slate-700' },
          { label: 'Cuti / Izin / Sakit', value: onLeaveToday, tone: 'text-sky-700' },
          {
            label: 'Perlu Verifikasi',
            value: pendingVerifications.length,
            tone: pendingVerifications.length > 0 ? 'text-rose-700' : 'text-slate-900',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-500">{kpi.label}</p>
            <p className={`text-2xl font-bold mt-1 tabular-nums ${kpi.tone}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Tren Kehadiran 7 Hari Terakhir
          </h2>
          <p className="text-xs text-slate-500">
            Perbandingan hadir tepat waktu, keterlambatan, dan log yang menunggu verifikasi HR.
          </p>
        </div>
        <div className="w-full h-72 min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="tanggal" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Hadir" fill="#047857" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Terlambat" fill="#b45309" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Anomali" fill="#be123c" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Anomali Absensi Terbaru</h2>
            <button
              type="button"
              onClick={() => setActiveTab('admin_verify')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Kelola Semua
            </button>
          </div>
          {pendingVerifications.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Seluruh absensi sudah terverifikasi.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingVerifications.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {empMap[log.employeeId]?.fullName || log.employeeId}
                    </p>
                    <p className="text-slate-500 truncate tabular-nums">
                      {branchMap[log.branchId]?.name} · Jarak {formatDistance(log.clockInDistanceM)} ·{' '}
                      {(log.riskFlags || []).map((f) => RISK_FLAG_LABELS[f] || f).join(', ')}
                    </p>
                  </div>
                  <StatusBadge status="OUT_OF_RADIUS" label="Tinjau" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900">Antrean Persetujuan Karyawan</h2>
            <button
              type="button"
              onClick={() => setActiveTab('admin_approvals')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Buka Approval
            </button>
          </div>
          {pendingRequests.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              Tidak ada pengajuan menunggu persetujuan.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingRequests.slice(0, 5).map((req) => (
                <div
                  key={req.id}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">
                      {empMap[req.employeeId]?.fullName || req.employeeId}
                    </p>
                    <p className="text-slate-500 truncate">
                      {req.type === 'LEAVE'
                        ? `${req.leaveTypeName} (${req.totalDays} hari)`
                        : req.type === 'CORRECTION'
                          ? `Koreksi Absen ${formatDateIndo(req.targetDate)}`
                          : `Lembur ${formatDateIndo(req.overtimeDate)}`}
                    </p>
                  </div>
                  <StatusBadge status={req.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 13. PANEL ADMIN: PUSAT VERIFIKASI ABSENSI (SPLIT VIEW FOTO VS PETA)
// ============================================================================
function AdminVerifyView({
  attendanceLogs,
  empMap,
  branchMap,
  currentUser,
  notify,
  writeAudit,
  pushNotification,
  setConfirmState,
}) {
  const [filterStatus, setFilterStatus] = useState('PENDING_VERIFICATION');
  const [filterBranch, setFilterBranch] = useState('ALL');
  const [selectedId, setSelectedId] = useState(null);

  const filteredLogs = useMemo(() => {
    return attendanceLogs.filter((l) => {
      if (filterStatus !== 'ALL' && l.verificationStatus !== filterStatus) return false;
      if (filterBranch !== 'ALL' && l.branchId !== filterBranch) return false;
      if (currentUser.role === 'MANAGER') {
        const emp = empMap[l.employeeId];
        if (emp?.managerId !== currentUser.id && l.employeeId !== currentUser.id) return false;
      }
      return true;
    });
  }, [attendanceLogs, filterStatus, filterBranch, currentUser, empMap]);

  const selectedLog =
    filteredLogs.find((l) => l.id === selectedId) || filteredLogs[0] || null;
  const selectedEmp = selectedLog ? empMap[selectedLog.employeeId] : null;
  const selectedBranch = selectedLog ? branchMap[selectedLog.branchId] : null;

  const handleApproveLog = (log) => {
    setConfirmState({
      open: true,
      title: 'Konfirmasi & Setujui Kehadiran?',
      description: `Kehadiran ${empMap[log.employeeId]?.fullName || ''} tanggal ${formatDateIndo(
        log.attendanceDate
      )} akan disahkan sebagai ${log.status === 'DITOLAK' ? 'HADIR' : log.status}.`,
      confirmLabel: 'Setujui Kehadiran',
      onConfirm: async () => {
        try {
          const before = {
            verificationStatus: log.verificationStatus,
            status: log.status,
          };
          const after = {
            verificationStatus: 'APPROVED',
            status: log.status === 'DITOLAK' ? 'HADIR' : log.status,
            verifiedBy: currentUser.fullName,
            verifiedAt: new Date().toISOString(),
            rejectReason: '',
          };
          await updateDoc(publicDoc('attendance_logs', log.id), after);
          await writeAudit({
            action: 'VERIFY_APPROVE_ATTENDANCE',
            entityType: 'ATTENDANCE',
            entityId: log.id,
            reason: 'Disetujui setelah peninjauan foto selfie dan peta geofence.',
            beforeJson: before,
            afterJson: after,
          });
          await pushNotification({
            targetEmpId: log.employeeId,
            title: 'Presensi Dikonfirmasi HR',
            body: `Kehadiran Anda tanggal ${formatDateIndo(log.attendanceDate)} telah disetujui oleh ${currentUser.fullName}.`,
            category: 'APPROVED',
          });
          notify('Presensi berhasil dikonfirmasi dan disetujui.', 'success');
        } catch (err) {
          notify(`Gagal menyetujui: ${err.message}`, 'error');
        } finally {
          setConfirmState({ open: false });
        }
      },
    });
  };

  const handleRejectLog = (log) => {
    setConfirmState({
      open: true,
      title: 'Tolak Data Presensi?',
      description:
        'Presensi yang ditolak tidak dihitung sebagai hari hadir sah. Alasan penolakan wajib diisi dan akan dikirim ke karyawan.',
      confirmLabel: 'Tolak Presensi',
      danger: true,
      requireReason: true,
      reasonLabel: 'Alasan Penolakan (wajib)',
      onConfirm: async (reason) => {
        try {
          const before = {
            verificationStatus: log.verificationStatus,
            status: log.status,
          };
          const after = {
            verificationStatus: 'REJECTED',
            status: 'DITOLAK',
            verifiedBy: currentUser.fullName,
            verifiedAt: new Date().toISOString(),
            rejectReason: reason,
          };
          await updateDoc(publicDoc('attendance_logs', log.id), after);
          await writeAudit({
            action: 'VERIFY_REJECT_ATTENDANCE',
            entityType: 'ATTENDANCE',
            entityId: log.id,
            reason,
            beforeJson: before,
            afterJson: after,
          });
          await pushNotification({
            targetEmpId: log.employeeId,
            title: 'Presensi Ditolak',
            body: `Presensi tanggal ${formatDateIndo(log.attendanceDate)} ditolak oleh ${currentUser.fullName}. Alasan: ${reason}`,
            category: 'REJECTED',
          });
          notify('Presensi ditolak dan notifikasi dikirim ke karyawan.', 'info');
        } catch (err) {
          notify(`Gagal menolak: ${err.message}`, 'error');
        } finally {
          setConfirmState({ open: false });
        }
      },
    });
  };

  const uniqueBranches = Object.values(branchMap);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Pusat Konfirmasi & Verifikasi Absensi
          </h1>
          <p className="text-xs text-slate-500">
            Bandingkan foto selfie langsung terhadap posisi GPS dan radius kantor resmi.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="PENDING_VERIFICATION">Menunggu Verifikasi</option>
            <option value="AUTO_APPROVED">Terverifikasi Otomatis</option>
            <option value="APPROVED">Disetujui Manual</option>
            <option value="REJECTED">Ditolak</option>
            <option value="ALL">Semua Status</option>
          </select>
          <select
            value={filterBranch}
            onChange={(e) => setFilterBranch(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="ALL">Semua Cabang</option>
            {uniqueBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Tidak ada antrean pada filter ini"
          description="Seluruh catatan presensi yang dipilih sudah selesai ditinjau."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto pr-1">
            {filteredLogs.map((log) => {
              const emp = empMap[log.employeeId];
              const isSelected = selectedLog?.id === log.id;
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => setSelectedId(log.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {emp?.fullName || log.employeeId}
                      </p>
                      <p
                        className={`text-[11px] truncate tabular-nums ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {emp?.nip} · {formatDateIndo(log.attendanceDate)} ·{' '}
                        {formatTimeHM(log.clockInAt, branchMap[log.branchId]?.timezone)}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                        isSelected ? 'text-amber-300' : 'text-rose-700'
                      }`}
                    >
                      {formatDistance(log.clockInDistanceM)}
                    </span>
                  </div>
                  {(log.riskFlags || []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {log.riskFlags.map((flag) => (
                        <span
                          key={flag}
                          className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                            isSelected
                              ? 'bg-white/15 text-white'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {RISK_FLAG_LABELS[flag] || flag}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {selectedLog && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <AvatarBadge name={selectedEmp?.fullName || 'NK'} size="lg" dark />
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {selectedEmp?.fullName || selectedLog.employeeId}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {selectedEmp?.nip} · {selectedEmp?.position} · {selectedBranch?.name}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      <StatusBadge status={selectedLog.status} />
                      <StatusBadge status={selectedLog.verificationStatus} />
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleRejectLog(selectedLog)}
                    className="px-3.5 py-2 rounded-lg border border-rose-300 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1.5"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Tolak
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveLog(selectedLog)}
                    className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Setujui Kehadiran
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-800">
                    Foto Selfie Clock-In (
                    {formatTimeHM(selectedLog.clockInAt, selectedBranch?.timezone)})
                  </p>
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-60 flex items-center justify-center">
                    {selectedLog.clockInPhotoUrl ? (
                      <img
                        src={selectedLog.clockInPhotoUrl}
                        alt="Selfie karyawan"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-slate-400">Foto tidak tersedia</span>
                    )}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-800">
                    Posisi GPS vs Radius Kantor ({selectedBranch?.radiusMeters || 100} m)
                  </p>
                  {selectedBranch && (
                    <InteractiveGeoMap
                      centerLat={selectedBranch.latitude}
                      centerLng={selectedBranch.longitude}
                      radiusMeters={selectedBranch.radiusMeters}
                      userLat={selectedLog.clockInLat}
                      userLng={selectedLog.clockInLng}
                      userAccuracyM={selectedLog.clockInAccuracyM}
                      branchName={selectedBranch.name}
                      heightClass="h-60"
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                <div>
                  <p className="text-slate-500">Jarak Haversine</p>
                  <p className="font-semibold text-slate-900 tabular-nums mt-0.5">
                    {formatDistance(selectedLog.clockInDistanceM)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Akurasi GPS</p>
                  <p className="font-semibold text-slate-900 tabular-nums mt-0.5">
                    ±{selectedLog.clockInAccuracyM ?? '-'} m
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Drift Jam Perangkat</p>
                  <p className="font-semibold text-slate-900 tabular-nums mt-0.5">
                    {selectedLog.clientTimeDriftSec ?? 0} detik
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">ID Perangkat</p>
                  <p className="font-mono text-[11px] font-medium text-slate-800 mt-0.5 truncate">
                    {selectedLog.deviceInfo?.deviceId || '-'}
                  </p>
                </div>
              </div>

              {selectedLog.clockInNote && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <strong>Catatan Karyawan:</strong> {selectedLog.clockInNote}
                </div>
              )}

              {selectedLog.rejectReason && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <strong>Catatan Penolakan:</strong> {selectedLog.rejectReason}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 14. PANEL ADMIN: APPROVAL CENTER (Transaksi Atomik Saldo Cuti)
// ============================================================================
function AdminApprovalsView({
  requests,
  empMap,
  currentUser,
  isHrOrSuper,
  settings,
  notify,
  writeAudit,
  pushNotification,
  setConfirmState,
}) {
  const [tab, setTab] = useState('LEAVE');

  const scopedRequests = useMemo(() => {
    return requests.filter((r) => {
      if (r.type !== tab) return false;
      if (isHrOrSuper) return true;
      const emp = empMap[r.employeeId];
      return emp?.managerId === currentUser.id;
    });
  }, [requests, tab, isHrOrSuper, currentUser.id, empMap]);

  const countByType = (type) =>
    requests.filter((r) => {
      if (r.type !== type) return false;
      if (!['PENDING_MANAGER', 'PENDING_HR'].includes(r.status)) return false;
      if (isHrOrSuper) return true;
      return empMap[r.employeeId]?.managerId === currentUser.id;
    }).length;

  const canActOn = (req) => {
    if (req.status === 'PENDING_MANAGER') {
      return (
        isHrOrSuper ||
        (currentUser.role === 'MANAGER' && empMap[req.employeeId]?.managerId === currentUser.id)
      );
    }
    if (req.status === 'PENDING_HR') {
      return isHrOrSuper;
    }
    return false;
  };

  const handleApprove = (req) => {
    const emp = empMap[req.employeeId];
    const isFinalStep = true;
      req.status === 'PENDING_HR' ||
      Number(settings.approvalStages) === 1 ||
      (req.status === 'PENDING_MANAGER' && isHrOrSuper);

    setConfirmState({
      open: true,
      title: isFinalStep ? 'Setujui Final Pengajuan?' : 'Setujui Tahap 1 (Atasan)?',
      description: isFinalStep
        ? `Pengajuan ${emp?.fullName || ''} akan disahkan secara final${
            req.type === 'LEAVE' && req.leaveTypeCode === 'ANNUAL'
              ? ` dan memotong kuota cuti tahunan sebesar ${req.totalDays} hari secara atomik.`
              : req.type === 'CORRECTION'
                ? ' dan memperbarui catatan jam absensi terkait.'
                : '.'
          }`
        : `Pengajuan ${emp?.fullName || ''} akan diteruskan ke HR Admin untuk persetujuan akhir.`,
      confirmLabel: 'Setujui',
      onConfirm: async () => {
        try {
          if (!isFinalStep) {
            await updateDoc(publicDoc('requests', req.id), {
              status: 'PENDING_HR',
              managerApprovedBy: currentUser.id,
            });
            await writeAudit({
              action: 'APPROVE_STAGE_1',
              entityType: req.type,
              entityId: req.id,
              reason: 'Disetujui atasan langsung, diteruskan ke HR.',
              afterJson: { status: 'PENDING_HR' },
            });
            notify('Disetujui tahap 1 dan diteruskan ke HR Admin.', 'success');
          } else {
            if (req.type === 'LEAVE' && req.leaveTypeCode === 'ANNUAL') {
              await runTransaction(db, async (tx) => {
                const reqRef = publicDoc('requests', req.id);
                const empRef = publicDoc('employees', req.employeeId);
                const reqSnap = await tx.get(reqRef);
                const empSnap = await tx.get(empRef);
                if (!reqSnap.exists() || !empSnap.exists()) {
                  throw new Error('Data pengajuan atau karyawan tidak ditemukan.');
                }
                const rData = reqSnap.data();
                if (['APPROVED', 'REJECTED', 'CANCELLED'].includes(rData.status)) {
                  throw new Error('Pengajuan ini sudah diproses sebelumnya.');
                }
                const eData = empSnap.data();
                const quota = Number(eData.annualLeaveQuota || 12);
                const used = Number(eData.annualLeaveUsed || 0);
                const remaining = quota - used;
                if (remaining < Number(rData.totalDays || 0)) {
                  throw new Error(
                    `Kuota cuti tidak mencukupi (sisa ${remaining} hari, dibutuhkan ${rData.totalDays} hari).`
                  );
                }
                tx.update(empRef, { annualLeaveUsed: used + Number(rData.totalDays || 0) });
                tx.update(reqRef, {
                  status: 'APPROVED',
                  hrApprovedBy: currentUser.id,
                  reviewNote: `Disetujui final oleh ${currentUser.fullName}`,
                });
              });
            } else {
              await updateDoc(publicDoc('requests', req.id), {
                status: 'APPROVED',
                hrApprovedBy: currentUser.id,
                reviewNote: `Disetujui final oleh ${currentUser.fullName}`,
              });
            }

            if (req.type === 'CORRECTION') {
              const targetEmp = empMap[req.employeeId];
              const logId = `att-${req.employeeId}-${req.targetDate}`;
              const workMin = calculateWorkMinutes(
                `${req.targetDate}T${req.requestedClockIn}:00+07:00`,
                `${req.targetDate}T${req.requestedClockOut}:00+07:00`,
                60
              );
              await setDoc(
                publicDoc('attendance_logs', logId),
                {
                  id: logId,
                  employeeId: req.employeeId,
                  branchId: targetEmp?.branchId || 'branch-jkt',
                  shiftId: targetEmp?.shiftId || 'shift-reg',
                  attendanceDate: req.targetDate,
                  status: 'HADIR',
                  verificationStatus: 'APPROVED',
                  clockInAt: `${req.targetDate}T${req.requestedClockIn}:00+07:00`,
                  clockOutAt: `${req.targetDate}T${req.requestedClockOut}:00+07:00`,
                  clockInDistanceM: 0,
                  clockInAccuracyM: 0,
                  workMinutes: workMin,
                  lateMinutes: 0,
                  earlyLeaveMinutes: 0,
                  clockInNote: `Koreksi disetujui: ${req.reason}`,
                  riskFlags: ['MANUAL_BY_HR'],
                  verifiedBy: currentUser.fullName,
                  verifiedAt: new Date().toISOString(),
                  isManualEntry: true,
                },
                { merge: true }
              );
            }

            await writeAudit({
              action: 'APPROVE_FINAL_REQUEST',
              entityType: req.type,
              entityId: req.id,
              reason: `Disetujui final oleh ${currentUser.fullName}`,
              afterJson: { status: 'APPROVED' },
            });
            await pushNotification({
              targetEmpId: req.employeeId,
              title: 'Pengajuan Disetujui',
              body: `Pengajuan ${req.type === 'LEAVE' ? req.leaveTypeName : req.type} Anda telah disetujui oleh ${currentUser.fullName}.`,
              category: 'APPROVED',
            });
            notify('Pengajuan berhasil disetujui final.', 'success');
          }
        } catch (err) {
          notify(`Gagal memproses persetujuan: ${err.message}`, 'error');
        } finally {
          setConfirmState({ open: false });
        }
      },
    });
  };

  const handleReject = (req) => {
    setConfirmState({
      open: true,
      title: 'Tolak Pengajuan Karyawan?',
      description: 'Tuliskan alasan penolakan yang jelas untuk disampaikan ke karyawan.',
      confirmLabel: 'Tolak Pengajuan',
      danger: true,
      requireReason: true,
      onConfirm: async (reason) => {
        try {
          await updateDoc(publicDoc('requests', req.id), {
            status: 'REJECTED',
            reviewNote: reason,
          });
          await writeAudit({
            action: 'REJECT_REQUEST',
            entityType: req.type,
            entityId: req.id,
            reason,
            afterJson: { status: 'REJECTED' },
          });
          await pushNotification({
            targetEmpId: req.employeeId,
            title: 'Pengajuan Ditolak',
            body: `Pengajuan Anda ditolak oleh ${currentUser.fullName}. Alasan: ${reason}`,
            category: 'REJECTED',
          });
          notify('Pengajuan telah ditolak.', 'info');
        } catch (err) {
          notify(`Gagal menolak pengajuan: ${err.message}`, 'error');
        } finally {
          setConfirmState({ open: false });
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Approval Center</h1>
        <p className="text-xs text-slate-500">
          Alur persetujuan saat ini: <strong>1 Tahap (Langsung HR)</strong>
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'LEAVE', label: 'Cuti / Izin / Sakit' },
          { id: 'CORRECTION', label: 'Koreksi Absen' },
          { id: 'OVERTIME', label: 'Lembur' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-2 ${
              tab === t.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                tab === t.id ? 'bg-white text-slate-900' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {countByType(t.id)}
            </span>
          </button>
        ))}
      </div>

      {scopedRequests.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="Belum ada pengajuan pada kategori ini"
          description="Semua pengajuan karyawan akan muncul di sini sesuai hak akses Anda."
        />
      ) : (
        <div className="space-y-3">
          {scopedRequests.map((req) => {
            const emp = empMap[req.employeeId];
            return (
              <div
                key={req.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {emp?.fullName || req.employeeId}
                    </span>
                    <span className="text-xs text-slate-500">({emp?.nip})</span>
                    <StatusBadge status={req.status} />
                  </div>
                  <p className="text-xs font-medium text-slate-700 tabular-nums">
                    {req.type === 'LEAVE'
                      ? `${req.leaveTypeName} · ${formatDateIndo(req.startDate)} – ${formatDateIndo(req.endDate)} (${req.totalDays} hari kerja)`
                      : req.type === 'CORRECTION'
                        ? `Koreksi ${formatDateIndo(req.targetDate)} · Masuk ${req.requestedClockIn} – Pulang ${req.requestedClockOut}`
                        : `Lembur ${formatDateIndo(req.overtimeDate)} · ${req.startTime}–${req.endTime} (${formatDurationMinutes(req.durationMinutes)})`}
                  </p>
                  <p className="text-xs text-slate-600">{req.reason}</p>
                  {req.attachmentDataUrl && (
                    <a
                      href={req.attachmentDataUrl}
                      download={req.attachmentName || 'lampiran-surat'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:underline"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Lampiran: {req.attachmentName || 'Surat Pendukung'}
                    </a>
                  )}
                  {req.attachmentNote && (
                    <p className="text-[11px] text-sky-700">Lampiran: {req.attachmentNote}</p>
                  )}
                  {req.reviewNote && (
                    <p className="text-[11px] text-slate-500">Catatan: {req.reviewNote}</p>
                  )}
                </div>

                {canActOn(req) && (
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleReject(req)}
                      className="px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100"
                    >
                      Tolak
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(req)}
                      className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                    >
                      Setujui
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 15. PANEL ADMIN: REKAP MATRIKS + INPUT MANUAL HR
// ============================================================================
function AdminMatrixView({
  employees,
  attendanceLogs,
  requests,
  holidays,
  todayStr,
  branchMap,
  currentUser,
  isHrOrSuper,
  notify,
  writeAudit,
}) {
  const [month, setMonth] = useState(todayStr.slice(0, 7));
  const [filterBranch, setFilterBranch] = useState('ALL');
  const [search, setSearch] = useState('');
  const [manualModal, setManualModal] = useState(false);

  const [mEmpId, setMEmpId] = useState(employees[0]?.id || '');
  const [mDate, setMDate] = useState(todayStr);
  const [mIn, setMIn] = useState('08:00');
  const [mOut, setMOut] = useState('17:00');
  const [mStatus, setMStatus] = useState('HADIR');
  const [mReason, setMReason] = useState('');

  const daysInMonth = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return Array.from({ length: total }, (_, idx) => {
      const d = String(idx + 1).padStart(2, '0');
      return `${month}-${d}`;
    });
  }, [month]);

  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.holidayDate)), [holidays]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (filterBranch !== 'ALL' && e.branchId !== filterBranch) return false;
      if (q && !e.fullName.toLowerCase().includes(q) && !e.nip.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [employees, filterBranch, search]);

  const getCellCode = (empId, dStr) => {
    const dow = new Date(`${dStr}T12:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6 || holidaySet.has(dStr)) {
      return { code: 'L', cls: 'bg-slate-100 text-slate-400' };
    }
    const log = attendanceLogs.find((l) => l.employeeId === empId && l.attendanceDate === dStr);
    if (log) {
      if (log.status === 'DITOLAK') return { code: 'X', cls: 'bg-rose-100 text-rose-800' };
      if (log.verificationStatus === 'PENDING_VERIFICATION')
        return { code: 'P', cls: 'bg-amber-100 text-amber-900 font-bold' };
      if (log.status === 'TERLAMBAT') return { code: 'T', cls: 'bg-amber-50 text-amber-800' };
      return { code: 'H', cls: 'bg-emerald-50 text-emerald-800' };
    }
    const leave = requests.find(
      (r) =>
        r.type === 'LEAVE' &&
        r.status === 'APPROVED' &&
        r.employeeId === empId &&
        r.startDate <= dStr &&
        r.endDate >= dStr
    );
    if (leave) {
      const code =
        leave.leaveTypeCode === 'SICK' ? 'S' : leave.leaveTypeCode === 'ANNUAL' ? 'C' : 'I';
      return { code, cls: 'bg-sky-50 text-sky-800' };
    }
    if (dStr < todayStr) return { code: 'A', cls: 'bg-rose-50 text-rose-700' };
    return { code: '·', cls: 'text-slate-300' };
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (mReason.trim().length < 5) {
      notify('Alasan entri manual HR wajib diisi (min. 5 karakter).', 'warning');
      return;
    }
    try {
      const emp = employees.find((x) => x.id === mEmpId);
      const logId = `att-${mEmpId}-${mDate}`;
      const workMinutes = calculateWorkMinutes(
        `${mDate}T${mIn}:00+07:00`,
        `${mDate}T${mOut}:00+07:00`,
        60
      );
      await setDoc(publicDoc('attendance_logs', logId), {
        id: logId,
        employeeId: mEmpId,
        branchId: emp?.branchId || 'branch-jkt',
        shiftId: emp?.shiftId || 'shift-reg',
        attendanceDate: mDate,
        status: mStatus,
        verificationStatus: 'APPROVED',
        clockInAt: `${mDate}T${mIn}:00+07:00`,
        clockOutAt: `${mDate}T${mOut}:00+07:00`,
        clockInDistanceM: 0,
        clockInAccuracyM: 0,
        workMinutes,
        lateMinutes: 0,
        earlyLeaveMinutes: 0,
        clockInNote: `Manual HR: ${mReason.trim()}`,
        riskFlags: ['MANUAL_BY_HR'],
        verifiedBy: currentUser.fullName,
        verifiedAt: new Date().toISOString(),
        isManualEntry: true,
        idempotencyKey: `manual-${makeUuid()}`,
        createdAt: new Date().toISOString(),
      });
      await writeAudit({
        action: 'MANUAL_ATTENDANCE_ENTRY',
        entityType: 'ATTENDANCE',
        entityId: logId,
        reason: mReason.trim(),
        afterJson: { mDate, mIn, mOut, mStatus },
      });
      setManualModal(false);
      setMReason('');
      notify('Data absensi manual HR berhasil disimpan dan dicatat di Audit Log.', 'success');
    } catch (err) {
      notify(`Gagal menyimpan input manual: ${err.message}`, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Rekap Matriks Kehadiran</h1>
          <p className="text-xs text-slate-500">
            Kode: <strong>H</strong>=Hadir, <strong>T</strong>=Terlambat, <strong>P</strong>=Pending,{' '}
            <strong>C</strong>=Cuti, <strong>S</strong>=Sakit, <strong>I</strong>=Izin,{' '}
            <strong>A</strong>=Alpha, <strong>L</strong>=Libur
          </p>
        </div>
        {isHrOrSuper && (
          <button
            type="button"
            onClick={() => setManualModal(true)}
            className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Input Manual HR
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs tabular-nums"
        />
        <select
          value={filterBranch}
          onChange={(e) => setFilterBranch(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
        >
          <option value="ALL">Semua Cabang</option>
          {Object.values(branchMap).map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama atau NIP..."
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs w-52"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="sticky left-0 z-10 bg-slate-50 text-left font-semibold text-slate-700 px-3 py-2.5 border-r border-slate-200 min-w-[170px]">
                  Karyawan
                </th>
                {daysInMonth.map((d) => (
                  <th
                    key={d}
                    className="px-1 py-2 text-center font-medium text-slate-600 tabular-nums min-w-[28px]"
                  >
                    {Number(d.slice(8))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEmployees.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 border-r border-slate-200">
                    <p className="font-semibold text-slate-900 truncate">{emp.fullName}</p>
                    <p className="text-[10px] text-slate-500 tabular-nums">{emp.nip}</p>
                  </td>
                  {daysInMonth.map((dStr) => {
                    const cell = getCellCode(emp.id, dStr);
                    return (
                      <td key={dStr} className="p-0.5 text-center">
                        <span
                          className={`inline-flex items-center justify-center w-6 h-6 rounded text-[10px] font-medium tabular-nums ${cell.cls}`}
                          title={`${emp.fullName} · ${dStr}`}
                        >
                          {cell.code}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {manualModal && (
        <div className="fixed inset-0 z-[75] bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleManualSubmit}
            className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Input Absensi Manual HR</h3>
              <button type="button" onClick={() => setManualModal(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Karyawan</label>
              <select
                value={mEmpId}
                onChange={(e) => setMEmpId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nip} — {e.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  value={mDate}
                  onChange={(e) => setMDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={mStatus}
                  onChange={(e) => setMStatus(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="HADIR">HADIR</option>
                  <option value="TERLAMBAT">TERLAMBAT</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jam Masuk</label>
                <input
                  type="time"
                  value={mIn}
                  onChange={(e) => setMIn(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jam Pulang</label>
                <input
                  type="time"
                  value={mOut}
                  onChange={(e) => setMOut(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Wajib (Audit Trail)
              </label>
              <textarea
                rows={2}
                value={mReason}
                onChange={(e) => setMReason(e.target.value)}
                placeholder="Contoh: Dinas luar tanpa jaringan seluler, dikonfirmasi surat tugas."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setManualModal(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-medium"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                Simpan Manual
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 16. PANEL ADMIN: MASTER DATA KARYAWAN
// ============================================================================
function AdminEmployeesView({
  employees,
  branches,
  shifts,
  branchMap,
  shiftMap,
  notify,
  writeAudit,
  setConfirmState,
}) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [resetShareInfo, setResetShareInfo] = useState(null);
  const [form, setForm] = useState({
    nip: '',
    fullName: '',
    email: '',
    phone: '',
    department: DEPARTMENTS[0],
    position: '',
    role: 'EMPLOYEE',
    branchId: branches[0]?.id || '',
    shiftId: shifts[0]?.id || '',
    managerId: '',
    workMode: 'STRICT_WFO',
    annualLeaveQuota: 12,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter(
      (e) =>
        !q ||
        e.fullName.toLowerCase().includes(q) ||
        e.nip.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q)
    );
  }, [employees, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      nip: `NK-${Math.floor(200 + Math.random() * 799)}`,
      fullName: '',
      email: '',
      phone: '',
      department: DEPARTMENTS[0],
      position: '',
      role: 'EMPLOYEE',
      branchId: branches[0]?.id || '',
      shiftId: shifts[0]?.id || '',
      managerId: '',
      workMode: 'STRICT_WFO',
      annualLeaveQuota: 12,
    });
    setModalOpen(true);
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      nip: emp.nip,
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone || '',
      department: emp.department,
      position: emp.position,
      role: emp.role,
      branchId: emp.branchId,
      shiftId: emp.shiftId,
      managerId: emp.managerId || '',
      workMode: emp.workMode,
      annualLeaveQuota: emp.annualLeaveQuota ?? 12,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.nip.trim() || !form.fullName.trim() || !form.email.trim()) {
      notify('NIP, nama lengkap, dan email wajib diisi.', 'warning');
      return;
    }
    try {
      if (editing) {
        await updateDoc(publicDoc('employees', editing.id), {
          ...form,
          annualLeaveQuota: Number(form.annualLeaveQuota) || 12,
          managerId: form.managerId || null,
        });
        await writeAudit({
          action: 'UPDATE_EMPLOYEE',
          entityType: 'EMPLOYEE',
          entityId: editing.id,
          reason: `Pembaruan data ${form.fullName}`,
          afterJson: form,
        });
        notify('Data karyawan berhasil diperbarui.', 'success');
      } else {
        const dup = employees.find(
          (x) =>
            x.nip.toLowerCase() === form.nip.trim().toLowerCase() ||
            x.email.toLowerCase() === form.email.trim().toLowerCase()
        );
        if (dup) {
          notify('NIP atau email tersebut sudah terdaftar.', 'error');
          return;
        }
        const id = `emp-${makeUuid().slice(0, 8)}`;
        const salt = makeUuid().slice(0, 12);
        const pwHash = await hashPassword(DEMO_DEFAULT_PASSWORD, salt);
        await setDoc(publicDoc('employees', id), {
          id,
          ...form,
          annualLeaveQuota: Number(form.annualLeaveQuota) || 12,
          annualLeaveUsed: 0,
          managerId: form.managerId || null,
          employmentStatus: 'TETAP',
          joinDate: formatDateYMD(new Date()),
          isActive: true,
          passwordSalt: salt,
          passwordHash: pwHash,
          deviceBindingId: '',
          privacyConsentAt: null,
        });
        await writeAudit({
          action: 'CREATE_EMPLOYEE',
          entityType: 'EMPLOYEE',
          entityId: id,
          reason: `Menambahkan karyawan baru ${form.fullName}`,
          afterJson: { nip: form.nip, role: form.role },
        });
        notify(`Karyawan baru ditambahkan. Sandi awal: ${DEMO_DEFAULT_PASSWORD}`, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      notify(`Gagal menyimpan karyawan: ${err.message}`, 'error');
    }
  };

  const handleToggleActive = (emp) => {
    setConfirmState({
      open: true,
      title: emp.isActive ? 'Nonaktifkan Akun Karyawan?' : 'Aktifkan Kembali Akun?',
      description: emp.isActive
        ? `${emp.fullName} tidak akan dapat login atau absen lagi, namun data historis tetap disimpan untuk payroll.`
        : `${emp.fullName} akan kembali dapat masuk ke portal absensi.`,
      confirmLabel: emp.isActive ? 'Nonaktifkan' : 'Aktifkan',
      danger: emp.isActive,
      onConfirm: async () => {
        try {
          await updateDoc(publicDoc('employees', emp.id), { isActive: !emp.isActive });
          await writeAudit({
            action: emp.isActive ? 'DEACTIVATE_EMPLOYEE' : 'ACTIVATE_EMPLOYEE',
            entityType: 'EMPLOYEE',
            entityId: emp.id,
            reason: emp.isActive ? 'Offboarding / nonaktif HR' : 'Reaktivasi HR',
          });
          notify('Status akun karyawan diperbarui.', 'success');
        } catch (err) {
          notify(`Gagal mengubah status: ${err.message}`, 'error');
        } finally {
          setConfirmState({ open: false });
        }
      },
    });
  };

  const handleResetPassword = (emp) => {
    setConfirmState({
      open: true,
      title: 'Reset Kata Sandi & Perangkat?',
      description: `Kata sandi ${emp.fullName} akan direset ke "${DEMO_DEFAULT_PASSWORD}" dan binding perangkat akan dikosongkan. Notifikasi pengingat juga dikirim ke akun karyawan.`,
      confirmLabel: 'Reset Sekarang',
      onConfirm: async () => {
        try {
          const salt = makeUuid().slice(0, 12);
          const passwordHash = await hashPassword(DEMO_DEFAULT_PASSWORD, salt);
          await updateDoc(publicDoc('employees', emp.id), {
            passwordSalt: salt,
            passwordHash,
            deviceBindingId: '',
          });
          await writeAudit({
            action: 'RESET_PASSWORD_DEVICE',
            entityType: 'EMPLOYEE',
            entityId: emp.id,
            reason: 'Permintaan reset akses oleh HR',
          });

          const notifPayload = {
            targetEmpId: emp.id,
            title: 'Kata Sandi & Perangkat Direset',
            body: `Akses akun Anda telah direset oleh HR/Admin. Silakan segera ubah kata sandi sementara "${DEMO_DEFAULT_PASSWORD}" di menu Profil.`,
            category: 'SECURITY',
          };
          if (typeof pushNotification === 'function') {
            await pushNotification(notifPayload);
          } else {
            const notifId = `notif-${makeUuid().slice(0, 10)}`;
            await setDoc(publicDoc('notifications', notifId), {
              id: notifId,
              ...notifPayload,
              isRead: false,
              createdAt: new Date().toISOString(),
            });
          }

          const digits = String(emp.phone || '').replace(/\D/g, '');
          const waNumber = digits.startsWith('0')
            ? `62${digits.slice(1)}`
            : digits.startsWith('62')
              ? digits
              : digits
                ? `62${digits}`
                : '';
          const message = `Halo ${emp.fullName},\n\nKata sandi dan binding perangkat akun Absensi Anda (NIP: ${emp.nip}) telah direset oleh HR/Admin.\n\nEmail / NIP: ${emp.email}\nKata sandi sementara: ${DEMO_DEFAULT_PASSWORD}\n\nSilakan login kembali dan segera ubah kata sandi Anda melalui menu Profil.`;

          setResetShareInfo({
            fullName: emp.fullName,
            email: emp.email || '',
            phone: emp.phone || '',
            waNumber,
            message,
          });
          notify(`Kata sandi ${emp.fullName} berhasil direset.`, 'success');
        } catch (err) {
          notify(`Gagal reset akses: ${err.message}`, 'error');
        } finally {
          setConfirmState({ open: false });
        }
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Master Data Karyawan</h1>
          <p className="text-xs text-slate-500">
            Kelola akun, peran RBAC, cabang penugasan, mode lokasi, dan kuota cuti.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Tambah Karyawan
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama, NIP, atau email..."
          className="w-full bg-white rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left font-semibold px-4 py-3">Karyawan</th>
                <th className="text-left font-semibold px-3 py-3">Role</th>
                <th className="text-left font-semibold px-3 py-3">Cabang & Jam Kerja</th>
                <th className="text-left font-semibold px-3 py-3">Mode Lokasi</th>
                <th className="text-left font-semibold px-3 py-3">Sisa Cuti</th>
                <th className="text-left font-semibold px-3 py-3">Status</th>
                <th className="text-right font-semibold px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{emp.fullName}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {emp.nip} · {emp.email}
                    </p>
                  </td>
                  <td className="px-3 py-3 font-medium text-slate-700">
                    {ROLE_LABELS[emp.role]}
                  </td>
                  <td className="px-3 py-3 text-slate-600">
                    <p>{branchMap[emp.branchId]?.name || '-'}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      08:00 – 17:00 (Senin - Jumat)
                    </p>
                  </td>
                  <td className="px-3 py-3 text-slate-600">
                    {WORK_MODE_LABELS[emp.workMode]}
                  </td>
                  <td className="px-3 py-3 tabular-nums font-medium text-slate-800">
                    {Math.max(
                      0,
                      Number(emp.annualLeaveQuota || 12) - Number(emp.annualLeaveUsed || 0)
                    )}{' '}
                    / {emp.annualLeaveQuota || 12}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge
                      status={emp.isActive ? 'APPROVED' : 'REJECTED'}
                      label={emp.isActive ? 'Aktif' : 'Nonaktif'}
                    />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => openEdit(emp)}
                      className="p-1.5 rounded hover:bg-slate-200 text-slate-600"
                      title="Edit"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResetPassword(emp)}
                      className="p-1.5 rounded hover:bg-slate-200 text-slate-600"
                      title="Reset Sandi & Perangkat"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(emp)}
                      className="p-1.5 rounded hover:bg-rose-100 text-rose-700"
                      title={emp.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                    >
                      <Ban className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[75] bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Edit Data Karyawan' : 'Tambah Karyawan Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">NIP</label>
                <input
                  type="text"
                  value={form.nip}
                  onChange={(e) => setForm({ ...form, nip: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {Object.entries(ROLE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Kantor</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">No. HP</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Departemen</label>
                <select
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
                <input
                  type="text"
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Cabang</label>
                <select
                  value={form.branchId}
                  onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jam Kerja (Tetap · Tanpa Shift)
                </label>
                <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 tabular-nums">
                  08:00 – 17:00 (Senin – Jumat)
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mode Lokasi</label>
                <select
                  value={form.workMode}
                  onChange={(e) => setForm({ ...form, workMode: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs bg-white"
                >
                  {Object.entries(WORK_MODE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kuota Cuti</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={form.annualLeaveQuota}
                  onChange={(e) => setForm({ ...form, annualLeaveQuota: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                Simpan Karyawan
              </button>
            </div>
          </form>
        </div>
      )}
      {resetShareInfo && (
        <div className="fixed inset-0 z-[80] bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Kirim Info Reset ke Karyawan
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Akses <strong>{resetShareInfo.fullName}</strong> sudah direset. Kirimkan
                  kata sandi sementara melalui WhatsApp atau Email:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetShareInfo(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3 leading-relaxed">
              {resetShareInfo.message}
            </pre>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {resetShareInfo.waNumber ? (
                <a
                  href={`https://wa.me/${resetShareInfo.waNumber}?text=${encodeURIComponent(resetShareInfo.message)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold text-center"
                >
                  Kirim via WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="py-2.5 px-3 rounded-xl bg-slate-200 text-slate-500 text-xs font-semibold cursor-not-allowed"
                >
                  No. HP belum diisi
                </button>
              )}

              <a
                href={`mailto:${encodeURIComponent(resetShareInfo.email)}?subject=${encodeURIComponent('Reset Kata Sandi Akun Absensi')}&body=${encodeURIComponent(resetShareInfo.message)}`}
                className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold text-center"
              >
                Kirim via Email
              </a>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(resetShareInfo.message);
                    notify('Pesan berhasil disalin.', 'success');
                  } catch {
                    notify('Gagal menyalin pesan, silakan blok manual.', 'warning');
                  }
                }}
                className="text-xs font-semibold text-slate-700 hover:text-slate-900 underline"
              >
                Salin Pesan
              </button>
              <button
                type="button"
                onClick={() => setResetShareInfo(null)}
                className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 17. PANEL ADMIN: CABANG & GEOFENCE
// ============================================================================
function AdminBranchesView({ branches, notify, writeAudit }) {
  const [selectedId, setSelectedId] = useState(branches[0]?.id || null);
  const [form, setForm] = useState({
    id: null,
    name: '',
    address: '',
    latitude: -6.208763,
    longitude: 106.845599,
    radiusMeters: 100,
    maxAccuracyMeters: 100,
    timezone: 'Asia/Jakarta',
  });

  useEffect(() => {
    const found = branches.find((b) => b.id === selectedId);
    if (found) setForm({ ...found });
  }, [selectedId, branches]);

  const startNew = () => {
    setSelectedId(null);
    setForm({
      id: null,
      name: '',
      address: '',
      latitude: -6.9932,
      longitude: 110.4203,
      radiusMeters: 100,
      maxAccuracyMeters: 100,
      timezone: 'Asia/Jakarta',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      notify('Nama cabang wajib diisi.', 'warning');
      return;
    }
    try {
      const id = form.id || `branch-${makeUuid().slice(0, 8)}`;
      const payload = {
        id,
        name: form.name.trim(),
        address: form.address.trim(),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        radiusMeters: Number(form.radiusMeters) || 100,
        maxAccuracyMeters: Number(form.maxAccuracyMeters) || 100,
        timezone: form.timezone,
        isActive: true,
      };
      await setDoc(publicDoc('branches', id), payload);
      await writeAudit({
        action: form.id ? 'UPDATE_BRANCH_GEOFENCE' : 'CREATE_BRANCH_GEOFENCE',
        entityType: 'BRANCH',
        entityId: id,
        reason: `Konfigurasi geofence cabang ${payload.name} (${payload.radiusMeters}m)`,
        afterJson: payload,
      });
      setSelectedId(id);
      notify('Data cabang & radius geofence berhasil disimpan.', 'success');
    } catch (err) {
      notify(`Gagal menyimpan cabang: ${err.message}`, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Cabang & Radius Geofence</h1>
          <p className="text-xs text-slate-500">
            Atur titik pusat kantor resmi, radius validasi GPS, dan zona waktu cabang.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Cabang Baru
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 space-y-2">
          {branches.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedId(b.id)}
              className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                selectedId === b.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white border-slate-200 hover:border-slate-400'
              }`}
            >
              <p className="text-sm font-semibold">{b.name}</p>
              <p
                className={`text-[11px] mt-0.5 tabular-nums ${
                  selectedId === b.id ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Radius {b.radiusMeters} m · {getTzShortLabel(b.timezone)}
              </p>
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSave}
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Cabang</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Contoh: Kantor Cabang Bandung"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Zona Waktu</label>
              <select
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Lengkap</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <InteractiveGeoMap
            centerLat={form.latitude}
            centerLng={form.longitude}
            radiusMeters={Number(form.radiusMeters) || 100}
            branchName={form.name || 'Lokasi Cabang'}
            interactivePick
            onPickCoords={(lat, lng) =>
              setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))
            }
            heightClass="h-64"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Latitude</label>
              <input
                type="number"
                step="0.000001"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Longitude</label>
              <input
                type="number"
                step="0.000001"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Radius ({form.radiusMeters} m)
              </label>
              <input
                type="range"
                min={30}
                max={1000}
                step={10}
                value={form.radiusMeters}
                onChange={(e) => setForm({ ...form, radiusMeters: Number(e.target.value) })}
                className="w-full mt-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Batas Akurasi (m)
              </label>
              <input
                type="number"
                min={20}
                max={500}
                value={form.maxAccuracyMeters}
                onChange={(e) => setForm({ ...form, maxAccuracyMeters: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
            >
              Simpan Pengaturan Cabang
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// 18. PANEL ADMIN: SHIFT, LIBUR, PENGUMUMAN & KEBIJAKAN
// ============================================================================
function AdminSettingsView({
  shifts,
  holidays,
  settings,
  currentUser,
  notify,
  writeAudit,
}) {
  const [policy, setPolicy] = useState({ ...settings });
  const [newShift, setNewShift] = useState({
    code: '',
    name: '',
    startTime: '08:00',
    endTime: '17:00',
    graceMinutes: 15,
    isOvernight: false,
  });
  const [newHol, setNewHol] = useState({ holidayDate: '', name: '' });
  const [newAnn, setNewAnn] = useState({ title: '', content: '', category: 'HRD' });

  useEffect(() => setPolicy({ ...settings }), [settings]);

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    try {
      await setDoc(publicDoc('settings', 'global'), {
        ...policy,
        cutoffStartDay: Number(policy.cutoffStartDay) || 26,
        cutoffEndDay: Number(policy.cutoffEndDay) || 25,
        approvalStages: Number(policy.approvalStages) || 2,
        maxCorrectionDays: Number(policy.maxCorrectionDays) || 3,
        retentionDays: Number(policy.retentionDays) || 365,
        updatedAt: new Date().toISOString(),
      });
      await writeAudit({
        action: 'UPDATE_POLICY_SETTINGS',
        entityType: 'SETTINGS',
        entityId: 'global',
        reason: 'Pembaruan kebijakan global perusahaan',
        afterJson: policy,
      });
      notify('Kebijakan perusahaan berhasil disimpan.', 'success');
    } catch (err) {
      notify(`Gagal menyimpan kebijakan: ${err.message}`, 'error');
    }
  };

  const handleAddShift = async (e) => {
    e.preventDefault();
    if (!newShift.code.trim() || !newShift.name.trim()) return;
    const id = `shift-${makeUuid().slice(0, 6)}`;
    await setDoc(publicDoc('shifts', id), {
      id,
      code: newShift.code.toUpperCase(),
      name: newShift.name.trim(),
      startTime: newShift.startTime,
      endTime: newShift.endTime,
      breakMinutes: 60,
      graceMinutes: Number(newShift.graceMinutes) || 15,
      isOvernight: Boolean(newShift.isOvernight),
      isActive: true,
    });
    setNewShift({
      code: '',
      name: '',
      startTime: '08:00',
      endTime: '17:00',
      graceMinutes: 15,
      isOvernight: false,
    });
    notify('Shift baru ditambahkan.', 'success');
  };

  const handleAddHoliday = async (e) => {
    e.preventDefault();
    if (!newHol.holidayDate || !newHol.name.trim()) return;
    const id = `hol-${newHol.holidayDate}`;
    await setDoc(publicDoc('holidays', id), {
      id,
      holidayDate: newHol.holidayDate,
      name: newHol.name.trim(),
      isCollectiveLeave: false,
    });
    setNewHol({ holidayDate: '', name: '' });
    notify('Hari libur berhasil ditambahkan.', 'success');
  };

  const handleAddAnnouncement = async (e) => {
    e.preventDefault();
    if (!newAnn.title.trim() || !newAnn.content.trim()) return;
    const id = `ann-${makeUuid().slice(0, 8)}`;
    await setDoc(publicDoc('announcements', id), {
      id,
      title: newAnn.title.trim(),
      content: newAnn.content.trim(),
      category: newAnn.category,
      publishDate: formatDateYMD(new Date()),
      createdBy: currentUser.fullName,
    });
    setNewAnn({ title: '', content: '', category: 'HRD' });
    notify('Pengumuman baru berhasil dipublikasikan.', 'success');
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold text-slate-900">Shift, Hari Libur & Kebijakan</h1>

      <form
        onSubmit={handleSavePolicy}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-slate-900">Kebijakan Operasional Global</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nama Perusahaan
            </label>
            <input
              type="text"
              value={policy.companyName || ''}
              onChange={(e) => setPolicy({ ...policy, companyName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Alur Approval</label>
            <select
              value={policy.approvalStages}
              onChange={(e) => setPolicy({ ...policy, approvalStages: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value={2}>2 Tahap (Atasan → HR)</option>
              <option value={1}>1 Tahap (Langsung HR)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Retensi Foto (hari)
            </label>
            <input
              type="number"
              min={30}
              max={1095}
              value={policy.retentionDays}
              onChange={(e) => setPolicy({ ...policy, retentionDays: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cutoff Awal (tgl)
            </label>
            <input
              type="number"
              min={1}
              max={28}
              value={policy.cutoffStartDay}
              onChange={(e) => setPolicy({ ...policy, cutoffStartDay: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Cutoff Akhir (tgl)
            </label>
            <input
              type="number"
              min={1}
              max={31}
              value={policy.cutoffEndDay}
              onChange={(e) => setPolicy({ ...policy, cutoffEndDay: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 sm:col-span-2 pt-5">
            <input
              type="checkbox"
              checked={Boolean(policy.allowOutOfRadiusSubmission)}
              onChange={(e) =>
                setPolicy({ ...policy, allowOutOfRadiusSubmission: e.target.checked })
              }
              className="rounded border-slate-300"
            />
            Izinkan pengajuan absen luar radius (otomatis masuk verifikasi HR)
          </label>
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
        >
          Simpan Kebijakan
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Jam Kerja Operasional (Tetap)
          </h2>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1.5">
            <p className="text-sm font-semibold text-slate-900 tabular-nums">
              08:00 – 17:00 WIB (Tanpa Shift)
            </p>
            <p className="text-xs text-slate-600">
              Hari kerja aktif: <strong>Senin – Jumat</strong>
            </p>
            <p className="text-xs text-slate-500">
              Istirahat 60 menit · Toleransi keterlambatan 15 menit · Sabtu, Minggu &amp;
              Hari Libur Nasional otomatis libur.
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Kalender Hari Libur</h2>
          <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
            {holidays.map((h) => (
              <div key={h.id} className="py-2 flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-slate-900">{h.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 tabular-nums">
                    {formatDateIndo(h.holidayDate)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteDoc(publicDoc('holidays', h.id))}
                    className="text-slate-400 hover:text-rose-700"
                    title="Hapus"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <form
            onSubmit={handleAddHoliday}
            className="pt-3 border-t border-slate-100 flex flex-wrap gap-2"
          >
            <input
              type="date"
              value={newHol.holidayDate}
              onChange={(e) => setNewHol({ ...newHol, holidayDate: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
            />
            <input
              type="text"
              placeholder="Nama hari libur"
              value={newHol.name}
              onChange={(e) => setNewHol({ ...newHol, name: e.target.value })}
              className="flex-1 min-w-[140px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium"
            >
              Tambah
            </button>
          </form>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">Publikasi Pengumuman Perusahaan</h2>
        <form onSubmit={handleAddAnnouncement} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            placeholder="Judul pengumuman"
            value={newAnn.title}
            onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })}
            className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <select
            value={newAnn.category}
            onChange={(e) => setNewAnn({ ...newAnn, category: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option>HRD</option>
            <option>Payroll</option>
            <option>Operasional</option>
          </select>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 text-white text-xs font-medium py-2"
          >
            Terbitkan
          </button>
          <textarea
            rows={2}
            placeholder="Isi pengumuman untuk seluruh karyawan..."
            value={newAnn.content}
            onChange={(e) => setNewAnn({ ...newAnn, content: e.target.value })}
            className="sm:col-span-4 rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// 19. PANEL ADMIN: LAPORAN & EKSPOR PAYROLL (CSV / CETAK PDF)
// ============================================================================
function AdminReportsView({
  employees,
  attendanceLogs,
  requests,
  holidays,
  branchMap,
  todayStr,
  notify,
  writeAudit,
}) {
  const [fromDate, setFromDate] = useState(`${todayStr.slice(0, 7)}-01`);
  const [toDate, setToDate] = useState(todayStr);
  const [filterBranch, setFilterBranch] = useState('ALL');

  const effectiveWorkDays = calculateBusinessDays(fromDate, toDate, holidays);

  const reportRows = useMemo(() => {
    return employees
      .filter((e) => filterBranch === 'ALL' || e.branchId === filterBranch)
      .map((emp) => {
        const logs = attendanceLogs.filter(
          (l) =>
            l.employeeId === emp.id &&
            l.attendanceDate >= fromDate &&
            l.attendanceDate <= toDate &&
            l.status !== 'DITOLAK'
        );
        const lateLogs = logs.filter((l) => l.status === 'TERLAMBAT');
        const pendingLogs = logs.filter((l) => l.verificationStatus === 'PENDING_VERIFICATION');
        const totalLateMin = lateLogs.reduce((s, l) => s + Number(l.lateMinutes || 0), 0);
        const totalEarlyMin = logs.reduce((s, l) => s + Number(l.earlyLeaveMinutes || 0), 0);

        const approvedLeaves = requests.filter(
          (r) =>
            r.type === 'LEAVE' &&
            r.status === 'APPROVED' &&
            r.employeeId === emp.id &&
            r.startDate <= toDate &&
            r.endDate >= fromDate
        );
        const annualDays = approvedLeaves
          .filter((r) => r.leaveTypeCode === 'ANNUAL')
          .reduce((s, r) => s + Number(r.totalDays || 0), 0);
        const sickDays = approvedLeaves
          .filter((r) => r.leaveTypeCode === 'SICK')
          .reduce((s, r) => s + Number(r.totalDays || 0), 0);
        const otherLeaveDays = approvedLeaves
          .filter((r) => !['ANNUAL', 'SICK'].includes(r.leaveTypeCode))
          .reduce((s, r) => s + Number(r.totalDays || 0), 0);

        const overtimeMin = requests
          .filter(
            (r) =>
              r.type === 'OVERTIME' &&
              r.status === 'APPROVED' &&
              r.employeeId === emp.id &&
              r.overtimeDate >= fromDate &&
              r.overtimeDate <= toDate
          )
          .reduce((s, r) => s + Number(r.durationMinutes || 0), 0);

        const alpha = Math.max(
          0,
          effectiveWorkDays - logs.length - annualDays - sickDays - otherLeaveDays
        );

        return {
          nip: emp.nip,
          name: emp.fullName,
          department: emp.department,
          branch: branchMap[emp.branchId]?.name || '-',
          effectiveWorkDays,
          present: logs.length,
          lateCount: lateLogs.length,
          lateMinutes: totalLateMin,
          earlyMinutes: totalEarlyMin,
          pending: pendingLogs.length,
          annualDays,
          sickDays,
          otherLeaveDays,
          overtimeHours: (overtimeMin / 60).toFixed(1),
          alpha,
        };
      });
  }, [
    employees,
    attendanceLogs,
    requests,
    branchMap,
    fromDate,
    toDate,
    filterBranch,
    effectiveWorkDays,
  ]);

  const headers = [
    'NIP',
    'Nama',
    'Departemen',
    'Cabang',
    'Hari Kerja',
    'Hadir',
    'Jml Telat',
    'Mnt Telat',
    'Mnt Pulang Cepat',
    'Pending',
    'Cuti Tahunan',
    'Sakit',
    'Izin/Khusus',
    'Lembur (Jam)',
    'Alpha',
  ];

  const mappedMatrix = reportRows.map((r) => [
    r.nip,
    r.name,
    r.department,
    r.branch,
    r.effectiveWorkDays,
    r.present,
    r.lateCount,
    r.lateMinutes,
    r.earlyMinutes,
    r.pending,
    r.annualDays,
    r.sickDays,
    r.otherLeaveDays,
    r.overtimeHours,
    r.alpha,
  ]);

  const handleExportCsv = async () => {
    downloadCsvFile(`rekap_absensi_${fromDate}_${toDate}.csv`, headers, mappedMatrix);
    await writeAudit({
      action: 'EXPORT_PAYROLL_CSV',
      entityType: 'REPORT',
      entityId: `${fromDate}_${toDate}`,
      reason: `Ekspor CSV rekap kehadiran periode ${fromDate} s.d. ${toDate}`,
    });
    notify('File CSV siap Excel berhasil diunduh.', 'success');
  };

  const handlePrintPdf = async () => {
    const ok = printReportTable(
      'Rekap Kehadiran Siap Payroll',
      `Periode ${formatDateIndo(fromDate)} s.d. ${formatDateIndo(toDate)} · Hari kerja efektif: ${effectiveWorkDays} hari`,
      headers,
      mappedMatrix
    );
    if (!ok) {
      notify('Popup diblokir browser. Izinkan popup untuk mencetak PDF.', 'warning');
      return;
    }
    await writeAudit({
      action: 'EXPORT_PAYROLL_PDF',
      entityType: 'REPORT',
      entityId: `${fromDate}_${toDate}`,
      reason: `Cetak PDF rekap kehadiran periode ${fromDate} s.d. ${toDate}`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Laporan & Export Payroll</h1>
          <p className="text-xs text-slate-500 tabular-nums">
            Hari kerja efektif pada rentang terpilih: <strong>{effectiveWorkDays} hari</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handlePrintPdf}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Cetak / PDF
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV (Excel)
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs tabular-nums"
        />
        <span className="self-center text-xs text-slate-500">s.d.</span>
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs tabular-nums"
        />
        <select
          value={filterBranch}
          onChange={(e) => setFilterBranch(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
        >
          <option value="ALL">Semua Cabang</option>
          {Object.values(branchMap).map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left font-semibold whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mappedMatrix.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {row.map((val, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-3 py-2.5 whitespace-nowrap tabular-nums ${
                        cIdx === 1 ? 'font-semibold text-slate-900' : 'text-slate-700'
                      }`}
                    >
                      {val}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 20. PANEL ADMIN: AUDIT LOG (APPEND-ONLY)
// ============================================================================
function AdminAuditView({ auditLogs }) {
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter(
      (a) =>
        !q ||
        String(a.action).toLowerCase().includes(q) ||
        String(a.actorName).toLowerCase().includes(q) ||
        String(a.reason).toLowerCase().includes(q)
    );
  }, [auditLogs, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Audit Log Sistem</h1>
          <p className="text-xs text-slate-500">
            Catatan jejak perubahan permanen (append-only) untuk kepatuhan & transparansi HR.
          </p>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari aksi, aktor, atau alasan..."
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs w-60"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Waktu</th>
                <th className="text-left px-3 py-2.5 font-semibold">Aktor</th>
                <th className="text-left px-3 py-2.5 font-semibold">Aksi</th>
                <th className="text-left px-3 py-2.5 font-semibold">Alasan</th>
                <th className="text-right px-4 py-2.5 font-semibold">Snapshot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap tabular-nums">
                    {formatDateTimeIndo(item.createdAt)}
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-slate-900">{item.actorName}</p>
                    <p className="text-[10px] text-slate-500">
                      {ROLE_LABELS[item.actorRole] || item.actorRole}
                    </p>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
                      {item.action}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 max-w-xs truncate">{item.reason}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setDetail(item)}
                      className="text-xs font-medium text-slate-700 hover:text-slate-900 underline"
                    >
                      Lihat
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <div className="fixed inset-0 z-[75] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">{detail.action}</h3>
              <button type="button" onClick={() => setDetail(null)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              <strong>Aktor:</strong> {detail.actorName} ({detail.actorRole}) ·{' '}
              {formatDateTimeIndo(detail.createdAt)}
            </p>
            <p className="text-xs text-slate-600">
              <strong>Alasan:</strong> {detail.reason}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 overflow-x-auto">
                <p className="font-sans font-semibold text-slate-700 mb-1">Sebelum:</p>
                <pre>{JSON.stringify(detail.beforeJson, null, 2)}</pre>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 overflow-x-auto">
                <p className="font-sans font-semibold text-slate-700 mb-1">Sesudah:</p>
                <pre>{JSON.stringify(detail.afterJson, null, 2)}</pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}