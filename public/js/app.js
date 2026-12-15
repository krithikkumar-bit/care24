(function () {
  'use strict';

  const API_BASE = window.location.hostname.endsWith('vercel.app')
    ? 'https://care24.onrender.com/api'
    : '/api';
  const TOKEN_KEY = 'CARE24_TOKEN';
  const SPECIALTIES = [
    'Nursing',
    'Elderly Care',
    'Physiotherapy',
    'Post-Hospital',
    'Dementia Care',
    'Palliative Care'
  ];

  const SHOWCASE_SERVICES = [
    {
      name: 'Nursing Care',
      category: 'Nursing',
      price: 800,
      duration: '1-24 hrs',
      qualification: 'B.Sc Nursing / GNM',
      icon: 'fa-user-nurse',
      color: '#0A6E72',
      image:
        'https://thumbs.dreamstime.com/b/doctor-physician-nurse-helping-senior-man-neck-exercise-rotating-patients-head-home-concept-elderly-people-health-206387692.jpg',
      description:
        'Professional nurses for medical care, wound dressing, injections, IV therapy, and continuous health monitoring at home.'
    },
    {
      name: 'Elderly Attendant',
      category: 'Elderly Care',
      price: 500,
      duration: '4-24 hrs',
      qualification: 'Caregiver Certification',
      icon: 'fa-hands-holding-heart',
      color: '#E8734A',
      image: 'https://www.portea.com/static/3b1e73010878fbf1890d579b9b3eff55/b728a/banner-img-eldercare.jpg',
      description:
        'Trained attendants for daily living assistance, companionship, mobility support, feeding, and personal hygiene care.'
    },
    {
      name: 'Physiotherapy',
      category: 'Physiotherapy',
      price: 700,
      duration: '45-90 min',
      qualification: 'BPT / MPT',
      icon: 'fa-person-walking',
      color: '#D4A017',
      image: 'https://sukino.com/wp-content/uploads/2026/02/Physiotherapy-Rehabilitation-1024x683.jpg',
      description:
        'Licensed physiotherapists for rehabilitation, pain management, mobility exercises, and post-surgery recovery programs.'
    },
    {
      name: 'Post-Hospital Care',
      category: 'Post-Hospital',
      price: 900,
      duration: '8-24 hrs',
      qualification: 'B.Sc Nursing + 2yr Exp',
      icon: 'fa-hospital',
      color: '#059669',
      image:
        'https://healthcarentsickcare.com/cdn/shop/articles/Transition_Care_and_Follow-Up_Care_8c5cff9b-61e0-40aa-8aa1-916121f6d277.jpg?v=1774356205&width=1920',
      description:
        'Comprehensive transition care after hospital discharge including medication management, wound care, and follow-up.'
    }
  ];

  const FAQS = [
    {
      q: 'How are caregivers verified before joining ElderCare Connect?',
      a: 'Every caregiver submits professional qualifications, city coverage, and identity records. New caregiver accounts remain unverified until reviewed and approved by an administrator.'
    },
    {
      q: 'How does the Emergency SOS button work?',
      a: 'Logged-in family members can tap the floating SOS button to open quick-dial emergency contacts, call 108 ambulance services, share a live Google Maps link, and log an SOS alert with GPS coordinates.'
    },
    {
      q: 'Can I track visit progress and caregiver observations?',
      a: 'Yes. Caregivers update booking status from Pending to Accepted, Active, and Completed, and record timestamped progress notes visible in your Track Service timeline.'
    },
    {
      q: 'Is my family member’s medical profile private?',
      a: 'Yes. Patient records and emergency contacts are protected behind authenticated API endpoints with strict ownership checks so only your account can view or manage them.'
    }
  ];

  const S = {
    view: 'landing',
    sub: 'overview',
    user: null,
    services: [],
    caregivers: [],
    caregiverProfile: null,
    patient: null,
    bookings: [],
    emcs: [],
    adminStats: null,
    adminCaregivers: [],
    adminUsers: [],
    adminComplaints: [],
    bs: 0,
    selSvc: null,
    selCg: null,
    sbOpen: false,
    mobileNavOpen: false,
    openFaq: 0,
    bf: { date: '', time: '', dur: 'hourly', notes: '' },
    am: 'login',
    ar: 'user',
    at: 'all',
    dirFilter: { minRating: 0, city: 'all', specialty: 'all', query: '' },
    charts: []
  };

  /* ===== SECURITY & SANITIZATION HELPERS ===== */
  function esc(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/`/g, '&#96;');
  }

  function safeUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('/')) return trimmed;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' ? parsed.toString() : '';
    } catch (_e) {
      return '';
    }
  }

  function safeColor(clr) {
    return typeof clr === 'string' && /^#[0-9A-Fa-f]{3,8}$/.test(clr.trim()) ? clr.trim() : '#0A6E72';
  }

  function safeIcon(icon) {
    return typeof icon === 'string' && /^fa-[a-z0-9-]+$/.test(icon.trim()) ? icon.trim() : 'fa-heart-pulse';
  }

  function safeTel(phone) {
    if (typeof phone !== 'string') return '';
    const cleaned = phone.replace(/[^+\d\s()-]/g, '').trim();
    const digits = cleaned.replace(/\D/g, '');
    return digits.length >= 3 && digits.length <= 15 ? cleaned : '';
  }

  function $(selector) {
    return document.querySelector(selector);
  }

  function getToken() {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || '';
    } catch (_e) {
      return '';
    }
  }

  function setToken(token) {
    try {
      if (token) sessionStorage.setItem(TOKEN_KEY, token);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (_e) {
      /* ignore storage errors */
    }
  }

  async function apiFetch(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    const token = getToken();
    if (token) {
      headers.Authorization = 'Bearer ' + token;
    }
    if (options.body && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const timeoutMs = options.timeoutMs || 12000;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    let res;
    try {
      res = await fetch(API_BASE + path, {
        method: options.method || 'GET',
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller ? controller.signal : undefined
      });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Server request timed out. Please try again.');
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }

    let data = null;
    try {
      data = await res.json();
    } catch (_e) {
      data = null;
    }

    if (res.status === 401 && !options.skipAuthReset && getToken()) {
      clearSession();
      toast((data && data.message) || 'Session expired. Please log in again.', 'er');
    }

    if (!res.ok) {
      const message = (data && (data.message || data.error)) || 'Request failed';
      throw new Error(message);
    }
    return data;
  }

  function clearSession() {
    setToken('');
    S.user = null;
    S.caregiverProfile = null;
    S.patient = null;
    S.bookings = [];
    S.emcs = [];
    S.adminStats = null;
    S.adminCaregivers = [];
    S.adminUsers = [];
    S.adminComplaints = [];
    S.view = 'landing';
    S.sub = 'overview';
    S.bs = 0;
    S.selSvc = null;
    S.selCg = null;
    updateSOSVisibility();
    render();
  }

  /* ===== FORMATTERS ===== */
  function fd(d) {
    if (!d) return '';
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return esc(d);
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function fp(p) {
    const num = Number(p);
    return '\u20B9' + (Number.isFinite(num) ? num : 0).toLocaleString('en-IN');
  }

  function sc(s) {
    return (
      {
        pending: 'b-w',
        accepted: 'b-i',
        active: 'b-ok',
        completed: 'b-m',
        rejected: 'b-e',
        cancelled: 'b-e'
      }[s] || 'b-m'
    );
  }

  function sl(s) {
    if (!s) return '';
    return String(s)
      .split('-')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');
  }

  function fullName(u) {
    if (!u) return 'User';
    return [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || u.name || 'User';
  }

  function ini(n) {
    return (
      String(n || 'U')
        .trim()
        .split(/\s+/)
        .map((w) => w[0] || '')
        .join('')
        .toUpperCase()
        .slice(0, 2) || 'U'
    );
  }

  function starsHtml(r) {
    const rating = Number(r) || 0;
    let h = '';
    for (let i = 1; i <= 5; i++) {
      h += '<i class="fa-star ' + (i <= Math.round(rating) ? 'fa-solid' : 'fa-regular e') + '"></i>';
    }
    return '<span class="stars">' + h + '</span><span class="text-xs text-gray-500 ml-1">' + esc(rating) + '</span>';
  }

  function avImg(cg, extraClass) {
    const cls = extraClass ? 'av ' + extraClass : 'av';
    const url = cg ? safeUrl(cg.photo) : '';
    if (url) {
      return '<div class="' + cls + '" style="padding:0"><img src="' + esc(url) + '" alt="' + esc(cg.name) + '"></div>';
    }
    return '<div class="' + cls + '" style="background:#0A6E72">' + esc(ini(cg ? cg.name : 'CG')) + '</div>';
  }

  function avInit(name, clr, extraClass) {
    const cls = extraClass ? 'av ' + extraClass : 'av';
    return '<div class="' + cls + '" style="background:' + safeColor(clr) + '">' + esc(ini(name)) + '</div>';
  }

  function findService(id) {
    return S.services.find((s) => String(s._id) === String(id)) || null;
  }

  function findCaregiver(id) {
    return S.caregivers.find((c) => String(c._id) === String(id)) || null;
  }

  /* ===== TOAST & MODAL ===== */
  function toast(message, type) {
    const icons = { ok: 'fa-check-circle', er: 'fa-times-circle', in: 'fa-info-circle' };
    const t = icons[type] ? type : 'in';
    const wrap = $('#toast-wrap');
    if (!wrap) return;

    const el = document.createElement('div');
    el.className = 'tt t-' + t;
    const iconEl = document.createElement('i');
    iconEl.className = 'fa-solid ' + icons[t];
    const spanEl = document.createElement('span');
    spanEl.textContent = String(message || '');
    el.appendChild(iconEl);
    el.appendChild(spanEl);
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function showModal(html) {
    const root = $('#modal-root');
    if (!root) return;
    root.innerHTML =
      '<div class="mod-ov" data-action="modal-backdrop"><div class="mod-bx">' + html + '</div></div>';
  }

  function closeMod() {
    const root = $('#modal-root');
    if (root) root.innerHTML = '';
  }

  function updateSOSVisibility() {
    const btn = document.getElementById('sos-btn');
    if (!btn) return;
    btn.style.display = S.user && S.user.role === 'user' ? 'flex' : 'none';
  }

  /* ===== DATA LOADERS ===== */
  async function loadPublicCatalog() {
    try {
      const [svcs, cgs] = await Promise.all([
        apiFetch('/services', { timeoutMs: 6000 }),
        apiFetch('/caregivers', { timeoutMs: 6000 })
      ]);
      S.services = Array.isArray(svcs) ? svcs : [];
      S.caregivers = Array.isArray(cgs) ? cgs : [];
      const modalOpen = Boolean($('#modal-root') && $('#modal-root').firstChild);
      if (!modalOpen && (S.view === 'landing' || S.view === 'directory') && (S.services.length > 0 || S.caregivers.length > 0)) {
        render();
      }
    } catch (_err) {
      /* keep showcase defaults if API is unavailable or waking */
    }
  }

  async function loadUserWorkspace() {
    if (!S.user) return;
    try {
      if (S.user.role === 'user') {
        const [patient, bookings] = await Promise.all([
          apiFetch('/patients/me').catch(() => null),
          apiFetch('/bookings').catch(() => [])
        ]);
        S.patient = patient && patient._id ? patient : null;
        S.bookings = Array.isArray(bookings) ? bookings : [];
      } else if (S.user.role === 'caregiver') {
        const [cgProfile, bookings] = await Promise.all([
          apiFetch('/caregivers/me/profile').catch(() => null),
          apiFetch('/bookings').catch(() => [])
        ]);
        S.caregiverProfile = cgProfile;
        S.bookings = Array.isArray(bookings) ? bookings : [];
      } else if (S.user.role === 'admin') {
        const [stats, caregivers, users, complaints] = await Promise.all([
          apiFetch('/admin/stats').catch(() => null),
          apiFetch('/admin/caregivers').catch(() => []),
          apiFetch('/admin/users').catch(() => []),
          apiFetch('/admin/complaints').catch(() => [])
        ]);
        S.adminStats = stats;
        S.adminCaregivers = Array.isArray(caregivers) ? caregivers : [];
        S.adminUsers = Array.isArray(users) ? users : [];
        S.adminComplaints = Array.isArray(complaints) ? complaints : [];
      }
    } catch (_err) {
      toast('Could not refresh dashboard data', 'er');
    }
  }

  async function restoreSession() {
    const token = getToken();
    if (!token) {
      updateSOSVisibility();
      return;
    }
    try {
      const me = await apiFetch('/auth/me', { skipAuthReset: true });
      if (me && me.user) {
        S.user = me.user;
        S.caregiverProfile = me.caregiver || null;
        S.view = me.user.role;
        S.sub = 'overview';
        updateSOSVisibility();
        await loadUserWorkspace();
      } else {
        setToken('');
      }
    } catch (_err) {
      setToken('');
      S.user = null;
    }
  }

  /* ===== NAVIGATION ===== */
  function nav(view, sub) {
    if (['user', 'caregiver', 'admin'].includes(view)) {
      if (!S.user || S.user.role !== view) {
        toast('Please log in with an authorized account', 'er');
        showAuth('login');
        return;
      }
    }
    S.view = view;
    S.sub = sub || 'overview';
    S.sbOpen = false;
    S.mobileNavOpen = false;
    render();
    window.scrollTo(0, 0);
  }

  function initSA() {
    const els = document.querySelectorAll('.anim-up');
    if (typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.classList.add('vis'));
      return;
    }
    const vh = window.innerHeight || 800;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('vis');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05 }
    );
    els.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.95) {
        el.classList.add('vis');
      } else {
        obs.observe(el);
      }
    });
  }

  function destroyCharts() {
    while (S.charts.length) {
      const ch = S.charts.pop();
      try {
        ch.destroy();
      } catch (_e) {
        /* ignore */
      }
    }
  }

  function render() {
    const app = $('#app');
    if (!app) return;
    destroyCharts();

    if (S.view === 'landing') {
      app.innerHTML = buildLanding();
    } else if (S.view === 'directory') {
      app.innerHTML = buildCaregiverDirectory();
    } else if (S.user && S.view === S.user.role) {
      app.innerHTML = buildDash();
    } else {
      S.view = 'landing';
      app.innerHTML = buildLanding();
    }

    initSA();
    if (S.view === 'admin' && S.sub === 'overview') {
      setTimeout(initCharts, 120);
    }
  }

  /* ==================== LANDING PAGE ==================== */
  function buildLanding() {
    const displayServices = S.services.length > 0 ? S.services : SHOWCASE_SERVICES;
    let h = '';

    /* Navbar */
    h +=
      '<nav class="fixed top-0 w-full glass-w z-50"><div class="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between">' +
      '<a href="#top" class="flex items-center gap-3">' +
      '<div class="w-11 h-11 rounded-xl bg-gradient-to-br from-pri to-pri-light flex items-center justify-center shadow-lg"><i class="fa-solid fa-heart-pulse text-white text-lg"></i></div>' +
      '<div><span class="font-display font-bold text-xl text-chr block leading-none">ElderCare<span class="text-pri">Connect</span></span>' +
      '<span class="text-[10px] font-extrabold uppercase tracking-[1.5px] text-gray-400">Home Healthcare</span></div></a>' +
      '<div class="hidden md:flex items-center gap-8">' +
      '<a href="#services" class="text-chr/75 hover:text-pri font-bold transition-colors text-sm">Services</a>' +
      '<a href="#how" class="text-chr/75 hover:text-pri font-bold transition-colors text-sm">How It Works</a>' +
      '<a href="#caregivers" class="text-chr/75 hover:text-pri font-bold transition-colors text-sm">Caregivers</a>' +
      '<a href="#safety" class="text-chr/75 hover:text-pri font-bold transition-colors text-sm">Safety</a>' +
      '<a href="#faq" class="text-chr/75 hover:text-pri font-bold transition-colors text-sm">FAQ</a></div>' +
      '<div class="flex items-center gap-2.5">';

    if (S.user) {
      h +=
        '<button type="button" data-action="go-dashboard" class="bp bsm">Dashboard</button>' +
        '<button type="button" data-action="logout" class="bo bsm hidden sm:inline-flex">Log Out</button>';
    } else {
      h +=
        '<button type="button" data-action="open-auth" data-mode="login" class="bo bsm">Log In</button>' +
        '<button type="button" data-action="open-auth" data-mode="register" class="bp bsm hidden sm:inline-flex">Get Started</button>';
    }

    h +=
      '<button type="button" data-action="toggle-mobile-nav" class="md:hidden w-10 h-10 rounded-xl bg-crm flex items-center justify-center text-chr" aria-label="Menu"><i class="fa-solid ' +
      (S.mobileNavOpen ? 'fa-xmark' : 'fa-bars') +
      '"></i></button></div></div>';

    if (S.mobileNavOpen) {
      h +=
        '<div class="md:hidden px-6 pb-5 pt-2 bg-white border-t border-gray-100 space-y-2">' +
        '<a href="#services" data-action="close-mobile-nav" class="block py-2 font-bold text-chr hover:text-pri">Services</a>' +
        '<a href="#how" data-action="close-mobile-nav" class="block py-2 font-bold text-chr hover:text-pri">How It Works</a>' +
        '<a href="#caregivers" data-action="close-mobile-nav" class="block py-2 font-bold text-chr hover:text-pri">Caregivers</a>' +
        '<a href="#safety" data-action="close-mobile-nav" class="block py-2 font-bold text-chr hover:text-pri">Safety &amp; SOS</a>' +
        '<a href="#faq" data-action="close-mobile-nav" class="block py-2 font-bold text-chr hover:text-pri">FAQ</a>' +
        (!S.user
          ? '<button type="button" data-action="open-auth" data-mode="register" class="bp w-full justify-center mt-2">Get Started</button>'
          : '<button type="button" data-action="logout" class="bo w-full justify-center mt-2">Log Out</button>') +
        '</div>';
    }
    h += '</nav>';

    /* Hero */
    h +=
      '<section id="top" class="hero-bg hero-mesh relative min-h-[92vh] flex items-center pt-24 pb-16 overflow-hidden">' +
      '<div class="af1 absolute top-24 right-[10%] w-72 h-72 rounded-full" style="background:rgba(255,255,255,.04)"></div>' +
      '<div class="af2 absolute bottom-12 left-[6%] w-56 h-56 rounded-full" style="background:rgba(212,160,23,.09)"></div>';

    h +=
      '<div class="max-w-7xl mx-auto px-6 py-10 grid lg:grid-cols-12 gap-12 items-center relative z-10">' +
      '<div class="lg:col-span-7">' +
      '<div class="inline-flex items-center gap-2.5 glass rounded-full px-5 py-2 mb-7">' +
      '<span class="w-2.5 h-2.5 rounded-full bg-acc"></span>' +
      '<span class="text-white/95 font-bold text-xs sm:text-sm tracking-wide">24/7 Verified Home Healthcare &bull; Trusted by 2,500+ Families</span></div>' +
      '<h1 class="font-display text-4xl sm:text-5xl lg:text-[3.7rem] font-black text-white leading-[1.08] mb-6">Compassionate Care<br>' +
      '<span style="background:linear-gradient(90deg,#EDBE3E,#F09070);-webkit-background-clip:text;-webkit-text-fill-color:transparent">Right at Home</span></h1>' +
      '<p class="text-white/85 text-lg leading-relaxed mb-8 max-w-xl">Connect with verified nurses, geriatric attendants, and physiotherapists for dignified recovery, daily assistance, and round-the-clock emergency support.</p>';

    h +=
      '<div class="flex flex-wrap gap-3 mb-9">' +
      '<span class="glass text-white/95 text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-2"><i class="fa-solid fa-user-shield text-acc"></i> Admin-Verified Staff</span>' +
      '<span class="glass text-white/95 text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-2"><i class="fa-solid fa-truck-medical text-sec-light"></i> One-Tap GPS SOS</span>' +
      '<span class="glass text-white/95 text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-2"><i class="fa-solid fa-notes-medical text-emerald-300"></i> Live Care Notes</span></div>';

    h +=
      '<div class="flex flex-wrap gap-4 mb-10">' +
      '<button type="button" data-action="open-auth" data-mode="register" data-role="user" class="bs text-base sm:text-lg px-8 py-4"><i class="fa-solid fa-magnifying-glass"></i> Find a Caregiver</button>' +
      '<button type="button" data-action="open-auth" data-mode="register" data-role="caregiver" class="bo border-white/45 text-white hover:bg-white/15 hover:text-white text-base sm:text-lg px-8 py-4"><i class="fa-solid fa-briefcase-medical"></i> Join as Caregiver</button></div>';

    h += '<div class="flex items-center gap-5"><div class="flex -space-x-3">';
    const faces = [
      ['women', 28],
      ['men', 45],
      ['women', 62],
      ['men', 22],
      ['women', 17]
    ];
    faces.forEach((f) => {
      h +=
        '<img src="https://randomuser.me/api/portraits/' + f[0] + '/' + f[1] + '.jpg" class="w-11 h-11 rounded-full border-[3px] border-white/25 object-cover shadow" alt="Family review">';
    });
    h += '</div><div><div class="flex gap-0.5 text-acc text-sm">';
    for (let j = 0; j < 5; j++) h += '<i class="fa-solid fa-star"></i>';
    h += '</div><p class="text-white/80 text-sm font-bold">4.8/5 average rating from 1,200+ families</p></div></div></div>';

    /* Hero right card */
    h +=
      '<div class="lg:col-span-5 hidden lg:block"><div class="relative"><div class="glass-c p-6">' +
      '<div class="relative rounded-2xl overflow-hidden mb-5">' +
      '<img src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT7D5n7WUW4EIv5G-CTQa7AYS3nfq4D197axA&s" class="w-full h-[310px] object-cover" alt="Elderly home nursing care">' +
      '<div class="absolute top-3 right-3 bg-white/95 text-chr text-xs font-black px-3 py-1.5 rounded-full shadow flex items-center gap-1.5"><i class="fa-solid fa-star text-acc"></i> 4.9 Care Quality</div></div>' +
      '<div class="grid grid-cols-3 gap-3">' +
      '<div class="glass rounded-2xl p-3.5 text-center"><p class="text-2xl font-black text-acc">350+</p><p class="text-white/80 text-[11px] font-bold">Nurses</p></div>' +
      '<div class="glass rounded-2xl p-3.5 text-center"><p class="text-2xl font-black text-sec-light">200+</p><p class="text-white/80 text-[11px] font-bold">Attendants</p></div>' +
      '<div class="glass rounded-2xl p-3.5 text-center"><p class="text-2xl font-black text-emerald-300">120+</p><p class="text-white/80 text-[11px] font-bold">Physios</p></div></div></div>' +
      '<div class="absolute -bottom-5 -left-6 bg-white rounded-2xl p-4 shadow-2xl flex items-center gap-3.5 border border-gray-100 af3">' +
      '<div class="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center"><i class="fa-solid fa-shield-halved text-emerald-600 text-xl"></i></div>' +
      '<div><p class="font-black text-chr text-sm">Verified &amp; Credentialed</p><p class="text-gray-500 text-xs">Strict admin approval workflow</p></div></div></div></div></div></section>';

    /* Trust Bar */
    h +=
      '<section class="bg-white border-b border-gray-100 py-8"><div class="max-w-7xl mx-auto px-6 grid grid-cols-2 lg:grid-cols-4 gap-6">';
    [
      ['fa-shield-halved', 'Verified Credentials', 'Every caregiver profile is admin-reviewed', '#0A6E72'],
      ['fa-clock', 'Flexible Plans', 'Hourly, half-day, daily, weekly &amp; monthly', '#E8734A'],
      ['fa-heart-pulse', 'Medical Profiles', 'Store vitals, conditions &amp; special needs', '#D4A017'],
      ['fa-phone-volume', 'Instant SOS', 'One-tap emergency contacts &amp; GPS share', '#DC2626']
    ].forEach((tb) => {
      h +=
        '<div class="flex items-center gap-3.5"><div class="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style="background:' +
        tb[3] +
        '15"><i class="fa-solid ' +
        tb[0] +
        '" style="color:' +
        tb[3] +
        '"></i></div><div><p class="font-black text-chr text-sm">' +
        tb[1] +
        '</p><p class="text-gray-500 text-xs">' +
        tb[2] +
        '</p></div></div>';
    });
    h += '</div></section>';

    /* Services */
    h +=
      '<section id="services" class="py-24 bg-crm"><div class="max-w-7xl mx-auto px-6">' +
      '<div class="text-center mb-16 anim-up"><span class="text-pri font-black text-xs tracking-[3px] uppercase">Specialized Care</span>' +
      '<h2 class="font-display text-4xl font-black text-chr mt-3 mb-4">Comprehensive Elderly Care Services</h2><div class="sdv mx-auto mb-4"></div>' +
      '<p class="text-gray-500 max-w-2xl mx-auto text-lg">Tailored in-home care plans delivered by compassionate specialists.</p></div>';

    h += '<div class="grid md:grid-cols-2 gap-8">';
    displayServices.forEach((s, k) => {
      const img = safeUrl(s.image);
      const clr = safeColor(s.color);
      const icon = safeIcon(s.icon);
      const hasRealId = Boolean(s._id);
      h +=
        '<div class="svc-c clift bg-white rounded-3xl overflow-hidden border border-[#EAE2D6] anim-up d' +
        ((k % 4) + 1) +
        '"><div class="relative overflow-hidden">' +
        (img
          ? '<img src="' + esc(img) + '" class="w-full h-56 object-cover" alt="' + esc(s.name) + '">'
          : '<div class="w-full h-56 bg-crm flex items-center justify-center"><i class="fa-solid ' + icon + ' text-4xl" style="color:' + clr + '"></i></div>') +
        '<div class="absolute inset-0" style="background:linear-gradient(to top,rgba(21,21,37,.55),transparent 55%)"></div>' +
        '<div class="absolute top-4 left-4 w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg" style="background:' + clr + '"><i class="fa-solid ' + icon + ' text-white text-lg"></i></div>' +
        '<div class="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white">' +
        '<span class="text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full bg-white/20 backdrop-blur">' + esc(s.category || 'Care') + '</span>' +
        '<span class="font-black text-lg">' + fp(s.price) + '<span class="text-xs font-normal text-white/80">/hr</span></span></div></div>' +
        '<div class="p-7"><h3 class="font-display text-2xl font-black text-chr mb-2.5">' + esc(s.name) + '</h3>' +
        '<p class="text-gray-500 text-sm mb-5 leading-relaxed">' + esc(s.description) + '</p>' +
        '<div class="flex flex-wrap gap-2 mb-6">' +
        '<span class="bdg b-i"><i class="fa-regular fa-clock"></i> ' + esc(s.duration || 'Flexible') + '</span>' +
        (s.qualification ? '<span class="bdg b-m"><i class="fa-solid fa-graduation-cap"></i> ' + esc(s.qualification) + '</span>' : '') +
        '</div>' +
        (hasRealId
          ? '<button type="button" data-action="landing-book" data-id="' + esc(s._id) + '" class="bp w-full justify-center">Book ' + esc(s.name) + ' <i class="fa-solid fa-arrow-right text-xs"></i></button>'
          : '<button type="button" data-action="open-auth" data-mode="register" class="bp w-full justify-center">Get Started to Book <i class="fa-solid fa-arrow-right text-xs"></i></button>') +
        '</div></div>';
    });
    h += '</div></div></section>';

    /* How It Works */
    h +=
      '<section id="how" class="py-24 bg-white"><div class="max-w-7xl mx-auto px-6">' +
      '<div class="text-center mb-16 anim-up"><span class="text-sec font-black text-xs tracking-[3px] uppercase">Simple Process</span>' +
      '<h2 class="font-display text-4xl font-black text-chr mt-3 mb-4">Start Care in 4 Easy Steps</h2><div class="sdv mx-auto"></div></div>' +
      '<div class="grid md:grid-cols-4 gap-8 relative">' +
      '<div class="hidden md:block absolute top-12 left-[14%] right-[14%] h-[2px]" style="background:linear-gradient(90deg,rgba(10,110,114,.25),rgba(232,115,74,.25),rgba(212,160,23,.25))"></div>';
    const steps = [
      ['fa-user-plus', 'Create Profile', 'Register securely and save the patient’s medical profile and emergency contacts.', '#0A6E72'],
      ['fa-magnifying-glass', 'Pick Service', 'Select nursing, attendant care, physiotherapy, or post-hospital recovery.', '#E8734A'],
      ['fa-calendar-check', 'Schedule Visit', 'Choose a verified caregiver, date, time, and duration tailored to your family.', '#D4A017'],
      ['fa-heart-pulse', 'Track Live Care', 'Follow booking milestones, read caregiver vitals notes, and access SOS anytime.', '#059669']
    ];
    steps.forEach((st, si) => {
      h +=
        '<div class="text-center anim-up d' + (si + 1) + ' relative">' +
        '<div class="relative inline-block mb-6"><div class="w-24 h-24 rounded-3xl flex items-center justify-center mx-auto bg-white border border-gray-100 shadow-lg">' +
        '<i class="fa-solid ' + st[0] + ' text-3xl" style="color:' + st[3] + '"></i></div>' +
        '<span class="absolute -top-2 -right-2 w-9 h-9 rounded-full text-white font-black text-sm flex items-center justify-center shadow-lg" style="background:' + st[3] + '">' + (si + 1) + '</span></div>' +
        '<h3 class="font-display text-xl font-black text-chr mb-2">' + st[1] + '</h3>' +
        '<p class="text-gray-500 text-sm leading-relaxed max-w-[230px] mx-auto">' + st[2] + '</p></div>';
    });
    h += '</div></div></section>';

    /* Impact Stats */
    h +=
      '<section class="py-20 hero-bg hero-mesh relative overflow-hidden"><div class="max-w-7xl mx-auto px-6 relative z-10">' +
      '<div class="grid grid-cols-2 lg:grid-cols-4 gap-6">';
    [
      ['2,500+', 'Families Served', 'fa-house-chimney-medical'],
      ['670+', 'Verified Caregivers', 'fa-user-shield'],
      ['15,000+', 'Care Visits Completed', 'fa-hand-holding-medical'],
      ['4.8/5', 'Average Family Rating', 'fa-star']
    ].forEach((stat) => {
      h +=
        '<div class="glass rounded-2xl p-6 text-center anim-up"><i class="fa-solid ' + stat[2] + ' text-acc text-2xl mb-3"></i>' +
        '<p class="font-display text-3xl lg:text-4xl font-black text-white mb-1">' + stat[0] + '</p>' +
        '<p class="text-white/75 text-sm font-bold">' + stat[1] + '</p></div>';
    });
    h += '</div></div></section>';

    /* Caregivers Section */
    h +=
      '<section id="caregivers" class="py-24 bg-crm"><div class="max-w-7xl mx-auto px-6">' +
      '<div class="text-center mb-16 anim-up"><span class="text-pri font-black text-xs tracking-[3px] uppercase">Top Rated</span>' +
      '<h2 class="font-display text-4xl font-black text-chr mt-3 mb-4">Our Verified Caregivers</h2><div class="sdv mx-auto mb-4"></div>' +
      '<p class="text-gray-500 max-w-xl mx-auto">Compassionate professionals vetted before appearing in our family care directory.</p></div>';

    if (S.caregivers.length === 0) {
      h +=
        '<div class="dc text-center py-12 max-w-2xl mx-auto">' +
        '<div class="w-16 h-16 rounded-2xl bg-pri-50 text-pri flex items-center justify-center mx-auto mb-4"><i class="fa-solid fa-user-nurse text-2xl"></i></div>' +
        '<h3 class="font-display text-xl font-black text-chr mb-2">Verified Caregiver Network</h3>' +
        '<p class="text-gray-500 text-sm mb-6">Caregivers appear here once registered and verified by an administrator. Are you a qualified nurse, attendant, or physiotherapist?</p>' +
        '<button type="button" data-action="open-auth" data-mode="register" data-role="caregiver" class="bp bsm">Apply as a Caregiver</button></div>';
    } else {
      h += '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">';
      for (let ci = 0; ci < 8 && ci < S.caregivers.length; ci++) {
        const c = S.caregivers[ci];
        const img = safeUrl(c.photo);
        h +=
          '<div class="clift bg-white rounded-3xl overflow-hidden border border-[#EAE2D6] anim-up d' + ((ci % 4) + 1) + '">' +
          '<div class="relative h-52 overflow-hidden bg-pri-50">' +
          (img
            ? '<img src="' + esc(img) + '" class="w-full h-full object-cover" alt="' + esc(c.name) + '">'
            : '<div class="w-full h-full flex items-center justify-center text-pri font-black text-3xl">' + esc(ini(c.name)) + '</div>') +
          '<div class="absolute inset-0" style="background:linear-gradient(to top,rgba(0,0,0,.7),transparent 58%)"></div>' +
          '<div class="absolute bottom-3 left-4 right-4"><p class="font-black text-white text-lg">' + esc(c.name) + '</p>' +
          '<p class="text-white/85 text-xs font-bold">' + esc(c.specialty) + ' &middot; ' + esc(c.experience) + ' yrs</p></div>' +
          '<div class="absolute top-3 right-3 bg-emerald-500 text-white text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1 shadow"><i class="fa-solid fa-check"></i> Verified</div></div>' +
          '<div class="p-5"><p class="text-gray-500 text-xs leading-relaxed mb-3" style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">' + esc(c.about) + '</p>' +
          '<p class="text-xs text-gray-400 mb-3"><i class="fa-solid fa-location-dot mr-1 text-pri"></i>' + esc(c.city) + '</p>' +
          '<div class="flex items-center justify-between pt-3 border-t border-gray-100"><div>' + starsHtml(c.rating) + '</div><span class="font-black text-chr text-sm">' + fp(c.hourlyRate) + '/hr</span></div></div></div>';
      }
      h += '</div><div class="text-center mt-10 anim-up"><button type="button" data-action="open-directory" class="bp text-lg px-9 py-3.5">Explore All Caregivers <i class="fa-solid fa-arrow-right"></i></button></div>';
    }
    h += '</div></section>';

    /* Safety & SOS Spotlight */
    h +=
      '<section id="safety" class="py-24 bg-white"><div class="max-w-7xl mx-auto px-6">' +
      '<div class="rounded-3xl hero-bg hero-mesh p-8 sm:p-12 lg:p-16 text-white grid lg:grid-cols-2 gap-10 items-center shadow-xl">' +
      '<div><span class="inline-flex items-center gap-2 bg-red-500/20 border border-red-300/30 text-red-100 px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider mb-5"><i class="fa-solid fa-shield-halved"></i> Built-in Family Safety</span>' +
      '<h2 class="font-display text-3xl sm:text-4xl font-black mb-4">Emergency SOS &amp; Medical Privacy First</h2>' +
      '<p class="text-white/80 leading-relaxed mb-6">When seconds matter, ElderCare Connect keeps emergency contacts, blood group, allergies, and live GPS location one tap away for logged-in families.</p>' +
      '<button type="button" data-action="open-auth" data-mode="register" class="bs">Protect Your Family Today</button></div>' +
      '<div class="grid sm:grid-cols-2 gap-4">' +
      '<div class="glass rounded-2xl p-5"><i class="fa-solid fa-location-crosshairs text-acc text-2xl mb-3"></i><p class="font-black mb-1">Live GPS SOS</p><p class="text-white/75 text-xs">Send coordinates &amp; open Google Maps share links instantly.</p></div>' +
      '<div class="glass rounded-2xl p-5"><i class="fa-solid fa-file-medical text-emerald-300 text-2xl mb-3"></i><p class="font-black mb-1">Private Records</p><p class="text-white/75 text-xs">Role-scoped medical profiles protected by authenticated APIs.</p></div>' +
      '<div class="glass rounded-2xl p-5"><i class="fa-solid fa-phone-volume text-sec-light text-2xl mb-3"></i><p class="font-black mb-1">108 &amp; Family Dial</p><p class="text-white/75 text-xs">Quick-call ambulance or saved emergency contacts.</p></div>' +
      '<div class="glass rounded-2xl p-5"><i class="fa-solid fa-lock text-white text-2xl mb-3"></i><p class="font-black mb-1">Verified Access</p><p class="text-white/75 text-xs">Strict authentication &amp; rate-limited security controls.</p></div>' +
      '</div></div></div></section>';

    /* Testimonials */
    h +=
      '<section id="testimonials" class="py-24 bg-crm"><div class="max-w-7xl mx-auto px-6">' +
      '<div class="text-center mb-16 anim-up"><span class="text-sec font-black text-xs tracking-[3px] uppercase">Testimonials</span>' +
      '<h2 class="font-display text-4xl font-black text-chr mt-3 mb-4">Loved by Families Across India</h2><div class="sdv mx-auto"></div></div>' +
      '<div class="grid md:grid-cols-3 gap-7">';
    [
      ['Deepak Mehta', 'Son, Mumbai', 'After my father’s surgery, finding a reliable nurse was stressful. ElderCare Connect made booking and daily vitals tracking effortless.', 5, 'men/45'],
      ['Anjali Rao', 'Daughter, Ahmedabad', 'The physiotherapy sessions for my mother’s knee rehab have been wonderful. Every note from the therapist kept our family reassured.', 5, 'women/62'],
      ['Vikram Joshi', 'Grandson, Delhi', 'We hired an attendant for my grandmother and the care has been kind, punctual, and deeply respectful.', 5, 'men/28']
    ].forEach((t, ti) => {
      h += '<div class="clift bg-white rounded-3xl p-8 border border-[#EAE2D6] anim-up d' + (ti + 1) + '"><div class="flex gap-1 text-acc mb-5 text-base">';
      for (let sr = 0; sr < t[3]; sr++) h += '<i class="fa-solid fa-star"></i>';
      h +=
        '</div><p class="text-gray-600 leading-relaxed mb-6 text-[15px]">"' + esc(t[2]) + '"</p>' +
        '<div class="flex items-center gap-3"><img src="https://randomuser.me/api/portraits/' + t[4] + '.jpg" class="w-12 h-12 rounded-full object-cover" alt="' + esc(t[0]) + '">' +
        '<div><p class="font-black text-chr text-sm">' + esc(t[0]) + '</p><p class="text-gray-400 text-xs">' + esc(t[1]) + '</p></div></div></div>';
    });
    h += '</div></div></section>';

    /* FAQ */
    h +=
      '<section id="faq" class="py-24 bg-white"><div class="max-w-4xl mx-auto px-6">' +
      '<div class="text-center mb-14 anim-up"><span class="text-pri font-black text-xs tracking-[3px] uppercase">Questions</span>' +
      '<h2 class="font-display text-4xl font-black text-chr mt-3 mb-4">Frequently Asked Questions</h2><div class="sdv mx-auto"></div></div><div class="space-y-4">';
    FAQS.forEach((item, idx) => {
      const open = S.openFaq === idx;
      h +=
        '<div class="dc faq-item ' + (open ? 'open' : '') + ' p-0 overflow-hidden">' +
        '<button type="button" data-action="toggle-faq" data-idx="' + idx + '" class="w-full px-6 py-5 flex items-center justify-between text-left font-black text-chr">' +
        '<span>' + esc(item.q) + '</span><i class="fa-solid fa-chevron-down text-pri faq-ic"></i></button>' +
        '<div class="faq-a px-6"><p class="pb-5 text-gray-500 text-sm leading-relaxed">' + esc(item.a) + '</p></div></div>';
    });
    h += '</div></div></section>';

    /* Footer */
    h +=
      '<footer class="bg-chr text-white py-16"><div class="max-w-7xl mx-auto px-6">' +
      '<div class="grid md:grid-cols-4 gap-10 mb-12">' +
      '<div><div class="flex items-center gap-3 mb-4"><div class="w-10 h-10 rounded-xl bg-pri flex items-center justify-center"><i class="fa-solid fa-heart-pulse text-white"></i></div><span class="font-display font-bold text-xl">ElderCare Connect</span></div>' +
      '<p class="text-gray-400 text-sm leading-relaxed">Bringing verified nursing, physiotherapy, and compassionate elder assistance to your home.</p></div>' +
      '<div><h4 class="font-black text-xs uppercase tracking-wider mb-4 text-gray-300">Services</h4><ul class="space-y-2 text-gray-400 text-sm"><li><a href="#services" class="hover:text-white">Nursing Care</a></li><li><a href="#services" class="hover:text-white">Elderly Attendant</a></li><li><a href="#services" class="hover:text-white">Physiotherapy</a></li><li><a href="#services" class="hover:text-white">Post-Hospital Care</a></li></ul></div>' +
      '<div><h4 class="font-black text-xs uppercase tracking-wider mb-4 text-gray-300">Platform</h4><ul class="space-y-2 text-gray-400 text-sm"><li><a href="#how" class="hover:text-white">How It Works</a></li><li><a href="#caregivers" class="hover:text-white">Verified Caregivers</a></li><li><a href="#safety" class="hover:text-white">Emergency SOS</a></li><li><a href="#faq" class="hover:text-white">FAQ</a></li></ul></div>' +
      '<div><h4 class="font-black text-xs uppercase tracking-wider mb-4 text-gray-300">Emergency &amp; Support</h4><p class="text-gray-400 text-sm mb-2">Ambulance Emergency: <strong class="text-white">108</strong></p><p class="text-gray-400 text-sm">24/7 Care Support: <strong class="text-pri-light">Available in Dashboard</strong></p></div></div>' +
      '<div class="border-t border-white/10 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-gray-400 text-sm">' +
      '<p>&copy; 2026 ElderCare Connect. All rights reserved.</p><p>Protected with role-based access &amp; encrypted sessions.</p></div></div></footer>';

    return h;
  }

  /* ==================== CAREGIVER DIRECTORY ==================== */
  function filterDirectoryCaregivers() {
    const { minRating, city, specialty, query } = S.dirFilter;
    const q = (query || '').trim().toLowerCase();
    return S.caregivers.filter((cg) => {
      if ((Number(cg.rating) || 0) < minRating) return false;
      if (specialty !== 'all' && cg.specialty !== specialty) return false;
      if (city !== 'all' && !String(cg.city || '').toLowerCase().includes(city.toLowerCase())) return false;
      if (q) {
        const hay = (String(cg.name || '') + ' ' + String(cg.city || '') + ' ' + String(cg.specialty || '')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderDirectoryCards() {
    const filtered = filterDirectoryCaregivers();
    if (!filtered.length) {
      return '<div class="dc text-center py-12"><p class="text-gray-500">No verified caregivers match your filters.</p></div>';
    }
    let h = '<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">';
    filtered.forEach((cg) => {
      h +=
        '<div class="dc clift"><div class="flex items-center gap-3 mb-3">' + avImg(cg, 'w-14 h-14') +
        '<div class="min-w-0 flex-1"><p class="font-black text-chr truncate">' + esc(cg.name) + '</p>' +
        '<p class="text-pri text-xs font-bold">' + esc(cg.specialty) + ' &bull; ' + esc(cg.experience) + ' yrs exp</p></div>' +
        '<span class="bdg b-ok">Verified</span></div>' +
        '<div class="mb-2">' + starsHtml(cg.rating) + '</div>' +
        '<p class="text-gray-500 text-sm mb-3">' + esc(cg.about) + '</p>' +
        '<p class="text-gray-400 text-xs mb-4"><i class="fa-solid fa-location-dot mr-1 text-pri"></i>' + esc(cg.city) + '</p>' +
        '<div class="flex justify-between items-center pt-3 border-t border-gray-100"><span class="font-black text-chr">' + fp(cg.hourlyRate) + '/hr</span>' +
        '<button type="button" data-action="dir-book" data-id="' + esc(cg._id) + '" class="bp bxs">Book</button></div></div>';
    });
    return h + '</div>';
  }

  function buildCaregiverDirectory() {
    const { minRating, city, specialty, query } = S.dirFilter;
    const cities = ['all', 'Mumbai', 'Delhi', 'Bangalore', 'Chennai', 'Hyderabad', 'Pune'];

    let h = '<div class="max-w-7xl mx-auto px-6 py-14">';
    h += '<div class="flex flex-wrap items-center justify-between gap-4 mb-8"><div><h2 class="font-display text-3xl font-black text-chr">Verified Caregivers Directory</h2><p class="text-gray-500 text-sm">Browse credentialed specialists by specialty, city, or rating.</p></div>';
    h += '<button type="button" data-action="nav-landing" class="bo bsm"><i class="fa-solid fa-arrow-left"></i> Back to Home</button></div>';

    h += '<div class="dc mb-8 space-y-4">';
    h += '<div class="grid md:grid-cols-3 gap-4"><div class="md:col-span-2"><label class="fl">Search Caregiver or City</label><input type="text" id="dir-search" class="fi" value="' + esc(query) + '" placeholder="Search by name, city, or specialty..."></div>' +
      '<div><label class="fl">Specialty</label><select id="dir-spec" class="fi"><option value="all">All Specialties</option>' +
      SPECIALTIES.map((sp) => '<option value="' + esc(sp) + '" ' + (specialty === sp ? 'selected' : '') + '>' + esc(sp) + '</option>').join('') +
      '</select></div></div>';

    h += '<div class="flex flex-wrap gap-2 items-center">';
    [
      [0, 'All Ratings'],
      [4, '4\u2605 & above'],
      [3, '3\u2605 & above']
    ].forEach(([rt, label]) => {
      h += '<button type="button" data-action="dir-rating" data-rating="' + rt + '" class="' + (minRating === rt ? 'bp bxs' : 'bo bxs') + '">' + label + '</button>';
    });
    h += '<span class="mx-2 text-gray-300">|</span>';
    cities.forEach((c) => {
      h += '<button type="button" data-action="dir-city" data-city="' + esc(c) + '" class="' + (city === c ? 'bp bxs' : 'bo bxs') + '">' + esc(c) + '</button>';
    });
    h += '</div></div>';

    h += '<div id="dir-grid">' + renderDirectoryCards() + '</div></div>';
    return h;
  }

  /* ==================== AUTH MODAL ==================== */
  function showAuth(mode, role) {
    S.am = mode === 'register' ? 'register' : 'login';
    S.ar = role === 'caregiver' ? 'caregiver' : 'user';
    renderAuth();
  }

  function renderAuth() {
    const isL = S.am === 'login';
    let h = '<div class="p-8">';
    h +=
      '<div class="flex items-center justify-between mb-6">' +
      '<div><h2 class="font-display text-2xl font-black text-chr">' + (isL ? 'Welcome Back' : 'Create Account') + '</h2>' +
      '<p class="text-xs text-gray-500 mt-0.5">' + (isL ? 'Sign in to access your care dashboard' : 'Join ElderCare Connect securely') + '</p></div>' +
      '<button type="button" data-action="close-modal" class="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200"><i class="fa-solid fa-xmark"></i></button></div>';

    h +=
      '<div class="flex gap-2 mb-6 bg-crm rounded-xl p-1">' +
      '<button type="button" data-action="auth-mode" data-mode="login" class="flex-1 py-2.5 rounded-lg font-black text-sm transition-all ' + (isL ? 'bg-white shadow text-pri' : 'text-gray-500') + '">Log In</button>' +
      '<button type="button" data-action="auth-mode" data-mode="register" class="flex-1 py-2.5 rounded-lg font-black text-sm transition-all ' + (!isL ? 'bg-white shadow text-pri' : 'text-gray-500') + '">Register</button></div>';

    h += '<form data-form="auth" class="space-y-4">';
    if (!isL) {
      h +=
        '<div class="grid sm:grid-cols-2 gap-3">' +
        '<div><label class="fl">First Name</label><input type="text" id="a-fn" class="fi" maxlength="80" placeholder="First name" required></div>' +
        '<div><label class="fl">Last Name</label><input type="text" id="a-ln" class="fi" maxlength="80" placeholder="Last name"></div></div>' +
        '<div><label class="fl">Phone</label><input type="tel" id="a-ph" class="fi" maxlength="20" placeholder="+91 98765 43210" required></div>';
    }

    h +=
      '<div><label class="fl">Email Address</label><input type="email" id="a-em" class="fi" maxlength="254" placeholder="you@example.com" required></div>' +
      '<div><label class="fl">Password</label><input type="password" id="a-pw" class="fi" maxlength="72" placeholder="Enter password" required>' +
      (!isL ? '<p class="text-[11px] text-gray-500 mt-1">Min 8 characters with uppercase, lowercase, number, and special character.</p>' : '') +
      '</div>';

    if (!isL) {
      h += '<div><label class="fl">I am registering as</label><div class="grid grid-cols-2 gap-2">';
      ['user', 'caregiver'].forEach((rl) => {
        h +=
          '<label class="cursor-pointer"><input type="radio" name="a-rl" data-action="auth-role" value="' + rl + '" ' + (rl === S.ar ? 'checked' : '') + ' class="sr-only peer">' +
          '<div class="text-center py-2.5 rounded-xl border-2 border-gray-200 font-bold text-sm text-gray-500 peer-checked:border-pri peer-checked:bg-pri-50 peer-checked:text-pri transition-all">' +
          (rl === 'user' ? 'Family / User' : 'Caregiver') + '</div></label>';
      });
      h += '</div></div>';

      if (S.ar === 'caregiver') {
        h += '<div class="p-4 bg-crm rounded-xl space-y-3 border border-gray-200">';
        h += '<p class="text-xs font-black text-pri uppercase tracking-wider">Caregiver Verification Details</p>';
        h += '<div><label class="fl">Specialty</label><select id="cg-spec" class="fi" required>';
        SPECIALTIES.forEach((sp) => {
          h += '<option value="' + esc(sp) + '">' + esc(sp) + '</option>';
        });
        h += '</select></div>';
        h += '<div><label class="fl">Qualification</label><input type="text" id="cg-qual" class="fi" maxlength="150" placeholder="B.Sc Nursing, MPT, etc." required></div>';
        h +=
          '<div class="grid grid-cols-2 gap-3">' +
          '<div><label class="fl">Experience (yrs)</label><input type="number" id="cg-exp" class="fi" min="0" max="70" value="2" required></div>' +
          '<div><label class="fl">Hourly Rate (\u20B9)</label><input type="number" id="cg-rate" class="fi" min="50" max="50000" value="600" required></div></div>';
        h += '<div><label class="fl">City / Service Areas</label><input type="text" id="cg-city" class="fi" maxlength="150" placeholder="Mumbai, Navi Mumbai" required></div>';
        h += '<div><label class="fl">Bio / Experience Summary</label><textarea id="cg-about" class="fi" rows="2" minlength="10" maxlength="1000" placeholder="Describe your care experience..." required></textarea></div>';
        h += '</div>';
      }
    }

    h += '<button type="submit" class="bp w-full justify-center py-3.5 text-lg">' + (isL ? 'Log In' : 'Create Account') + '</button></form></div>';
    showModal(h);
  }

  function validatePasswordClient(pw) {
    if (!pw || pw.length < 8) return 'Password must be at least 8 characters long';
    if (new TextEncoder().encode(pw).length > 72) return 'Password must not exceed 72 bytes';
    if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw) || !/[^A-Za-z0-9]/.test(pw)) {
      return 'Password must include uppercase, lowercase, number, and special character';
    }
    return null;
  }

  async function handleAuthSubmit() {
    const email = ($('#a-em')?.value || '').trim().toLowerCase();
    const password = $('#a-pw')?.value || '';

    if (S.am === 'login') {
      try {
        const res = await apiFetch('/auth/login', {
          method: 'POST',
          body: { email, password },
          skipAuthReset: true
        });
        setToken(res.token);
        S.user = res.user;
        updateSOSVisibility();
        closeMod();
        await Promise.all([loadPublicCatalog(), loadUserWorkspace()]);
        nav(res.user.role);
        toast('Welcome back, ' + fullName(res.user) + '!', 'ok');
      } catch (err) {
        toast(err.message || 'Invalid email or password', 'er');
      }
      return;
    }

    const firstName = ($('#a-fn')?.value || '').trim();
    const lastName = ($('#a-ln')?.value || '').trim();
    const phone = ($('#a-ph')?.value || '').trim();
    const role = S.ar === 'caregiver' ? 'caregiver' : 'user';

    const pwErr = validatePasswordClient(password);
    if (pwErr) {
      toast(pwErr, 'er');
      return;
    }

    const payload = { firstName, lastName, email, phone, password, role };
    if (role === 'caregiver') {
      payload.specialty = $('#cg-spec')?.value || '';
      payload.qualification = ($('#cg-qual')?.value || '').trim();
      payload.experience = Number($('#cg-exp')?.value || 0);
      payload.hourlyRate = Number($('#cg-rate')?.value || 0);
      payload.city = ($('#cg-city')?.value || '').trim();
      payload.about = ($('#cg-about')?.value || '').trim();
    }

    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: payload,
        skipAuthReset: true
      });
      setToken(res.token);
      S.user = res.user;
      updateSOSVisibility();
      closeMod();
      await Promise.all([loadPublicCatalog(), loadUserWorkspace()]);
      nav(res.user.role);
      toast(
        role === 'caregiver'
          ? 'Caregiver account created! Awaiting admin verification.'
          : 'Account created successfully!',
        'ok'
      );
    } catch (err) {
      toast(err.message || 'Registration failed', 'er');
    }
  }

  /* ==================== DASHBOARD LAYOUT ==================== */
  function buildDash() {
    const role = S.user.role;
    const menus = {
      user: [
        ['overview', 'fa-th-large', 'Overview'],
        ['services', 'fa-concierge-bell', 'Browse Services'],
        ['booking', 'fa-calendar-plus', 'Book Service'],
        ['tracking', 'fa-location-dot', 'Track Service'],
        ['history', 'fa-clock-rotate-left', 'Service History'],
        ['patient', 'fa-user-group', 'Patient Profiles']
      ],
      caregiver: [
        ['overview', 'fa-th-large', 'Overview'],
        ['requests', 'fa-inbox', 'Service Requests'],
        ['availability', 'fa-calendar-days', 'Availability'],
        ['notes', 'fa-notes-medical', 'Care Notes'],
        ['earnings', 'fa-wallet', 'Earnings']
      ],
      admin: [
        ['overview', 'fa-chart-pie', 'Analytics'],
        ['caregivers', 'fa-user-nurse', 'Caregivers'],
        ['users', 'fa-users', 'Users'],
        ['complaints', 'fa-triangle-exclamation', 'Complaints'],
        ['services-mgmt', 'fa-list-check', 'Service Categories']
      ]
    };

    const cg = role === 'caregiver' ? S.caregiverProfile : null;
    const pendR = role === 'caregiver' ? S.bookings.filter((b) => b.status === 'pending').length : 0;
    const displayName = fullName(S.user);

    let h = '<div class="sb-bk ' + (S.sbOpen ? 'open' : '') + '" data-action="close-sb"></div>';
    h +=
      '<aside class="sidebar ' + (S.sbOpen ? 'open' : '') + '"><div class="p-5 border-b border-white/10"><div class="flex items-center gap-3">' +
      '<div class="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center"><i class="fa-solid fa-heart-pulse text-white text-lg"></i></div>' +
      '<span class="font-display font-bold text-lg">ElderCare</span></div></div>';

    h += '<div class="p-4 border-b border-white/10"><div class="flex items-center gap-3">';
    if (cg) h += avImg(cg);
    else h += '<div class="av" style="background:rgba(255,255,255,.15)">' + esc(ini(displayName)) + '</div>';
    h +=
      '<div class="min-w-0"><p class="font-black text-sm truncate">' + esc(displayName) + '</p>' +
      '<p class="text-white/75 text-xs capitalize">' + esc(role) + (cg ? ' &mdash; ' + esc(cg.specialty) : '') + '</p></div></div></div>';

    h += '<nav class="py-4 flex-1">';
    const mn = menus[role] || [];
    mn.forEach((m) => {
      const act = S.sub === m[0];
      h +=
        '<div class="sbl ' + (act ? 'act' : '') + '" data-action="switch-sub" data-sub="' + esc(m[0]) + '">' +
        '<i class="fa-solid ' + m[1] + ' w-5 text-center"></i><span>' + esc(m[2]) + '</span>';
      if (m[0] === 'requests' && pendR > 0) {
        h += '<span class="ml-auto bg-sec text-white text-[10px] font-black px-2 py-0.5 rounded-full">' + pendR + '</span>';
      }
      h += '</div>';
    });
    h += '<div class="sbl" data-action="nav-landing"><i class="fa-solid fa-house w-5 text-center"></i><span>Home Page</span></div>';
    h += '<div class="sbl" data-action="open-change-pw"><i class="fa-solid fa-key w-5 text-center"></i><span>Change Password</span></div>';
    h +=
      '</nav><div class="p-4 border-t border-white/10">' +
      '<div class="sbl" data-action="logout"><i class="fa-solid fa-right-from-bracket w-5 text-center"></i><span>Log Out</span></div></div></aside>';

    const activeLabel = (mn.find((item) => item[0] === S.sub) || [])[2] || 'Dashboard';

    h +=
      '<div class="mw"><div class="topbar"><div class="flex items-center gap-4">' +
      '<button type="button" class="lg:hidden w-10 h-10 rounded-xl bg-crm flex items-center justify-center" data-action="open-sb"><i class="fa-solid fa-bars text-chr"></i></button>' +
      '<h1 class="font-display text-xl font-black text-chr hidden sm:block">' + esc(activeLabel) + '</h1></div>' +
      '<div class="flex items-center gap-3">' +
      '<span class="bdg b-i capitalize">' + esc(role) + '</span>' +
      '<div class="flex items-center gap-2">' +
      (cg ? avImg(cg, 'av-s') : avInit(displayName, '#0A6E72', 'av-s')) +
      '<span class="font-bold text-sm hidden sm:block">' + esc(displayName) + '</span></div></div></div>' +
      '<div class="p-4 sm:p-8">' + buildSub(role) + '</div></div>';
    return h;
  }

  function buildSub(role) {
    if (role === 'user') {
      if (S.sub === 'overview') return uOverview();
      if (S.sub === 'services') return uServices();
      if (S.sub === 'booking') return uBooking();
      if (S.sub === 'tracking') return uTracking();
      if (S.sub === 'history') return uHistory();
      if (S.sub === 'patient') return uPatient();
    } else if (role === 'caregiver') {
      if (S.sub === 'overview') return cgOverview();
      if (S.sub === 'requests') return cgRequests();
      if (S.sub === 'availability') return cgAvail();
      if (S.sub === 'notes') return cgNotes();
      if (S.sub === 'earnings') return cgEarnings();
    } else if (role === 'admin') {
      if (S.sub === 'overview') return adAnalytics();
      if (S.sub === 'caregivers') return adCaregivers();
      if (S.sub === 'users') return adUsers();
      if (S.sub === 'complaints') return adComplaints();
      if (S.sub === 'services-mgmt') return adServices();
    }
    return '';
  }

  /* ===== USER SUB-VIEWS ===== */
  function uOverview() {
    const active = S.bookings.filter((b) => !['completed', 'rejected', 'cancelled'].includes(b.status));
    const done = S.bookings.filter((b) => b.status === 'completed');
    const patCount = S.patient ? 1 : 0;

    let h = '<div class="mb-8"><h2 class="font-display text-2xl font-black text-chr mb-1">Welcome back, ' + esc(S.user.firstName) + '</h2><p class="text-gray-500">Manage bookings, patient care details, and emergency contacts.</p></div>';
    h += '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">';
    [
      { n: active.length, l: 'Active Bookings', i: 'fa-calendar-check', bg: 'bg-pri-50', ic: 'text-pri', clr: '#0A6E72' },
      { n: done.length, l: 'Completed', i: 'fa-check-double', bg: 'bg-green-50', ic: 'text-green-600', clr: '#059669' },
      { n: patCount, l: 'Patient Profile', i: 'fa-user-group', bg: 'bg-orange-50', ic: 'text-sec', clr: '#E8734A' },
      { n: S.bookings.length, l: 'Total Bookings', i: 'fa-clipboard-list', bg: 'bg-yellow-50', ic: 'text-acc', clr: '#D4A017' }
    ].forEach((st) => {
      h +=
        '<div class="dc sc"><div class="sbg" style="background:' + st.clr + '"></div>' +
        '<div class="w-11 h-11 rounded-xl ' + st.bg + ' flex items-center justify-center mb-3"><i class="fa-solid ' + st.i + ' ' + st.ic + '"></i></div>' +
        '<p class="text-3xl font-black text-chr">' + st.n + '</p><p class="text-gray-500 text-sm font-bold">' + esc(st.l) + '</p></div>';
    });
    h += '</div>';

    h += '<div class="grid lg:grid-cols-3 gap-6"><div class="lg:col-span-2 dc">';
    h += '<div class="flex items-center justify-between mb-5"><h3 class="font-display text-lg font-black text-chr">Recent Bookings</h3><button type="button" data-action="switch-sub" data-sub="history" class="text-pri font-bold text-sm hover:underline">View All</button></div>';

    if (!S.bookings.length) {
      h += '<p class="text-gray-400 text-center py-8">No bookings yet. <span class="text-pri font-bold cursor-pointer" data-action="start-booking">Book a service</span></p>';
    } else {
      S.bookings.slice(0, 4).forEach((b) => {
        const cg = b.caregiverId || {};
        const svc = b.serviceId || {};
        const pt = b.patientId || {};
        h +=
          '<div class="flex items-center gap-4 py-4 border-b border-gray-100 last:border-0">' +
          avImg(cg) +
          '<div class="flex-1 min-w-0"><p class="font-black text-chr text-sm">' + esc(svc.name || 'Service') + ' &mdash; ' + esc(pt.name || 'Patient') + '</p>' +
          '<p class="text-gray-400 text-xs">' + esc(cg.name || 'Caregiver') + ' &middot; ' + fd(b.date) + ' &middot; ' + esc(b.time) + '</p></div>' +
          '<span class="bdg ' + sc(b.status) + '">' + esc(sl(b.status)) + '</span></div>';
      });
    }
    h += '</div><div><div class="dc mb-5"><h3 class="font-display text-lg font-black text-chr mb-4">Quick Actions</h3><div class="space-y-3">';
    h += '<button type="button" data-action="start-booking" class="bp w-full justify-center"><i class="fa-solid fa-plus"></i> Book New Service</button>';
    h += '<button type="button" data-action="switch-sub" data-sub="patient" class="bo w-full justify-center"><i class="fa-solid fa-user-pen"></i> ' + (patCount ? 'Edit Patient' : 'Add Patient') + '</button>';
    h += '<button type="button" data-action="switch-sub" data-sub="tracking" class="bo w-full justify-center border-sec text-sec hover:bg-sec hover:text-white"><i class="fa-solid fa-location-dot"></i> Track Service</button>';
    h += '<button type="button" data-action="open-sos" class="w-full py-3 rounded-xl font-black text-sm border-2 border-red-400 text-red-500 hover:bg-red-500 hover:text-white transition-all flex items-center justify-center gap-2"><i class="fa-solid fa-phone-volume"></i> Emergency SOS</button>';
    h += '</div></div></div></div>';
    return h;
  }

  function uServices() {
    let h = '<div class="mb-8"><h2 class="font-display text-2xl font-black text-chr mb-1">Browse Services</h2><p class="text-gray-500">Choose the type of care you need.</p></div>';
    if (!S.services.length) {
      return h + '<div class="dc text-center py-12"><p class="text-gray-400">No services found in database. Run seed script or contact admin.</p></div>';
    }
    h += '<div class="grid md:grid-cols-2 gap-6">';
    S.services.forEach((s) => {
      const img = safeUrl(s.image);
      const clr = safeColor(s.color);
      const icon = safeIcon(s.icon);
      h +=
        '<div class="dc clift flex flex-col sm:flex-row gap-5">' +
        (img ? '<img src="' + esc(img) + '" class="w-full sm:w-44 h-36 object-cover rounded-xl" alt="' + esc(s.name) + '">' : '') +
        '<div class="flex-1"><div class="flex items-start justify-between mb-2"><h3 class="font-display text-xl font-black text-chr">' + esc(s.name) + '</h3>' +
        '<div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style="background:' + clr + '18"><i class="fa-solid ' + icon + '" style="color:' + clr + '"></i></div></div>' +
        '<p class="text-gray-500 text-sm mb-3 leading-relaxed">' + esc(s.description) + '</p>' +
        '<div class="flex flex-wrap gap-3 text-xs text-gray-400 mb-4"><span><i class="fa-regular fa-clock mr-1"></i>' + esc(s.duration || 'Flexible') + '</span><span><i class="fa-solid fa-graduation-cap mr-1"></i>' + esc(s.qualification || '') + '</span></div>' +
        '<div class="flex items-center justify-between"><span class="font-black text-chr text-lg">' + fp(s.price) + '<span class="text-sm text-gray-400 font-normal">/hr</span></span>' +
        '<button type="button" data-action="pick-service" data-id="' + esc(s._id) + '" class="bp bsm">Book Now</button></div></div></div>';
    });
    return h + '</div>';
  }

  function uBooking() {
    const stepNames = ['Select Service', 'Choose Caregiver', 'Schedule', 'Confirm'];
    let h = '<div class="mb-8"><h2 class="font-display text-2xl font-black text-chr mb-1">Book a Service</h2><p class="text-gray-500">Follow the steps to schedule care.</p></div>';
    h += '<div class="dc mb-8"><div class="flex items-center justify-center mb-3">';
    stepNames.forEach((_name, i) => {
      if (i > 0) h += '<div class="sln ' + (i <= S.bs ? 'dn' : '') + '"></div>';
      const cls = i < S.bs ? 'dn' : i === S.bs ? 'on' : '';
      h += '<div class="sd ' + cls + '">' + (i < S.bs ? '<i class="fa-solid fa-check text-xs"></i>' : i + 1) + '</div>';
    });
    h += '</div><div class="flex justify-center gap-8 text-[11px] text-gray-400 font-bold mt-2">';
    stepNames.forEach((name, j) => {
      h += '<span class="' + (j === S.bs ? 'text-pri font-black' : '') + '" style="min-width:70px;text-align:center">' + name + '</span>';
    });
    h += '</div></div><div class="dc">' + buildBkStep() + '</div>';
    return h;
  }

  function buildBkStep() {
    if (S.bs === 0) return bkStep0();
    if (S.bs === 1) return bkStep1();
    if (S.bs === 2) return bkStep2();
    if (S.bs === 3) return bkStep3();
    return '';
  }

  function bkStep0() {
    let h = '<h3 class="font-display text-xl font-black text-chr mb-5">Select a Service Type</h3>';
    if (!S.services.length) return h + '<p class="text-gray-400">No services available.</p>';
    h += '<div class="grid sm:grid-cols-2 gap-4">';
    S.services.forEach((s) => {
      const pk = String(S.selSvc) === String(s._id) ? 'pk' : '';
      const clr = safeColor(s.color);
      const icon = safeIcon(s.icon);
      h +=
        '<div class="cgs ' + pk + ' flex items-center gap-4" data-action="pick-service" data-id="' + esc(s._id) + '">' +
        '<div class="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0" style="background:' + clr + '18"><i class="fa-solid ' + icon + ' text-2xl" style="color:' + clr + '"></i></div>' +
        '<div class="flex-1"><p class="font-black text-chr">' + esc(s.name) + '</p><p class="text-gray-400 text-xs">' + esc(s.duration || '') + ' &middot; From ' + fp(s.price) + '/hr</p></div>' +
        '<i class="fa-solid fa-chevron-right text-gray-300"></i></div>';
    });
    return h + '</div>';
  }

  function bkStep1() {
    const svc = findService(S.selSvc);
    let cgs = S.caregivers.filter((c) => c.verified && c.available && (!svc || c.specialty === svc.category));
    if (!cgs.length) {
      cgs = S.caregivers.filter((c) => c.verified && c.available);
    }

    let h = '<button type="button" data-action="bk-step" data-step="0" class="text-pri font-bold text-sm mb-4 inline-flex items-center gap-1 hover:underline"><i class="fa-solid fa-arrow-left"></i> Back</button>';
    h += '<h3 class="font-display text-xl font-black text-chr mb-1">Choose a Caregiver</h3>';
    h += '<p class="text-gray-500 text-sm mb-5">' + esc(svc ? svc.name : 'Service') + ' &mdash; ' + cgs.length + ' available</p>';

    if (!cgs.length) {
      return h + '<p class="text-gray-400 text-center py-8">No verified caregivers are currently available.</p>';
    }

    h += '<div class="grid sm:grid-cols-2 gap-4">';
    cgs.forEach((c) => {
      const pk = String(S.selCg) === String(c._id) ? 'pk' : '';
      h +=
        '<div class="cgs ' + pk + '" data-action="pick-cg" data-id="' + esc(c._id) + '">' +
        '<div class="flex items-start gap-3 mb-3">' + avImg(c) +
        '<div class="flex-1 min-w-0"><p class="font-black text-chr truncate">' + esc(c.name) + '</p><p class="text-pri text-xs font-bold">' + esc(c.specialty) + ' &middot; ' + esc(c.experience) + ' yrs</p></div>' +
        '<div class="flex-shrink-0">' + starsHtml(c.rating) + '</div></div>' +
        '<p class="text-gray-500 text-sm mb-3">' + esc(c.about) + '</p>' +
        '<div class="flex items-center justify-between text-sm"><span class="text-gray-400"><i class="fa-solid fa-location-dot mr-1"></i>' + esc(c.city) + '</span><span class="font-black text-chr">' + fp(c.hourlyRate) + '/hr</span></div></div>';
    });
    h += '</div><div class="flex justify-end mt-6"><button type="button" data-action="bk-next-schedule" class="bp">Continue <i class="fa-solid fa-arrow-right"></i></button></div>';
    return h;
  }

  function bkStep2() {
    const cg = findCaregiver(S.selCg);
    const svc = findService(S.selSvc);
    if (!cg || !svc) {
      S.bs = 0;
      return bkStep0();
    }

    if (!S.patient) {
      return (
        '<button type="button" data-action="bk-step" data-step="1" class="text-pri font-bold text-sm mb-4 inline-flex items-center gap-1 hover:underline"><i class="fa-solid fa-arrow-left"></i> Back</button>' +
        '<div class="text-center py-8"><i class="fa-solid fa-user-plus text-5xl text-pri mb-4"></i>' +
        '<h3 class="font-display text-xl font-black text-chr mb-2">Patient Profile Required</h3>' +
        '<p class="text-gray-500 text-sm mb-6">Please create a patient profile before scheduling a care booking.</p>' +
        '<button type="button" data-action="switch-sub" data-sub="patient" class="bp">Create Patient Profile</button></div>'
      );
    }

    const today = new Date().toISOString().split('T')[0];
    const dfv = S.bf.date || today;
    const tmv = S.bf.time || '09:00';
    const durs = [
      ['hourly', 'Hourly (4 hrs)'],
      ['half-day', 'Half Day (8 hrs)'],
      ['daily', 'Full Day (12 hrs)'],
      ['weekly', 'Weekly (70 hrs)'],
      ['monthly', 'Monthly (300 hrs)']
    ];

    let h = '<button type="button" data-action="bk-step" data-step="1" class="text-pri font-bold text-sm mb-4 inline-flex items-center gap-1 hover:underline"><i class="fa-solid fa-arrow-left"></i> Back</button>';
    h += '<h3 class="font-display text-xl font-black text-chr mb-5">Schedule Your Service</h3>';
    h += '<div class="flex items-center gap-4 p-4 bg-crm rounded-xl mb-6">' + avImg(cg) + '<div><p class="font-black text-chr">' + esc(cg.name) + '</p><p class="text-gray-500 text-sm">' + esc(svc.name) + ' &middot; ' + fp(cg.hourlyRate) + '/hr</p></div></div>';

    h += '<form data-form="booking-step2" class="space-y-5"><div class="grid sm:grid-cols-2 gap-5">';
    h += '<div><label class="fl">Patient</label><input type="text" class="fi" value="' + esc(S.patient.name) + '" readonly></div>';
    h += '<div><label class="fl">Date</label><input type="date" id="bk-dt" class="fi" min="' + today + '" value="' + esc(dfv) + '" required></div>';
    h += '<div><label class="fl">Time</label><input type="time" id="bk-tm" class="fi" value="' + esc(tmv) + '" required></div>';
    h += '<div><label class="fl">Duration</label><select id="bk-dur" class="fi">';
    durs.forEach((d) => {
      h += '<option value="' + d[0] + '" ' + (S.bf.dur === d[0] ? 'selected' : '') + '>' + d[1] + '</option>';
    });
    h += '</select></div></div>';
    h += '<div><label class="fl">Special Notes / Medical Conditions</label><textarea id="bk-nt" class="fi" rows="3" maxlength="1000" placeholder="Any specific medical needs, allergies, or instructions...">' + esc(S.bf.notes) + '</textarea></div>';
    h += '<div class="flex justify-end gap-3"><button type="button" data-action="bk-step" data-step="1" class="bo">Back</button><button type="submit" class="bp">Review <i class="fa-solid fa-arrow-right"></i></button></div></form>';
    return h;
  }

  function bkStep3() {
    const cg = findCaregiver(S.selCg);
    const svc = findService(S.selSvc);
    if (!cg || !svc || !S.patient) {
      S.bs = 0;
      return bkStep0();
    }
    const mult = { hourly: 4, 'half-day': 8, daily: 12, weekly: 70, monthly: 300 };
    const labels = { hourly: 'Hourly', 'half-day': 'Half Day', daily: 'Full Day', weekly: 'Weekly', monthly: 'Monthly' };
    const estCost = Math.round((cg.hourlyRate || svc.price) * (mult[S.bf.dur] || 4));

    let h = '<button type="button" data-action="bk-step" data-step="2" class="text-pri font-bold text-sm mb-4 inline-flex items-center gap-1 hover:underline"><i class="fa-solid fa-arrow-left"></i> Back</button>';
    h += '<h3 class="font-display text-xl font-black text-chr mb-6">Confirm Your Booking</h3>';
    h += '<div class="space-y-4 mb-6"><div class="flex items-center gap-4 p-5 bg-crm rounded-2xl">' + avImg(cg, 'av-l') +
      '<div><p class="font-black text-chr text-lg">' + esc(cg.name) + '</p><p class="text-pri font-bold">' + esc(cg.specialty) + ' &middot; ' + esc(cg.qualification) + '</p><p class="mt-1">' + starsHtml(cg.rating) + '</p></div></div>';
    h += '<div class="grid sm:grid-cols-2 gap-4">' +
      '<div class="p-4 bg-crm rounded-xl"><p class="text-gray-400 text-xs font-bold mb-1">Service &amp; Patient</p><p class="font-black text-chr">' + esc(svc.name) + ' &mdash; ' + esc(S.patient.name) + '</p></div>' +
      '<div class="p-4 bg-crm rounded-xl"><p class="text-gray-400 text-xs font-bold mb-1">Date &amp; Time</p><p class="font-black text-chr">' + fd(S.bf.date) + ' at ' + esc(S.bf.time) + '</p></div>' +
      '<div class="p-4 bg-crm rounded-xl"><p class="text-gray-400 text-xs font-bold mb-1">Duration</p><p class="font-black text-chr">' + esc(labels[S.bf.dur] || S.bf.dur) + '</p></div>' +
      '<div class="p-4 bg-crm rounded-xl"><p class="text-gray-400 text-xs font-bold mb-1">Estimated Cost</p><p class="font-black text-pri text-xl">' + fp(estCost) + '</p></div></div></div>';
    h += '<div class="flex justify-end gap-3"><button type="button" data-action="bk-step" data-step="2" class="bo">Edit</button><button type="button" data-action="confirm-booking" class="bs text-lg px-8"><i class="fa-solid fa-check-circle"></i> Confirm Booking</button></div>';
    return h;
  }

  async function confirmBk() {
    if (!S.patient || !S.selSvc || !S.selCg) return;
    try {
      await apiFetch('/bookings', {
        method: 'POST',
        body: {
          patientId: S.patient._id,
          serviceId: S.selSvc,
          caregiverId: S.selCg,
          date: S.bf.date,
          time: S.bf.time,
          durationType: S.bf.dur,
          careNotes: S.bf.notes
        }
      });
      S.bs = 0;
      S.selSvc = null;
      S.selCg = null;
      S.bf = { date: '', time: '', dur: 'hourly', notes: '' };
      await loadUserWorkspace();
      toast('Booking request sent!', 'ok');
      S.sub = 'tracking';
      render();
    } catch (err) {
      toast(err.message || 'Could not create booking', 'er');
    }
  }

  function uTracking() {
    const active = S.bookings.filter((b) => !['completed', 'rejected', 'cancelled'].includes(b.status));
    if (!active.length) {
      return '<div class="dc text-center py-16"><i class="fa-solid fa-location-crosshairs text-6xl text-gray-200 mb-5"></i><h3 class="font-display text-2xl font-black text-chr mb-2">No Active Services</h3><p class="text-gray-400 mb-6">You have no active bookings to track.</p><button type="button" data-action="start-booking" class="bp">Book a Service</button></div>';
    }

    const stages = ['pending', 'accepted', 'active', 'completed'];
    let h = '';
    active.forEach((b) => {
      const cg = b.caregiverId || {};
      const svc = b.serviceId || {};
      const pt = b.patientId || {};
      const ci = Math.max(0, stages.indexOf(b.status));
      const notes = Array.isArray(b.progressNotes) ? b.progressNotes.slice().reverse() : [];

      h += '<div class="dc mb-6"><div class="flex flex-wrap items-start justify-between gap-4 mb-6"><div class="flex items-start gap-4">' + avImg(cg);
      h += '<div><div class="flex flex-wrap items-center gap-3 mb-1"><h3 class="font-display text-xl font-black text-chr">' + esc(svc.name || 'Service') + '</h3><span class="bdg ' + sc(b.status) + '">' + esc(sl(b.status)) + '</span></div>';
      h += '<p class="text-gray-500 text-sm">' + esc(cg.name || 'N/A') + ' &middot; ' + esc(pt.name || '') + ' &middot; ' + fd(b.date) + ' at ' + esc(b.time) + '</p></div></div>';
      if (['pending', 'accepted'].includes(b.status)) {
        h += '<button type="button" data-action="booking-status" data-id="' + esc(b._id) + '" data-status="cancelled" class="bo bxs border-red-300 text-red-500 hover:bg-red-500 hover:text-white">Cancel</button>';
      }
      h += '</div>';

      h += '<div class="flex items-center justify-between mb-3">';
      stages.forEach((st, si) => {
        const dcls = si < ci ? 'bg-green-500 text-white shadow-lg' : si === ci ? 'bg-pri text-white' : 'bg-gray-200 text-gray-400';
        h += '<div class="flex flex-col items-center flex-1"><div class="w-11 h-11 rounded-full flex items-center justify-center text-sm font-black ' + dcls + '">' + (si < ci ? '<i class="fa-solid fa-check"></i>' : si + 1) + '</div><span class="text-[10px] mt-1.5 font-bold ' + (si <= ci ? 'text-chr' : 'text-gray-400') + ' text-center">' + esc(sl(st)) + '</span></div>';
      });
      h += '</div><div class="pt mt-3 mb-6"><div class="pf bg-gradient-to-r from-pri to-pri-light" style="width:' + Math.round((ci / 3) * 100) + '%"></div></div>';

      if (notes.length) {
        h += '<h4 class="font-black text-chr text-sm mb-3"><i class="fa-solid fa-notes-medical text-pri mr-2"></i>Care Notes</h4><div class="space-y-3">';
        notes.forEach((n) => {
          h += '<div class="p-4 bg-crm rounded-xl" style="border-left:4px solid #0A6E72"><div class="flex items-center justify-between mb-1"><span class="text-xs font-black text-pri">' + fd(n.createdAt) + '</span><span class="text-xs text-gray-400">' + esc(cg.name || '') + '</span></div><p class="text-sm text-gray-600 leading-relaxed">' + esc(n.text) + '</p></div>';
        });
        h += '</div>';
      }
      h += '</div>';
    });
    return h;
  }

  function uHistory() {
    if (!S.bookings.length) {
      return '<div class="dc text-center py-16"><i class="fa-solid fa-clock-rotate-left text-6xl text-gray-200 mb-5"></i><h3 class="font-display text-2xl font-black text-chr mb-2">No Service History</h3></div>';
    }
    let h = '<div class="dc overflow-x-auto"><table class="w-full text-sm"><thead><tr class="border-b-2 border-gray-100"><th class="text-left py-3 px-3 font-black text-gray-400 text-xs uppercase">Service</th><th class="text-left py-3 px-3 font-black text-gray-400 text-xs uppercase">Caregiver</th><th class="text-left py-3 px-3 font-black text-gray-400 text-xs uppercase">Patient</th><th class="text-left py-3 px-3 font-black text-gray-400 text-xs uppercase">Date</th><th class="text-left py-3 px-3 font-black text-gray-400 text-xs uppercase">Cost</th><th class="text-left py-3 px-3 font-black text-gray-400 text-xs uppercase">Status</th><th class="text-left py-3 px-3 font-black text-gray-400 text-xs uppercase">Action</th></tr></thead><tbody>';
    S.bookings.forEach((b) => {
      const cg = b.caregiverId || {};
      const svc = b.serviceId || {};
      const pt = b.patientId || {};
      h +=
        '<tr class="border-b border-gray-50 hover:bg-crm/50">' +
        '<td class="py-3.5 px-3 font-bold text-chr">' + esc(svc.name || '-') + '</td>' +
        '<td class="py-3.5 px-3 text-gray-600">' + esc(cg.name || '-') + '</td>' +
        '<td class="py-3.5 px-3 text-gray-600">' + esc(pt.name || '-') + '</td>' +
        '<td class="py-3.5 px-3 text-gray-500">' + fd(b.date) + '</td>' +
        '<td class="py-3.5 px-3 font-bold text-chr">' + fp(b.cost) + '</td>' +
        '<td class="py-3.5 px-3"><span class="bdg ' + sc(b.status) + '">' + esc(sl(b.status)) + '</span></td>' +
        '<td class="py-3.5 px-3"><button type="button" data-action="open-complaint" data-id="' + esc(b._id) + '" class="bo bxs">Report Issue</button></td></tr>';
    });
    return h + '</tbody></table></div>';
  }

  function uPatient() {
    const p = S.patient;
    const bloodGroups = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    let h = '<div class="dc max-w-2xl"><h3 class="font-display text-xl font-black text-chr mb-6">' + (p ? 'Edit Patient Profile' : 'Add Patient Profile') + '</h3>';
    h += '<form data-form="patient" class="space-y-5"><div class="grid sm:grid-cols-2 gap-5">';
    h += '<div><label class="fl">Patient Name</label><input type="text" id="pt-nm" class="fi" maxlength="120" value="' + esc(p ? p.name : '') + '" placeholder="Full name" required></div>';
    h += '<div><label class="fl">Age</label><input type="number" id="pt-ag" class="fi" min="1" max="120" value="' + esc(p ? p.age : '') + '" placeholder="Age" required></div>';
    h += '<div><label class="fl">Gender</label><select id="pt-gn" class="fi">';
    ['Male', 'Female', 'Other'].forEach((g) => {
      h += '<option value="' + g + '" ' + (p && p.gender === g ? 'selected' : '') + '>' + g + '</option>';
    });
    h += '</select></div>';
    h += '<div><label class="fl">Phone</label><input type="tel" id="pt-ph" class="fi" maxlength="20" value="' + esc(p ? p.phone : '') + '" placeholder="+91 98765 43210"></div></div>';

    h += '<div><label class="fl">Medical Conditions</label><textarea id="pt-cd" class="fi" rows="2" maxlength="1000" placeholder="Diabetes, Hypertension, Arthritis...">' + esc(p ? p.conditions : '') + '</textarea></div>';
    h += '<div><label class="fl">Blood Group</label><select id="pt-blood" class="fi">';
    bloodGroups.forEach((bg) => {
      h += '<option value="' + bg + '" ' + (p && p.bloodGroup === bg ? 'selected' : '') + '>' + (bg || 'Not specified') + '</option>';
    });
    h += '</select></div>';
    h += '<div><label class="fl">Special Requirements</label><textarea id="pt-special" class="fi" rows="2" maxlength="1000" placeholder="Wheelchair support, oxygen support...">' + esc(p ? p.specialRequirements : '') + '</textarea></div>';
    h += '<div><label class="fl">Address</label><textarea id="pt-ad" class="fi" rows="2" maxlength="500" placeholder="Full address for home visits" required>' + esc(p ? p.address : '') + '</textarea></div>';
    h += '<div class="grid sm:grid-cols-2 gap-5">' +
      '<div><label class="fl">Emergency Contact Name</label><input type="text" id="pt-ename" class="fi" maxlength="120" value="' + esc(p ? p.emergencyName : '') + '" placeholder="Emergency contact name" required></div>' +
      '<div><label class="fl">Emergency Contact Phone</label><input type="tel" id="pt-ephone" class="fi" maxlength="20" value="' + esc(p ? p.emergencyPhone : '') + '" placeholder="+91 98765 43210" required></div></div>';

    h += '<div class="flex flex-wrap gap-3"><button type="submit" class="bp"><i class="fa-solid fa-floppy-disk"></i> Save Profile</button>';
    if (p) {
      h += '<button type="button" data-action="delete-patient" class="bo border-red-300 text-red-500 hover:bg-red-500 hover:text-white"><i class="fa-solid fa-trash"></i> Delete Profile</button>';
    }
    return h + '</div></form></div>';
  }

  /* ===== CAREGIVER SUB-VIEWS ===== */
  function cgOverview() {
    const cg = S.caregiverProfile;
    if (!cg) return '<div class="dc"><p class="text-gray-500">Caregiver profile not found.</p></div>';
    const pend = S.bookings.filter((b) => b.status === 'pending').length;
    const act = S.bookings.filter((b) => b.status === 'accepted' || b.status === 'active').length;
    const doneBookings = S.bookings.filter((b) => b.status === 'completed');
    const earn = doneBookings.reduce((sum, b) => sum + (Number(b.cost) || 0), 0);

    let h = '<div class="mb-6 flex flex-wrap items-center justify-between gap-4"><div class="flex items-center gap-5">' + avImg(cg, 'av-l') +
      '<div><h2 class="font-display text-2xl font-black text-chr">Hello, ' + esc(cg.name) + '</h2><p class="text-gray-500">' + esc(cg.specialty) + ' &middot; ' + starsHtml(cg.rating) + '</p></div></div>' +
      '<span class="bdg ' + (cg.verified ? 'b-ok' : 'b-w') + '">' + (cg.verified ? 'Verified Account' : 'Pending Admin Verification') + '</span></div>';

    h += '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">';
    [
      { n: pend, l: 'Pending Requests', bg: '#E8734A' },
      { n: act, l: 'Active Services', bg: '#0A6E72' },
      { n: doneBookings.length, l: 'Completed', bg: '#059669' },
      { n: fp(earn), l: 'Total Earnings', bg: '#D4A017' }
    ].forEach((st) => {
      h += '<div class="dc sc"><div class="sbg" style="background:' + st.bg + '"></div><p class="text-3xl font-black text-chr">' + esc(st.n) + '</p><p class="text-gray-500 text-sm font-bold">' + esc(st.l) + '</p></div>';
    });
    h += '</div>';

    h += '<div class="grid lg:grid-cols-3 gap-6"><div class="lg:col-span-2 dc"><h3 class="font-display text-lg font-black text-chr mb-4">Recent Activity</h3>';
    if (!S.bookings.length) {
      h += '<p class="text-gray-400 text-center py-8">No bookings yet.</p>';
    } else {
      S.bookings.slice(0, 5).forEach((b) => {
        const svc = b.serviceId || {};
        const pt = b.patientId || {};
        h +=
          '<div class="flex items-center gap-4 py-3 border-b border-gray-100 last:border-0">' +
          '<div class="w-10 h-10 rounded-xl bg-crm flex items-center justify-center"><i class="fa-solid ' + safeIcon(svc.icon) + ' text-pri"></i></div>' +
          '<div class="flex-1"><p class="font-bold text-chr text-sm">' + esc(pt.name || 'Patient') + ' &mdash; ' + esc(svc.name || '') + '</p>' +
          '<p class="text-gray-400 text-xs">' + fd(b.date) + ' &middot; ' + esc(b.time) + '</p></div>' +
          '<span class="bdg ' + sc(b.status) + '">' + esc(sl(b.status)) + '</span></div>';
      });
    }
    h += '</div><div class="dc"><h3 class="font-display text-lg font-black text-chr mb-4">Profile Info</h3><div class="space-y-2.5 text-sm">';
    [
      ['Qualification', esc(cg.qualification)],
      ['Experience', esc(cg.experience) + ' years'],
      ['Areas', esc(cg.city)],
      ['Rate', fp(cg.hourlyRate) + '/hr'],
      ['Status', cg.verified ? '<span class="bdg b-ok">Verified</span>' : '<span class="bdg b-w">Pending</span>']
    ].forEach((row) => {
      h += '<div class="flex justify-between py-2 border-b border-gray-100"><span class="text-gray-400">' + row[0] + '</span><span class="font-bold text-right text-xs">' + row[1] + '</span></div>';
    });
    return h + '</div></div></div>';
  }

  function cgRequests() {
    if (!S.bookings.length) {
      return '<div class="dc text-center py-16"><i class="fa-solid fa-inbox text-6xl text-gray-200 mb-5"></i><h3 class="font-display text-xl font-black text-chr mb-2">No Requests</h3></div>';
    }
    let h = '<div class="space-y-4">';
    S.bookings.forEach((b) => {
      const svc = b.serviceId || {};
      const pt = b.patientId || {};
      const usr = b.userId || {};
      h +=
        '<div class="dc"><div class="flex flex-wrap items-start gap-4 mb-4">' +
        '<div class="w-12 h-12 rounded-xl bg-crm flex items-center justify-center"><i class="fa-solid ' + safeIcon(svc.icon) + ' text-pri text-xl"></i></div>' +
        '<div class="flex-1 min-w-0"><div class="flex flex-wrap items-center gap-2 mb-1"><h3 class="font-black text-chr">' + esc(svc.name || 'Service') + '</h3>' +
        '<span class="bdg ' + sc(b.status) + '">' + esc(sl(b.status)) + '</span></div>' +
        '<p class="text-gray-500 text-sm">Patient: ' + esc(pt.name || 'Patient') + ' &middot; Family: ' + esc(fullName(usr)) + ' &middot; ' + fd(b.date) + ' at ' + esc(b.time) + '</p>' +
        (b.careNotes ? '<p class="text-gray-400 text-xs mt-1"><i class="fa-solid fa-note-sticky mr-1"></i>' + esc(b.careNotes) + '</p>' : '') +
        '</div></div>';

      if (b.status === 'pending') {
        h +=
          '<div class="flex gap-3">' +
          '<button type="button" data-action="booking-status" data-id="' + esc(b._id) + '" data-status="accepted" class="bp bsm"><i class="fa-solid fa-check"></i> Accept</button>' +
          '<button type="button" data-action="booking-status" data-id="' + esc(b._id) + '" data-status="rejected" class="bo bsm border-red-300 text-red-500 hover:bg-red-500 hover:text-white"><i class="fa-solid fa-xmark"></i> Reject</button></div>';
      } else if (b.status === 'accepted') {
        h += '<button type="button" data-action="booking-status" data-id="' + esc(b._id) + '" data-status="active" class="bp bsm"><i class="fa-solid fa-play"></i> Start Service</button>';
      } else if (b.status === 'active') {
        h += '<button type="button" data-action="booking-status" data-id="' + esc(b._id) + '" data-status="completed" class="bs bsm"><i class="fa-solid fa-flag-checkered"></i> Complete</button>';
      } else {
        h += '<p class="text-gray-400 text-sm font-bold">Booking ' + esc(sl(b.status)) + '.</p>';
      }
      h += '</div>';
    });
    return h + '</div>';
  }

  function cgAvail() {
    const cg = S.caregiverProfile;
    if (!cg) return '<div class="dc"><p class="text-gray-500">Caregiver profile not found.</p></div>';
    const onClr = cg.available ? 'bg-pri' : 'bg-gray-300';
    const dotClr = cg.available ? 'right-1' : 'left-1';

    let h = '<div class="dc max-w-lg"><h3 class="font-display text-xl font-black text-chr mb-6">Manage Availability</h3>';
    h +=
      '<div class="flex items-center justify-between p-5 bg-crm rounded-2xl mb-6"><div><p class="font-black text-chr">Available for Bookings</p><p class="text-gray-400 text-sm">Toggle to accept or pause requests</p></div>' +
      '<button type="button" data-action="toggle-avail" class="w-14 h-8 rounded-full transition-all relative ' + onClr + '"><div class="w-6 h-6 rounded-full bg-white shadow absolute top-1 transition-all ' + dotClr + '"></div></button></div>';
    h +=
      '<form data-form="cg-avail" class="space-y-5">' +
      '<div><label class="fl">Service Areas</label><input type="text" id="cg-ed-city" class="fi" maxlength="150" value="' + esc(cg.city) + '" required></div>' +
      '<div><label class="fl">Hourly Rate (\u20B9)</label><input type="number" id="cg-ed-rate" class="fi" min="50" max="50000" value="' + esc(cg.hourlyRate) + '" required></div>' +
      '<div><label class="fl">About</label><textarea id="cg-ed-about" class="fi" rows="3" minlength="10" maxlength="1000" required>' + esc(cg.about) + '</textarea></div>' +
      '<button type="submit" class="bp"><i class="fa-solid fa-floppy-disk"></i> Save Changes</button></form></div>';
    return h;
  }

  function cgNotes() {
    const activeBookings = S.bookings.filter((b) => b.status === 'accepted' || b.status === 'active');
    const allNotes = [];
    S.bookings.forEach((b) => {
      const ptName = (b.patientId && b.patientId.name) || 'Patient';
      (b.progressNotes || []).forEach((n) => {
        allNotes.push({ patientName: ptName, text: n.text, createdAt: n.createdAt });
      });
    });
    allNotes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    let h = '<div class="grid lg:grid-cols-3 gap-6"><div class="dc"><h3 class="font-display text-lg font-black text-chr mb-4">Add Care Note</h3>';
    if (!activeBookings.length) {
      h += '<p class="text-gray-400 text-sm">No accepted or active bookings.</p>';
    } else {
      h += '<form data-form="care-note" class="space-y-4"><div><label class="fl">Booking</label><select id="nt-bk" class="fi">';
      activeBookings.forEach((b) => {
        h += '<option value="' + esc(b._id) + '">' + esc((b.patientId && b.patientId.name) || 'Patient') + ' &mdash; ' + fd(b.date) + '</option>';
      });
      h += '</select></div><div><label class="fl">Note</label><textarea id="nt-txt" class="fi" rows="4" maxlength="1000" placeholder="Vitals, observations, care provided..." required></textarea></div>';
      h += '<button type="submit" class="bp w-full justify-center"><i class="fa-solid fa-plus"></i> Add Note</button></form>';
    }
    h += '</div><div class="lg:col-span-2 dc"><h3 class="font-display text-lg font-black text-chr mb-4">All Notes</h3>';
    if (!allNotes.length) {
      h += '<p class="text-gray-400 text-center py-8">No notes yet.</p>';
    } else {
      h += '<div class="space-y-3">';
      allNotes.forEach((n) => {
        h += '<div class="p-4 bg-crm rounded-xl" style="border-left:4px solid #0A6E72"><div class="flex items-center justify-between mb-1"><span class="text-xs font-black text-pri">' + fd(n.createdAt) + '</span><span class="text-xs text-gray-400">' + esc(n.patientName) + '</span></div><p class="text-sm text-gray-600 leading-relaxed">' + esc(n.text) + '</p></div>';
      });
      h += '</div>';
    }
    return h + '</div></div>';
  }

  function cgEarnings() {
    const done = S.bookings.filter((b) => b.status === 'completed');
    let total = 0;
    const monthly = {};
    done.forEach((b) => {
      const amt = Number(b.cost) || 0;
      total += amt;
      const key = String(b.date || '').slice(0, 7) || 'Other';
      monthly[key] = (monthly[key] || 0) + amt;
    });
    const avg = done.length ? fp(Math.round(total / done.length)) : '\u20B90';

    let h = '<div class="grid sm:grid-cols-3 gap-5 mb-8">';
    h += '<div class="dc sc"><div class="sbg" style="background:#D4A017"></div><p class="text-sm text-gray-500 font-bold mb-1">Total Earnings</p><p class="text-3xl font-black text-chr">' + fp(total) + '</p></div>';
    h += '<div class="dc sc"><div class="sbg" style="background:#059669"></div><p class="text-sm text-gray-500 font-bold mb-1">Completed</p><p class="text-3xl font-black text-chr">' + done.length + '</p></div>';
    h += '<div class="dc sc"><div class="sbg" style="background:#0A6E72"></div><p class="text-sm text-gray-500 font-bold mb-1">Avg per Service</p><p class="text-3xl font-black text-chr">' + avg + '</p></div></div>';
    h += '<div class="dc"><h3 class="font-display text-lg font-black text-chr mb-5">Monthly Breakdown</h3>';

    const keys = Object.keys(monthly).sort((a, b) => b.localeCompare(a));
    if (!keys.length) {
      return h + '<p class="text-gray-400 text-center py-8">No earnings data yet.</p></div>';
    }
    const maxVal = Math.max(...keys.map((k) => monthly[k])) || 1;
    h += '<div class="space-y-4">';
    keys.forEach((k) => {
      const pct = Math.round((monthly[k] / maxVal) * 100);
      h += '<div class="flex items-center gap-4"><span class="text-sm font-bold text-gray-500 w-24">' + esc(k) + '</span><div class="flex-1 pt"><div class="pf" style="background:linear-gradient(90deg,#D4A017,#EDBE3E);width:' + pct + '%"></div></div><span class="font-black text-chr w-28 text-right">' + fp(monthly[k]) + '</span></div>';
    });
    return h + '</div></div>';
  }

  /* ===== ADMIN SUB-VIEWS ===== */
  function adAnalytics() {
    const st = S.adminStats || {
      users: 0,
      caregivers: 0,
      pendingVerifications: 0,
      totalBookings: 0,
      completedBookings: 0,
      completionRate: '0%',
      sosTriggers: 0
    };

    let h = '<div class="mb-8"><h2 class="font-display text-2xl font-black text-chr mb-1">Analytics Dashboard</h2><p class="text-gray-500">Live platform metrics.</p></div>';
    h += '<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">';
    [
      { n: st.users, l: 'Registered Users', bg: '#0A6E72' },
      { n: st.caregivers, l: st.pendingVerifications + ' Pending Verification', bg: '#E8734A' },
      { n: st.totalBookings, l: 'Total Bookings (' + st.completionRate + ')', bg: '#D4A017' },
      { n: st.sosTriggers, l: 'SOS Alerts Triggered', bg: '#DC2626' }
    ].forEach((card) => {
      h += '<div class="dc sc"><div class="sbg" style="background:' + card.bg + '"></div><p class="text-3xl font-black text-chr">' + esc(card.n) + '</p><p class="text-gray-500 text-sm font-bold">' + esc(card.l) + '</p></div>';
    });
    h += '</div>';
    h += '<div class="grid lg:grid-cols-2 gap-6 mb-6"><div class="dc"><h3 class="font-display text-lg font-black text-chr mb-4">Platform Summary</h3><canvas id="ch-bk" height="220"></canvas></div>';
    h += '<div class="dc"><h3 class="font-display text-lg font-black text-chr mb-4">Caregiver Verification</h3><canvas id="ch-sv" height="220"></canvas></div></div>';
    return h;
  }

  function initCharts() {
    if (typeof window.Chart !== 'function') return;
    const st = S.adminStats || { users: 0, caregivers: 0, pendingVerifications: 0, totalBookings: 0, completedBookings: 0 };
    const c1 = document.getElementById('ch-bk');
    if (c1) {
      S.charts.push(
        new window.Chart(c1, {
          type: 'bar',
          data: {
            labels: ['Users', 'Caregivers', 'Total Bookings', 'Completed'],
            datasets: [
              {
                label: 'Count',
                data: [st.users || 0, st.caregivers || 0, st.totalBookings || 0, st.completedBookings || 0],
                backgroundColor: ['#0A6E72', '#E8734A', '#D4A017', '#059669'],
                borderRadius: 10
              }
            ]
          },
          options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
        })
      );
    }
    const c2 = document.getElementById('ch-sv');
    if (c2) {
      S.charts.push(
        new window.Chart(c2, {
          type: 'doughnut',
          data: {
            labels: ['Verified', 'Pending'],
            datasets: [
              {
                data: [st.caregivers || 0, st.pendingVerifications || 0],
                backgroundColor: ['#059669', '#D4A017'],
                borderWidth: 0
              }
            ]
          },
          options: { responsive: true, cutout: '65%' }
        })
      );
    }
  }

  function adCaregivers() {
    const pend = S.adminCaregivers.filter((c) => !c.verified);
    const list = S.at === 'pending' ? pend : S.adminCaregivers;
    let h = '<div class="mb-6 flex items-center justify-between flex-wrap gap-4"><h2 class="font-display text-2xl font-black text-chr">Caregiver Management</h2>';
    h += '<div class="flex gap-2 bg-crm rounded-xl p-1"><button type="button" data-action="admin-cg-tab" data-tab="all" class="tb ' + (S.at === 'all' ? 'on' : '') + '">All (' + S.adminCaregivers.length + ')</button>';
    h += '<button type="button" data-action="admin-cg-tab" data-tab="pending" class="tb ' + (S.at === 'pending' ? 'on' : '') + '">Pending (' + pend.length + ')</button></div></div>';

    if (!list.length) return h + '<div class="dc text-center py-12"><p class="text-gray-400">No caregivers here.</p></div>';

    h += '<div class="grid md:grid-cols-2 xl:grid-cols-3 gap-5">';
    list.forEach((c) => {
      h +=
        '<div class="dc clift"><div class="flex items-start gap-3 mb-4">' + avImg(c) +
        '<div class="flex-1 min-w-0"><p class="font-black text-chr truncate">' + esc(c.name) + '</p><p class="text-pri text-sm font-bold">' + esc(c.specialty) + '</p><p class="mt-0.5">' + starsHtml(c.rating) + '</p></div>' +
        '<span class="bdg ' + (c.verified ? 'b-ok' : 'b-w') + ' flex-shrink-0">' + (c.verified ? 'Verified' : 'Pending') + '</span></div>' +
        '<div class="space-y-1.5 text-sm mb-4">' +
        '<div class="flex justify-between"><span class="text-gray-400">Exp</span><span class="font-bold text-xs">' + esc(c.experience) + ' yrs</span></div>' +
        '<div class="flex justify-between"><span class="text-gray-400">Qual</span><span class="font-bold text-xs">' + esc(c.qualification) + '</span></div>' +
        '<div class="flex justify-between"><span class="text-gray-400">Areas</span><span class="font-bold text-xs">' + esc(c.city) + '</span></div>' +
        '<div class="flex justify-between"><span class="text-gray-400">Rate</span><span class="font-bold text-xs">' + fp(c.hourlyRate) + '/hr</span></div></div>';

      if (!c.verified) {
        h +=
          '<div class="flex gap-2">' +
          '<button type="button" data-action="admin-cg-action" data-op="verify" data-id="' + esc(c._id) + '" class="bp bxs flex-1 justify-center"><i class="fa-solid fa-check"></i> Verify</button>' +
          '<button type="button" data-action="admin-cg-action" data-op="reject" data-id="' + esc(c._id) + '" class="bo bxs flex-1 justify-center border-red-300 text-red-500 hover:bg-red-500 hover:text-white"><i class="fa-solid fa-xmark"></i> Reject</button></div>';
      } else {
        h += '<button type="button" data-action="admin-cg-action" data-op="revoke" data-id="' + esc(c._id) + '" class="bo bxs w-full justify-center border-red-300 text-red-500 hover:bg-red-500 hover:text-white"><i class="fa-solid fa-ban"></i> Revoke Verification</button>';
      }
      h += '</div>';
    });
    return h + '</div>';
  }

  function adUsers() {
    let h = '<h2 class="font-display text-2xl font-black text-chr mb-6">User Management</h2>';
    if (!S.adminUsers.length) return h + '<div class="dc text-center py-12"><p class="text-gray-400">No users registered.</p></div>';
    h += '<div class="dc overflow-x-auto"><table class="w-full text-sm"><thead><tr class="border-b-2 border-gray-100"><th class="text-left py-3 px-4 font-black text-gray-400 text-xs uppercase">User</th><th class="text-left py-3 px-4 font-black text-gray-400 text-xs uppercase">Email</th><th class="text-left py-3 px-4 font-black text-gray-400 text-xs uppercase">Phone</th><th class="text-left py-3 px-4 font-black text-gray-400 text-xs uppercase">Bookings</th><th class="text-left py-3 px-4 font-black text-gray-400 text-xs uppercase">Patient</th></tr></thead><tbody>';
    S.adminUsers.forEach((u) => {
      h +=
        '<tr class="border-b border-gray-50 hover:bg-crm/50">' +
        '<td class="py-3.5 px-4 font-bold text-chr">' + esc(fullName(u)) + '</td>' +
        '<td class="py-3.5 px-4 text-gray-500">' + esc(u.email) + '</td>' +
        '<td class="py-3.5 px-4 text-gray-500">' + esc(u.phone || '-') + '</td>' +
        '<td class="py-3.5 px-4"><span class="bdg b-i">' + esc(u.bookingsCount) + '</span></td>' +
        '<td class="py-3.5 px-4 text-gray-500">' + esc(u.patientName || 'No profile') + '</td></tr>';
    });
    return h + '</tbody></table></div>';
  }

  function adComplaints() {
    let h = '<h2 class="font-display text-2xl font-black text-chr mb-6">Complaints &amp; Disputes</h2>';
    if (!S.adminComplaints.length) return h + '<div class="dc text-center py-12"><p class="text-gray-400">No complaints filed.</p></div>';
    h += '<div class="space-y-4">';
    S.adminComplaints.forEach((c) => {
      const fromName = fullName(c.userId);
      const aboutName = (c.caregiverId && c.caregiverId.name) || 'Caregiver';
      const badgeCls = c.status === 'resolved' ? 'b-ok' : c.status === 'escalated' ? 'b-w' : 'b-e';
      h +=
        '<div class="dc"><div class="flex flex-wrap items-start justify-between gap-3 mb-3">' +
        '<div><p class="font-black text-chr text-sm">' + esc(fromName) + ' <span class="font-normal text-gray-400">about</span> ' + esc(aboutName) + '</p>' +
        '<p class="text-gray-400 text-xs">' + fd(c.createdAt) + '</p></div>' +
        '<span class="bdg ' + badgeCls + '">' + esc(sl(c.status)) + '</span></div>' +
        '<p class="text-gray-600 text-sm mb-3">"' + esc(c.message) + '"</p>' +
        (c.adminNotes ? '<p class="text-xs text-pri mb-3">Admin Notes: ' + esc(c.adminNotes) + '</p>' : '');
      if (c.status !== 'resolved') {
        h +=
          '<div class="flex gap-2">' +
          '<button type="button" data-action="resolve-complaint" data-id="' + esc(c._id) + '" class="bp bxs"><i class="fa-solid fa-check"></i> Resolve</button>' +
          '<button type="button" data-action="open-escalate" data-id="' + esc(c._id) + '" class="bo bxs"><i class="fa-solid fa-arrow-up"></i> Escalate</button></div>';
      }
      h += '</div>';
    });
    return h + '</div>';
  }

  function adServices() {
    let h = '<div class="flex items-center justify-between mb-6"><h2 class="font-display text-2xl font-black text-chr">Service Categories</h2>' +
      '<button type="button" data-action="open-add-service" class="bp bsm"><i class="fa-solid fa-plus"></i> Add Service</button></div>';
    h += '<div class="grid md:grid-cols-2 gap-5">';
    S.services.forEach((s) => {
      const clr = safeColor(s.color);
      const icon = safeIcon(s.icon);
      h +=
        '<div class="dc clift flex gap-5">' +
        '<div class="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0" style="background:' + clr + '18"><i class="fa-solid ' + icon + ' text-2xl" style="color:' + clr + '"></i></div>' +
        '<div class="flex-1"><h3 class="font-black text-chr mb-1">' + esc(s.name) + '</h3>' +
        '<p class="text-gray-500 text-xs mb-2">' + esc(s.description) + '</p>' +
        '<div class="flex flex-wrap gap-3 text-xs text-gray-400"><span>' + fp(s.price) + '/hr</span><span>' + esc(s.duration || '') + '</span><span>' + esc(s.qualification || '') + '</span></div></div></div>';
    });
    return h + '</div>';
  }

  /* ===== EMERGENCY SOS ===== */
  async function loadEmergencyContacts() {
    if (!S.user || S.user.role !== 'user') {
      S.emcs = [];
      return;
    }
    try {
      const data = await apiFetch('/sos/contacts');
      S.emcs = Array.isArray(data) ? data : [];
    } catch (_err) {
      S.emcs = [];
    }
  }

  async function openSOS() {
    if (!S.user || S.user.role !== 'user') {
      toast('Emergency SOS is available only for logged-in users', 'er');
      return;
    }
    await loadEmergencyContacts();
    renderSOSModal();
  }

  function renderSOSModal() {
    const pat = S.patient;
    let h = '<div class="p-0">';
    h +=
      '<div style="background:linear-gradient(135deg,#DC2626,#EF4444);padding:24px;border-radius:22px 22px 0 0;text-align:center">' +
      '<div style="width:64px;height:64px;border-radius:50%;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center;margin:0 auto 12px">' +
      '<i class="fa-solid fa-phone-volume text-white text-2xl"></i></div>' +
      '<h2 class="font-display text-2xl font-black text-white">Emergency SOS</h2>' +
      '<p class="text-white/85 text-sm font-bold">Quick access to emergency contacts</p></div>';

    h += '<div style="padding:24px"><h3 class="font-black text-chr text-sm uppercase tracking-wider mb-4"><i class="fa-solid fa-address-book text-red-500"></i> Emergency Contacts</h3>';
    h += '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">';
    if (!S.emcs.length) {
      h += '<p class="text-gray-400 text-sm col-span-2">No emergency contacts added yet.</p>';
    } else {
      S.emcs.forEach((ec) => {
        const tel = safeTel(ec.phone);
        h +=
          '<div class="p-3 bg-red-50 rounded-xl border border-red-100 flex items-start justify-between gap-2">' +
          '<button type="button" data-action="call-number" data-phone="' + esc(tel) + '" class="text-left flex-1">' +
          '<p class="font-black text-chr text-sm">' + esc(ec.name) + '</p>' +
          '<p class="text-red-600 text-xs font-bold">' + esc(ec.relation) + '</p>' +
          '<p class="text-gray-500 text-xs mt-1">' + esc(ec.phone) + '</p></button>' +
          '<button type="button" data-action="delete-emc" data-id="' + esc(ec._id) + '" class="text-red-400 hover:text-red-600 p-1" aria-label="Delete contact"><i class="fa-solid fa-trash text-xs"></i></button></div>';
      });
    }
    h += '</div>';

    h += '<button type="button" data-action="open-add-emc" class="bp w-full justify-center mt-4"><i class="fa-solid fa-user-plus"></i> Add Emergency Contact</button>';

    h += '<h3 class="font-black text-chr text-sm uppercase tracking-wider mt-6 mb-4"><i class="fa-solid fa-bolt text-acc"></i> Quick Actions</h3>';
    h +=
      '<div class="grid grid-cols-2 gap-3">' +
      '<button type="button" data-action="call-ambulance" class="p-4 bg-red-500 text-white rounded-xl"><i class="fa-solid fa-truck-medical text-xl mb-1"></i><p class="font-black text-sm">Call Ambulance</p><p class="text-red-200 text-xs">108</p></button>' +
      '<button type="button" data-action="share-location" class="p-4 bg-pri text-white rounded-xl"><i class="fa-solid fa-location-crosshairs text-xl mb-1"></i><p class="font-black text-sm">Share Location</p><p class="text-white/80 text-xs">Google Maps</p></button></div>';

    h += '<h3 class="font-black text-chr text-sm uppercase tracking-wider mt-6 mb-4"><i class="fa-solid fa-file-medical text-pri"></i> Medical Information</h3>';
    h += '<div class="bg-crm rounded-xl p-4 space-y-2 text-sm">';
    if (pat && pat.name) {
      h += '<div class="flex justify-between"><span>Patient</span><span class="font-bold">' + esc(pat.name) + '</span></div>';
      h += '<div class="flex justify-between"><span>Age</span><span class="font-bold">' + esc(pat.age) + '</span></div>';
      if (pat.bloodGroup) {
        h += '<div class="flex justify-between"><span>Blood Group</span><span class="font-bold">' + esc(pat.bloodGroup) + '</span></div>';
      }
    } else {
      h += '<p class="text-gray-400 text-center">Create a patient profile to display medical info.</p>';
    }
    h += '</div>';

    h +=
      '<div class="flex gap-3 mt-6">' +
      '<button type="button" data-action="close-modal" class="bo flex-1 justify-center">Close</button>' +
      '<button type="button" data-action="send-sos" class="flex-1 py-3 rounded-xl font-black text-sm bg-red-500 text-white"><i class="fa-solid fa-paper-plane mr-1"></i> Send SOS Alert</button></div></div></div>';
    showModal(h);
  }

  function openAddEmergencyContactModal() {
    const h =
      '<div class="p-6"><h3 class="font-display text-xl font-black text-chr mb-4">Add Emergency Contact</h3>' +
      '<form data-form="add-emc" class="space-y-4">' +
      '<div><label class="fl">Contact Name</label><input type="text" id="emc-nm" class="fi" maxlength="100" required></div>' +
      '<div><label class="fl">Relation</label><input type="text" id="emc-rel" class="fi" maxlength="60" placeholder="Son, Daughter, Doctor..." required></div>' +
      '<div><label class="fl">Phone Number</label><input type="tel" id="emc-ph" class="fi" maxlength="20" placeholder="+91 98765 43210" required></div>' +
      '<div class="flex gap-3 justify-end"><button type="button" data-action="open-sos" class="bo bsm">Back</button><button type="submit" class="bp bsm">Save Contact</button></div></form></div>';
    showModal(h);
  }

  function shareLocation() {
    if (!navigator.geolocation) {
      toast('Location not supported on this device', 'er');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude);
        const lon = Number(position.coords.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
        const mapsURL = 'https://www.google.com/maps?q=' + encodeURIComponent(lat + ',' + lon);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(mapsURL).catch(() => {});
        }
        window.open(mapsURL, '_blank', 'noopener,noreferrer');
        toast('Live location opened', 'ok');
      },
      () => {
        toast('Unable to retrieve location. Check browser permissions.', 'er');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  function sendSOSAlert() {
    if (!navigator.geolocation) {
      toast('Location not supported on this device', 'er');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          await apiFetch('/sos/trigger', {
            method: 'POST',
            body: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              patientId: S.patient ? S.patient._id : undefined
            }
          });
          toast('SOS alert triggered successfully!', 'ok');
        } catch (err) {
          toast(err.message || 'Failed to trigger SOS', 'er');
        }
      },
      () => {
        toast('Location permission is required to send SOS coordinates', 'er');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  /* ===== SECONDARY MODALS ===== */
  function openChangePasswordModal() {
    const h =
      '<div class="p-6"><div class="flex items-center justify-between mb-4"><h3 class="font-display text-xl font-black text-chr">Change Password</h3>' +
      '<button type="button" data-action="close-modal" class="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center"><i class="fa-solid fa-xmark"></i></button></div>' +
      '<form data-form="change-pw" class="space-y-4">' +
      '<div><label class="fl">Current Password</label><input type="password" id="cp-old" class="fi" maxlength="72" required></div>' +
      '<div><label class="fl">New Password</label><input type="password" id="cp-new" class="fi" maxlength="72" required><p class="text-[11px] text-gray-500 mt-1">Min 8 chars with uppercase, lowercase, number, and special character.</p></div>' +
      '<div class="flex justify-end gap-3"><button type="button" data-action="close-modal" class="bo bsm">Cancel</button><button type="submit" class="bp bsm">Update Password</button></div></form></div>';
    showModal(h);
  }

  function openComplaintModal(bookingId) {
    const h =
      '<div class="p-6"><h3 class="font-display text-xl font-black text-chr mb-4">Report an Issue</h3>' +
      '<form data-form="complaint" data-id="' + esc(bookingId) + '" class="space-y-4">' +
      '<div><label class="fl">Describe the Issue</label><textarea id="cmp-msg" class="fi" rows="3" minlength="5" maxlength="1000" required></textarea></div>' +
      '<div class="flex justify-end gap-3"><button type="button" data-action="close-modal" class="bo bsm">Cancel</button><button type="submit" class="bp bsm">Submit</button></div></form></div>';
    showModal(h);
  }

  function openEscalateModal(complaintId) {
    const h =
      '<div class="p-6"><h3 class="font-display text-xl font-black text-chr mb-4">Escalate Complaint</h3>' +
      '<form data-form="escalate" data-id="' + esc(complaintId) + '" class="space-y-4">' +
      '<div><label class="fl">Escalation Notes</label><textarea id="esc-nt" class="fi" rows="3" maxlength="1000" placeholder="Describe action taken..." required></textarea></div>' +
      '<div class="flex justify-end gap-3"><button type="button" data-action="close-modal" class="bo bsm">Cancel</button><button type="submit" class="bp bsm">Escalate</button></div></form></div>';
    showModal(h);
  }

  function openAddServiceModal() {
    const h =
      '<div class="p-6"><h3 class="font-display text-xl font-black text-chr mb-4">Add Service Category</h3>' +
      '<form data-form="add-service" class="space-y-4">' +
      '<div><label class="fl">Service Name</label><input type="text" id="sv-nm" class="fi" maxlength="100" required></div>' +
      '<div><label class="fl">Category</label><select id="sv-cat" class="fi">' +
      SPECIALTIES.map((sp) => '<option value="' + esc(sp) + '">' + esc(sp) + '</option>').join('') +
      '</select></div>' +
      '<div class="grid grid-cols-2 gap-3">' +
      '<div><label class="fl">Hourly Rate (\u20B9)</label><input type="number" id="sv-pr" class="fi" min="0" max="100000" required></div>' +
      '<div><label class="fl">Duration</label><input type="text" id="sv-dur" class="fi" maxlength="50" placeholder="1-24 hrs"></div></div>' +
      '<div><label class="fl">Qualification</label><input type="text" id="sv-qual" class="fi" maxlength="150"></div>' +
      '<div><label class="fl">Description</label><textarea id="sv-desc" class="fi" rows="2" maxlength="1000"></textarea></div>' +
      '<div class="flex justify-end gap-3"><button type="button" data-action="close-modal" class="bo bsm">Cancel</button><button type="submit" class="bp bsm">Create</button></div></form></div>';
    showModal(h);
  }

  /* ===== DELEGATED EVENT HANDLERS (CSP SAFE) ===== */
  document.addEventListener('input', (event) => {
    if (event.target && event.target.id === 'dir-search') {
      S.dirFilter.query = event.target.value || '';
      const grid = $('#dir-grid');
      if (grid) grid.innerHTML = renderDirectoryCards();
    }
  });

  document.addEventListener('change', (event) => {
    if (event.target && event.target.id === 'dir-spec') {
      S.dirFilter.specialty = event.target.value || 'all';
      const grid = $('#dir-grid');
      if (grid) grid.innerHTML = renderDirectoryCards();
    }
  });

  document.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    const action = target.getAttribute('data-action');

    if (action === 'modal-backdrop') {
      if (event.target === target) closeMod();
      return;
    }
    if (action === 'close-modal') {
      closeMod();
      return;
    }
    if (action === 'toggle-mobile-nav') {
      S.mobileNavOpen = !S.mobileNavOpen;
      render();
      return;
    }
    if (action === 'close-mobile-nav') {
      S.mobileNavOpen = false;
      render();
      return;
    }
    if (action === 'toggle-faq') {
      const idx = Number(target.getAttribute('data-idx'));
      S.openFaq = S.openFaq === idx ? -1 : idx;
      render();
      return;
    }
    if (action === 'open-auth') {
      showAuth(target.getAttribute('data-mode') || 'login', target.getAttribute('data-role') || 'user');
      return;
    }
    if (action === 'auth-mode') {
      S.am = target.getAttribute('data-mode') === 'register' ? 'register' : 'login';
      renderAuth();
      return;
    }
    if (action === 'auth-role') {
      S.ar = target.value === 'caregiver' ? 'caregiver' : 'user';
      renderAuth();
      return;
    }
    if (action === 'go-dashboard' && S.user) {
      nav(S.user.role);
      return;
    }
    if (action === 'logout') {
      clearSession();
      toast('Logged out successfully', 'in');
      return;
    }
    if (action === 'nav-landing') {
      nav('landing');
      return;
    }
    if (action === 'open-directory') {
      S.view = 'directory';
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (action === 'dir-rating') {
      S.dirFilter.minRating = Number(target.getAttribute('data-rating')) || 0;
      render();
      return;
    }
    if (action === 'dir-city') {
      S.dirFilter.city = target.getAttribute('data-city') || 'all';
      render();
      return;
    }
    if (action === 'landing-book' || action === 'dir-book') {
      if (!S.user) {
        showAuth('login');
        return;
      }
      if (S.user.role !== 'user') {
        toast('Only family/user accounts can create bookings', 'er');
        return;
      }
      if (action === 'landing-book') {
        S.selSvc = target.getAttribute('data-id');
        S.selCg = null;
        S.bs = 1;
      } else {
        S.selCg = target.getAttribute('data-id');
        S.bs = 0;
      }
      nav('user', 'booking');
      return;
    }
    if (action === 'open-sb') {
      S.sbOpen = true;
      render();
      return;
    }
    if (action === 'close-sb') {
      S.sbOpen = false;
      render();
      return;
    }
    if (action === 'switch-sub') {
      S.sub = target.getAttribute('data-sub') || 'overview';
      S.sbOpen = false;
      render();
      return;
    }
    if (action === 'start-booking') {
      S.sub = 'booking';
      S.bs = 0;
      render();
      return;
    }
    if (action === 'pick-service') {
      S.selSvc = target.getAttribute('data-id');
      S.selCg = null;
      S.sub = 'booking';
      S.bs = 1;
      render();
      return;
    }
    if (action === 'pick-cg') {
      S.selCg = target.getAttribute('data-id');
      render();
      return;
    }
    if (action === 'bk-step') {
      S.bs = Number(target.getAttribute('data-step')) || 0;
      render();
      return;
    }
    if (action === 'bk-next-schedule') {
      if (!S.selCg) {
        toast('Please select a caregiver', 'er');
        return;
      }
      S.bs = 2;
      render();
      return;
    }
    if (action === 'confirm-booking') {
      await confirmBk();
      return;
    }
    if (action === 'booking-status') {
      const id = target.getAttribute('data-id');
      const status = target.getAttribute('data-status');
      try {
        await apiFetch('/bookings/' + encodeURIComponent(id) + '/status', {
          method: 'PUT',
          body: { status }
        });
        await loadUserWorkspace();
        toast('Booking ' + sl(status).toLowerCase() + '.', status === 'rejected' ? 'er' : 'ok');
        render();
      } catch (err) {
        toast(err.message || 'Status update failed', 'er');
      }
      return;
    }
    if (action === 'delete-patient') {
      if (!window.confirm('Are you sure you want to delete your patient profile?')) return;
      try {
        await apiFetch('/patients/me', { method: 'DELETE' });
        S.patient = null;
        toast('Patient profile deleted', 'ok');
        render();
      } catch (err) {
        toast(err.message || 'Delete failed', 'er');
      }
      return;
    }
    if (action === 'toggle-avail' && S.caregiverProfile) {
      try {
        const res = await apiFetch('/caregivers/me/availability', {
          method: 'PUT',
          body: { available: !S.caregiverProfile.available }
        });
        S.caregiverProfile = res.caregiver;
        toast(res.caregiver.available ? 'You are now available.' : 'You are now unavailable.', 'in');
        render();
      } catch (err) {
        toast(err.message || 'Failed to update availability', 'er');
      }
      return;
    }
    if (action === 'admin-cg-tab') {
      S.at = target.getAttribute('data-tab') === 'pending' ? 'pending' : 'all';
      render();
      return;
    }
    if (action === 'admin-cg-action') {
      const id = target.getAttribute('data-id');
      const op = target.getAttribute('data-op');
      try {
        await apiFetch('/admin/caregivers/' + encodeURIComponent(id) + '/' + encodeURIComponent(op), {
          method: 'PUT'
        });
        await Promise.all([loadPublicCatalog(), loadUserWorkspace()]);
        toast('Caregiver updated', 'ok');
        render();
      } catch (err) {
        toast(err.message || 'Action failed', 'er');
      }
      return;
    }
    if (action === 'resolve-complaint') {
      const id = target.getAttribute('data-id');
      try {
        await apiFetch('/admin/complaints/' + encodeURIComponent(id), {
          method: 'PUT',
          body: { status: 'resolved' }
        });
        await loadUserWorkspace();
        toast('Complaint resolved', 'ok');
        render();
      } catch (err) {
        toast(err.message || 'Failed to resolve complaint', 'er');
      }
      return;
    }
    if (action === 'open-escalate') {
      openEscalateModal(target.getAttribute('data-id'));
      return;
    }
    if (action === 'open-complaint') {
      openComplaintModal(target.getAttribute('data-id'));
      return;
    }
    if (action === 'open-add-service') {
      openAddServiceModal();
      return;
    }
    if (action === 'open-change-pw') {
      openChangePasswordModal();
      return;
    }
    if (action === 'open-sos') {
      await openSOS();
      return;
    }
    if (action === 'open-add-emc') {
      openAddEmergencyContactModal();
      return;
    }
    if (action === 'delete-emc') {
      const id = target.getAttribute('data-id');
      try {
        await apiFetch('/sos/delete-contact/' + encodeURIComponent(id), { method: 'DELETE' });
        await loadEmergencyContacts();
        toast('Contact deleted', 'ok');
        renderSOSModal();
      } catch (err) {
        toast(err.message || 'Delete failed', 'er');
      }
      return;
    }
    if (action === 'call-number') {
      const tel = safeTel(target.getAttribute('data-phone'));
      if (!tel) {
        toast('Phone number not available', 'er');
        return;
      }
      window.location.href = 'tel:' + tel;
      return;
    }
    if (action === 'call-ambulance') {
      window.location.href = 'tel:108';
      return;
    }
    if (action === 'share-location') {
      shareLocation();
      return;
    }
    if (action === 'send-sos') {
      sendSOSAlert();
    }
  });

  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-form]');
    if (!form) return;
    event.preventDefault();

    const kind = form.getAttribute('data-form');

    if (kind === 'auth') {
      await handleAuthSubmit();
      return;
    }

    if (kind === 'booking-step2') {
      S.bf.date = ($('#bk-dt') && $('#bk-dt').value) || '';
      S.bf.time = ($('#bk-tm') && $('#bk-tm').value) || '09:00';
      S.bf.dur = ($('#bk-dur') && $('#bk-dur').value) || 'hourly';
      S.bf.notes = ($('#bk-nt') && $('#bk-nt').value.trim()) || '';
      S.bs = 3;
      render();
      return;
    }

    if (kind === 'patient') {
      const payload = {
        name: ($('#pt-nm')?.value || '').trim(),
        age: Number($('#pt-ag')?.value),
        gender: $('#pt-gn')?.value || 'Male',
        phone: ($('#pt-ph')?.value || '').trim(),
        bloodGroup: $('#pt-blood')?.value || '',
        conditions: ($('#pt-cd')?.value || '').trim(),
        specialRequirements: ($('#pt-special')?.value || '').trim(),
        address: ($('#pt-ad')?.value || '').trim(),
        emergencyName: ($('#pt-ename')?.value || '').trim(),
        emergencyPhone: ($('#pt-ephone')?.value || '').trim()
      };
      try {
        const res = await apiFetch('/patients/me', { method: 'POST', body: payload });
        S.patient = res.patient;
        toast('Patient profile saved successfully', 'ok');
        render();
      } catch (err) {
        toast(err.message || 'Failed to save patient profile', 'er');
      }
      return;
    }

    if (kind === 'cg-avail') {
      try {
        const res = await apiFetch('/caregivers/me/availability', {
          method: 'PUT',
          body: {
            city: ($('#cg-ed-city')?.value || '').trim(),
            hourlyRate: Number($('#cg-ed-rate')?.value),
            about: ($('#cg-ed-about')?.value || '').trim()
          }
        });
        S.caregiverProfile = res.caregiver;
        toast('Availability updated!', 'ok');
        render();
      } catch (err) {
        toast(err.message || 'Failed to update profile', 'er');
      }
      return;
    }

    if (kind === 'care-note') {
      const bookingId = $('#nt-bk')?.value;
      const text = ($('#nt-txt')?.value || '').trim();
      if (!bookingId || !text) return;
      try {
        await apiFetch('/bookings/' + encodeURIComponent(bookingId) + '/notes', {
          method: 'POST',
          body: { text }
        });
        await loadUserWorkspace();
        toast('Care note added!', 'ok');
        render();
      } catch (err) {
        toast(err.message || 'Failed to add note', 'er');
      }
      return;
    }

    if (kind === 'add-emc') {
      try {
        await apiFetch('/sos/add-contact', {
          method: 'POST',
          body: {
            name: ($('#emc-nm')?.value || '').trim(),
            relation: ($('#emc-rel')?.value || '').trim(),
            phone: ($('#emc-ph')?.value || '').trim()
          }
        });
        await loadEmergencyContacts();
        toast('Emergency contact added', 'ok');
        renderSOSModal();
      } catch (err) {
        toast(err.message || 'Failed to add contact', 'er');
      }
      return;
    }

    if (kind === 'change-pw') {
      const currentPassword = $('#cp-old')?.value || '';
      const newPassword = $('#cp-new')?.value || '';
      const pwErr = validatePasswordClient(newPassword);
      if (pwErr) {
        toast(pwErr, 'er');
        return;
      }
      try {
        const res = await apiFetch('/auth/change-password', {
          method: 'PUT',
          body: { currentPassword, newPassword }
        });
        if (res.token) setToken(res.token);
        closeMod();
        toast('Password updated successfully', 'ok');
      } catch (err) {
        toast(err.message || 'Failed to change password', 'er');
      }
      return;
    }

    if (kind === 'complaint') {
      const bookingId = form.getAttribute('data-id');
      const message = ($('#cmp-msg')?.value || '').trim();
      try {
        await apiFetch('/complaints', {
          method: 'POST',
          body: { bookingId, message }
        });
        closeMod();
        toast('Complaint submitted', 'ok');
      } catch (err) {
        toast(err.message || 'Failed to submit complaint', 'er');
      }
      return;
    }

    if (kind === 'escalate') {
      const id = form.getAttribute('data-id');
      const adminNotes = ($('#esc-nt')?.value || '').trim();
      try {
        await apiFetch('/admin/complaints/' + encodeURIComponent(id), {
          method: 'PUT',
          body: { status: 'escalated', adminNotes }
        });
        await loadUserWorkspace();
        closeMod();
        toast('Complaint escalated', 'in');
        render();
      } catch (err) {
        toast(err.message || 'Failed to escalate', 'er');
      }
      return;
    }

    if (kind === 'add-service') {
      try {
        await apiFetch('/admin/services', {
          method: 'POST',
          body: {
            name: ($('#sv-nm')?.value || '').trim(),
            category: $('#sv-cat')?.value || 'Nursing',
            price: Number($('#sv-pr')?.value || 0),
            duration: ($('#sv-dur')?.value || '').trim(),
            qualification: ($('#sv-qual')?.value || '').trim(),
            description: ($('#sv-desc')?.value || '').trim()
          }
        });
        await loadPublicCatalog();
        closeMod();
        toast('Service category added', 'ok');
        render();
      } catch (err) {
        toast(err.message || 'Failed to add service', 'er');
      }
    }
  });

  /* ===== BOOTSTRAP ===== */
  function hidePreloader() {
    const preloader = document.getElementById('preloader');
    if (preloader) preloader.classList.add('hidden');
  }

  function bootstrap() {
    try {
      updateSOSVisibility();
      render();
    } finally {
      setTimeout(hidePreloader, 250);
    }

    loadPublicCatalog();
    if (getToken()) {
      restoreSession().then(() => {
        if (S.user) render();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})();
