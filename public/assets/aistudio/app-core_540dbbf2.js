/* ============================================================
   APP.JS — KelasKu Application Logic
   Requires: data.js (loaded before this), Firebase SDK, heic2any
============================================================ */

(() => {
  'use strict';

  /* ============================================================
     CRYPTO-SECURE RANDOM UTILITIES
  ============================================================ */
  function cryptoRandom() {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] / (0xFFFFFFFF + 1);
  }

  function cryptoRandInt(max) {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    let val;
    do {
      crypto.getRandomValues(arr);
      val = arr[0];
    } while (val >= limit);
    return val % max;
  }

  function cryptoShuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = cryptoRandInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ============================================================
     FIREBASE INIT (sudah di-init di index.html)
  ============================================================ */
  const auth = firebase.auth();
  const db = firebase.firestore();
  const googleProvider = new firebase.auth.GoogleAuthProvider();

  /* ============================================================
     STATE
  ============================================================ */
  let state = {
    students: [],
    seats: [],
    rows: 4,
    cols: 5,
    theme: 'light',
    lang: 'en',
    pov: 'teacher',
    pickerHistory: [],
    pickerAllowRepeat: false,
    bgImage: null,
  };

  /* ============================================================
     GLOBAL VARIABLES
  ============================================================ */
  const LS_KEY = 'kelasku_v1';

  let currentUser = null;
  let currentClassId = null;
  let isSyncing = false;
  let formasiMode = false;
  let isShuffling = false;
  let shuffleAnimTimeout = null;
  let pickerAnimFrame = null;
  let isPicking = false;
  let saveTimer = null;
  let eventsBound = false;
  let _selectToken = 0;

  // Absensi temp state
  let attTemp = {};
  let nilaiTemp = {};
  let nilaiRekapTab = 'per-siswa';
  let includeZero = false;
  let _lastAttErrToast = 0;

  // Back navigation stack
  let backStack = [];

  /* ============================================================
     SUPERADMIN — STATE & CONFIG
  ============================================================ */
  const INITIAL_SUPERADMIN_UID = 'iUv9zpPl6xatlNbbozFQ1L67oxz1';
  let isSuperAdmin = false;
  let saTabActive = 'dashboard';
  let saAllUsers = [];
  let saAllClasses = [];
  let saViewingUserUid = null;

  /* ============================================================
     UTILITY HELPERS
  ============================================================ */
  function bgKey() {
    return LS_KEY + '_bg_' + (currentUser ? currentUser.uid : 'anon');
  }

  function todayStr() {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  }

  function generateId() {
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
    return 'stu_' + Date.now() + '_' + hex;
  }

  function slugifyName(str) {
    return (str || 'kelas')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40) || 'kelas';
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function formatDateDisplay(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString(
      state.lang === 'id' ? 'id-ID' : state.lang === 'ja' ? 'ja-JP' : 'en-US',
      { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }
    );
  }

  function getDayType(dateStr) {
    if (!dateStr) return null;
    const d = new Date(dateStr + 'T00:00:00');
    const day = d.getDay();
    if (day === 0 || day === 6) return null;
    if (day === 1) return 'monday';
    return 'weekday';
  }

  function getWeekNumber(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    const startOfYear = new Date(d.getFullYear(), 0, 1);
    const diff = d - startOfYear;
    return Math.ceil((diff / 86400000 + startOfYear.getDay() + 1) / 7);
  }

  function calcAvg(scores, inclZero, totalDates) {
    const existing = scores.filter(v => v !== undefined && v !== null);
    if (existing.length === 0) return null;
    const sum = existing.reduce((a, b) => a + b, 0);
    const divisor = inclZero && totalDates ? totalDates : existing.length;
    if (divisor === 0) return null;
    return (sum / divisor).toFixed(1);
  }

  function scoreColor(avg) {
    if (avg === null) return 'var(--text-muted)';
    if (avg >= 85) return '#16a34a';
    if (avg >= 70) return '#2563eb';
    if (avg >= 55) return '#d97706';
    return '#dc2626';
  }

  /* ============================================================
     BACK NAVIGATION (mobile modal back)
  ============================================================ */
  function pushBackState(id) {
    backStack.push(id);
    history.pushState({ overlay: id }, '');
  }

  window.addEventListener('popstate', (e) => {
    if (backStack.length > 0) {
      const last = backStack.pop();
      if (last === 'focus-overlay') {
        closeFocusMode();
      } else if (last === 'stats-panel') {
        const panel = document.getElementById('stats-panel');
        if (panel) panel.classList.remove('show');
      } else {
        closeModal(last);
      }
    }
  });

  /* ============================================================
     AVATAR SVGs
  ============================================================ */
  function maleAvatar(size = 44) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 44 44" xmlns="http://www.w3.org/2000/svg">
      <rect width="44" height="44" rx="22" fill="#DBEAFE"/>
      <circle cx="22" cy="17" r="8" fill="#93C5FD"/>
      <path d="M6 40c0-8.837 7.163-12 16-12s16 3.163 16 12" fill="#3B82F6"/>
    </svg>`;
  }

  function femaleAvatar(size = 44) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 44 44" xmlns="http://www.w3.org/2000/svg">
      <rect width="44" height="44" rx="22" fill="#FCE7F3"/>
      <circle cx="22" cy="17" r="8" fill="#F9A8D4"/>
      <path d="M6 40c0-8.837 7.163-12 16-12s16 3.163 16 12" fill="#EC4899"/>
      <path d="M14 14 Q22 8 30 14" stroke="#F472B6" stroke-width="2" fill="none" stroke-linecap="round"/>
    </svg>`;
  }

  function getAvatar(gender, size) {
    return gender === 'female' ? femaleAvatar(size) : maleAvatar(size);
  }

  /* ============================================================
     i18n
  ============================================================ */
  function t(key) {
    return (I18N[state.lang] || I18N.en)[key] || key;
  }

  function applyI18n() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      const translated = t(key);
      const childEls = [...el.childNodes].filter(n => n.nodeType === 1);
      if (childEls.length > 0) {
        let textNode = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
        if (textNode) {
          textNode.textContent = translated;
        } else {
          const span = el.querySelector('[data-i18n="' + key + '"], .btn-label');
          if (span) span.textContent = translated;
        }
      } else {
        el.textContent = translated;
      }
    });
    document.documentElement.lang = state.lang;
  }

  /* ============================================================
     TOAST SYSTEM
  ============================================================ */
  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const icons = {
      success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
      error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
      info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
      warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span class="toast-icon">${icons[type] || icons.info}</span><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('toast-out');
      toast.addEventListener('transitionend', () => toast.remove());
    }, 3000);
  }

  /* ============================================================
     MODAL SYSTEM
  ============================================================ */
  function openModal(id) {
    const overlay = document.getElementById(id);
    if (overlay) overlay.classList.add('open');
  }

  function closeModal(id) {
    const overlay = document.getElementById(id);
    if (overlay) overlay.classList.remove('open');
    if (id === 'modal-attendance') {
      attTemp = {};
      nilaiTemp = {};
    }
  }

  function initModals() {
    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.modal));
    });
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', e => {
        if (e.target === overlay) closeModal(overlay.id);
      });
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.open').forEach(o => closeModal(o.id));
        closeAllContextMenus();
      }
    });
  }

  /* ============================================================
     SEAT UTILITIES
  ============================================================ */
  function makeSeat(overrides = {}) {
    return { studentId: null, locked: false, disabled: false, ...overrides };
  }

  function initSeats(rows, cols) {
    const total = rows * cols;
    const existing = state.seats;
    const newSeats = [];
    for (let i = 0; i < total; i++) {
      newSeats.push(existing[i] ? { ...existing[i] } : makeSeat());
    }
    return newSeats;
  }

  function getStudentById(id) {
    return state.students.find(s => s.id === id) || null;
  }

  function getPresentStudents() {
    return state.students.filter(s => s.status === 'present');
  }

  /* ============================================================
     SEATING GRID RENDER
  ============================================================ */
  function renderGrid() {
    const grid = document.getElementById('seating-grid');
    const { rows, cols, seats } = state;

    grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    grid.innerHTML = '';

    const barPct = (2 / cols * 100).toFixed(2);
    const gap = 12;
    const teacherBarWidth = `calc(${barPct}% + ${(2 - 1) * gap}px)`;
    document.getElementById('seating-grid-section').style.setProperty('--teacher-bar-width', teacherBarWidth);

    const total = rows * cols;
    const isTeacher = state.pov !== 'student';
    const indices = [];
    for (let i = 0; i < total; i++) indices.push(i);
    if (isTeacher) indices.reverse();

    indices.forEach(i => {
      const seat = seats[i] || makeSeat();
      const student = seat.studentId ? getStudentById(seat.studentId) : null;
      const card = buildSeatCard(i, seat, student);
      grid.appendChild(card);
    });

    updateSeatCountBadge();
  }

  function buildSeatCard(index, seat, student) {
    const card = document.createElement('div');
    card.className = 'seat-card';
    card.dataset.seatIndex = index;
    if (student) card.dataset.studentId = student.id;

    if (seat.disabled) card.classList.add('seat-disabled');
    if (seat.locked) card.classList.add('seat-locked');

    const numEl = document.createElement('span');
    numEl.className = 'seat-number';
    numEl.textContent = index + 1;
    card.appendChild(numEl);

    const badges = document.createElement('div');
    badges.className = 'seat-badges';
    if (seat.locked) {
      badges.innerHTML = `<span class="seat-badge badge-lock">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>
      </span>`;
    }
    if (seat.disabled) {
      badges.innerHTML += `<span class="seat-badge badge-disable">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15v-4H7l5-8v4h4l-5 8z"/></svg>
      </span>`;
    }
    card.appendChild(badges);

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'seat-avatar';
    if (student) {
      avatarDiv.innerHTML = getAvatar(student.gender, 44);
    } else {
      avatarDiv.innerHTML = `<svg width="44" height="44" viewBox="0 0 44 44" xmlns="http://www.w3.org/2000/svg">
        <rect width="44" height="44" rx="22" fill="var(--bg-secondary)"/>
        <text x="22" y="28" text-anchor="middle" font-size="20" fill="var(--text-muted)">?</text>
      </svg>`;
    }
    card.appendChild(avatarDiv);

    const nameEl = document.createElement('p');
    nameEl.className = seat.disabled ? 'seat-empty-label' : 'seat-name';
    if (seat.disabled) {
      nameEl.textContent = '— —';
    } else if (student) {
      nameEl.textContent = student.name;
    } else {
      nameEl.className = 'seat-empty-label';
      nameEl.textContent = t('opt_absent');
    }
    card.appendChild(nameEl);

    if (seat.disabled) {
      card.addEventListener('click', e => {
        e.stopPropagation();
        if (formasiMode) toggleDisable(index);
      });
    } else {
      const menu = buildContextMenu(index, seat, student);
      card.appendChild(menu);

      card.addEventListener('click', e => {
        e.stopPropagation();
        if (formasiMode) {
          toggleDisable(index);
        } else {
          closeAllContextMenus();
          card.style.zIndex = '200';
          const r = card.getBoundingClientRect();
          const vw = window.innerWidth;
          if (r.left < vw * 0.3) menu.classList.add('menu-left');
          menu.classList.add('open');
        }
      });
    }

    return card;
  }

  function buildContextMenu(seatIndex, seat, student) {
    const menu = document.createElement('div');
    menu.className = 'seat-context-menu';

    const lockBtn = menuBtn(
      seat.locked ? lockOpenIcon() : lockIcon(),
      seat.locked ? t('ctx_unlock') : t('ctx_lock'),
      () => { toggleLock(seatIndex); closeAllContextMenus(); }
    );

    const disableBtn = menuBtn(
      disableIcon(),
      t('ctx_disable'),
      () => { toggleDisable(seatIndex); closeAllContextMenus(); }
    );

    const genderBtn = student ? menuBtn(
      genderIcon(),
      t('ctx_gender'),
      () => { toggleGender(seatIndex); closeAllContextMenus(); }
    ) : null;

    menu.appendChild(lockBtn);
    if (genderBtn) menu.appendChild(genderBtn);
    menu.appendChild(disableBtn);

    return menu;
  }

  function menuBtn(iconSvg, label, onClick) {
    const btn = document.createElement('button');
    btn.className = 'seat-context-btn';
    btn.innerHTML = `${iconSvg}<span>${label}</span>`;
    btn.addEventListener('click', e => { e.stopPropagation(); onClick(); });
    return btn;
  }

  function closeAllContextMenus() {
    document.querySelectorAll('.seat-context-menu').forEach(m => {
      m.classList.remove('open', 'menu-left');
      if (m.parentElement) m.parentElement.style.zIndex = '';
    });
  }

  document.addEventListener('click', closeAllContextMenus);

  function lockIcon() { return `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>`; }
  function lockOpenIcon() { return `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1C9.24 1 7 3.24 7 6h2c0-1.66 1.34-3 3-3s3 1.34 3 3v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2h-1V6c0-2.76-2.24-5-5-5zm0 13c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/></svg>`; }
  function disableIcon() { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>`; }
  function genderIcon() { return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M12 12v8M9 18h6"/></svg>`; }

  /* ============================================================
     SEAT ACTIONS
  ============================================================ */
  function toggleLock(i) {
    state.seats[i].locked = !state.seats[i].locked;
    saveState(); renderGrid();
  }

  function toggleDisable(i) {
    state.seats[i].disabled = !state.seats[i].disabled;
    if (state.seats[i].disabled) {
      state.seats[i].studentId = null;
      state.seats[i].locked = false;
    }
    saveState(); renderGrid();
  }

  function toggleGender(i) {
    const sid = state.seats[i].studentId;
    if (!sid) return;
    const student = getStudentById(sid);
    if (!student) return;
    student.gender = student.gender === 'male' ? 'female' : 'male';
    saveState(); renderGrid(); renderStudentList();
  }

  function showStats() {
    const panel = document.getElementById('stats-panel');
    if (panel.classList.contains('show')) {
      panel.classList.remove('show');
      return;
    }
    const present = state.students.filter(s => s.status === 'present').length;
    const absent = state.students.length - present;
    const activeSeats = state.seats.filter(s => !s.disabled).length;
    const occupancy = state.students.length > 0 ? ((present / state.students.length) * 100).toFixed(1) : 0;

    panel.innerHTML = `
      <div class="stat-card"><div class="stat-value">${state.students.length}</div><div class="stat-label">${t('stat_total')}</div></div>
      <div class="stat-card"><div class="stat-value" style="color:var(--accent-success)">${present}</div><div class="stat-label">${t('stat_present')}</div></div>
      <div class="stat-card"><div class="stat-value" style="color:var(--accent-danger)">${absent}</div><div class="stat-label">${t('stat_absent')}</div></div>
      <div class="stat-card"><div class="stat-value">${activeSeats}</div><div class="stat-label">${t('stat_seats')}</div></div>
      <div class="stat-card"><div class="stat-value">${occupancy}%</div><div class="stat-label">${t('stat_occupancy')}</div></div>
    `;
    panel.classList.add('show');
  }

  function updateSeatCountBadge() {
    const occupied = state.seats.filter(s => s.studentId && !s.disabled).length;
    const present = getPresentStudents().length;
    document.getElementById('seat-count-badge').textContent = `${occupied} / ${present}`;
    updateFormasiBadge();
  }

  function updateFormasiBadge() {
    const { rows, cols, seats } = state;
    const counts = [];
    for (let r = 0; r < rows; r++) {
      let count = 0;
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (seats[idx] && !seats[idx].disabled) count++;
      }
      counts.push(count);
    }
    const display = state.pov === 'student' ? counts : [...counts].reverse();
    document.getElementById('formasi-badge').textContent = display.join('-');
  }

  function toggleFormasiMode() {
    formasiMode = !formasiMode;
    document.body.classList.toggle('formasi-mode', formasiMode);
    const btn = document.getElementById('btn-edit-formasi');
    const lbl = document.getElementById('btn-formasi-label');
    if (formasiMode) {
      btn.classList.add('btn-formasi-active');
      lbl.textContent = t('btn_done_formasi');
    } else {
      btn.classList.remove('btn-formasi-active');
      lbl.textContent = t('btn_edit_formasi');
    }
    renderGrid();
  }

  /* ============================================================
     SHUFFLE (with FLIP animation)
  ============================================================ */
  function _doShuffle() {
    const present = getPresentStudents();
    if (present.length === 0) { showToast(t('toast_no_students'), 'warning'); return false; }

    const freeSeatIndices = state.seats
      .map((s, i) => (!s.locked && !s.disabled) ? i : -1)
      .filter(i => i >= 0);

    freeSeatIndices.forEach(i => { state.seats[i].studentId = null; });

    const lockedStudentIds = new Set(
      state.seats.filter(s => s.locked && s.studentId).map(s => s.studentId)
    );
    const availableStudents = [...present].filter(s => !lockedStudentIds.has(s.id));
    const shuffled = cryptoShuffle(availableStudents);

    shuffled.forEach((student, idx) => {
      if (freeSeatIndices[idx] !== undefined) {
        state.seats[freeSeatIndices[idx]].studentId = student.id;
      }
    });

    return true;
  }

  function _setShuffleBtn(isAnim) {
    ['btn-shuffle', 'btn-shuffle-mobile'].forEach(id => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const span = btn.querySelector('span');
      if (!span) return;
      if (isAnim) {
        span.textContent = t('btn_skip_anim');
        btn.classList.add('btn-secondary');
        btn.classList.remove('btn-primary');
      } else {
        span.setAttribute('data-i18n', 'btn_shuffle');
        span.textContent = t('btn_shuffle');
        btn.classList.remove('btn-secondary');
        if (id === 'btn-shuffle') btn.classList.add('btn-primary');
      }
    });
  }

  function _endShuffleAnim() {
    isShuffling = false;
    clearTimeout(shuffleAnimTimeout);
    shuffleAnimTimeout = null;
    document.querySelectorAll('.seat-card.seat-flip-transit').forEach(el => {
      el.classList.remove('seat-flip-transit');
      el.style.transform = '';
      el.style.transition = '';
      el.style.zIndex = '';
      el.style.boxShadow = '';
    });
    _setShuffleBtn(false);
  }

  function shuffleSeats() {
    if (isShuffling) {
      _endShuffleAnim();
      renderGrid();
      return;
    }

    const present = getPresentStudents();
    if (present.length === 0) { showToast(t('toast_no_students'), 'warning'); return; }

    const grid = document.getElementById('seating-grid');
    const cardsBefore = grid.querySelectorAll('.seat-card:not(.seat-disabled)');
    const firstPositions = new Map();
    cardsBefore.forEach(card => {
      const sid = card.dataset.studentId;
      if (sid) {
        const r = card.getBoundingClientRect();
        firstPositions.set(sid, { x: r.left, y: r.top });
      }
    });

    _doShuffle();
    saveState();
    try { if (navigator.vibrate) navigator.vibrate(20); } catch (e) { }

    const lockedCount = state.seats.filter(s => s.locked && s.studentId).length;
    const msg = lockedCount > 0
      ? `${t('toast_shuffled')} ${lockedCount} ${t('toast_locked_seats')}`
      : t('toast_shuffled');

    renderGrid();

    const cardsAfter = grid.querySelectorAll('.seat-card:not(.seat-disabled)');
    if (cardsAfter.length === 0 || firstPositions.size === 0) {
      showToast(msg, 'success');
      return;
    }

    const movedCards = [];
    cardsAfter.forEach(card => {
      const sid = card.dataset.studentId;
      if (!sid || !firstPositions.has(sid)) return;
      const last = card.getBoundingClientRect();
      const first = firstPositions.get(sid);
      const dx = first.x - last.x;
      const dy = first.y - last.y;
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      card.style.transition = 'none';
      card.style.transform = `translate(${dx}px, ${dy}px)`;
      movedCards.push(card);
    });

    if (movedCards.length === 0) {
      showToast(msg, 'success');
      return;
    }

    isShuffling = true;
    _setShuffleBtn(true);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        movedCards.forEach((card, i) => {
          const delay = Math.min(i * 18, 200);
          card.style.transition = `transform 0.65s cubic-bezier(0.4, 0, 0.2, 1) ${delay}ms,
                                   box-shadow 0.65s ease ${delay}ms`;
          card.style.transform = '';
          card.style.boxShadow = '0 8px 24px rgba(0,0,0,0.3)';
          card.classList.add('seat-flip-transit');
        });

        const TOTAL_MS = 650 + 200 + 80;
        shuffleAnimTimeout = setTimeout(() => {
          _endShuffleAnim();
          showToast(msg, 'success');
        }, TOTAL_MS);
      });
    });
  }

  /* ============================================================
     STUDENT MANAGEMENT
  ============================================================ */
  function addStudent(name, gender) {
    const student = { id: generateId(), name: name.trim(), gender, status: 'present' };
    state.students.push(student);
    saveState();
    return student;
  }

  function deleteStudent(id) {
    state.students = state.students.filter(s => s.id !== id);
    state.seats.forEach(seat => { if (seat.studentId === id) seat.studentId = null; });
    saveState();
  }

  function updateStudent(id, fields) {
    const s = getStudentById(id);
    if (!s) return;
    Object.assign(s, fields);
    if (fields.status === 'absent') {
      state.seats.forEach(seat => { if (seat.studentId === id) seat.studentId = null; });
    }
    saveState();
  }

  function renderStudentList() {
    const ul = document.getElementById('student-list-ul');
    ul.innerHTML = '';

    if (state.students.length === 0) {
      ul.innerHTML = `<li style="text-align:center;padding:20px;color:var(--text-muted);font-style:italic;">${t('history_empty')}</li>`;
      updateStudentTotalBadge();
      return;
    }

    state.students.forEach(student => {
      const li = document.createElement('li');
      li.className = 'student-item' + (student.status === 'absent' ? ' absent' : '');
      const isPresent = student.status === 'present';

      li.innerHTML = `
        <div class="student-item-avatar">${getAvatar(student.gender, 32)}</div>
        <div class="student-item-info">
          <p class="student-item-name">${student.name}</p>
          <p class="student-item-status ${isPresent ? 'present' : 'absent-text'}">
            ${isPresent ? t('status_present') : t('status_absent')}
          </p>
        </div>
        <div class="student-item-actions">
          <button class="student-action-btn ${isPresent ? 'danger' : 'success'}" data-action="toggle-status" data-id="${student.id}" title="${isPresent ? t('btn_mark_absent_one') : t('btn_mark_present_one')}">
            ${isPresent
          ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
          : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`
        }
          </button>
          <button class="student-action-btn" data-action="edit" data-id="${student.id}" title="Edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="student-action-btn danger" data-action="delete" data-id="${student.id}" title="Delete">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14H6L5 6"/>
              <path d="M10 11v6M14 11v6"/>
            </svg>
          </button>
        </div>
      `;
      ul.appendChild(li);
    });

    ul.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const { action, id } = btn.dataset;
        if (action === 'delete') {
          deleteStudent(id);
          renderStudentList(); renderGrid(); renderPickerPool();
          showToast(t('toast_student_deleted'), 'info');
        } else if (action === 'edit') {
          openEditModal(id);
        } else if (action === 'toggle-status') {
          const s = getStudentById(id);
          if (!s) return;
          updateStudent(id, { status: s.status === 'present' ? 'absent' : 'present' });
          renderStudentList(); renderGrid(); renderPickerPool();

          const _attModal = document.getElementById('modal-attendance');
          if (_attModal && _attModal.classList.contains('open')) {
            const _attDate = document.getElementById('input-att-date').value;
            if (_attDate === todayStr()) {
              const _updated = getStudentById(id);
              if (_updated) {
                attTemp[id] = _updated.status === 'present' ? 'H' : 'A';
                renderAttStudentList();
              }
            }
          }
        }
      });
    });

    updateStudentTotalBadge();
  }

  function updateStudentTotalBadge() {
    const badge = document.getElementById('student-total-badge');
    badge.textContent = `${state.students.length} ${t('word_students')}`;
  }

  function openEditModal(id) {
    const student = getStudentById(id);
    if (!student) return;
    document.getElementById('edit-student-id').value = id;
    document.getElementById('edit-student-name').value = student.name;
    document.getElementById('edit-student-gender').value = student.gender;
    document.getElementById('edit-student-status').value = student.status;
    openModal('modal-edit-student');
  }

  /* ============================================================
     PICKER
  ============================================================ */
  function renderPickerPool() {
    const present = getPresentStudents();
    // Gunakan ID siswa sebagai kunci dedup (backward-compat: fallback ke name
    // untuk entry lama di pickerHistory yang belum punya field id).
    const pickedIds   = new Set(state.pickerHistory.map(h => h.id).filter(Boolean));
    const pickedNames = new Set(state.pickerHistory.filter(h => !h.id).map(h => h.name));
    const eligible = state.pickerAllowRepeat
      ? present
      : present.filter(s => !pickedIds.has(s.id) && !pickedNames.has(s.name));
    document.getElementById('picker-pool-count').textContent =
      `${eligible.length} ${t('picker_eligible')}`;
    return eligible;
  }

  function renderPickerHistory() {
    const list = document.getElementById('picker-history-list');
    const badge = document.getElementById('history-count-badge');
    badge.textContent = `${state.pickerHistory.length} ${t('picker_picks')}`;

    if (state.pickerHistory.length === 0) {
      list.innerHTML = `<li class="history-empty">${t('history_empty')}</li>`;
      return;
    }

    list.innerHTML = '';
    [...state.pickerHistory].reverse().forEach((entry, i) => {
      const li = document.createElement('li');
      li.className = 'history-item';
      const num = state.pickerHistory.length - i;
      li.innerHTML = `
        <span class="history-item-num">#${num}</span>
        <span style="flex-shrink:0">${getAvatar(entry.gender || 'male', 24)}</span>
        <span class="history-item-name">${entry.name}</span>
        <span class="history-item-time">${entry.time}</span>
      `;
      list.appendChild(li);
    });
  }

  function showFocusMode(studentId, seatIndex) {
    const student = getStudentById(studentId);
    if (!student) return;

    const { rows, cols } = state;
    const row = Math.floor(seatIndex / cols) + 1;
    const col = (seatIndex % cols) + 1;

    document.getElementById('focus-avatar').innerHTML = getAvatar(student.gender, 100);
    document.getElementById('focus-name').textContent = student.name;
    const _iid = state.lang === 'id', _ija = state.lang === 'ja';
    document.getElementById('focus-seat-num').textContent =
      (_iid ? 'Bangku ' : _ija ? '席 ' : 'Seat ') + (seatIndex + 1);
    document.getElementById('focus-row-num').textContent =
      (_iid ? 'Baris ' : _ija ? '列 ' : 'Row ') + row + (_iid ? ', Kolom ' : _ija ? '、列 ' : ', Col ') + col;

    document.querySelectorAll('.seat-card').forEach(c => c.classList.remove('seat-focused'));
    document.querySelectorAll('.seat-card').forEach(c => {
      if (parseInt(c.dataset.seatIndex) === seatIndex) c.classList.add('seat-focused');
    });

    document.getElementById('focus-overlay').classList.add('open');
    pushBackState('focus-overlay');
  }

  function closeFocusMode() {
    document.getElementById('focus-overlay').classList.remove('open');
    document.querySelectorAll('.seat-card.seat-focused').forEach(c => c.classList.remove('seat-focused'));
  }

  function undoPick() {
    if (state.pickerHistory.length === 0) {
      showToast(t('toast_undo_empty'), 'info');
      return;
    }
    const last = state.pickerHistory.pop();
    document.getElementById('picker-name-display').classList.add('hidden');
    document.getElementById('picker-placeholder').classList.remove('hidden');
    document.getElementById('picker-avatar').style.display = 'none';
    document.getElementById('picker-display').classList.remove('picking', 'picked');
    document.querySelectorAll('.seat-card.seat-highlighted').forEach(c => c.classList.remove('seat-highlighted'));
    saveState(); renderPickerHistory(); renderPickerPool();
    showToast(t('word_undo') + ': ' + last.name, 'info');
  }

  function pickName() {
    if (isPicking) return;

    const eligible = renderPickerPool();
    if (eligible.length === 0) {
      const present = getPresentStudents();
      if (present.length === 0) showToast(t('toast_no_eligible'), 'warning');
      else showToast(t('toast_all_picked'), 'info');
      return;
    }

    isPicking = true;
    const display = document.getElementById('picker-display');
    const nameEl = document.getElementById('picker-name-display');
    const placeholder = document.getElementById('picker-placeholder');
    const avatarDiv = document.getElementById('picker-avatar');
    const pickBtn = document.getElementById('btn-pick');

    placeholder.classList.add('hidden');
    nameEl.classList.remove('hidden');
    nameEl.classList.add('shuffle-anim');
    display.classList.remove('picked');
    display.classList.add('picking');
    pickBtn.disabled = true;

    const chosen = eligible[cryptoRandInt(eligible.length)];
    let elapsed = 0;
    const duration = 1800;
    const fastInterval = 60;
    const slowInterval = 180;

    function tick() {
      const randomStudent = eligible[cryptoRandInt(eligible.length)];
      nameEl.textContent = randomStudent.name;
      avatarDiv.style.display = 'block';
      avatarDiv.innerHTML = getAvatar(randomStudent.gender, 56);
      elapsed += elapsed < duration * 0.6 ? fastInterval : slowInterval;

      if (elapsed < duration) {
        pickerAnimFrame = setTimeout(tick, elapsed < duration * 0.6 ? fastInterval : slowInterval);
      } else {
        nameEl.textContent = chosen.name;
        nameEl.classList.remove('shuffle-anim');
        avatarDiv.innerHTML = getAvatar(chosen.gender, 64);
        display.classList.remove('picking');
        display.classList.add('picked');
        isPicking = false;
        pickBtn.disabled = false;
        try { if (navigator.vibrate) navigator.vibrate([30, 20, 50]); } catch (e) { }

        highlightStudentSeat(chosen.id);

        const chosenSeatIdx = state.seats.findIndex(s => s.studentId === chosen.id);
        if (chosenSeatIdx >= 0) {
          setTimeout(() => showFocusMode(chosen.id, chosenSeatIdx), 400);
        }

        const now = new Date();
        const timeStr = now.toLocaleTimeString(
          state.lang === 'id' ? 'id-ID' : state.lang === 'ja' ? 'ja-JP' : 'en-US',
          { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Jakarta' }
        );
        state.pickerHistory.push({ id: chosen.id, name: chosen.name, gender: chosen.gender, time: timeStr });
        saveState();
        renderPickerHistory();
        renderPickerPool();
      }
    }

    tick();
  }

  function highlightStudentSeat(studentId) {
    document.querySelectorAll('.seat-card.seat-highlighted').forEach(c => c.classList.remove('seat-highlighted'));
    document.querySelectorAll('.seat-card').forEach(card => {
      const idx = parseInt(card.dataset.seatIndex);
      if (state.seats[idx] && state.seats[idx].studentId === studentId) {
        card.classList.add('seat-highlighted');
      }
    });
  }

  /* ============================================================
     GRID SIZE
  ============================================================ */
  function applyGridSize() {
    const rows = Math.max(1, Math.min(10, parseInt(document.getElementById('input-rows').value) || 4));
    const cols = Math.max(1, Math.min(12, parseInt(document.getElementById('input-cols').value) || 5));
    document.getElementById('input-rows').value = rows;
    document.getElementById('input-cols').value = cols;
    state.rows = rows;
    state.cols = cols;
    state.seats = initSeats(rows, cols);
    saveState(); renderGrid();
  }

  /* ============================================================
     BACKGROUND IMAGE
  ============================================================ */
  async function saveBgToFirestore(base64) {
    if (!currentUser) return;
    const CHUNK = 800000;
    const chunks = [];
    for (let i = 0; i < base64.length; i += CHUNK) {
      chunks.push(base64.slice(i, i + CHUNK));
    }
    const ref = db.collection('users').doc(currentUser.uid).collection('bg').doc('image');
    const batch = db.batch();
    batch.set(ref, { total: chunks.length, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    chunks.forEach((chunk, i) => {
      batch.set(ref.collection('chunks').doc(String(i)), { data: chunk });
    });
    await batch.commit();
  }

  async function loadBgFromFirestore() {
    if (!currentUser) return null;
    try {
      const ref = db.collection('users').doc(currentUser.uid).collection('bg').doc('image');
      const meta = await ref.get();
      if (!meta.exists) return null;
      const total = meta.data().total;
      if (!total || total < 1) return null;
      const chunkDocs = await Promise.all(
        Array.from({ length: total }, (_, i) => ref.collection('chunks').doc(String(i)).get())
      );
      const parts = chunkDocs.map(d => {
        if (!d.exists || !d.data().data) throw new Error('Chunk bg rusak atau hilang');
        return d.data().data;
      });
      return parts.join('');
    } catch (e) {
      console.warn('loadBgFromFirestore failed:', e);
      return null;
    }
  }

  async function deleteBgFromFirestore() {
    if (!currentUser) return;
    try {
      const ref = db.collection('users').doc(currentUser.uid).collection('bg').doc('image');
      const meta = await ref.get();
      if (!meta.exists) return;
      const total = meta.data().total;
      const batch = db.batch();
      Array.from({ length: total }, (_, i) => {
        batch.delete(ref.collection('chunks').doc(String(i)));
      });
      batch.delete(ref);
      await batch.commit();
    } catch (e) { }
  }

  async function compressAndSetBg(file) {
    showToast('Memproses gambar...', 'info');

    let processedFile = file;
    const isHeic = file.type === 'image/heic' || file.type === 'image/heif'
      || /\.(heic|heif)$/i.test(file.name);

    if (isHeic) {
      showToast('Mengkonversi HEIC → JPEG...', 'info');
      try {
        const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.8 });
        processedFile = Array.isArray(converted) ? converted[0] : converted;
      } catch (e) {
        throw new Error('Gagal konversi HEIC: ' + (e.message || e));
      }
    }

    const objectUrl = URL.createObjectURL(processedFile);
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      const timeout = setTimeout(() => { URL.revokeObjectURL(objectUrl); reject(new Error('Timeout load gambar')); }, 20000);
      i.onload = () => { clearTimeout(timeout); resolve(i); };
      i.onerror = () => { clearTimeout(timeout); URL.revokeObjectURL(objectUrl); reject(new Error('Format gambar tidak didukung')); };
      i.src = objectUrl;
    });

    const MAX = 720;
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;
    if (!w || !h) { URL.revokeObjectURL(objectUrl); throw new Error('Ukuran gambar tidak valid'); }
    if (w > MAX) { h = Math.round(h * MAX / w); w = MAX; }
    if (h > MAX) { w = Math.round(w * MAX / h); h = MAX; }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) { URL.revokeObjectURL(objectUrl); throw new Error('Canvas tidak tersedia'); }
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(objectUrl);

    let base64 = canvas.toDataURL('image/jpeg', 0.6);
    if (!base64 || base64 === 'data:,' || base64.length < 200) {
      base64 = canvas.toDataURL('image/png');
    }
    if (!base64 || base64.length < 200) {
      throw new Error('Gagal export canvas');
    }

    state.bgImage = base64;
    applyBackground();
    try { localStorage.setItem(bgKey(), base64); } catch (e) { }
    showToast(t('toast_bg_set'), 'success');

    if (currentUser) {
      showToast(t('toast_bg_uploading'), 'info');
      try {
        await deleteBgFromFirestore();
        await saveBgToFirestore(base64);
        showToast(t('toast_bg_set'), 'success');
      } catch (err) {
        console.warn('Firestore bg upload failed:', err);
        showToast(t('toast_bg_local'), 'warning');
      }
    }
  }

  async function handleBgUpload(file) {
    try {
      await compressAndSetBg(file);
    } catch (err) {
      console.error('BG upload error:', err);
      showToast('Gagal: ' + (err.message || String(err)), 'error');
    }
  }

  function applyBackground() {
    if (state.bgImage) {
      document.body.classList.add('has-bg-image');
      document.body.style.setProperty('--custom-bg-image', `url("${state.bgImage}")`);
    } else {
      document.body.classList.remove('has-bg-image');
      document.body.style.removeProperty('--custom-bg-image');
    }
  }

  /* ============================================================
     EXPORT / IMPORT
  ============================================================ */
  function exportData() {
    const data = { ...state, bgImage: null };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kelasku_backup_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('toast_exported'), 'success');
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed.students) throw new Error('Invalid');
        state = { ...state, ...parsed };
        applyTheme();
        applyLang();
        applyPOV();
        applyBackground();
        syncGridInputs();
        renderAll();
        saveState();
        showToast(t('toast_imported'), 'success');
      } catch {
        showToast(t('toast_import_error'), 'error');
      }
    };
    reader.readAsText(file);
  }

  /* ============================================================
     THEME / LANG / POV
  ============================================================ */
  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    const moon = document.getElementById('icon-moon');
    const sun = document.getElementById('icon-sun');
    if (state.theme === 'dark') {
      moon.classList.add('hidden'); sun.classList.remove('hidden');
    } else {
      moon.classList.remove('hidden'); sun.classList.add('hidden');
    }
  }

  function applyLang() {
    document.documentElement.dataset.lang = state.lang;
    document.querySelectorAll('#lang-dropdown .lang-option').forEach(btn => {
      const isActive = btn.dataset.lang === state.lang;
      btn.classList.toggle('active', isActive);
      const check = btn.querySelector('.lang-check');
      if (check) check.style.visibility = isActive ? 'visible' : 'hidden';
    });
    document.documentElement.lang = state.lang === 'ja' ? 'ja' : state.lang === 'id' ? 'id' : 'en';
    applyI18n();
    renderStudentList();
    renderPickerHistory();
    renderPickerPool();
    const _sp = document.getElementById('stats-panel');
    if (_sp && _sp.classList.contains('show')) { _sp.classList.remove('show'); showStats(); }
  }

  function applyPOV() {
    document.documentElement.dataset.pov = state.pov;
    document.getElementById('pov-label').textContent =
      state.pov === 'teacher' ? t('pov_teacher_label') : t('pov_student_label');
    document.querySelectorAll('[data-pov]').forEach(btn => {
      if (btn.tagName === 'BUTTON') {
        btn.classList.toggle('active', btn.dataset.pov === state.pov);
      }
    });
    renderGrid();
  }

  function syncGridInputs() {
    document.getElementById('input-rows').value = state.rows;
    document.getElementById('input-cols').value = state.cols;
  }

  /* ============================================================
     VIEW SWITCHING
  ============================================================ */
  function switchView(viewName) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById('view-' + viewName);
    if (target) target.classList.add('active');

    document.querySelectorAll('#view-tabs button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    document.querySelectorAll('#bottom-nav .bottom-nav-btn[data-view]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    if (viewName === 'picker') {
      renderPickerPool();
      renderPickerHistory();
    }
  }

  /* ============================================================
     RENDER ALL
  ============================================================ */
  function renderAll() {
    renderGrid();
    renderStudentList();
    renderPickerPool();
    renderPickerHistory();
    applyI18n();
  }

  /* ============================================================
     RESET DEFAULTS
  ============================================================ */
  function resetToDefaults() {
    state.students = DEFAULT_STUDENTS.map(s => ({
      id: generateId(), name: s.name, gender: s.gender, status: 'present',
    }));
    state.seats = initSeats(state.rows, state.cols);
    state.students.forEach((student, i) => {
      if (state.seats[i]) state.seats[i].studentId = student.id;
    });
    saveState(); renderAll();
    showToast(t('toast_reset'), 'success');
  }

  /* ============================================================
     STUDENT TABS (inside modal)
  ============================================================ */
  function initStudentTabs() {
    document.querySelectorAll('.student-manager-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.studentTab;
        document.querySelectorAll('.student-manager-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.student-tab-content').forEach(c => c.classList.remove('active'));
        tab.classList.add('active');
        const content = document.getElementById('stab-' + target);
        if (content) content.classList.add('active');
        if (target === 'bulk') {
          const ta = document.getElementById('textarea-bulk');
          ta.value = state.students.map(s => s.name).join('\n');
          ta.setSelectionRange(ta.value.length, ta.value.length);
          ta.focus();
        }
      });
    });
  }

  /* ============================================================
     ABSENSI SYSTEM
  ============================================================ */
  function classDoc(classId) {
    return db.collection('users').doc(currentUser.uid).collection('classes').doc(classId);
  }

  function attDoc(date) {
    return classDoc(currentClassId).collection('attendance').doc(date);
  }

  function nilaiDoc(date) {
    return classDoc(currentClassId).collection('nilai').doc(date);
  }

  async function openAttendanceModal() {
    if (!currentClassId) { showToast('Pilih kelas dulu!', 'warning'); return; }
    document.getElementById('input-att-date').value = todayStr();
    await loadAttForDate(todayStr());
    openModal('modal-attendance');
  }

  async function loadAttForDate(date) {
    attTemp = {};
    nilaiTemp = {};
    state.students.forEach(s => { attTemp[s.id] = 'H'; });
    state.students.forEach(s => { if (s.status === 'absent') attTemp[s.id] = 'A'; });

    if (currentUser && currentClassId) {
      try {
        const attSnap = await attDoc(date).get();
        if (attSnap.exists) {
          const data = attSnap.data();
          Object.keys(data).forEach(id => { if (id !== '_date') attTemp[id] = data[id]; });

          // Jika tanggal yang dimuat adalah HARI INI, sinkronkan status siswa
          // agar grid & daftar siswa langsung konsisten dengan absensi tersimpan.
          if (date === todayStr()) {
            state.students.forEach(s => {
              const attStatus = attTemp[s.id] || 'H';
              if (attStatus === 'H') {
                s.status = 'present';
              } else {
                if (s.status !== 'absent') {
                  s.status = 'absent';
                  state.seats.forEach(seat => {
                    if (seat.studentId === s.id) seat.studentId = null;
                  });
                }
              }
            });
            saveState();
            renderGrid();
            renderStudentList();
            renderPickerPool();
          }
        }
        const nilaiSnap = await nilaiDoc(date).get();
        if (nilaiSnap.exists) {
          const data = nilaiSnap.data();
          Object.keys(data).forEach(id => {
            if (id !== '_date' && id !== '_type' && id !== '_week') nilaiTemp[id] = data[id];
          });
        }
      } catch (e) {
        console.warn('loadAttForDate gagal:', e.message);
        const _now = Date.now();
        if (_now - _lastAttErrToast > 3000) {
          _lastAttErrToast = _now;
          showToast('Data absensi gagal dimuat. Coba lagi.', 'warning');
        }
      }
    }
    renderAttStudentList();
  }

  function renderAttStudentList() {
    const date = document.getElementById('input-att-date').value;
    const dayType = getDayType(date);
    const list = document.getElementById('att-student-list');
    list.innerHTML = '';

    let nilaiHeader = '';
    if (dayType === 'monday') {
      nilaiHeader = `<div class="nilai-section-title" style="margin-top:0;margin-bottom:8px;">
        ${t('lbl_quiz_weekly')} <span class="quiz-type-badge badge-weekly">Senin</span>
      </div>`;
    } else if (dayType === 'weekday') {
      nilaiHeader = `<div class="nilai-section-title" style="margin-top:0;margin-bottom:8px;">
        ${t('lbl_quiz_daily')} <span class="quiz-type-badge badge-daily">Quiz</span>
      </div>`;
    }

    if (nilaiHeader) {
      const headerEl = document.createElement('div');
      headerEl.innerHTML = nilaiHeader;
      list.appendChild(headerEl);
    }

    state.students.forEach(s => {
      const current = attTemp[s.id] || 'H';
      const currentNilai = nilaiTemp[s.id] !== undefined ? nilaiTemp[s.id] : '';
      const isPresent = current === 'H';

      const row = document.createElement('div');
      row.className = 'attendance-student-row';
      row.innerHTML = `
        <div style="flex-shrink:0">${getAvatar(s.gender, 28)}</div>
        <span class="attendance-student-name">${s.name}</span>
        <div style="display:flex;align-items:center;gap:8px;">
          ${dayType ? `<input
            type="number" min="0" max="100"
            class="nilai-input ${currentNilai !== '' ? 'nilai-filled' : 'nilai-empty'}"
            placeholder="–"
            value="${currentNilai}"
            data-sid="${s.id}"
            ${!isPresent ? 'disabled style="opacity:0.4;"' : ''}
            title="${t('lbl_nilai_label')}"
          />` : ''}
          <div class="attendance-status-btns">
            ${[['H', t('att_hadir')], ['S', t('att_sakit')], ['I', t('att_izin')], ['A', t('att_alpa')]].map(([st, lbl]) => `
              <button class="att-btn ${st} ${current === st ? 'active' : ''}"
                data-sid="${s.id}" data-status="${st}">
                ${lbl}
              </button>
            `).join('')}
          </div>
        </div>
      `;
      list.appendChild(row);
    });

    list.querySelectorAll('.att-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.sid;
        const status = btn.dataset.status;
        attTemp[sid] = status;
        btn.closest('.attendance-status-btns').querySelectorAll('.att-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.status === status);
        });
        const nilaiInput = btn.closest('.attendance-student-row').querySelector('.nilai-input');
        if (nilaiInput) {
          nilaiInput.disabled = status !== 'H';
          nilaiInput.style.opacity = status !== 'H' ? '0.4' : '1';
        }
      });
    });

    list.querySelectorAll('.nilai-input').forEach(input => {
      input.addEventListener('input', () => {
        const sid = input.dataset.sid;
        const val = input.value.trim();
        if (val === '') {
          delete nilaiTemp[sid];
          input.classList.remove('nilai-filled');
          input.classList.add('nilai-empty');
        } else {
          const num = Math.min(100, Math.max(0, parseInt(val) || 0));
          nilaiTemp[sid] = num;
          input.classList.add('nilai-filled');
          input.classList.remove('nilai-empty');
        }
      });
      input.addEventListener('blur', () => {
        if (input.value !== '') {
          input.value = Math.min(100, Math.max(0, parseInt(input.value) || 0));
        }
      });
      input.addEventListener('keydown', e => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const allInputs = [...document.querySelectorAll('.nilai-input:not([disabled])')];
        const idx = allInputs.indexOf(input);
        if (idx >= 0 && idx < allInputs.length - 1) {
          allInputs[idx + 1].focus();
          allInputs[idx + 1].select();
        } else if (idx === allInputs.length - 1) {
          document.getElementById('btn-save-attendance').focus();
        }
      });
    });
  }

  async function saveAttendance() {
    const date = document.getElementById('input-att-date').value;
    if (!date) { showToast(t('toast_att_no_date'), 'warning'); return; }
    if (!currentUser || !currentClassId) return;

    document.querySelectorAll('.nilai-input').forEach(input => {
      const sid = input.dataset.sid;
      const val = input.value.trim();
      if (val !== '' && !input.disabled) {
        nilaiTemp[sid] = Math.min(100, Math.max(0, parseInt(val) || 0));
      }
    });

    const dayType = getDayType(date);
    const weekNum = getWeekNumber(date);

    let attOk = false, nilaiOk = false;
    try {
      await attDoc(date).set({ ...attTemp, _date: date });
      attOk = true;
    } catch (e) {
      showToast('Gagal simpan absensi: ' + e.message, 'error');
    }

    if (dayType && attOk) {
      try {
        await nilaiDoc(date).set({
          ...nilaiTemp,
          _date: date,
          _type: dayType,
          _week: weekNum,
        });
        nilaiOk = true;
      } catch (e) {
        showToast('Absensi tersimpan, tapi nilai gagal: ' + e.message, 'warning');
      }
    }

    if (attOk) {
      // ── Sinkronisasi status siswa ←→ data absensi ──────────────────
      // Siswa dengan status H  → present  (muncul di bangku)
      // Siswa dengan status S/I/A → absent (dikeluarkan dari bangku)
      // Logika ini membuat menu Siswa selalu konsisten dengan absensi yang baru disimpan.
      state.students.forEach(s => {
        const attStatus = attTemp[s.id] || 'H';
        if (attStatus === 'H') {
          s.status = 'present';
        } else {
          if (s.status !== 'absent') {
            s.status = 'absent';
            // Kosongkan bangku yang ditempati siswa ini
            state.seats.forEach(seat => {
              if (seat.studentId === s.id) seat.studentId = null;
            });
          }
        }
      });
      saveState();
      renderGrid();
      renderStudentList();
      renderPickerPool();
      // ── ────────────────────────────────────────────────────────────

      const msg = dayType
        ? (nilaiOk ? t('toast_att_saved') + ' & ' + t('toast_nilai_saved') : t('toast_att_saved'))
        : t('toast_att_saved');
      showToast(msg, 'success');
      closeModal('modal-attendance');
    }
  }

  /* ============================================================
     REKAP ABSENSI
  ============================================================ */
  async function openRekapModal() {
    if (!currentClassId) { showToast('Pilih kelas dulu!', 'warning'); return; }
    const _now = new Date();
    const _nowWIB = new Date(_now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
    const firstDay = new Date(_nowWIB.getFullYear(), _nowWIB.getMonth(), 1).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    const lastDay = new Date(_nowWIB.getFullYear(), _nowWIB.getMonth() + 1, 0).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    document.getElementById('rekap-from').value = firstDay;
    document.getElementById('rekap-to').value = lastDay;
    openModal('modal-rekap');
    await renderRekap(firstDay, lastDay);
  }

  async function renderRekap(from, to) {
    const tbody = document.getElementById('rekap-tbody');
    const thead = document.getElementById('rekap-thead');
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:20px;color:var(--text-muted)">Memuat...</td></tr>`;

    let snap;
    try {
      snap = await classDoc(currentClassId).collection('attendance')
        .where('_date', '>=', from).where('_date', '<=', to).orderBy('_date', 'asc').get();
    } catch (e) {
      try {
        snap = await classDoc(currentClassId).collection('attendance').get();
      } catch (e2) {
        tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:20px;color:var(--text-muted)">${t('rekap_no_data')}</td></tr>`;
        return;
      }
    }

    const docs = snap.docs
      .filter(d => d.id >= from && d.id <= to && d.id !== '_meta')
      .sort((a, b) => a.id.localeCompare(b.id));

    if (docs.length === 0) {
      thead.innerHTML = '';
      tbody.innerHTML = `<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-muted);font-style:italic">${t('rekap_no_data')}</td></tr>`;
      return;
    }

    const dates = docs.map(d => d.id);
    const attByDate = {};
    docs.forEach(d => { attByDate[d.id] = d.data(); });

    thead.innerHTML = `<tr>
      <th class="th-name">${t('col_name')}</th>
      ${dates.map(d => {
      const dd = new Date(d + 'T00:00:00');
      const day = dd.toLocaleDateString(state.lang === 'id' ? 'id-ID' : state.lang === 'ja' ? 'ja-JP' : 'en-US', { day: 'numeric', month: 'short' });
      const dow = dd.toLocaleDateString(state.lang === 'id' ? 'id-ID' : state.lang === 'ja' ? 'ja-JP' : 'en-US', { weekday: 'short' });
      return `<th><div>${day}</div><div style="font-weight:400;opacity:0.7">${dow}</div></th>`;
    }).join('')}
      <th style="background:var(--bg-primary)">${t('col_total_H')}</th>
      <th style="background:var(--bg-primary)">${t('col_total_S')}</th>
      <th style="background:var(--bg-primary)">${t('col_total_I')}</th>
      <th style="background:var(--bg-primary)">${t('col_total_A')}</th>
    </tr>`;

    const summaryH = Array(dates.length).fill(0);
    const summaryS = Array(dates.length).fill(0);
    const summaryI = Array(dates.length).fill(0);
    const summaryA = Array(dates.length).fill(0);

    let rows = '';
    state.students.forEach(s => {
      let totH = 0, totS = 0, totI = 0, totA = 0;
      const cells = dates.map((d, di) => {
        const st = (attByDate[d] && attByDate[d][s.id]) || '–';
        if (st === 'H') { totH++; summaryH[di]++; }
        else if (st === 'S') { totS++; summaryS[di]++; }
        else if (st === 'I') { totI++; summaryI[di]++; }
        else if (st === 'A') { totA++; summaryA[di]++; }
        const cls = st === '–' ? '' : `rb-${st}`;
        return `<td><span class="rekap-badge ${cls}">${st}</span></td>`;
      }).join('');
      rows += `<tr>
        <td class="td-name">${s.name}</td>
        ${cells}
        <td><span class="rekap-badge rb-H">${totH}</span></td>
        <td><span class="rekap-badge rb-S">${totS}</span></td>
        <td><span class="rekap-badge rb-I">${totI}</span></td>
        <td><span class="rekap-badge rb-A">${totA}</span></td>
      </tr>`;
    });

    const sumCells = dates.map((d, di) => {
      return `<td style="font-size:0.7rem;line-height:1.4"><span class="rekap-badge rb-H">${summaryH[di]}</span></td>`;
    }).join('');
    rows += `<tr class="rekap-summary-row">
      <td class="td-name">${t('row_summary')}</td>
      ${sumCells}
      <td><span class="rekap-badge rb-H">${summaryH.reduce((a, b) => a + b, 0)}</span></td>
      <td><span class="rekap-badge rb-S">${summaryS.reduce((a, b) => a + b, 0)}</span></td>
      <td><span class="rekap-badge rb-I">${summaryI.reduce((a, b) => a + b, 0)}</span></td>
      <td><span class="rekap-badge rb-A">${summaryA.reduce((a, b) => a + b, 0)}</span></td>
    </tr>`;

    tbody.innerHTML = rows;

    const classSnap = await db.collection('users').doc(currentUser.uid)
      .collection('classes').doc(currentClassId).get();
    const className = classSnap.exists ? classSnap.data().name : '';
    document.getElementById('rekap-class-name').textContent = className;
    document.getElementById('rekap-date-range').textContent =
      formatDateDisplay(from) + ' – ' + formatDateDisplay(to);
    document.getElementById('rekap-class-info').style.display = 'block';
  }

  async function deleteAttDate() {
    const from = document.getElementById('rekap-from').value;
    const to = document.getElementById('rekap-to').value;
    if (!from || !to) { showToast(t('toast_att_no_date'), 'warning'); return; }
    if (!confirm('Hapus data absensi dari ' + from + ' s/d ' + to + '?')) return;
    try {
      const snap = await classDoc(currentClassId).collection('attendance')
        .where('_date', '>=', from).where('_date', '<=', to).get();
      const batch = db.batch();
      snap.docs.forEach(d => batch.delete(d.ref));
      await batch.commit();
      showToast(t('toast_att_deleted'), 'success');
      await renderRekap(from, to);
    } catch (e) { showToast('Gagal hapus: ' + e.message, 'error'); }
  }

  /* ============================================================
     REKAP NILAI
  ============================================================ */
  async function openRekapNilai() {
    const _now = new Date();
    const _nowWIB = new Date(_now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
    const firstDay = new Date(_nowWIB.getFullYear(), _nowWIB.getMonth(), 1).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    const lastDay = new Date(_nowWIB.getFullYear(), _nowWIB.getMonth() + 1, 0).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
    document.getElementById('nilai-from').value = firstDay;
    document.getElementById('nilai-to').value = lastDay;
    openModal('modal-rekap-nilai');
    await renderRekapNilai(firstDay, lastDay);
  }

  async function renderRekapNilai(from, to) {
    const thead = document.getElementById('nilai-thead');
    const tbody = document.getElementById('nilai-tbody');
    includeZero = document.getElementById('chk-include-zero').checked;

    tbody.innerHTML = `<tr><td colspan="20" style="text-align:center;padding:20px;color:var(--text-muted)">Memuat...</td></tr>`;
    thead.innerHTML = '';

    let docs = [];
    try {
      const snap = await classDoc(currentClassId).collection('nilai').get();
      docs = snap.docs
        .filter(d => d.id >= from && d.id <= to)
        .sort((a, b) => a.id.localeCompare(b.id));
    } catch (e) {
      tbody.innerHTML = `<tr><td colspan="20" style="text-align:center;padding:20px;color:var(--text-muted)">${t('lbl_no_nilai')}</td></tr>`;
      return;
    }

    if (docs.length === 0) {
      thead.innerHTML = '';
      tbody.innerHTML = `<tr><td colspan="20" style="text-align:center;padding:24px;color:var(--text-muted);font-style:italic">${t('lbl_no_nilai')}</td></tr>`;
      return;
    }

    const nilaiByDate = {};
    docs.forEach(d => { nilaiByDate[d.id] = d.data(); });
    const dates = docs.map(d => d.id);

    const studentScores = {};
    const weeklyScores = {};
    state.students.forEach(s => { studentScores[s.id] = {}; weeklyScores[s.id] = {}; });

    docs.forEach(d => {
      const date = d.id;
      const data = d.data();
      const week = data._week || getWeekNumber(date);
      state.students.forEach(s => {
        const score = data[s.id];
        if (score !== undefined) {
          studentScores[s.id][date] = score;
          if (!weeklyScores[s.id][week]) weeklyScores[s.id][week] = [];
          weeklyScores[s.id][week].push(score);
        }
      });
    });

    const tab = nilaiRekapTab;

    if (tab === 'per-siswa') {
      thead.innerHTML = `<tr>
        <th class="th-name">${t('col_name')}</th>
        ${dates.map(d => {
        const dd = new Date(d + 'T00:00:00');
        const day = dd.toLocaleDateString(state.lang === 'id' ? 'id-ID' : state.lang === 'ja' ? 'ja-JP' : 'en-US', { day: 'numeric', month: 'short' });
        const isMonday = dd.getDay() === 1;
        return `<th>${day}<div style="font-size:0.65rem;opacity:0.7;font-weight:400">${isMonday ? '📋' : '✏️'}</div></th>`;
      }).join('')}
        <th style="background:var(--bg-primary)">${t('lbl_avg')}</th>
      </tr>`;

      let rows = '';
      state.students.forEach(s => {
        const cells = dates.map(d => {
          const score = studentScores[s.id][d];
          if (score === undefined) return `<td style="color:var(--text-muted)">–</td>`;
          const color = scoreColor(score);
          return `<td><strong style="color:${color}">${score}</strong></td>`;
        }).join('');
        const allScores = dates.map(d => studentScores[s.id][d]).filter(v => v !== undefined);
        const avg = calcAvg(allScores, includeZero, dates.length);
        rows += `<tr>
          <td class="td-name">${s.name}</td>
          ${cells}
          <td><strong style="color:${scoreColor(avg ? parseFloat(avg) : null)}">${avg ?? '–'}</strong></td>
        </tr>`;
      });

      const dateAvgs = dates.map(d => {
        const scores = state.students.map(s => studentScores[s.id][d]).filter(v => v !== undefined);
        return calcAvg(scores, includeZero, state.students.length);
      });
      const allAvgs = dateAvgs.filter(v => v !== null).map(v => parseFloat(v));
      const grandAvg = allAvgs.length ? (allAvgs.reduce((a, b) => a + b, 0) / allAvgs.length).toFixed(1) : null;
      rows += `<tr class="rekap-summary-row">
        <td class="td-name">${t('lbl_class_avg')}</td>
        ${dateAvgs.map(avg => `<td><strong style="color:${scoreColor(avg ? parseFloat(avg) : null)}">${avg ?? '–'}</strong></td>`).join('')}
        <td><strong style="color:${scoreColor(grandAvg ? parseFloat(grandAvg) : null)}">${grandAvg ?? '–'}</strong></td>
      </tr>`;
      tbody.innerHTML = rows;

    } else if (tab === 'per-hari') {
      thead.innerHTML = `<tr>
        <th class="th-name">Tanggal</th>
        <th>Tipe</th>
        <th>${t('lbl_class_avg')}</th>
        <th>Max</th>
        <th>Min</th>
        <th>Siswa Hadir</th>
      </tr>`;
      let rows = '';
      dates.forEach(d => {
        const dd = new Date(d + 'T00:00:00');
        const dayLabel = dd.toLocaleDateString(state.lang === 'id' ? 'id-ID' : state.lang === 'ja' ? 'ja-JP' : 'en-US', { weekday: 'long', day: 'numeric', month: 'short' });
        const isMonday = dd.getDay() === 1;
        const scores = state.students.map(s => studentScores[s.id][d]).filter(v => v !== undefined);
        const avg = calcAvg(scores, includeZero, state.students.length);
        const scoresForMax = scores.length ? scores : [];
        const scoresForMin = includeZero ? scores : scores.filter(v => v > 0);
        const maxVal = scoresForMax.length ? Math.max(...scoresForMax) : '–';
        const minVal = scoresForMin.length ? Math.min(...scoresForMin) : '–';
        rows += `<tr>
          <td class="td-name">${dayLabel}</td>
          <td><span class="quiz-type-badge ${isMonday ? 'badge-weekly' : 'badge-daily'}">${isMonday ? t('lbl_quiz_weekly') : t('lbl_quiz_daily')}</span></td>
          <td><strong style="color:${scoreColor(avg ? parseFloat(avg) : null)}">${avg ?? '–'}</strong></td>
          <td style="color:#16a34a"><strong>${maxVal}</strong></td>
          <td style="color:#dc2626"><strong>${minVal}</strong></td>
          <td>${scores.length}</td>
        </tr>`;
      });
      tbody.innerHTML = rows;

    } else if (tab === 'per-minggu') {
      const weeks = [...new Set(docs.map(d => d.data()._week || getWeekNumber(d.id)))].sort();
      const datesPerWeek = {};
      weeks.forEach(w => {
        datesPerWeek[w] = docs.filter(d => (d.data()._week || getWeekNumber(d.id)) === w).length;
      });
      const totalAllDates = docs.length;

      thead.innerHTML = `<tr>
        <th class="th-name">${t('col_name')}</th>
        ${weeks.map(w => `<th>Minggu ${w}<div style="font-size:0.65rem;opacity:0.6;font-weight:400">${datesPerWeek[w]} hari</div></th>`).join('')}
        <th>${t('lbl_avg')}</th>
      </tr>`;
      let rows = '';
      state.students.forEach(s => {
        const cells = weeks.map(w => {
          const wScores = weeklyScores[s.id][w] || [];
          const totalDaysInWeek = datesPerWeek[w];
          const missingDays = totalDaysInWeek - wScores.length;
          const scoresWithZero = includeZero
            ? [...wScores, ...Array(Math.max(0, missingDays)).fill(0)]
            : wScores;
          const avg = calcAvg(scoresWithZero, false, scoresWithZero.length);
          return `<td><strong style="color:${scoreColor(avg ? parseFloat(avg) : null)}">${avg ?? '–'}</strong></td>`;
        }).join('');
        const allW = Object.values(weeklyScores[s.id]).flat();
        const missingOverall = totalAllDates - allW.length;
        const allWWithZero = includeZero
          ? [...allW, ...Array(Math.max(0, missingOverall)).fill(0)]
          : allW;
        const overall = calcAvg(allWWithZero, false, allWWithZero.length);
        rows += `<tr>
          <td class="td-name">${s.name}</td>
          ${cells}
          <td><strong style="color:${scoreColor(overall ? parseFloat(overall) : null)}">${overall ?? '–'}</strong></td>
        </tr>`;
      });
      tbody.innerHTML = rows;

    } else if (tab === 'ringkasan') {
      thead.innerHTML = `<tr>
        <th class="th-name">${t('col_name')}</th>
        <th>Quiz Masuk</th>
        <th>${t('lbl_avg')}</th>
        <th>${t('lbl_quiz_daily')} Avg</th>
        <th>${t('lbl_quiz_weekly')} Avg</th>
        <th>Rank</th>
      </tr>`;

      const studentData = state.students.map(s => {
        const allScores = Object.values(studentScores[s.id]);
        const dailyScores = dates
          .filter(d => nilaiByDate[d]?._type === 'weekday' && studentScores[s.id][d] !== undefined)
          .map(d => studentScores[s.id][d]);
        const weeklyScoresArr = dates
          .filter(d => nilaiByDate[d]?._type === 'monday' && studentScores[s.id][d] !== undefined)
          .map(d => studentScores[s.id][d]);
        return {
          s,
          count: allScores.length,
          avg: calcAvg(allScores, includeZero, dates.length),
          dailyAvg: calcAvg(dailyScores, includeZero, dates.filter(d => nilaiByDate[d]?._type === 'weekday').length),
          weeklyAvg: calcAvg(weeklyScoresArr, includeZero, dates.filter(d => nilaiByDate[d]?._type === 'monday').length),
        };
      });

      const sorted = [...studentData].sort((a, b) => (parseFloat(b.avg) || 0) - (parseFloat(a.avg) || 0));
      const rankMap = {};
      sorted.forEach((d, i) => { rankMap[d.s.id] = i + 1; });

      let rows = '';
      studentData.forEach(({ s, count, avg, dailyAvg, weeklyAvg }) => {
        const rank = rankMap[s.id];
        const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;
        rows += `<tr>
          <td class="td-name">${s.name}</td>
          <td>${count}</td>
          <td><strong style="color:${scoreColor(avg ? parseFloat(avg) : null)}">${avg ?? '–'}</strong></td>
          <td>${dailyAvg ?? '–'}</td>
          <td>${weeklyAvg ?? '–'}</td>
          <td>${medal}</td>
        </tr>`;
      });

      const allClassScores = state.students.flatMap(s => Object.values(studentScores[s.id]));
      const classAvg = calcAvg(allClassScores, includeZero, state.students.length * dates.length);
      rows += `<tr class="rekap-summary-row">
        <td class="td-name">${t('lbl_class_avg')}</td>
        <td>–</td>
        <td><strong style="color:${scoreColor(classAvg ? parseFloat(classAvg) : null)}">${classAvg ?? '–'}</strong></td>
        <td>–</td><td>–</td><td>–</td>
      </tr>`;
      tbody.innerHTML = rows;
    }
  }

  /* ============================================================
     ATTENDANCE IMPORT / EXPORT
  ============================================================ */
  async function fetchAllAttendance() {
    const snap = await classDoc(currentClassId).collection('attendance').get();
    return snap.docs.filter(d => d.id !== '_meta');
  }

  async function getActiveClassName() {
    try {
      const doc = await db.collection('users').doc(currentUser.uid)
        .collection('classes').doc(currentClassId).get();
      return doc.exists ? (doc.data().name || '') : '';
    } catch (e) { return ''; }
  }

  async function exportAttendanceJSON() {
    if (!currentUser || !currentClassId) {
      showToast('Pilih kelas terlebih dahulu.', 'warning'); return;
    }
    const btn = document.getElementById('btn-rekap-export-json');
    if (btn) btn.disabled = true;
    try {
      const className = await getActiveClassName();
      const docs = await fetchAllAttendance();

      const attendance = docs
        .sort((a, b) => a.id.localeCompare(b.id))
        .map(d => {
          const data = d.data();
          const records = {};
          Object.entries(data).forEach(([k, v]) => {
            if (!k.startsWith('_')) records[k] = v;
          });
          return { date: d.id, records };
        });

      const payload = {
        type: 'attendance-export',
        version: 1,
        exportedAt: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).replace(' ', 'T') + '+07:00',
        classId: currentClassId,
        className,
        students: state.students.map(s => ({ id: s.id, name: s.name })),
        attendance,
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const fname = `attendance_${slugifyName(className)}_${todayStr()}.json`;
      downloadBlob(blob, fname);
      showToast('Export JSON berhasil!', 'success');
    } catch (e) {
      console.error('exportAttendanceJSON:', e);
      showToast('Gagal export: ' + e.message, 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function importAttendanceJSON(file) {
    if (!currentUser || !currentClassId) {
      showToast('Pilih kelas terlebih dahulu.', 'warning'); return;
    }
    let parsed;
    try {
      const text = await file.text();
      parsed = JSON.parse(text);
    } catch (e) {
      showToast('File JSON tidak valid.', 'error'); return;
    }

    if (parsed.type !== 'attendance-export' || !parsed.version || !Array.isArray(parsed.attendance)) {
      showToast('Format file tidak dikenali.', 'error'); return;
    }

    const records = parsed.attendance;
    if (records.length === 0) {
      showToast('File tidak berisi data absensi.', 'warning'); return;
    }

    let existingDates = new Set();
    try {
      const snap = await classDoc(currentClassId).collection('attendance').get();
      snap.docs.forEach(d => { if (d.id !== '_meta') existingDates.add(d.id); });
    } catch (e) { }

    const conflictDates = records.filter(r => existingDates.has(r.date));
    let overwrite = false;
    if (conflictDates.length > 0) {
      overwrite = confirm(`Data absensi pada ${conflictDates.length} tanggal sudah ada. Timpa?`);
    }

    const nameMap = {};
    state.students.forEach(s => { nameMap[s.name.trim().toLowerCase()] = s.id; });
    const idSet = new Set(state.students.map(s => s.id));

    const exportNameMap = {};
    if (parsed.students && Array.isArray(parsed.students)) {
      parsed.students.forEach(s => {
        exportNameMap[s.id] = s.name ? s.name.trim().toLowerCase() : '';
      });
    }

    let importedCount = 0, skippedCount = 0;

    for (const rec of records) {
      if (!rec.date || typeof rec.date !== 'string') continue;
      if (existingDates.has(rec.date) && !overwrite) { skippedCount++; continue; }

      const docData = {};
      const rawRecords = rec.records || {};
      Object.entries(rawRecords).forEach(([sid, status]) => {
        const validStatus = ['H', 'S', 'I', 'A'];
        if (!validStatus.includes(status)) return;
        if (idSet.has(sid)) {
          docData[sid] = status;
        } else {
          const exportName = exportNameMap[sid];
          if (exportName && nameMap[exportName]) {
            docData[nameMap[exportName]] = status;
          }
        }
      });

      if (Object.keys(docData).length > 0) {
        docData._date = rec.date;
        try {
          await attDoc(rec.date).set(docData, { merge: !overwrite });
          importedCount++;
        } catch (e) { console.warn('Import att date failed:', rec.date, e); }
      }
    }

    showToast(`Import selesai: ${importedCount} tanggal diimpor, ${skippedCount} dilewati.`, 'success');
    const from = document.getElementById('rekap-from').value;
    const to = document.getElementById('rekap-to').value;
    if (from && to) await renderRekap(from, to);
  }

  async function exportAttendanceCSV() {
    if (!currentUser || !currentClassId) {
      showToast('Pilih kelas terlebih dahulu.', 'warning'); return;
    }
    try {
      const className = await getActiveClassName();
      const docs = await fetchAllAttendance();
      const sortedDocs = docs.sort((a, b) => a.id.localeCompare(b.id));
      const dates = sortedDocs.map(d => d.id);
      const attByDate = {};
      sortedDocs.forEach(d => { attByDate[d.id] = d.data(); });

      let csv = 'Nama,' + dates.join(',') + ',Hadir,Sakit,Izin,Alpa\n';

      state.students.forEach(s => {
        let totH = 0, totS = 0, totI = 0, totA = 0;
        const cells = dates.map(d => {
          const st = (attByDate[d] && attByDate[d][s.id]) || '–';
          if (st === 'H') totH++;
          else if (st === 'S') totS++;
          else if (st === 'I') totI++;
          else if (st === 'A') totA++;
          return st;
        });
        const safeName = s.name.includes(',') ? `"${s.name}"` : s.name;
        csv += safeName + ',' + cells.join(',') + `,${totH},${totS},${totI},${totA}\n`;
      });

      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const fname = `attendance_${slugifyName(className)}_${todayStr()}.csv`;
      downloadBlob(blob, fname);
      showToast('Export CSV berhasil!', 'success');
    } catch (e) {
      showToast('Gagal export CSV: ' + e.message, 'error');
    }
  }

  async function importAttendanceCSV(file) {
    if (!currentUser || !currentClassId) {
      showToast('Pilih kelas terlebih dahulu.', 'warning'); return;
    }
    try {
      const text = await file.text();
      const lines = text.trim().split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length < 2) { showToast('File CSV kosong.', 'error'); return; }

      const headerCols = lines[0].split(',').map(c => c.trim());
      const dates = headerCols.slice(1, headerCols.length - 4);

      const nameMap = {};
      state.students.forEach(s => { nameMap[s.name.trim().toLowerCase()] = s.id; });

      const attByDate = {};
      dates.forEach(d => { attByDate[d] = {}; });

      for (let i = 1; i < lines.length; i++) {
        let cols;
        if (lines[i].startsWith('"')) {
          const endQuote = lines[i].indexOf('"', 1);
          const name = lines[i].substring(1, endQuote);
          const rest = lines[i].substring(endQuote + 2);
          cols = [name, ...rest.split(',')];
        } else {
          cols = lines[i].split(',');
        }

        const name = cols[0].trim();
        const sid = nameMap[name.toLowerCase()];
        if (!sid) continue;

        for (let j = 0; j < dates.length; j++) {
          const status = (cols[j + 1] || '').trim().toUpperCase();
          if (['H', 'S', 'I', 'A'].includes(status)) {
            attByDate[dates[j]][sid] = status;
          }
        }
      }

      let importedCount = 0;
      for (const date of dates) {
        const data = attByDate[date];
        if (Object.keys(data).length === 0) continue;
        data._date = date;
        try {
          await attDoc(date).set(data, { merge: true });
          importedCount++;
        } catch (e) { console.warn('Import CSV date failed:', date, e); }
      }

      showToast(`Import CSV selesai: ${importedCount} tanggal diimpor.`, 'success');
      const from = document.getElementById('rekap-from').value;
      const to = document.getElementById('rekap-to').value;
      if (from && to) await renderRekap(from, to);
    } catch (e) {
      showToast('Gagal import CSV: ' + e.message, 'error');
    }
  }

  /* ============================================================
     FIREBASE AUTH
  ============================================================ */
  function showLoginScreen() {
    document.getElementById('login-screen').style.display = 'flex';
    document.getElementById('toolbar').style.display = 'none';
    document.getElementById('main-content').style.display = 'none';
    document.getElementById('bottom-nav').style.display = 'none';
    const btnLogin = document.getElementById('btn-email-login');
    const btnReg = document.getElementById('btn-email-register');
    if (btnLogin) { btnLogin.disabled = false; btnLogin.textContent = 'Masuk'; }
    if (btnReg) { btnReg.disabled = false; btnReg.textContent = 'Daftar'; }
    ['login-email', 'login-password', 'reg-name', 'reg-email', 'reg-password', 'reg-confirm']
      .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    const err = document.getElementById('login-error');
    if (err) err.classList.remove('show');
    switchLoginTab('login');
  }

  function showApp() {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('toolbar').style.display = '';
    document.getElementById('main-content').style.display = '';
    document.getElementById('bottom-nav').style.display = '';
  }

  function updateUserUI(user) {
    document.getElementById('user-display-name').textContent = user.displayName || user.email || 'Pengguna';
    document.getElementById('user-display-email').textContent = user.email || '';
    document.getElementById('user-menu-wrap').style.display = '';
    const avatarBtn = document.getElementById('btn-user-avatar');
    if (user.photoURL) {
      avatarBtn.innerHTML = `<img src="${user.photoURL}" alt="avatar" referrerpolicy="no-referrer">`;
    } else {
      const initial = (user.displayName || user.email || '?').charAt(0).toUpperCase();
      avatarBtn.innerHTML = `<span style="font-size:0.85rem;font-weight:700;color:var(--accent-primary)">${initial}</span>`;
    }
  }

  function showLoginError(msg) {
    const el = document.getElementById('login-error');
    el.style.background = '';
    el.style.borderColor = '';
    el.style.color = '';
    el.textContent = msg;
    el.classList.add('show');
  }

  function friendlyError(code) {
    const map = {
      'auth/user-not-found': 'Email tidak terdaftar.',
      'auth/wrong-password': 'Password salah.',
      'auth/invalid-credential': 'Email atau password salah.',
      'auth/email-already-in-use': 'Email sudah terdaftar.',
      'auth/weak-password': 'Password terlalu lemah (min. 6 karakter).',
      'auth/invalid-email': 'Format email tidak valid.',
      'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi nanti.',
      'auth/popup-closed-by-user': 'Login dibatalkan.',
    };
    return map[code] || 'Terjadi kesalahan. Coba lagi.';
  }

  /* ============================================================
     MULTI-CLASS LOGIC
  ============================================================ */
  function buildFreshState() {
    return {
      students: [],
      seats: Array.from({ length: 20 }, () => ({ studentId: null, locked: false, disabled: false })),
      rows: 4, cols: 5,
      theme: state.theme,
      lang: state.lang,
      pov: 'teacher',
      pickerHistory: [],
      pickerAllowRepeat: false,
      bgImage: null,
    };
  }

  async function loadUserClasses() {
    const snap = await db.collection('users').doc(currentUser.uid)
      .collection('classes').orderBy('createdAt', 'asc').get();

    if (snap.empty) {
      openClassSelector();
    } else {
      const classes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const lastClassId = localStorage.getItem('kelasku_last_class_' + currentUser.uid);
      const targetId = lastClassId && classes.find(c => c.id === lastClassId)
        ? lastClassId : classes[0].id;
      await selectClass(targetId, classes[0]);
    }
  }

  async function openClassSelector() {
    await renderClassList();
    openModal('modal-classes');
  }

  async function renderClassList() {
    const ul = document.getElementById('class-list-ul');
    ul.innerHTML = '<p style="text-align:center;color:var(--text-muted);font-size:0.85rem;padding:12px;">Memuat...</p>';

    const snap = await db.collection('users').doc(currentUser.uid)
      .collection('classes').orderBy('createdAt', 'asc').get();

    if (snap.empty) {
      ul.innerHTML = '<p style="text-align:center;color:var(--text-muted);font-size:0.85rem;padding:12px;">Belum ada kelas. Buat kelas baru di bawah.</p>';
      return;
    }

    ul.innerHTML = '';
    snap.docs.forEach(doc => {
      const cls = { id: doc.id, ...doc.data() };
      const li = document.createElement('div');
      li.className = 'class-item' + (cls.id === currentClassId ? ' active' : '');

      const initial = cls.name.charAt(0).toUpperCase();
      const studentCount = cls.studentCount || 0;
      const updatedAt = cls.updatedAt
        ? new Date(cls.updatedAt.toDate()).toLocaleDateString(state.lang === 'id' ? 'id-ID' : state.lang === 'ja' ? 'ja-JP' : 'en-US', { timeZone: 'Asia/Jakarta' })
        : '–';

      li.innerHTML = `
        <div class="class-item-icon">${initial}</div>
        <div class="class-item-info">
          <p class="class-item-name">${cls.name}</p>
          <p class="class-item-meta">${studentCount} siswa · ${updatedAt}</p>
        </div>
        <div class="class-item-actions">
          <button class="class-action-btn danger" data-delete="${cls.id}" data-name="${cls.name}" title="Hapus">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14H6L5 6"/>
            </svg>
          </button>
        </div>
      `;

      li.addEventListener('click', async e => {
        if (e.target.closest('[data-delete]')) return;
        await selectClass(cls.id);
        closeModal('modal-classes');
      });

      li.querySelector('[data-delete]').addEventListener('click', async e => {
        e.stopPropagation();
        const name = e.currentTarget.dataset.name;
        if (!confirm(t('toast_class_delete_confirm').replace('kelas', `kelas "${name}"`))) return;

        const delBtn = e.currentTarget;
        if (delBtn.disabled) return;
        delBtn.disabled = true;

        try {
          await db.collection('users').doc(currentUser.uid)
            .collection('classes').doc(cls.id).delete();

          if (currentClassId === cls.id) {
            clearTimeout(saveTimer);
            saveTimer = null;
            currentClassId = null;
            document.getElementById('active-class-label').style.display = 'none';
            document.getElementById('active-class-label').textContent = '';
            updateClassChip(null);
            Object.assign(state, buildFreshState());
            renderAll();
          }
          await renderClassList();
          showToast('Kelas dihapus.', 'info');
        } catch (e) {
          showToast('Gagal hapus kelas: ' + e.message, 'error');
          delBtn.disabled = false;
        }
      });

      ul.appendChild(li);
    });
  }

  async function selectClass(classId) {
    const myToken = ++_selectToken;
    currentClassId = classId;
    localStorage.setItem('kelasku_last_class_' + currentUser.uid, classId);
    setSyncStatus('syncing');

    const isStale = () => myToken !== _selectToken;

    try {
      const classDocRef = db.collection('users').doc(currentUser.uid).collection('classes').doc(classId);
      const snap = await classDocRef.collection('data').doc('state').get();
      if (isStale()) return;

      if (snap.exists) {
        const data = snap.data();
        const localTheme = state.theme;
        const localLang = state.lang;
        Object.assign(state, data);
        state.theme = localTheme;
        state.lang = localLang;

        const bgFromCloud = await loadBgFromFirestore();
        if (isStale()) return;

        if (bgFromCloud) {
          state.bgImage = bgFromCloud;
          try { localStorage.setItem(bgKey(), bgFromCloud); } catch (e) { }
          applyBackground();
        } else {
          const cached = localStorage.getItem(bgKey());
          if (cached) { state.bgImage = cached; applyBackground(); }
        }
      } else {
        const fresh = buildFreshState();
        await classDocRef.collection('data').doc('state').set(fresh);
        if (isStale()) return;
        Object.assign(state, fresh);
      }

      const clsSnap = await db.collection('users').doc(currentUser.uid)
        .collection('classes').doc(classId).get();
      if (isStale()) return;

      if (clsSnap.exists) {
        const label = document.getElementById('active-class-label');
        label.textContent = clsSnap.data().name;
        updateClassChip(clsSnap.data().name);
      }

      applyTheme();
      applyLang();
      applyPOV();
      syncGridInputs();
      renderAll();
      setSyncStatus('synced');

    } catch (e) {
      if (isStale()) return;
      console.warn('selectClass failed:', e);
      showToast('Gagal load kelas: ' + e.message, 'error');
      setSyncStatus('error');
    }
  }

  function updateClassChip(name) {
    const seatingLabel = document.getElementById('seating-class-name');
    if (!seatingLabel) return;
    if (!name) { seatingLabel.style.display = 'none'; return; }
    seatingLabel.textContent = name;
    seatingLabel.style.display = '';
  }

  /* ============================================================
     SAVE STATE (Firestore + localStorage)
  ============================================================ */
  function saveState() {
    try {
      const toSave = { ...state, bgImage: null };
      localStorage.setItem(LS_KEY, JSON.stringify(toSave));
      if (state.bgImage) localStorage.setItem(bgKey(), state.bgImage);
      else localStorage.removeItem(bgKey());
    } catch (e) { }

    if (!currentUser || !currentClassId) return;
    setSyncStatus('syncing');
    clearTimeout(saveTimer);

    const savedClassId = currentClassId;
    const savedUid = currentUser.uid;
    saveTimer = setTimeout(async () => {
      if (!currentUser || currentUser.uid !== savedUid || currentClassId !== savedClassId) return;
      try {
        const toSave = { ...state };
        delete toSave.bgImage;
        const classDocRef = db.collection('users').doc(savedUid).collection('classes').doc(savedClassId);
        await classDocRef.collection('data').doc('state').set(toSave);
        await db.collection('users').doc(savedUid)
          .collection('classes').doc(savedClassId).update({
            studentCount: state.students.length,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
        setSyncStatus('synced');
      } catch (e) {
        console.warn('Firestore save failed:', e);
        setSyncStatus('error');
      }
    }, 1200);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = { ...state, ...parsed };
        state.bgImage = null;
      }
    } catch (e) { }
  }

  /* ============================================================
     SYNC STATUS INDICATOR
  ============================================================ */
  function setSyncStatus(status) {
    const indicator = document.getElementById('sync-indicator');
    const label = document.getElementById('sync-label');
    if (!indicator || !label) return;

    indicator.classList.remove('syncing', 'sync-error', 'offline');

    if (status === 'syncing') {
      indicator.classList.add('syncing');
      label.textContent = t('sync_saving');
    } else if (status === 'error') {
      indicator.classList.add('sync-error');
      label.textContent = t('sync_error');
    } else if (status === 'offline') {
      indicator.classList.add('offline');
      label.textContent = t('sync_offline');
    } else {
      label.textContent = t('sync_saved');
    }
  }

  /* ============================================================
     NETWORK MONITOR
  ============================================================ */
  function startNetworkMonitor() {
    function checkOnline() {
      if (!navigator.onLine) {
        setSyncStatus('offline');
      } else {
        const indicator = document.getElementById('sync-indicator');
        if (indicator && indicator.classList.contains('offline')) {
          setSyncStatus('synced');
        }
      }
    }

    window.addEventListener('online', () => setSyncStatus('synced'));
    window.addEventListener('offline', () => setSyncStatus('offline'));
    checkOnline();
    setInterval(checkOnline, 5000);
  }


  /* ============================================================
     EXPOSE TO WINDOW (untuk app-sa.js)
  ============================================================ */
  // Fungsi — wrap sekali supaya late-binding
  window._K_showToast = (...a) => showToast(...a);
  window._K_openModal = (...a) => openModal(...a);
  window._K_closeModal = (...a) => closeModal(...a);
  window._K_renderGrid = (...a) => renderGrid(...a);
  window._K_saveState = (...a) => saveState(...a);
  window._K_loadUserClasses = (...a) => loadUserClasses(...a);
  window._K_addStudent = (...a) => addStudent(...a);
  window._K_applyBackground = (...a) => applyBackground(...a);
  window._K_applyGridSize = (...a) => applyGridSize(...a);
  window._K_applyLang = (...a) => applyLang(...a);
  window._K_applyPOV = (...a) => applyPOV(...a);
  window._K_applyTheme = (...a) => applyTheme(...a);
  window._K_bgKey = (...a) => bgKey(...a);
  window._K_buildFreshState = (...a) => buildFreshState(...a);
  window._K_closeFocusMode = (...a) => closeFocusMode(...a);
  window._K_deleteBgFromFirestore = (...a) => deleteBgFromFirestore(...a);
  window._K_friendlyError = (...a) => friendlyError(...a);
  window._K_generateId = (...a) => generateId(...a);
  window._K_handleBgUpload = (...a) => handleBgUpload(...a);
  window._K_importAttendanceCSV = (...a) => importAttendanceCSV(...a);
  window._K_importAttendanceJSON = (...a) => importAttendanceJSON(...a);
  window._K_importData = (...a) => importData(...a);
  window._K_initModals = (...a) => initModals(...a);
  window._K_initSeats = (...a) => initSeats(...a);
  window._K_initStudentTabs = (...a) => initStudentTabs(...a);
  window._K_loadAttForDate = (...a) => loadAttForDate(...a);
  window._K_loadBgFromFirestore = (...a) => loadBgFromFirestore(...a);
  window._K_loadState = (...a) => loadState(...a);
  window._K_openClassSelector = (...a) => openClassSelector(...a);
  window._K_pushBackState = (...a) => pushBackState(...a);
  window._K_renderAll = (...a) => renderAll(...a);
  window._K_renderAttStudentList = (...a) => renderAttStudentList(...a);
  window._K_renderClassList = (...a) => renderClassList(...a);
  window._K_renderPickerHistory = (...a) => renderPickerHistory(...a);
  window._K_renderPickerPool = (...a) => renderPickerPool(...a);
  window._K_renderRekap = (...a) => renderRekap(...a);
  window._K_renderRekapNilai = (...a) => renderRekapNilai(...a);
  window._K_renderStudentList = (...a) => renderStudentList(...a);
  window._K_resetToDefaults = (...a) => resetToDefaults(...a);
  window._K_scoreColor = (...a) => scoreColor(...a);
  window._K_selectClass = (...a) => selectClass(...a);
  window._K_showApp = (...a) => showApp(...a);
  window._K_showLoginError = (...a) => showLoginError(...a);
  window._K_showLoginScreen = (...a) => showLoginScreen(...a);
  window._K_showStats = (...a) => showStats(...a);
  window._K_startNetworkMonitor = (...a) => startNetworkMonitor(...a);
  window._K_switchView = (...a) => switchView(...a);
  window._K_syncGridInputs = (...a) => syncGridInputs(...a);
  window._K_t = (...a) => t(...a);
  window._K_updateClassChip = (...a) => updateClassChip(...a);
  window._K_updateStudent = (...a) => updateStudent(...a);
  window._K_updateUserUI = (...a) => updateUserUI(...a);
  window._K_deleteAttDate = (...a) => deleteAttDate(...a);
  window._K_exportAttendanceCSV = (...a) => exportAttendanceCSV(...a);
  window._K_exportAttendanceJSON = (...a) => exportAttendanceJSON(...a);
  window._K_exportData = (...a) => exportData(...a);
  window._K_openAttendanceModal = (...a) => openAttendanceModal(...a);
  window._K_openRekapModal = (...a) => openRekapModal(...a);
  window._K_openRekapNilai = (...a) => openRekapNilai(...a);
  window._K_pickName = (...a) => pickName(...a);
  window._K_saveAttendance = (...a) => saveAttendance(...a);
  window._K_shuffleSeats = (...a) => shuffleSeats(...a);
  window._K_toggleFormasiMode = (...a) => toggleFormasiMode(...a);
  window._K_undoPick = (...a) => undoPick(...a);
  window._K_db   = db;
  window._K_auth = auth;
  window._K_INITIAL_SUPERADMIN_UID = INITIAL_SUPERADMIN_UID;

  // Variabel mutable — getter/setter agar perubahan langsung terlihat lintas file
  Object.defineProperties(window, {
    _K_state:            { get: () => state, configurable: true },
    _K_currentUser: { get: () => currentUser, set: v => { currentUser = v; }, configurable: true, enumerable: true },
    _K_currentClassId: { get: () => currentClassId, set: v => { currentClassId = v; }, configurable: true, enumerable: true },
    _K_isSuperAdmin: { get: () => isSuperAdmin, set: v => { isSuperAdmin = v; }, configurable: true, enumerable: true },
    _K_saAllUsers: { get: () => saAllUsers, set: v => { saAllUsers = v; }, configurable: true, enumerable: true },
    _K_saAllClasses: { get: () => saAllClasses, set: v => { saAllClasses = v; }, configurable: true, enumerable: true },
    _K_saTabActive: { get: () => saTabActive, set: v => { saTabActive = v; }, configurable: true, enumerable: true },
    _K_saViewingUserUid: { get: () => saViewingUserUid, set: v => { saViewingUserUid = v; }, configurable: true, enumerable: true },
    _K_attTemp:          { get: () => attTemp, configurable: true },
    _K_eventsBound:      { get: () => eventsBound, set: v => { eventsBound = v; }, configurable: true, enumerable: true },
  });

})();