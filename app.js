/**
 * BANDROS (Bandung Tour on Bus) — Sistem Pemesanan Tiket Bus Wisata
 * Fitur lengkap:
 * - Data operasional resmi Bandros Kota Bandung (Weekday 08.00-16.00, Weekend 08.00-19.00)
 * - 5 Koridor Warna (Kuning, Biru, Hijau, Pink, Ungu) & 3 Halte Resmi
 * - Sistem kuota kursi dinamis per jam (kapasitas 20 kursi/bus, tanpa denah nomor kursi)
 * - Filter Tanggal, Halte, Koridor, Sesi Waktu, Pencarian, Urutkan & Tipe Tiket (Single/Multi Trip)
 * - Validasi kode promo & form data pemesan
 * - Simulasi pembayaran penuh (QRIS, E-Wallet GoPay/OVO/DANA, Virtual Account) + Timer
 * - Penerbitan E-Ticket Digital (QR SVG unik + Unduh PNG Canvas) & persistensi localStorage
 */

document.addEventListener('DOMContentLoaded', () => {
  'use strict';

  // ==========================================================================
  // 1. OPERATIONAL DATA (BANDROS KOTA BANDUNG)
  // ==========================================================================
  const BUS_CAPACITY = 20;
  const SERVICE_FEE = 2500;
  const TICKET_PRICES = {
    single: { label: 'Single Trip', price: 20000, desc: '1 Rute Koridor' },
    multi: { label: 'Multi Trip', price: 40000, desc: 'Terusan Seharian' }
  };

  const SHELTERS = {
    'alun-alun': {
      id: 'alun-alun',
      name: 'Alun-Alun Bandung',
      address: 'Seberang Pendopo Wali Kota / Jl. Dalem Kaum'
    },
    'diponegoro': {
      id: 'diponegoro',
      name: 'Jl. Diponegoro (Museum Geologi)',
      address: 'Seberang Museum Geologi / Dekat Lapangan Gasibu'
    },
    'braga': {
      id: 'braga',
      name: 'Kawasan Braga',
      address: 'Simpang Tugu Maung Braga'
    }
  };

  const CORRIDORS = {
    kuning: {
      id: 'kuning',
      name: 'Rute Pusat Kota',
      theme: 'Pusat Kota & Taman Tematik',
      duration: 45,
      mainShelter: 'alun-alun',
      stops: [
        'Alun-Alun Bandung',
        'Jl. Braga & Asia Afrika',
        'Taman Foto Bandung',
        'Taman Cibeunying & Superhero',
        'Gedung Sate / Lapangan Gasibu',
        'Gedung Merdeka (Kembali ke Alun-Alun)'
      ]
    },
    biru: {
      id: 'biru',
      name: 'Rute Selatan',
      theme: 'Selatan, Sejarah & Kerajinan',
      duration: 45,
      mainShelter: 'alun-alun',
      stops: [
        'Alun-Alun Bandung',
        'Jl. Otto Iskandardinata',
        'Museum Sri Baduga / Tegallega',
        'Sentra Sepatu Cibaduyut',
        'Taman Leuwi Panjang & Regol',
        'Kawasan Buahbatu (Kembali ke Alun-Alun)'
      ]
    },
    hijau: {
      id: 'hijau',
      name: 'Rute Barat',
      theme: 'Barat, Pecinan & Pendidikan',
      duration: 45,
      mainShelter: 'alun-alun',
      stops: [
        'Alun-Alun Bandung',
        'Pasar Baru Trade Center',
        'Pecinan / China Town Bandung',
        'Pasirkaliki & Alun-Alun Cicendo',
        'Kawasan Sukajadi & Setiabudi',
        'UPI Bandung (Kembali ke Alun-Alun)'
      ]
    },
    pink: {
      id: 'pink',
      name: 'Rute Utara',
      theme: 'Utara, Wisata Alam & Belanja',
      duration: 45,
      mainShelter: 'alun-alun',
      stops: [
        'Alun-Alun Bandung',
        'Jl. Diponegoro (Museum Geologi)',
        'Lapangan Gasibu & Gedung Sate',
        'Taman Pasupati & Cikapayang Dago',
        'Teras Cihampelas & Babakan Siliwangi',
        'Taman Budaya Dago (Kembali ke Alun-Alun)'
      ]
    },
    ungu: {
      id: 'ungu',
      name: 'Rute Timur',
      theme: 'Timur, Edukasi & Budaya Sunda',
      duration: 45,
      mainShelter: 'alun-alun',
      stops: [
        'Alun-Alun Bandung',
        'Jl. Diponegoro & PUSDAI Jawa Barat',
        'Jl. Supratman & Antapani',
        'Alun-Alun Ujungberung',
        'Saung Angklung Udjo',
        'Jl. Ahmad Yani (Kembali ke Alun-Alun)'
      ]
    }
  };

  const PROMO_CODES = [
    {
      code: 'BANDROS10',
      title: 'Diskon 10% Semua Rute',
      desc: 'Potongan 10% dari total harga tiket Bandros untuk semua koridor.',
      minQty: 1,
      calculateDiscount: (subtotal) => Math.round(subtotal * 0.1)
    },
    {
      code: 'WISATABDG',
      title: 'Hemat Rp5.000 Rombongan',
      desc: 'Potongan langsung Rp5.000 dengan minimal pemesanan 2 tiket.',
      minQty: 2,
      calculateDiscount: () => 5000
    },
    {
      code: 'AKHIRPEKAN',
      title: 'Gratis Biaya Layanan',
      desc: 'Bebas biaya layanan & asuransi perjalanan senilai Rp2.500.',
      minQty: 1,
      waiveFee: true,
      calculateDiscount: () => 0
    }
  ];

  // Full hourly operational schedule template (08.00 - 16.00 weekday, 08.00 - 19.00 weekend)
  // Saat ini seluruh keberangkatan dilayani dari Halte Alun-Alun Bandung dengan kuota awal 0/20 terisi
  const SCHEDULE_TEMPLATES = [
    { id: 'sch-0800-kuning', hour: '08.00', arrival: '08.45', corridor: 'kuning', shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-0800-pink',   hour: '08.00', arrival: '08.45', corridor: 'pink',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-0900-biru',   hour: '09.00', arrival: '09.45', corridor: 'biru',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-0900-ungu',   hour: '09.00', arrival: '09.45', corridor: 'ungu',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1000-kuning', hour: '10.00', arrival: '10.45', corridor: 'kuning', shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1000-hijau',  hour: '10.00', arrival: '10.45', corridor: 'hijau',  shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1100-pink',   hour: '11.00', arrival: '11.45', corridor: 'pink',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1100-biru',   hour: '11.00', arrival: '11.45', corridor: 'biru',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1200-kuning', hour: '12.00', arrival: '12.45', corridor: 'kuning', shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1200-ungu',   hour: '12.00', arrival: '12.45', corridor: 'ungu',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1300-hijau',  hour: '13.00', arrival: '13.45', corridor: 'hijau',  shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1300-pink',   hour: '13.00', arrival: '13.45', corridor: 'pink',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1400-kuning', hour: '14.00', arrival: '14.45', corridor: 'kuning', shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1400-biru',   hour: '14.00', arrival: '14.45', corridor: 'biru',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1500-ungu',   hour: '15.00', arrival: '15.45', corridor: 'ungu',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1500-hijau',  hour: '15.00', arrival: '15.45', corridor: 'hijau',  shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1600-kuning', hour: '16.00', arrival: '16.45', corridor: 'kuning', shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    { id: 'sch-1600-pink',   hour: '16.00', arrival: '16.45', corridor: 'pink',   shelter: 'alun-alun', weekendOnly: false, baseBooked: 0 },
    // Weekend Night Sessions (Bandros Malam)
    { id: 'sch-1700-kuning', hour: '17.00', arrival: '17.45', corridor: 'kuning', shelter: 'alun-alun', weekendOnly: true, baseBooked: 0 },
    { id: 'sch-1800-pink',   hour: '18.00', arrival: '18.45', corridor: 'pink',   shelter: 'alun-alun', weekendOnly: true, baseBooked: 0 },
    { id: 'sch-1900-kuning', hour: '19.00', arrival: '19.45', corridor: 'kuning', shelter: 'alun-alun', weekendOnly: true, baseBooked: 0 }
  ];

  // ==========================================================================
  // 2. DATE GENERATION & LOCALSTORAGE PERSISTENCE
  // ==========================================================================
  const STORAGE_TICKETS_KEY = 'bandros_v4_tickets';
  const STORAGE_BOOKINGS_KEY = 'bandros_v4_bookings';

  function buildUpcomingDates(count = 7) {
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const fullDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const result = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);

    for (let i = 0; i < count; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const iso = `${yyyy}-${mm}-${dd}`;
      const dow = d.getDay();
      const isWeekend = dow === 0 || dow === 6;
      result.push({
        iso,
        shortDay: i === 0 ? 'Hari Ini' : dayNames[dow],
        shortDate: `${d.getDate()} ${months[d.getMonth()]}`,
        fullLabel: `${fullDays[dow]}, ${d.getDate()} ${months[d.getMonth()]} ${yyyy}`,
        isWeekend
      });
    }
    return result;
  }

  const UPCOMING_DATES = buildUpcomingDates(7);

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  function initStorageIfEmpty() {
    // Clean up legacy seed storage keys so first load starts completely empty
    ['bandros_v2_tickets', 'bandros_v2_bookings', 'bandros_v3_tickets', 'bandros_v3_bookings'].forEach(k => {
      try { localStorage.removeItem(k); } catch {}
    });

    const existingTickets = loadJSON(STORAGE_TICKETS_KEY, null);
    const existingBookings = loadJSON(STORAGE_BOOKINGS_KEY, null);

    if (existingTickets === null) {
      saveJSON(STORAGE_TICKETS_KEY, []);
    }
    if (existingBookings === null) {
      saveJSON(STORAGE_BOOKINGS_KEY, {});
    }
  }

  initStorageIfEmpty();

  // ==========================================================================
  // 3. APPLICATION STATE
  // ==========================================================================
  const state = {
    currentView: 'beranda',
    currentStep: 1,
    selectedDateISO: UPCOMING_DATES[0].iso,
    ticketType: 'single',
    ticketQty: 1,
    filterShelter: 'alun-alun',
    filterCorridor: 'all',
    filterTime: 'all',
    searchQuery: '',
    sortBy: 'time-asc',
    selectedScheduleId: null,
    appliedPromo: null,
    passenger: {
      fullname: '',
      phone: '',
      email: '',
      notes: ''
    },
    paymentMethod: 'qris',
    ewalletProvider: 'GoPay',
    vaProvider: 'BCA VA',
    vaPrefix: '88019',
    countdownSeconds: 600,
    countdownInterval: null,
    ticketFilter: 'all',
    pendingCancelCode: null,
    tickets: loadJSON(STORAGE_TICKETS_KEY, []),
    bookedSeatsMap: loadJSON(STORAGE_BOOKINGS_KEY, {})
  };

  // ==========================================================================
  // 4. UTILITIES (Formatting, Escaping, Quota, Pricing, QR Generator)
  // ==========================================================================
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRupiah(amount) {
    return 'Rp' + Number(amount).toLocaleString('id-ID');
  }

  function getDateInfo(iso) {
    return UPCOMING_DATES.find(d => d.iso === iso) || UPCOMING_DATES[0];
  }

  function getRemainingQuota(dateISO, schedule) {
    const key = `${dateISO}__${schedule.id}`;
    const userBooked = state.bookedSeatsMap[key] || 0;
    const remaining = BUS_CAPACITY - schedule.baseBooked - userBooked;
    return Math.max(0, Math.min(BUS_CAPACITY, remaining));
  }

  function getSchedulesForDate(dateISO) {
    const dateInfo = getDateInfo(dateISO);
    return SCHEDULE_TEMPLATES
      .filter(s => dateInfo.isWeekend || !s.weekendOnly)
      .map(s => {
        const corridor = CORRIDORS[s.corridor];
        const shelter = SHELTERS[s.shelter];
        const remaining = getRemainingQuota(dateISO, s);
        return {
          ...s,
          corridorObj: corridor,
          shelterObj: shelter,
          remaining
        };
      });
  }

  function getFilteredSchedules() {
    let list = getSchedulesForDate(state.selectedDateISO);

    if (state.filterShelter !== 'all') {
      list = list.filter(s => s.shelter === state.filterShelter);
    }
    if (state.filterCorridor !== 'all') {
      list = list.filter(s => s.corridor === state.filterCorridor);
    }
    if (state.filterTime !== 'all') {
      list = list.filter(s => {
        const h = parseInt(s.hour.split('.')[0], 10);
        if (state.filterTime === 'pagi') return h >= 8 && h <= 11;
        if (state.filterTime === 'siang') return h >= 12 && h <= 15;
        if (state.filterTime === 'sore') return h >= 16 && h <= 19;
        return true;
      });
    }
    if (state.searchQuery.trim() !== '') {
      const q = state.searchQuery.toLowerCase().trim();
      list = list.filter(s => {
        const hay = [
          s.hour,
          s.corridorObj.name,
          s.corridorObj.theme,
          s.shelterObj.name,
          ...s.corridorObj.stops
        ].join(' ').toLowerCase();
        return hay.includes(q);
      });
    }

    if (state.sortBy === 'time-asc') {
      list.sort((a, b) => a.hour.localeCompare(b.hour));
    } else if (state.sortBy === 'time-desc') {
      list.sort((a, b) => b.hour.localeCompare(a.hour));
    } else if (state.sortBy === 'quota-desc') {
      list.sort((a, b) => b.remaining - a.remaining);
    }

    return list;
  }

  function ensureValidSelectedSchedule() {
    const allForDate = getSchedulesForDate(state.selectedDateISO);
    const current = allForDate.find(s => s.id === state.selectedScheduleId);
    if (current && current.remaining >= state.ticketQty) {
      return current;
    }
    const filtered = getFilteredSchedules().find(s => s.remaining >= state.ticketQty);
    if (filtered) {
      state.selectedScheduleId = filtered.id;
      return filtered;
    }
    const anyAvailable = allForDate.find(s => s.remaining > 0);
    state.selectedScheduleId = anyAvailable ? anyAvailable.id : null;
    return anyAvailable || null;
  }

  function calculateTotals() {
    const unitPrice = TICKET_PRICES[state.ticketType].price;
    const subtotal = unitPrice * state.ticketQty;
    let discount = 0;
    let serviceFee = SERVICE_FEE;

    if (state.appliedPromo) {
      if (state.ticketQty >= state.appliedPromo.minQty) {
        discount = state.appliedPromo.calculateDiscount(subtotal);
        if (state.appliedPromo.waiveFee) {
          serviceFee = 0;
        }
      } else {
        // Promo no longer eligible because qty dropped
        state.appliedPromo = null;
      }
    }

    const total = Math.max(0, subtotal - discount + serviceFee);
    return { unitPrice, subtotal, discount, serviceFee, total };
  }

  let toastTimeout = null;
  function showToast(msg) {
    const toast = document.getElementById('toast-notif');
    const toastMsg = document.getElementById('toast-msg');
    if (!toast || !toastMsg) return;
    toastMsg.textContent = msg;
    toast.setAttribute('aria-hidden', 'false');
    toast.classList.add('is-visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toast.classList.remove('is-visible');
      toast.setAttribute('aria-hidden', 'true');
    }, 2800);
  }

  // Deterministic 21x21 QR Code Matrix Generator (visual & unique per booking code)
  function generateQrMatrix(seedText) {
    const size = 21;
    const grid = Array.from({ length: size }, () => Array(size).fill(false));

    function drawFinder(r0, c0) {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = isOuter || isInner;
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Deterministic hash stream from seedText
    let h = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      h ^= seedText.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= size - 8;
        const inBottomLeft = r >= size - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;

        if (r === 6 || c === 6) {
          grid[r][c] = (r + c) % 2 === 0;
          continue;
        }

        h ^= (r * 31 + c * 17);
        h = Math.imul(h, 16777619);
        grid[r][c] = ((h >>> 0) % 10) < 5;
      }
    }
    return grid;
  }

  function renderQrSvg(seedText, pxSize = 132) {
    const grid = generateQrMatrix(seedText);
    const size = grid.length;
    const cell = pxSize / size;
    let rects = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c]) {
          rects += `<rect x="${(c * cell).toFixed(2)}" y="${(r * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" fill="#1c3158"/>`;
        }
      }
    }
    return `<svg width="${pxSize}" height="${pxSize}" viewBox="0 0 ${pxSize} ${pxSize}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="QR Code ${escapeHtml(seedText)}"><rect width="${pxSize}" height="${pxSize}" fill="#ffffff"/>${rects}</svg>`;
  }

  // ==========================================================================
  // 5. NAVIGATION & VIEW SWITCHING
  // ==========================================================================
  const NAV_VIEW_INDEX = { beranda: 0, rute: 1, tiket: 2, promo: 3 };
  const desktopNavLinks = document.getElementById('desktop-nav-links');

  function switchAppView(viewId) {
    state.currentView = viewId;

    if (desktopNavLinks && Object.prototype.hasOwnProperty.call(NAV_VIEW_INDEX, viewId)) {
      desktopNavLinks.style.setProperty('--active-idx', String(NAV_VIEW_INDEX[viewId]));
    }

    document.querySelectorAll('.page-view').forEach(sec => {
      sec.classList.toggle('active', sec.id === `view-${viewId}`);
    });

    document.querySelectorAll('[data-nav-view]').forEach(el => {
      if (el.classList.contains('nav-brand')) return;
      el.classList.toggle('active', el.getAttribute('data-nav-view') === viewId);
    });

    if (viewId === 'rute') {
      renderCorridorsDetailView();
      renderFullTimetable();
    } else if (viewId === 'tiket') {
      renderMyTickets();
    } else if (viewId === 'promo') {
      renderPromoVouchers();
    } else if (viewId === 'beranda') {
      renderScheduleList();
      renderOrderSummary();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.querySelectorAll('[data-nav-view]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = link.getAttribute('data-nav-view');
      switchAppView(target);
    });
  });

  // Preview Switcher (Desktop vs Mobile)
  const viewSwitcher = document.getElementById('view-switcher');
  const btnModeDesktop = document.getElementById('btn-mode-desktop');
  const btnModeMobile = document.getElementById('btn-mode-mobile');

  function setPreviewMode(mode) {
    const isMobilePreview = mode === 'mobile';
    document.body.classList.toggle('preview-mobile', isMobilePreview);
    if (viewSwitcher) viewSwitcher.style.setProperty('--active-idx', isMobilePreview ? '1' : '0');
    if (btnModeDesktop) btnModeDesktop.classList.toggle('active', !isMobilePreview);
    if (btnModeMobile) btnModeMobile.classList.toggle('active', isMobilePreview);
  }

  if (btnModeDesktop) btnModeDesktop.addEventListener('click', () => setPreviewMode('desktop'));
  if (btnModeMobile) btnModeMobile.addEventListener('click', () => setPreviewMode('mobile'));

  // Share button
  const btnShareApp = document.getElementById('btn-share-app');
  if (btnShareApp) {
    btnShareApp.addEventListener('click', () => {
      const shareData = {
        title: 'Bandros — Tiket Bus Wisata Kota Bandung',
        text: 'Pesan tiket Bandros Kota Bandung online! Cek jadwal, koridor warna, dan sisa kuota kursi.',
        url: window.location.href
      };
      if (navigator.share) {
        navigator.share(shareData).catch(() => {});
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(window.location.href).then(() => {
          showToast('Tautan pemesanan Bandros disalin ke clipboard!');
        }).catch(() => {
          showToast('Siap dibagikan: Bandros Kota Bandung');
        });
      } else {
        showToast('Tautan pemesanan Bandros siap dibagikan!');
      }
    });
  }

  // ==========================================================================
  // 6. STEPPER MANAGEMENT (Step 1 -> Step 2 -> Step 3)
  // ==========================================================================
  function goToBookingStep(step) {
    const step1Err = document.getElementById('step1-action-error');
    if (step1Err) step1Err.textContent = '';

    if (step === 2 || step === 3) {
      const sched = ensureValidSelectedSchedule();
      if (!sched || sched.remaining < state.ticketQty) {
        const msg = 'Pilih jadwal dengan sisa kuota mencukupi atau kurangi jumlah penumpang.';
        if (step1Err) step1Err.textContent = msg;
        showToast(msg);
        const firstCard = document.querySelector('#schedule-list .schedule-card');
        if (firstCard) firstCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
    if (step === 3 && !validatePassengerForm(true)) {
      showToast('Lengkapi data pemesan yang bertanda merah terlebih dahulu.');
      if (state.currentStep !== 2) {
        goToBookingStep(2);
        validatePassengerForm(true);
      }
      return;
    }

    state.currentStep = step;

    document.querySelectorAll('.booking-step').forEach(el => {
      el.classList.toggle('active', el.id === `booking-step-${step}`);
    });

    const node1 = document.getElementById('step-node-1');
    const node2 = document.getElementById('step-node-2');
    const node3 = document.getElementById('step-node-3');
    const conn1 = document.getElementById('step-conn-1');
    const conn2 = document.getElementById('step-conn-2');

    if (node1 && node2 && node3 && conn1 && conn2) {
      node1.className = `step-node ${step === 1 ? 'active' : 'completed'}`;
      node2.className = `step-node ${step === 2 ? 'active' : (step > 2 ? 'completed' : '')}`;
      node3.className = `step-node ${step === 3 ? 'active' : ''}`;
      conn1.className = `step-connector ${step > 1 ? 'completed' : ''}`;
      conn2.className = `step-connector ${step > 2 ? 'completed' : ''}`;
    }

    if (step === 2) {
      renderSidebarSummary('step2-summary-sidebar');
    } else if (step === 3) {
      renderSidebarSummary('step3-summary-sidebar');
      renderCheckoutPaymentDetails();
      startPaymentCountdown();
    } else {
      stopPaymentCountdown();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.querySelectorAll('[data-goto-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetStep = parseInt(btn.getAttribute('data-goto-step'), 10);
      if (targetStep <= state.currentStep) {
        goToBookingStep(targetStep);
      } else if (targetStep === 2) {
        goToBookingStep(2);
      } else if (targetStep === 3) {
        goToBookingStep(3);
      }
    });
  });

  // ==========================================================================
  // 7. RENDERING BERANDA: DATES, SCHEDULES, ORDER SUMMARY
  // ==========================================================================
  function renderDateStrip() {
    const strip = document.getElementById('date-strip');
    if (!strip) return;

    strip.innerHTML = UPCOMING_DATES.map(d => {
      const active = d.iso === state.selectedDateISO ? 'active' : '';
      const weekendCls = d.isWeekend ? 'is-weekend' : '';
      const badgeText = d.isWeekend ? 's.d. 19.00' : 'Reguler';
      return `
        <button type="button" class="date-chip ${active} ${weekendCls}" data-date-iso="${d.iso}" role="option" aria-selected="${d.iso === state.selectedDateISO}">
          <span class="dc-day">${escapeHtml(d.shortDay)}</span>
          <span class="dc-num">${escapeHtml(d.shortDate)}</span>
          <span class="dc-badge">${badgeText}</span>
        </button>
      `;
    }).join('');

    strip.querySelectorAll('.date-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedDateISO = btn.getAttribute('data-date-iso');
        const info = getDateInfo(state.selectedDateISO);
        const heroOps = document.getElementById('hero-ops-hours');
        if (heroOps) {
          heroOps.textContent = info.isWeekend
            ? 'Operasional Akhir Pekan: 08.00 – 19.00 WIB'
            : 'Operasional Hari Kerja: 08.00 – 16.00 WIB';
        }
        renderDateStrip();
        renderScheduleList();
        renderOrderSummary();
      });
    });

    const selectedInfo = getDateInfo(state.selectedDateISO);
    const heroOps = document.getElementById('hero-ops-hours');
    if (heroOps) {
      heroOps.textContent = selectedInfo.isWeekend
        ? 'Operasional Akhir Pekan: 08.00 – 19.00 WIB'
        : 'Operasional Hari Kerja: 08.00 – 16.00 WIB';
    }
  }

  function renderScheduleList() {
    const container = document.getElementById('schedule-list');
    const countLabel = document.getElementById('schedule-result-count');
    if (!container) return;

    const list = getFilteredSchedules();
    const activeSched = ensureValidSelectedSchedule();

    if (countLabel) {
      countLabel.textContent = `${list.length} jadwal keberangkatan ditemukan`;
    }

    if (list.length === 0) {
      container.innerHTML = `
        <div class="empty-state-box">
          <h3>Tidak Ada Jadwal yang Cocok</h3>
          <p>Coba ubah kata kunci pencarian atau sesi waktu keberangkatan untuk melihat jadwal tersedia.</p>
          <button type="button" class="btn-outlined" id="btn-reset-all-filters">Reset Semua Filter</button>
        </div>
      `;
      const resetBtn = document.getElementById('btn-reset-all-filters');
      if (resetBtn) {
        resetBtn.addEventListener('click', resetAllScheduleFilters);
      }
      return;
    }

    const unitPrice = TICKET_PRICES[state.ticketType].price;

    container.innerHTML = list.map(item => {
      const isFull = item.remaining === 0;
      const isInsufficient = !isFull && item.remaining < state.ticketQty;
      const isSelected = !isFull && !isInsufficient && activeSched && activeSched.id === item.id;

      const bookedCount = BUS_CAPACITY - item.remaining;
      let quotaClass = 'avail';
      let quotaText = `${bookedCount}/${BUS_CAPACITY} Terisi (Sisa ${item.remaining} Kursi)`;
      if (isFull) {
        quotaClass = 'full';
        quotaText = `Penuh (${BUS_CAPACITY}/${BUS_CAPACITY} Terisi)`;
      } else if (item.remaining <= 5) {
        quotaClass = 'low';
        quotaText = `${bookedCount}/${BUS_CAPACITY} Terisi (Sisa ${item.remaining} Kursi)`;
      }

      const nightBadge = item.weekendOnly
        ? `<span class="night-badge">Bandros Malam</span>`
        : '';

      const btnText = isFull
        ? 'Kuota Penuh'
        : isInsufficient
          ? `Sisa ${item.remaining} Kursi`
          : isSelected
            ? 'Jadwal Terpilih'
            : 'Pilih Jadwal';

      return `
        <article class="schedule-card ${isSelected ? 'selected' : ''} ${isFull ? 'is-full' : ''}" data-schedule-id="${item.id}">
          <div class="sc-top-row">
            <div class="sc-corridor-badges">
              <span class="corridor-pill neutral">
                ${escapeHtml(item.corridorObj.name)}
              </span>
              ${nightBadge}
            </div>
            <span class="quota-badge ${quotaClass}">${quotaText}</span>
          </div>

          <div class="sc-main-grid">
            <div class="sc-time-block">
              <div class="sc-hour-group">
                <span class="sc-hour">${item.hour}</span>
                <span class="sc-shelter">${escapeHtml(item.shelterObj.name)}</span>
              </div>
              <div class="sc-duration-line">
                <span>${item.corridorObj.duration} mnt</span>
                <div class="sc-line-bar"></div>
              </div>
              <div class="sc-hour-group">
                <span class="sc-hour">${item.arrival}</span>
                <span class="sc-shelter">Kembali ke Halte</span>
              </div>
            </div>

            <div class="sc-price-action">
              <div>
                <span class="sc-price-val">${formatRupiah(unitPrice)}</span>
                <span class="sc-price-unit">/org</span>
              </div>
              <button type="button" class="btn-outlined btn-select-sched ${isSelected ? 'selected' : ''}" ${(isFull || isInsufficient) ? 'aria-disabled="true"' : ''}>
                ${btnText}
              </button>
            </div>
          </div>

          <div class="sc-route-accordion">
            <div class="sc-route-summary-row">
              <span class="sc-stops-preview"><strong>Rute:</strong> ${escapeHtml(item.corridorObj.stops.slice(0, 3).join(' → '))}</span>
              <button type="button" class="btn-text btn-route-toggle" aria-expanded="false">
                <span>Detail Rute</span>
              </button>
            </div>
            <div class="route-accordion-panel">
              <div class="route-accordion-inner">
                <ul class="route-timeline-list">
                  ${item.corridorObj.stops.map(st => `<li>${escapeHtml(st)}</li>`).join('')}
                </ul>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join('');

    container.querySelectorAll('.btn-route-toggle').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const acc = btn.closest('.sc-route-accordion');
        if (!acc) return;
        const isOpen = acc.classList.toggle('open');
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        const label = btn.querySelector('span');
        if (label) label.textContent = isOpen ? 'Tutup Rute' : 'Detail Rute';
      });
    });

    container.querySelectorAll('.schedule-card').forEach(card => {
      card.addEventListener('click', () => {
        const sid = card.getAttribute('data-schedule-id');
        const target = list.find(s => s.id === sid);
        if (!target) return;
        if (target.remaining === 0) {
          showToast('Jadwal ini sudah penuh. Silakan pilih jam lain.');
          return;
        }
        if (target.remaining < state.ticketQty) {
          showToast(`Kuota tersisa ${target.remaining} kursi, kurangi jumlah penumpang terlebih dahulu.`);
          return;
        }
        state.selectedScheduleId = sid;
        renderScheduleList();
        renderOrderSummary();
        showToast(`Dipilih: ${target.corridorObj.name} pukul ${target.hour} WIB`);
      });
    });
  }

  function resetAllScheduleFilters() {
    state.filterShelter = 'alun-alun';
    state.filterCorridor = 'all';
    state.filterTime = 'all';
    state.searchQuery = '';
    state.sortBy = 'time-asc';

    const selShelter = document.getElementById('filter-shelter');
    const inpSearch = document.getElementById('schedule-search-input');
    const selSort = document.getElementById('schedule-sort');
    const timeWrap = document.getElementById('time-filter-pills');

    if (selShelter) selShelter.value = 'alun-alun';
    if (inpSearch) inpSearch.value = '';
    if (selSort) selSort.value = 'time-asc';
    if (timeWrap) timeWrap.style.setProperty('--active-idx', '0');

    document.querySelectorAll('#time-filter-pills .time-chip').forEach(c => {
      const isAll = c.getAttribute('data-time') === 'all';
      c.classList.toggle('active', isAll);
      c.setAttribute('aria-selected', isAll ? 'true' : 'false');
    });

    renderScheduleList();
    renderOrderSummary();
    showToast('Filter jadwal direset');
  }

  function renderOrderSummary() {
    const routeBox = document.getElementById('summary-route-box');
    const sched = ensureValidSelectedSchedule();
    const dateInfo = getDateInfo(state.selectedDateISO);
    const totals = calculateTotals();
    const ticketMeta = TICKET_PRICES[state.ticketType];

    if (routeBox) {
      if (!sched) {
        routeBox.innerHTML = `<p style="font-size:0.8125rem;color:var(--color-danger);">Semua jadwal pada tanggal ini penuh atau tidak memenuhi jumlah penumpang.</p>`;
      } else {
        routeBox.innerHTML = `
          <div class="sum-route-title">
            <span class="corridor-pill neutral">
              ${escapeHtml(sched.corridorObj.name)}
            </span>
            <span style="font-size:0.75rem;font-weight:700;color:var(--color-primary);">${sched.hour} WIB</span>
          </div>
          <div class="sum-detail-list">
            <div class="sum-detail-item">
              <span>Tanggal</span>
              <strong>${escapeHtml(dateInfo.fullLabel)}</strong>
            </div>
            <div class="sum-detail-item">
              <span>Halte Naik</span>
              <strong>${escapeHtml(sched.shelterObj.name)}</strong>
            </div>
            <div class="sum-detail-item">
              <span>Tipe &amp; Kuota</span>
              <strong>${ticketMeta.label} &bull; Sisa ${sched.remaining}/${BUS_CAPACITY}</strong>
            </div>
            <div class="sum-detail-item">
              <span>Penumpang</span>
              <strong>${state.ticketQty} Orang</strong>
            </div>
          </div>
        `;
      }
    }

    const elTicketLbl = document.getElementById('sum-ticket-label');
    const elSub = document.getElementById('sum-subtotal');
    const elDiscRow = document.getElementById('sum-discount-row');
    const elDiscLbl = document.getElementById('sum-discount-label');
    const elDiscVal = document.getElementById('sum-discount-val');
    const elFee = document.getElementById('sum-service-fee');
    const elTotal = document.getElementById('sum-total');
    const btnProceed = document.getElementById('btn-to-passenger-step');

    if (elTicketLbl) elTicketLbl.textContent = `${ticketMeta.label} (${state.ticketQty}x ${formatRupiah(totals.unitPrice)})`;
    if (elSub) elSub.textContent = formatRupiah(totals.subtotal);
    if (elFee) elFee.textContent = totals.serviceFee === 0 ? 'Gratis' : formatRupiah(totals.serviceFee);
    if (elTotal) elTotal.textContent = formatRupiah(totals.total);

    if (elDiscRow && elDiscLbl && elDiscVal) {
      if (state.appliedPromo && (totals.discount > 0 || state.appliedPromo.waiveFee)) {
        elDiscRow.style.display = 'flex';
        elDiscLbl.textContent = `Promo (${state.appliedPromo.code})`;
        elDiscVal.textContent = totals.discount > 0 ? `-${formatRupiah(totals.discount)}` : 'Gratis Layanan';
      } else {
        elDiscRow.style.display = 'none';
      }
    }

    const canProceed = Boolean(sched && sched.remaining >= state.ticketQty);
    const step1Err = document.getElementById('step1-action-error');
    if (step1Err && canProceed) step1Err.textContent = '';

    if (btnProceed) {
      btnProceed.classList.toggle('is-unavailable', !canProceed);
      btnProceed.setAttribute('aria-disabled', canProceed ? 'false' : 'true');
    }

    // Mobile Sticky CTA sync
    const mCtaRoute = document.getElementById('m-cta-route');
    const mCtaPrice = document.getElementById('m-cta-price');
    const mBtnProceed = document.getElementById('btn-mobile-proceed');
    if (mCtaRoute) {
      mCtaRoute.textContent = sched
        ? `${sched.corridorObj.name} • ${sched.hour} WIB (${state.ticketQty} Org)`
        : 'Tidak ada jadwal tersedia';
    }
    if (mCtaPrice) mCtaPrice.textContent = formatRupiah(totals.total);
    if (mBtnProceed) {
      mBtnProceed.classList.toggle('is-unavailable', !canProceed);
      mBtnProceed.setAttribute('aria-disabled', canProceed ? 'false' : 'true');
    }
  }

  function renderSidebarSummary(targetId) {
    const el = document.getElementById(targetId);
    if (!el) return;
    const sched = ensureValidSelectedSchedule();
    if (!sched) return;
    const dateInfo = getDateInfo(state.selectedDateISO);
    const totals = calculateTotals();
    const ticketMeta = TICKET_PRICES[state.ticketType];

    const passengerSection = state.currentStep === 3 && state.passenger.fullname
      ? `
        <div class="sum-route-title" style="margin-top:0.85rem;padding-top:0.75rem;border-top:1px dashed var(--color-border);">
          <strong style="font-size:0.8125rem;color:var(--color-primary);">Data Pemesan</strong>
        </div>
        <div class="sum-detail-list">
          <div class="sum-detail-item"><span>Nama</span><strong>${escapeHtml(state.passenger.fullname)}</strong></div>
          <div class="sum-detail-item"><span>WhatsApp</span><strong>${escapeHtml(state.passenger.phone)}</strong></div>
          <div class="sum-detail-item"><span>Email</span><strong>${escapeHtml(state.passenger.email)}</strong></div>
        </div>
      `
      : '';

    el.innerHTML = `
      <div class="summary-card-header">
        <span class="summary-tag">RINGKASAN PERJALANAN</span>
        <h3 class="summary-heading">${escapeHtml(sched.corridorObj.name)}</h3>
      </div>
      <div class="summary-route-box">
        <div class="sum-detail-list">
          <div class="sum-detail-item"><span>Tanggal</span><strong>${escapeHtml(dateInfo.fullLabel)}</strong></div>
          <div class="sum-detail-item"><span>Jam Keberangkatan</span><strong>${sched.hour} – ${sched.arrival} WIB</strong></div>
          <div class="sum-detail-item"><span>Halte Naik</span><strong>${escapeHtml(sched.shelterObj.name)}</strong></div>
          <div class="sum-detail-item"><span>Tipe Tiket</span><strong>${ticketMeta.label} (${state.ticketQty} Org)</strong></div>
        </div>
        ${passengerSection}
      </div>
      <div class="price-breakdown" style="margin-bottom:0;">
        <div class="price-row"><span>Subtotal Tiket</span><strong>${formatRupiah(totals.subtotal)}</strong></div>
        ${(totals.discount > 0) ? `<div class="price-row discount-row"><span>Diskon (${state.appliedPromo.code})</span><strong>-${formatRupiah(totals.discount)}</strong></div>` : ''}
        <div class="price-row"><span>Biaya Layanan</span><strong>${totals.serviceFee === 0 ? 'Gratis' : formatRupiah(totals.serviceFee)}</strong></div>
        <div class="price-divider"></div>
        <div class="price-row total-row"><span>Total Pembayaran</span><strong class="total-highlight">${formatRupiah(totals.total)}</strong></div>
      </div>
    `;
  }

  // ==========================================================================
  // 8. FILTER & STEPPER LISTENERS
  // ==========================================================================
  document.querySelectorAll('.type-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.type-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.ticketType = btn.getAttribute('data-ticket-type');
      renderScheduleList();
      renderOrderSummary();
      showToast(`Tipe tiket: ${TICKET_PRICES[state.ticketType].label}`);
    });
  });

  const filterShelter = document.getElementById('filter-shelter');
  if (filterShelter) {
    filterShelter.addEventListener('change', (e) => {
      state.filterShelter = e.target.value;
      renderScheduleList();
      renderOrderSummary();
    });
  }

  function setCorridorFilter(corridorVal) {
    state.filterCorridor = corridorVal;
    const select = document.getElementById('filter-corridor');
    if (select) select.value = corridorVal;
    document.querySelectorAll('#corridor-quick-pills .corridor-chip').forEach(c => {
      c.classList.toggle('active', c.getAttribute('data-corridor') === corridorVal);
    });
    renderScheduleList();
    renderOrderSummary();
  }

  const filterCorridor = document.getElementById('filter-corridor');
  if (filterCorridor) {
    filterCorridor.addEventListener('change', (e) => setCorridorFilter(e.target.value));
  }

  document.querySelectorAll('#corridor-quick-pills .corridor-chip').forEach(chip => {
    chip.addEventListener('click', () => setCorridorFilter(chip.getAttribute('data-corridor')));
  });

  const timeFilterWrap = document.getElementById('time-filter-pills');
  document.querySelectorAll('#time-filter-pills .time-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#time-filter-pills .time-chip').forEach(c => {
        c.classList.remove('active');
        c.setAttribute('aria-selected', 'false');
      });
      chip.classList.add('active');
      chip.setAttribute('aria-selected', 'true');
      const idx = chip.getAttribute('data-idx') || '0';
      if (timeFilterWrap) timeFilterWrap.style.setProperty('--active-idx', idx);
      state.filterTime = chip.getAttribute('data-time');
      renderScheduleList();
      renderOrderSummary();
    });
  });

  const scheduleSearchInput = document.getElementById('schedule-search-input');
  if (scheduleSearchInput) {
    scheduleSearchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderScheduleList();
    });
  }

  const scheduleSort = document.getElementById('schedule-sort');
  if (scheduleSort) {
    scheduleSort.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderScheduleList();
    });
  }

  // Passenger Qty Stepper
  const qtyDisplay = document.getElementById('qty-display');
  const qtyMinus = document.getElementById('qty-minus');
  const qtyPlus = document.getElementById('qty-plus');

  function updateQty(nextQty) {
    if (nextQty < 1) {
      showToast('Minimal 1 penumpang per pemesanan.');
      return;
    }
    if (nextQty > 10) {
      showToast('Maksimal 10 penumpang per transaksi.');
      return;
    }
    state.ticketQty = nextQty;
    if (qtyDisplay) qtyDisplay.textContent = nextQty;
    if (qtyMinus) qtyMinus.setAttribute('aria-disabled', nextQty <= 1 ? 'true' : 'false');
    if (qtyPlus) qtyPlus.setAttribute('aria-disabled', nextQty >= 10 ? 'true' : 'false');

    // Re-check promo eligibility
    const feedback = document.getElementById('promo-feedback');
    if (state.appliedPromo && nextQty < state.appliedPromo.minQty) {
      if (feedback) {
        feedback.textContent = `Promo ${state.appliedPromo.code} dibatalkan (min. ${state.appliedPromo.minQty} tiket).`;
        feedback.className = 'promo-feedback error';
      }
      state.appliedPromo = null;
    }

    renderScheduleList();
    renderOrderSummary();
  }

  if (qtyMinus) qtyMinus.addEventListener('click', () => updateQty(state.ticketQty - 1));
  if (qtyPlus) qtyPlus.addEventListener('click', () => updateQty(state.ticketQty + 1));

  // Promo Code Application
  const promoInput = document.getElementById('promo-code-input');
  const btnApplyPromo = document.getElementById('btn-apply-promo');
  const promoFeedback = document.getElementById('promo-feedback');

  function applyPromoCode(rawCode) {
    const code = (rawCode || '').trim().toUpperCase();
    if (!code) {
      state.appliedPromo = null;
      if (promoFeedback) {
        promoFeedback.textContent = 'Masukkan kode promo terlebih dahulu.';
        promoFeedback.className = 'promo-feedback error';
      }
      renderOrderSummary();
      return;
    }

    const found = PROMO_CODES.find(p => p.code === code);
    if (!found) {
      state.appliedPromo = null;
      if (promoFeedback) {
        promoFeedback.textContent = `Kode "${code}" tidak ditemukan atau sudah kedaluwarsa.`;
        promoFeedback.className = 'promo-feedback error';
      }
      renderOrderSummary();
      return;
    }

    if (state.ticketQty < found.minQty) {
      if (promoFeedback) {
        promoFeedback.textContent = `Kode ${found.code} membutuhkan minimal ${found.minQty} tiket.`;
        promoFeedback.className = 'promo-feedback error';
      }
      return;
    }

    state.appliedPromo = found;
    if (promoInput) promoInput.value = found.code;
    if (promoFeedback) {
      promoFeedback.textContent = `Promo ${found.code} diterapkan: ${found.title}`;
      promoFeedback.className = 'promo-feedback success';
    }
    renderOrderSummary();
    showToast(`Promo ${found.code} berhasil diterapkan!`);
  }

  if (btnApplyPromo) {
    btnApplyPromo.addEventListener('click', () => applyPromoCode(promoInput ? promoInput.value : ''));
  }

  const btnHeroPromo = document.getElementById('btn-hero-view-promo');
  if (btnHeroPromo) {
    btnHeroPromo.addEventListener('click', () => switchAppView('promo'));
  }

  // Step Navigation Buttons
  const btnToStep2 = document.getElementById('btn-to-passenger-step');
  const btnMobileProceed = document.getElementById('btn-mobile-proceed');
  const btnBackToStep1 = document.getElementById('btn-back-to-step1');
  const btnBackToStep2 = document.getElementById('btn-back-to-step2');

  if (btnToStep2) btnToStep2.addEventListener('click', () => goToBookingStep(2));
  if (btnMobileProceed) btnMobileProceed.addEventListener('click', () => goToBookingStep(2));
  if (btnBackToStep1) btnBackToStep1.addEventListener('click', () => goToBookingStep(1));
  if (btnBackToStep2) btnBackToStep2.addEventListener('click', () => goToBookingStep(2));

  // ==========================================================================
  // 9. STEP 2: PASSENGER FORM VALIDATION
  // ==========================================================================
  const passengerForm = document.getElementById('passenger-form');
  const inpFullname = document.getElementById('input-fullname');
  const inpPhone = document.getElementById('input-phone');
  const inpEmail = document.getElementById('input-email');
  const inpNotes = document.getElementById('input-notes');

  function setFieldError(inputEl, errId, message) {
    const errEl = document.getElementById(errId);
    if (inputEl) {
      inputEl.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
    if (errEl) {
      errEl.textContent = message || '';
    }
  }

  function validatePassengerForm(showErrors = true) {
    const nameVal = (inpFullname ? inpFullname.value : '').trim();
    const phoneVal = (inpPhone ? inpPhone.value : '').trim().replace(/[\s-]/g, '');
    const emailVal = (inpEmail ? inpEmail.value : '').trim();

    let firstInvalid = null;

    let nameErr = '';
    if (nameVal.length < 3) {
      nameErr = 'Nama lengkap wajib diisi minimal 3 karakter.';
      if (!firstInvalid) firstInvalid = inpFullname;
    }

    let phoneErr = '';
    if (!/^(\+62|62|0)8[1-9][0-9]{7,11}$/.test(phoneVal)) {
      phoneErr = 'Masukkan nomor WhatsApp/HP Indonesia yang valid (contoh: 081234567890).';
      if (!firstInvalid) firstInvalid = inpPhone;
    }

    let emailErr = '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailVal)) {
      emailErr = 'Masukkan alamat email yang valid (contoh: nama@email.com).';
      if (!firstInvalid) firstInvalid = inpEmail;
    }

    if (showErrors) {
      setFieldError(inpFullname, 'err-fullname', nameErr);
      setFieldError(inpPhone, 'err-phone', phoneErr);
      setFieldError(inpEmail, 'err-email', emailErr);
      if (firstInvalid) firstInvalid.focus();
    }

    if (!firstInvalid) {
      state.passenger = {
        fullname: nameVal,
        phone: phoneVal,
        email: emailVal,
        notes: (inpNotes ? inpNotes.value : '').trim()
      };
      return true;
    }
    return false;
  }

  if (inpFullname) inpFullname.addEventListener('input', () => setFieldError(inpFullname, 'err-fullname', ''));
  if (inpPhone) inpPhone.addEventListener('input', () => setFieldError(inpPhone, 'err-phone', ''));
  if (inpEmail) inpEmail.addEventListener('input', () => setFieldError(inpEmail, 'err-email', ''));

  if (passengerForm) {
    passengerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (validatePassengerForm(true)) {
        goToBookingStep(3);
      }
    });
  }

  // ==========================================================================
  // 10. STEP 3: FULL PAYMENT SIMULATION, COUNTDOWN & E-TICKET GENERATION
  // ==========================================================================
  function renderCheckoutPaymentDetails() {
    const totals = calculateTotals();
    const formatted = formatRupiah(totals.total);

    document.querySelectorAll('.js-pay-total-text').forEach(el => {
      el.textContent = formatted;
    });

    const qrisContainer = document.getElementById('checkout-qris-svg');
    if (qrisContainer) {
      const seed = `QRIS-${state.selectedDateISO}-${state.selectedScheduleId}-${totals.total}`;
      qrisContainer.innerHTML = renderQrSvg(seed, 130);
    }

    updateVaDisplay();
  }

  function updateVaDisplay() {
    const vaBankEl = document.getElementById('va-bank-name');
    const vaNumEl = document.getElementById('va-number-display');
    const vaNames = document.querySelectorAll('.js-va-name');
    if (vaBankEl) vaBankEl.textContent = state.vaProvider;
    vaNames.forEach(el => { el.textContent = state.vaProvider; });

    const cleanPhone = (state.passenger.phone || '08123456789').replace(/\D/g, '').slice(-10).padStart(10, '0');
    if (vaNumEl) {
      vaNumEl.textContent = `${state.vaPrefix} ${cleanPhone.slice(0, 4)} ${cleanPhone.slice(4, 8)} ${cleanPhone.slice(8)}`;
    }
  }

  // Payment method switching (smooth grid-template-rows accordion)
  document.querySelectorAll('.pay-method-option').forEach(opt => {
    const head = opt.querySelector('.pay-option-head');
    const selectMethod = () => {
      const method = opt.getAttribute('data-pay-method');
      state.paymentMethod = method;

      document.querySelectorAll('.pay-method-option').forEach(other => {
        const isCurrent = other.getAttribute('data-pay-method') === method;
        other.classList.toggle('selected', isCurrent);
        const otherHead = other.querySelector('.pay-option-head');
        if (otherHead) otherHead.setAttribute('aria-expanded', isCurrent ? 'true' : 'false');
      });
    };

    if (head) {
      head.addEventListener('click', selectMethod);
    }
  });

  // Sub-providers (E-Wallet & VA) with sliding indicator
  const ewalletWrap = document.getElementById('ewallet-providers');
  document.querySelectorAll('#ewallet-providers .subprovider-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#ewallet-providers .subprovider-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (ewalletWrap) ewalletWrap.style.setProperty('--active-idx', btn.getAttribute('data-idx') || '0');
      state.ewalletProvider = btn.getAttribute('data-provider');
      const nameEl = document.getElementById('ewallet-provider-name');
      if (nameEl) nameEl.textContent = state.ewalletProvider;
      document.querySelectorAll('.js-ewallet-name').forEach(el => { el.textContent = state.ewalletProvider; });
    });
  });

  const vaWrap = document.getElementById('va-providers');
  document.querySelectorAll('#va-providers .subprovider-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#va-providers .subprovider-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (vaWrap) vaWrap.style.setProperty('--active-idx', btn.getAttribute('data-idx') || '0');
      state.vaProvider = btn.getAttribute('data-provider');
      state.vaPrefix = btn.getAttribute('data-va-prefix');
      updateVaDisplay();
    });
  });

  // Copy VA / E-wallet code buttons
  document.querySelectorAll('.btn-copy-code').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-copy-target');
      const targetEl = document.getElementById(targetId);
      const val = targetEl ? targetEl.textContent.trim() : '';
      if (val && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(() => {
          showToast(`Kode ${val} berhasil disalin!`);
        }).catch(() => showToast(`Kode disalin: ${val}`));
      } else if (val) {
        showToast(`Nomor pembayaran: ${val}`);
      }
    });
  });

  // Countdown Timer
  function startPaymentCountdown() {
    stopPaymentCountdown();
    state.countdownSeconds = 600;
    const expiredBox = document.getElementById('payment-expired-box');
    const step3Err = document.getElementById('step3-action-error');
    const confirmBtn = document.getElementById('btn-confirm-payment');
    if (expiredBox) expiredBox.style.display = 'none';
    if (step3Err) step3Err.textContent = '';
    if (confirmBtn) {
      confirmBtn.classList.remove('is-unavailable');
      confirmBtn.removeAttribute('aria-disabled');
    }

    const renderTime = () => {
      const display = document.getElementById('payment-timer-display');
      const m = String(Math.floor(state.countdownSeconds / 60)).padStart(2, '0');
      const s = String(state.countdownSeconds % 60).padStart(2, '0');
      if (display) display.textContent = `${m} : ${s}`;
    };

    renderTime();
    state.countdownInterval = setInterval(() => {
      if (state.countdownSeconds > 0) {
        state.countdownSeconds--;
        renderTime();
      } else {
        stopPaymentCountdown();
        if (expiredBox) expiredBox.style.display = 'block';
        if (confirmBtn) {
          confirmBtn.classList.add('is-unavailable');
          confirmBtn.setAttribute('aria-disabled', 'true');
        }
      }
    }, 1000);
  }

  function stopPaymentCountdown() {
    if (state.countdownInterval) {
      clearInterval(state.countdownInterval);
      state.countdownInterval = null;
    }
  }

  const btnRestartExpired = document.getElementById('btn-restart-expired');
  if (btnRestartExpired) {
    btnRestartExpired.addEventListener('click', () => goToBookingStep(1));
  }

  // Confirm Payment -> Issue E-Ticket & Save to localStorage
  const btnConfirmPayment = document.getElementById('btn-confirm-payment');
  if (btnConfirmPayment) {
    btnConfirmPayment.addEventListener('click', () => {
      const step3Err = document.getElementById('step3-action-error');
      if (step3Err) step3Err.textContent = '';

      if (state.countdownSeconds <= 0) {
        const msg = 'Waktu pembayaran telah habis. Klik "Buat Pesanan Baru" di atas.';
        if (step3Err) step3Err.textContent = msg;
        showToast(msg);
        if (btnRestartExpired) btnRestartExpired.focus();
        return;
      }

      const sched = ensureValidSelectedSchedule();
      if (!sched || sched.remaining < state.ticketQty) {
        showToast('Maaf, kuota jadwal ini baru saja habis.');
        goToBookingStep(1);
        return;
      }

      // Lock width before showing loading spinner (zero layout shift)
      const lockedWidth = btnConfirmPayment.offsetWidth;
      if (lockedWidth > 0) btnConfirmPayment.style.width = `${lockedWidth}px`;
      btnConfirmPayment.disabled = true;
      const originalHtml = btnConfirmPayment.innerHTML;
      btnConfirmPayment.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span><span>Memverifikasi Pembayaran...</span>';

      setTimeout(() => {
        stopPaymentCountdown();
        const totals = calculateTotals();
        const dateInfo = getDateInfo(state.selectedDateISO);
        const now = new Date();
        const ddmm = String(now.getDate()).padStart(2, '0') + String(now.getMonth() + 1).padStart(2, '0');
        const rand4 = Math.floor(1000 + Math.random() * 9000);
        const bookingCode = `BDRS-${ddmm}-${rand4}`;

        let paymentLabel = 'QRIS';
        if (state.paymentMethod === 'ewallet') paymentLabel = `E-Wallet (${state.ewalletProvider})`;
        if (state.paymentMethod === 'va') paymentLabel = state.vaProvider;

        const newTicket = {
          bookingCode,
          dateISO: state.selectedDateISO,
          dateLabel: dateInfo.fullLabel,
          scheduleId: sched.id,
          hour: sched.hour,
          arrival: sched.arrival,
          corridorId: sched.corridor,
          corridorName: sched.corridorObj.name,
          shelterName: sched.shelterObj.name,
          ticketType: state.ticketType,
          ticketTypeLabel: TICKET_PRICES[state.ticketType].label,
          pax: state.ticketQty,
          passengerName: state.passenger.fullname,
          passengerPhone: state.passenger.phone,
          passengerEmail: state.passenger.email,
          notes: state.passenger.notes,
          paymentMethod: paymentLabel,
          promoCode: state.appliedPromo ? state.appliedPromo.code : '',
          subtotal: totals.subtotal,
          discount: totals.discount,
          serviceFee: totals.serviceFee,
          totalPaid: totals.total,
          status: 'Aktif',
          createdAt: now.toISOString()
        };

        // Deduct seat quota in persistent map
        const bookingKey = `${state.selectedDateISO}__${sched.id}`;
        state.bookedSeatsMap[bookingKey] = (state.bookedSeatsMap[bookingKey] || 0) + state.ticketQty;
        saveJSON(STORAGE_BOOKINGS_KEY, state.bookedSeatsMap);

        // Save ticket to localStorage
        state.tickets.unshift(newTicket);
        saveJSON(STORAGE_TICKETS_KEY, state.tickets);

        // Reset promo & button, update badges
        state.appliedPromo = null;
        if (promoInput) promoInput.value = '';
        if (promoFeedback) promoFeedback.textContent = '';

        btnConfirmPayment.disabled = false;
        btnConfirmPayment.style.width = '';
        btnConfirmPayment.innerHTML = originalHtml;

        updateTicketCountBadges();
        renderScheduleList();
        renderOrderSummary();
        openEticketModal(newTicket, true, btnConfirmPayment);
        goToBookingStep(1);
        switchAppView('tiket');
      }, 700);
    });
  }

  // ==========================================================================
  // 11. MY TICKETS VIEW & E-TICKET MODAL / PNG DOWNLOAD / CANCEL
  // ==========================================================================
  function updateTicketCountBadges() {
    const activeCount = state.tickets.filter(t => t.status === 'Aktif').length;
    const navBadge = document.getElementById('nav-ticket-badge');
    const mobBadge = document.getElementById('mobile-ticket-badge');
    if (navBadge) navBadge.textContent = activeCount;
    if (mobBadge) {
      mobBadge.textContent = activeCount;
      mobBadge.style.display = activeCount > 0 ? 'flex' : 'none';
    }
  }

  function renderMyTickets() {
    const container = document.getElementById('my-tickets-list');
    if (!container) return;

    let list = state.tickets;
    if (state.ticketFilter === 'aktif') {
      list = list.filter(t => t.status === 'Aktif');
    } else if (state.ticketFilter === 'dibatalkan') {
      list = list.filter(t => t.status === 'Dibatalkan');
    }

    if (list.length === 0) {
      container.innerHTML = `
        <div class="empty-state-box" style="grid-column:1/-1;">
          <h3>Belum Ada Tiket ${state.ticketFilter !== 'all' ? `(${state.ticketFilter})` : ''}</h3>
          <p>Tiket Bandros yang sudah Anda pesan akan muncul dan tersimpan otomatis di halaman ini.</p>
          <button type="button" class="btn-outlined" id="btn-empty-go-book">Pesan Tiket Sekarang</button>
        </div>
      `;
      const goBook = document.getElementById('btn-empty-go-book');
      if (goBook) goBook.addEventListener('click', () => switchAppView('beranda'));
      return;
    }

    container.innerHTML = list.map(t => {
      const isActive = t.status === 'Aktif';
      const statusCls = isActive ? 'aktif' : 'dibatalkan';
      const statusLabel = isActive ? 'LUNAS / AKTIF' : 'DIBATALKAN';
      return `
        <article class="my-ticket-card">
          <div class="ticket-top-strip neutral"></div>
          <div class="my-ticket-body">
            <div class="mt-header">
              <span class="mt-code">${escapeHtml(t.bookingCode)}</span>
              <span class="mt-status ${statusCls}">${statusLabel}</span>
            </div>
            <h3 class="mt-title">${escapeHtml(t.corridorName)} &bull; ${escapeHtml(t.ticketTypeLabel)}</h3>
            <p class="mt-sub">${escapeHtml(t.dateLabel)} &bull; ${escapeHtml(t.hour)}–${escapeHtml(t.arrival)} WIB</p>

            <div class="mt-info-grid">
              <div><span>Pemesan</span><strong>${escapeHtml(t.passengerName)}</strong></div>
              <div><span>Halte Naik</span><strong>${escapeHtml(t.shelterName)}</strong></div>
              <div><span>Penumpang</span><strong>${t.pax} Orang</strong></div>
              <div><span>Total (${escapeHtml(t.paymentMethod)})</span><strong>${formatRupiah(t.totalPaid)}</strong></div>
            </div>

            <div class="mt-actions">
              <button type="button" class="btn-primary-cta" data-action="view-ticket" data-code="${escapeHtml(t.bookingCode)}">Lihat E-Ticket</button>
              <button type="button" class="btn-outlined" data-action="download-ticket" data-code="${escapeHtml(t.bookingCode)}">Unduh PNG</button>
              ${isActive ? `<button type="button" class="btn-text btn-danger-text" data-action="cancel-ticket" data-code="${escapeHtml(t.bookingCode)}">Batalkan</button>` : ''}
            </div>
          </div>
        </article>
      `;
    }).join('');

    container.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-action');
        const code = btn.getAttribute('data-code');
        const ticket = state.tickets.find(t => t.bookingCode === code);
        if (!ticket) return;

        if (action === 'view-ticket') openEticketModal(ticket, false, btn);
        if (action === 'download-ticket') downloadEticketPng(ticket);
        if (action === 'cancel-ticket') openCancelModal(ticket, btn);
      });
    });
  }

  const ticketTabsWrap = document.getElementById('ticket-status-tabs');
  document.querySelectorAll('#ticket-status-tabs .status-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('#ticket-status-tabs .status-tab').forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      if (ticketTabsWrap) ticketTabsWrap.style.setProperty('--active-idx', tab.getAttribute('data-idx') || '0');
      state.ticketFilter = tab.getAttribute('data-ticket-filter');
      renderMyTickets();
    });
  });

  const btnTicketBookNew = document.getElementById('btn-ticket-book-new');
  if (btnTicketBookNew) {
    btnTicketBookNew.addEventListener('click', () => switchAppView('beranda'));
  }

  // E-Ticket & Cancel Modals (Smooth scale-fade desktop / slide-up mobile)
  const eticketModal = document.getElementById('eticket-modal');
  const eticketBody = document.getElementById('eticket-modal-body');
  const btnCloseEticket = document.getElementById('btn-close-eticket');
  let lastModalTrigger = null;

  function openModal(modalEl, triggerEl) {
    if (!modalEl) return;
    lastModalTrigger = triggerEl || document.activeElement;
    modalEl.setAttribute('aria-hidden', 'false');
    modalEl.classList.add('is-open');
    const closeBtn = modalEl.querySelector('.modal-close-btn');
    if (closeBtn) {
      requestAnimationFrame(() => closeBtn.focus());
    }
  }

  function closeModal(modalEl) {
    if (!modalEl) return;
    modalEl.classList.remove('is-open');
    modalEl.setAttribute('aria-hidden', 'true');
    if (lastModalTrigger && typeof lastModalTrigger.focus === 'function') {
      lastModalTrigger.focus();
      lastModalTrigger = null;
    }
  }

  function openEticketModal(ticket, justPaid = false, triggerEl = null) {
    if (!eticketModal || !eticketBody) return;
    const isActive = ticket.status === 'Aktif';
    const bannerMsg = justPaid
      ? `<div style="background:var(--color-success-bg);color:var(--color-success);padding:0.65rem 0.85rem;border-radius:var(--radius-md);font-size:0.8125rem;font-weight:700;margin-bottom:0.85rem;text-align:center;">Pembayaran Berhasil! E-Ticket Bandros Anda telah aktif.</div>`
      : '';

    eticketBody.innerHTML = `
      ${bannerMsg}
      <div class="boarding-pass">
        <div class="bp-header">
          <div>
            <div class="bp-brand">BANDROS E-TICKET</div>
            <div style="font-size:0.75rem;opacity:0.85;">${escapeHtml(ticket.corridorName)} &bull; ${escapeHtml(ticket.ticketTypeLabel)}</div>
          </div>
          <span class="bp-status-pill ${isActive ? '' : 'cancelled'}">${isActive ? 'LUNAS / AKTIF' : 'DIBATALKAN'}</span>
        </div>

        <div class="bp-qr-section">
          <div class="bp-qr-box">${renderQrSvg(ticket.bookingCode, 140)}</div>
          <div class="bp-booking-code">${escapeHtml(ticket.bookingCode)}</div>
          <p style="font-size:0.7rem;color:var(--color-text-muted);margin-top:4px;">Tunjukkan QR Code ini ke petugas halte 15 menit sebelum berangkat</p>
        </div>

        <div class="bp-details">
          <div><span>Nama Pemesan</span><strong>${escapeHtml(ticket.passengerName)}</strong></div>
          <div><span>WhatsApp</span><strong>${escapeHtml(ticket.passengerPhone)}</strong></div>
          <div><span>Tanggal</span><strong>${escapeHtml(ticket.dateLabel)}</strong></div>
          <div><span>Jam Keberangkatan</span><strong>${escapeHtml(ticket.hour)}–${escapeHtml(ticket.arrival)} WIB</strong></div>
          <div><span>Halte Naik</span><strong>${escapeHtml(ticket.shelterName)}</strong></div>
          <div><span>Penumpang</span><strong>${ticket.pax} Orang</strong></div>
          <div><span>Pembayaran</span><strong>${escapeHtml(ticket.paymentMethod)}</strong></div>
          <div><span>Total Dibayar</span><strong>${formatRupiah(ticket.totalPaid)}</strong></div>
        </div>
      </div>

      <div class="bp-actions">
        <button type="button" class="btn-primary-cta" id="btn-modal-download-png">Unduh E-Ticket (PNG)</button>
      </div>
    `;

    const dlBtn = document.getElementById('btn-modal-download-png');
    if (dlBtn) {
      dlBtn.addEventListener('click', () => downloadEticketPng(ticket));
    }

    openModal(eticketModal, triggerEl);
  }

  if (btnCloseEticket) {
    btnCloseEticket.addEventListener('click', () => closeModal(eticketModal));
  }

  // Real Canvas PNG Generator for E-Ticket Download
  function downloadEticketPng(ticket) {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      showToast('Browser tidak mendukung ekspor PNG.');
      return;
    }

    // Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header
    ctx.fillStyle = '#1c3158';
    ctx.fillRect(0, 0, canvas.width, 130);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Inter, Arial, sans-serif';
    ctx.fillText('BANDROS — E-TICKET DIGITAL', 40, 58);
    ctx.font = '18px Inter, Arial, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`${ticket.corridorName} • ${ticket.ticketTypeLabel}`, 40, 92);

    // Status pill
    ctx.fillStyle = ticket.status === 'Aktif' ? '#16a34a' : '#dc2626';
    ctx.fillRect(520, 42, 160, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Inter, Arial, sans-serif';
    ctx.fillText(ticket.status === 'Aktif' ? 'LUNAS / AKTIF' : 'DIBATALKAN', 540, 68);

    // QR Code Matrix
    const matrix = generateQrMatrix(ticket.bookingCode);
    const qrSize = 220;
    const cell = qrSize / matrix.length;
    const startX = (canvas.width - qrSize) / 2;
    const startY = 170;
    ctx.fillStyle = '#1c3158';
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix.length; c++) {
        if (matrix[r][c]) {
          ctx.fillRect(startX + c * cell, startY + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }

    // Booking Code
    ctx.fillStyle = '#1c3158';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ticket.bookingCode, canvas.width / 2, 435);

    // Dashed Divider
    ctx.strokeStyle = '#cbd5e1';
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(40, 465);
    ctx.lineTo(680, 465);
    ctx.stroke();
    ctx.setLineDash([]);

    // Details
    ctx.textAlign = 'left';
    const fields = [
      ['Nama Pemesan', ticket.passengerName],
      ['Nomor WhatsApp', ticket.passengerPhone],
      ['Tanggal Berangkat', ticket.dateLabel],
      ['Jam Keberangkatan', `${ticket.hour} – ${ticket.arrival} WIB`],
      ['Halte Naik', ticket.shelterName],
      ['Jumlah Penumpang', `${ticket.pax} Orang`],
      ['Metode Bayar', ticket.paymentMethod],
      ['Total Dibayar', formatRupiah(ticket.totalPaid)]
    ];

    let y = 520;
    fields.forEach(([label, value]) => {
      ctx.fillStyle = '#64748b';
      ctx.font = '16px Inter, Arial, sans-serif';
      ctx.fillText(label, 48, y);

      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 18px Inter, Arial, sans-serif';
      ctx.fillText(String(value), 280, y);
      y += 42;
    });

    ctx.fillStyle = '#64748b';
    ctx.font = '14px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Tunjukkan E-Ticket ini kepada petugas halte Bandros Kota Bandung.', canvas.width / 2, 865);

    const link = document.createElement('a');
    link.download = `Bandros-ETicket-${ticket.bookingCode}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast(`E-Ticket ${ticket.bookingCode}.png diunduh!`);
  }

  // Cancel Ticket Modal
  const cancelModal = document.getElementById('cancel-modal');
  const cancelCodeEl = document.getElementById('cancel-booking-code');
  const btnCloseCancel = document.getElementById('btn-close-cancel');
  const btnCancelAbort = document.getElementById('btn-cancel-abort');
  const btnCancelConfirm = document.getElementById('btn-cancel-confirm');

  function openCancelModal(ticket, triggerEl = null) {
    state.pendingCancelCode = ticket.bookingCode;
    if (cancelCodeEl) cancelCodeEl.textContent = ticket.bookingCode;
    openModal(cancelModal, triggerEl);
  }

  function closeCancelModal() {
    state.pendingCancelCode = null;
    closeModal(cancelModal);
  }

  if (btnCloseCancel) btnCloseCancel.addEventListener('click', closeCancelModal);
  if (btnCancelAbort) btnCancelAbort.addEventListener('click', closeCancelModal);

  if (btnCancelConfirm) {
    btnCancelConfirm.addEventListener('click', () => {
      const target = state.tickets.find(t => t.bookingCode === state.pendingCancelCode);
      if (target && target.status === 'Aktif') {
        target.status = 'Dibatalkan';
        saveJSON(STORAGE_TICKETS_KEY, state.tickets);

        // Restore quota
        const key = `${target.dateISO}__${target.scheduleId}`;
        if (state.bookedSeatsMap[key]) {
          state.bookedSeatsMap[key] = Math.max(0, state.bookedSeatsMap[key] - target.pax);
          saveJSON(STORAGE_BOOKINGS_KEY, state.bookedSeatsMap);
        }

        updateTicketCountBadges();
        renderMyTickets();
        renderScheduleList();
        renderOrderSummary();
        showToast(`Tiket ${target.bookingCode} dibatalkan & kuota kursi dikembalikan.`);
      }
      closeCancelModal();
    });
  }

  // Close modals on backdrop click & Escape key
  [eticketModal, cancelModal].forEach(modal => {
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          if (modal === cancelModal) closeCancelModal();
          else closeModal(modal);
        }
      });
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (eticketModal && eticketModal.classList.contains('is-open')) closeModal(eticketModal);
      if (cancelModal && cancelModal.classList.contains('is-open')) closeCancelModal();
    }
  });

  // ==========================================================================
  // 12. JADWAL & RUTE LENGKAP VIEW
  // ==========================================================================
  function renderCorridorsDetailView() {
    const grid = document.getElementById('corridors-detail-grid');
    if (!grid) return;

    grid.innerHTML = Object.values(CORRIDORS).map(c => `
      <article class="corridor-detail-card">
        <div>
          <div class="corridor-card-top">
            <span class="corridor-pill neutral">
              ${escapeHtml(c.name)}
            </span>
            <h3 class="corridor-card-title">${escapeHtml(c.theme)}</h3>
            <p class="corridor-card-meta">Halte Utama: ${escapeHtml(SHELTERS[c.mainShelter].name)} &bull; ${c.duration} mnt</p>
          </div>
          <ul class="route-timeline-list">
            ${c.stops.map(stop => `<li>${escapeHtml(stop)}</li>`).join('')}
          </ul>
        </div>
        <button type="button" class="btn-corridor-book" data-book-corridor="${c.id}">Pesan ${escapeHtml(c.name)} &rarr;</button>
      </article>
    `).join('');

    grid.querySelectorAll('.btn-corridor-book').forEach(btn => {
      btn.addEventListener('click', () => {
        const cid = btn.getAttribute('data-book-corridor');
        switchAppView('beranda');
        goToBookingStep(1);
        setCorridorFilter(cid);
        showToast(`Menampilkan jadwal ${CORRIDORS[cid].name}`);
      });
    });
  }

  function renderFullTimetable() {
    const tbody = document.getElementById('full-timetable-body');
    const modeSelect = document.getElementById('timetable-day-type');
    if (!tbody) return;

    const mode = modeSelect ? modeSelect.value : 'selected';
    const dateInfo = getDateInfo(state.selectedDateISO);
    const includeWeekend = mode === 'weekend' || (mode === 'selected' && dateInfo.isWeekend);

    const rows = SCHEDULE_TEMPLATES.filter(s => includeWeekend || !s.weekendOnly);

    tbody.innerHTML = rows.map(s => {
      const c = CORRIDORS[s.corridor];
      const sh = SHELTERS[s.shelter];
      const remaining = getRemainingQuota(state.selectedDateISO, s);
      const isFull = remaining === 0;
      const quotaBadge = isFull
        ? `<span class="quota-badge full">Penuh</span>`
        : `<span class="quota-badge ${remaining <= 5 ? 'low' : 'avail'}">${remaining}/${BUS_CAPACITY} Kursi</span>`;

      return `
        <tr>
          <td><strong>${s.hour} WIB</strong>${s.weekendOnly ? '<br><small style="color:var(--color-warning);">Malam</small>' : ''}</td>
          <td>
            <span class="corridor-pill neutral">
              ${escapeHtml(c.name)}
            </span>
          </td>
          <td>${escapeHtml(sh.name)}</td>
          <td>${escapeHtml(c.stops.slice(0, 3).join(' → '))}</td>
          <td>${quotaBadge}</td>
          <td>
            <button type="button" class="btn-outlined btn-table-book" data-pick-sched="${s.id}" ${isFull ? 'aria-disabled="true"' : ''}>
              ${isFull ? 'Habis' : 'Pilih'}
            </button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.btn-table-book').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.getAttribute('data-pick-sched');
        const schedObj = SCHEDULE_TEMPLATES.find(x => x.id === sid);
        if (!schedObj) return;
        if (schedObj.weekendOnly && !getDateInfo(state.selectedDateISO).isWeekend) {
          const weekendDate = UPCOMING_DATES.find(d => d.isWeekend);
          if (weekendDate) state.selectedDateISO = weekendDate.iso;
        }
        state.filterCorridor = 'all';
        state.filterShelter = 'alun-alun';
        state.selectedScheduleId = sid;
        switchAppView('beranda');
        goToBookingStep(1);
        renderDateStrip();
        renderScheduleList();
        renderOrderSummary();
        showToast(`Jadwal ${schedObj.hour} WIB dipilih!`);
      });
    });
  }

  const timetableDayType = document.getElementById('timetable-day-type');
  if (timetableDayType) {
    timetableDayType.addEventListener('change', renderFullTimetable);
  }

  // ==========================================================================
  // 13. PROMO & TARIF VIEW + FAQ ACCORDION
  // ==========================================================================
  function renderPromoVouchers() {
    const grid = document.getElementById('promo-vouchers-grid');
    if (!grid) return;

    grid.innerHTML = PROMO_CODES.map(p => `
      <article class="promo-voucher-card">
        <div>
          <span class="pv-code-pill">${escapeHtml(p.code)}</span>
          <h3 class="pv-title">${escapeHtml(p.title)}</h3>
          <p class="pv-desc">${escapeHtml(p.desc)}</p>
        </div>
        <button type="button" class="btn-use-promo" data-use-promo="${escapeHtml(p.code)}">Salin &amp; Pakai Promo</button>
      </article>
    `).join('');

    grid.querySelectorAll('.btn-use-promo').forEach(btn => {
      btn.addEventListener('click', () => {
        const code = btn.getAttribute('data-use-promo');
        const found = PROMO_CODES.find(x => x.code === code);
        if (found && state.ticketQty < found.minQty) {
          updateQty(found.minQty);
        }
        switchAppView('beranda');
        goToBookingStep(1);
        applyPromoCode(code);
      });
    });
  }

  document.querySelectorAll('.btn-tariff-select').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.getAttribute('data-select-type');
      const gotoRute = btn.getAttribute('data-goto-rute');
      if (gotoRute) {
        switchAppView('rute');
        return;
      }
      if (type) {
        state.ticketType = type;
        document.querySelectorAll('.type-pill').forEach(p => {
          p.classList.toggle('active', p.getAttribute('data-ticket-type') === type);
        });
        switchAppView('beranda');
        goToBookingStep(1);
        showToast(`Memilih tarif ${TICKET_PRICES[type].label}`);
      }
    });
  });

  document.querySelectorAll('.faq-question').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      if (!item) return;
      const isOpen = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      const chev = btn.querySelector('.faq-chevron');
      if (chev) chev.textContent = isOpen ? '−' : '+';
    });
  });

  // ==========================================================================
  // 14. INITIAL BOOTSTRAP
  // ==========================================================================
  renderDateStrip();
  renderScheduleList();
  renderOrderSummary();
  updateTicketCountBadges();
});
