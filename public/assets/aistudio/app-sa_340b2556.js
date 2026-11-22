(() => {
  'use strict';

  /* ============================================================
     BRIDGE — semua fungsi & vars dari app-core.js via window._K_*
     Cukup satu baris per fungsi, transparan seperti local var.
  ============================================================ */
  const db   = window._K_db;
  const auth = window._K_auth;
  const INITIAL_SUPERADMIN_UID = window._K_INITIAL_SUPERADMIN_UID;

  // Fungsi dari app-core — satu var per fungsi
  var showToast = (...a) => window['_K_showToast'](...a);
  var openModal = (...a) => window['_K_openModal'](...a);
  var closeModal = (...a) => window['_K_closeModal'](...a);
  var renderGrid = (...a) => window['_K_renderGrid'](...a);
  var saveState = (...a) => window['_K_saveState'](...a);
  var loadUserClasses = (...a) => window['_K_loadUserClasses'](...a);
  var addStudent = (...a) => window['_K_addStudent'](...a);
  var applyBackground = (...a) => window['_K_applyBackground'](...a);
  var applyGridSize = (...a) => window['_K_applyGridSize'](...a);
  var applyLang = (...a) => window['_K_applyLang'](...a);
  var applyPOV = (...a) => window['_K_applyPOV'](...a);
  var applyTheme = (...a) => window['_K_applyTheme'](...a);
  var bgKey = (...a) => window['_K_bgKey'](...a);
  var buildFreshState = (...a) => window['_K_buildFreshState'](...a);
  var closeFocusMode = (...a) => window['_K_closeFocusMode'](...a);
  var deleteBgFromFirestore = (...a) => window['_K_deleteBgFromFirestore'](...a);
  var friendlyError = (...a) => window['_K_friendlyError'](...a);
  var generateId = (...a) => window['_K_generateId'](...a);
  var handleBgUpload = (...a) => window['_K_handleBgUpload'](...a);
  var importAttendanceCSV = (...a) => window['_K_importAttendanceCSV'](...a);
  var importAttendanceJSON = (...a) => window['_K_importAttendanceJSON'](...a);
  var importData = (...a) => window['_K_importData'](...a);
  var initModals = (...a) => window['_K_initModals'](...a);
  var initSeats = (...a) => window['_K_initSeats'](...a);
  var initStudentTabs = (...a) => window['_K_initStudentTabs'](...a);
  var loadAttForDate = (...a) => window['_K_loadAttForDate'](...a);
  var loadBgFromFirestore = (...a) => window['_K_loadBgFromFirestore'](...a);
  var loadState = (...a) => window['_K_loadState'](...a);
  var openClassSelector = (...a) => window['_K_openClassSelector'](...a);
  var pushBackState = (...a) => window['_K_pushBackState'](...a);
  var renderAll = (...a) => window['_K_renderAll'](...a);
  var renderAttStudentList = (...a) => window['_K_renderAttStudentList'](...a);
  var renderClassList = (...a) => window['_K_renderClassList'](...a);
  var renderPickerHistory = (...a) => window['_K_renderPickerHistory'](...a);
  var renderPickerPool = (...a) => window['_K_renderPickerPool'](...a);
  var renderRekap = (...a) => window['_K_renderRekap'](...a);
  var renderRekapNilai = (...a) => window['_K_renderRekapNilai'](...a);
  var renderStudentList = (...a) => window['_K_renderStudentList'](...a);
  var resetToDefaults = (...a) => window['_K_resetToDefaults'](...a);
  var scoreColor = (...a) => window['_K_scoreColor'](...a);
  var selectClass = (...a) => window['_K_selectClass'](...a);
  var showApp = (...a) => window['_K_showApp'](...a);
  var showLoginError = (...a) => window['_K_showLoginError'](...a);
  var showLoginScreen = (...a) => window['_K_showLoginScreen'](...a);
  var showStats = (...a) => window['_K_showStats'](...a);
  var startNetworkMonitor = (...a) => window['_K_startNetworkMonitor'](...a);
  var switchView = (...a) => window['_K_switchView'](...a);
  var syncGridInputs = (...a) => window['_K_syncGridInputs'](...a);
  var t = (...a) => window['_K_t'](...a);
  var updateClassChip = (...a) => window['_K_updateClassChip'](...a);
  var updateStudent = (...a) => window['_K_updateStudent'](...a);
  var updateUserUI = (...a) => window['_K_updateUserUI'](...a);
  var deleteAttDate = (...a) => window['_K_deleteAttDate'](...a);
  var exportAttendanceCSV = (...a) => window['_K_exportAttendanceCSV'](...a);
  var exportAttendanceJSON = (...a) => window['_K_exportAttendanceJSON'](...a);
  var exportData = (...a) => window['_K_exportData'](...a);
  var openAttendanceModal = (...a) => window['_K_openAttendanceModal'](...a);
  var openRekapModal = (...a) => window['_K_openRekapModal'](...a);
  var openRekapNilai = (...a) => window['_K_openRekapNilai'](...a);
  var pickName = (...a) => window['_K_pickName'](...a);
  var saveAttendance = (...a) => window['_K_saveAttendance'](...a);
  var shuffleSeats = (...a) => window['_K_shuffleSeats'](...a);
  var toggleFormasiMode = (...a) => window['_K_toggleFormasiMode'](...a);
  var undoPick = (...a) => window['_K_undoPick'](...a);

  // Variabel mutable — proxy ke window._K_* supaya selalu sinkron
  Object.defineProperties(globalThis, {
    currentUser:      { get: () => window._K_currentUser,      set: v => { window._K_currentUser = v; },      configurable: true },
    currentClassId:   { get: () => window._K_currentClassId,   set: v => { window._K_currentClassId = v; },   configurable: true },
    isSuperAdmin:     { get: () => window._K_isSuperAdmin,     set: v => { window._K_isSuperAdmin = v; },      configurable: true },
    saAllUsers:       { get: () => window._K_saAllUsers,       set: v => { window._K_saAllUsers = v; },        configurable: true },
    saAllClasses:     { get: () => window._K_saAllClasses,     set: v => { window._K_saAllClasses = v; },      configurable: true },
    saTabActive:      { get: () => window._K_saTabActive,      set: v => { window._K_saTabActive = v; },       configurable: true },
    saViewingUserUid: { get: () => window._K_saViewingUserUid, set: v => { window._K_saViewingUserUid = v; },  configurable: true },
    state:            { get: () => window._K_state,                                                             configurable: true },
    attTemp:          { get: () => window._K_attTemp,                                                           configurable: true },
    eventsBound:      { get: () => window._K_eventsBound, set: v => { window._K_eventsBound = v; }, configurable: true },
  });

  /* ============================================================
     ★★★ SUPERADMIN LOGIC ★★★
     Koleksi: /admins/{uid}  ← sesuai firestore.rules
  ============================================================ */

  /**
   * Cek apakah user saat ini adalah superadmin.
   * - Jika UID cocok INITIAL_SUPERADMIN_UID dan belum ada doc, buat otomatis.
   * - Baca role dari /admins/{uid}  ← SESUAI firestore.rules
   */
  async function checkAndSetSuperAdmin() {
    if (!currentUser) { isSuperAdmin = false; return; }

    // ✅ Path yang benar sesuai firestore.rules: /admins/{uid}
    const adminRef = db.collection('admins').doc(currentUser.uid);

    try {
      const snap = await adminRef.get();

      if (!snap.exists) {
        if (currentUser.uid === INITIAL_SUPERADMIN_UID) {
          // Auto-create superadmin pertama kali
          await adminRef.set({
            role: 'superadmin',
            displayName: currentUser.displayName || currentUser.email || '',
            email: currentUser.email || '',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
          isSuperAdmin = true;
          console.log('[SA] Auto-created superadmin doc for initial UID.');
        } else {
          isSuperAdmin = false;
        }
      } else {
        const data = snap.data();
        isSuperAdmin = data.role === 'superadmin';

        // Update displayName & email kalau berubah
        const updates = {};
        if ((currentUser.displayName || '') !== (data.displayName || ''))
          updates.displayName = currentUser.displayName || '';
        if ((currentUser.email || '') !== (data.email || ''))
          updates.email = currentUser.email || '';
        if (Object.keys(updates).length > 0) {
          await adminRef.update(updates);
        }
      }
    } catch (e) {
      console.warn('[SA] checkAndSetSuperAdmin failed:', e);
      isSuperAdmin = false;
    }

    updateSuperAdminUI();
  }

  /**
   * Update visibility tombol & badge superadmin di UI
   */
  function updateSuperAdminUI() {
    // Tombol di user-dropdown (sudah ada di index.html dengan id="btn-superadmin")
    const btnSA = document.getElementById('btn-superadmin');
    if (btnSA) btnSA.style.display = isSuperAdmin ? '' : 'none';

    // Badge superadmin di user-info dropdown
    const badgeInfo = document.getElementById('superadmin-badge');
    if (badgeInfo) badgeInfo.style.display = isSuperAdmin ? '' : 'none';
  }

  /**
   * Bind event tombol superadmin (dipanggil sekali di init)
   * Modal sudah ada di index.html, kita hanya perlu wiring event-nya.
   */
  function injectSuperAdminButtons() {
    // Wire tombol "Panel Superadmin" di dropdown
    const btnSA = document.getElementById('btn-superadmin');
    if (btnSA && !btnSA._saBound) {
      btnSA._saBound = true;
      btnSA.addEventListener('click', () => {
        document.getElementById('user-dropdown').classList.remove('open');
        openSuperAdminPanel();
      });
    }

    // Wire tab-tab di modal superadmin (sudah ada di index.html)
    const saModal = document.getElementById('modal-superadmin');
    if (saModal && !saModal._tabsBound) {
      saModal._tabsBound = true;

      saModal.querySelectorAll('[data-sa-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          saTabActive = btn.dataset.saTab;
          saModal.querySelectorAll('[data-sa-tab]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          saModal.querySelectorAll('.sa-tab-content').forEach(c => c.classList.remove('active'));
          const panel = document.getElementById('sa-content-' + saTabActive);
          if (panel) panel.classList.add('active');
          saDispatchTab(saTabActive);
        });
      });
    }
  }

  /**
   * Dispatch ke fungsi render yang tepat berdasarkan tab aktif
   */
  function saDispatchTab(tab) {
    if (tab === 'dashboard') saLoadDashboard();
    else if (tab === 'users') saLoadUsers();
    else if (tab === 'classes') { saViewingUserUid = null; saLoadClasses(); }
    else if (tab === 'logs') saLoadLogs();
    else if (tab === 'settings') saLoadSettings();
  }

  /**
   * Buka panel superadmin
   */
  async function openSuperAdminPanel() {
    if (!isSuperAdmin) {
      showToast('Akses ditolak. Kamu bukan superadmin.', 'error');
      return;
    }
    openModal('modal-superadmin');
    // Reset cache logs agar saat tab logs dibuka selalu fresh
    _logsAllDocs = [];
    // Reset ke tab dashboard
    saTabActive = 'dashboard';
    document.querySelectorAll('[data-sa-tab]').forEach(b => {
      b.classList.toggle('active', b.dataset.saTab === 'dashboard');
    });
    document.querySelectorAll('.sa-tab-content').forEach(c => c.classList.remove('active'));
    const dashPanel = document.getElementById('sa-content-dashboard');
    if (dashPanel) dashPanel.classList.add('active');
    await saLoadDashboard();
  }

  /* ── DASHBOARD ─────────────────────────────────────────── */
  /**
   * Ambil semua user: gabungkan /users (list UID) + /admins (nama/email/role).
   * Kedua collection sekarang bisa di-list oleh superadmin (firestore.rules sudah diupdate).
   */
  async function saFetchAllUsers() {
    const [usersSnap, adminsSnap] = await Promise.all([
      db.collection('users').get(),
      db.collection('admins').get(),
    ]);

    // Map UID → data admin
    const adminMap = {};
    adminsSnap.docs.forEach(d => { adminMap[d.id] = d.data(); });

    const result = [];
    for (const userDoc of usersSnap.docs) {
      const uid = userDoc.id;
      const adm = adminMap[uid];
      let classCount = 0;
      let studentCount = 0;
      try {
        const cSnap = await db.collection('users').doc(uid).collection('classes').get();
        classCount = cSnap.size;
        cSnap.docs.forEach(cd => { studentCount += (cd.data().studentCount || 0); });
      } catch (e) { /* skip */ }

      result.push({
        uid,
        displayName: adm && adm.displayName ? adm.displayName : '–',
        email: adm && adm.email ? adm.email : '–',
        role: adm && adm.role ? adm.role : 'user',
        createdAt: adm && adm.createdAt ? adm.createdAt : null,
        classCount,
        studentCount,
      });
    }

    result.sort((a, b) => {
      if (a.role === 'superadmin' && b.role !== 'superadmin') return -1;
      if (b.role === 'superadmin' && a.role !== 'superadmin') return 1;
      return (a.displayName || '').localeCompare(b.displayName || '');
    });

    return result;
  }

  async function saLoadDashboard() {
    const elUsers = document.getElementById('sa-total-users');
    const elClasses = document.getElementById('sa-total-classes');
    const elStudents = document.getElementById('sa-total-students');
    const elActive = document.getElementById('sa-active-today');
    const elRecent = document.getElementById('sa-recent-users');
    const elActivity = document.getElementById('sa-recent-activity');

    if (elUsers) elUsers.textContent = '…';
    if (elClasses) elClasses.textContent = '…';
    if (elStudents) elStudents.textContent = '…';
    if (elActive) elActive.textContent = '–';
    if (elRecent) elRecent.innerHTML = '<p class="sa-empty">Memuat...</p>';
    if (elActivity) elActivity.innerHTML = '<p class="sa-empty">Memuat...</p>';

    try {
      const users = await saFetchAllUsers();
      if (elUsers) elUsers.textContent = users.length;

      let totalClasses = 0, totalStudents = 0;
      // studentCount sudah dikumpulkan di saFetchAllUsers — tidak perlu fetch ulang.
      users.forEach(u => {
        totalClasses += u.classCount;
        totalStudents += u.studentCount || 0;
      });

      if (elClasses) elClasses.textContent = totalClasses;
      if (elStudents) elStudents.textContent = totalStudents;

      const sorted = [...users].sort((a, b) => {
        const ta = a.createdAt ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });

      if (elRecent) {
        if (sorted.length === 0) {
          elRecent.innerHTML = '<p class="sa-empty">Belum ada pengguna.</p>';
        } else {
          elRecent.innerHTML = sorted.slice(0, 5).map(u => `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border-primary);">
              <div>
                <span style="font-weight:600;font-size:0.88rem;">${u.displayName}</span>
                <span style="font-size:0.75rem;color:var(--text-muted);margin-left:6px;">${u.email}</span>
              </div>
              <span style="font-size:0.75rem;color:var(--text-muted);">${u.classCount} kelas</span>
            </div>
          `).join('');
        }
      }
      if (elActivity) elActivity.innerHTML = '<p class="sa-empty">Log aktivitas belum tersedia.</p>';

    } catch (e) {
      console.error('[SA] saLoadDashboard error:', e);
      if (elRecent) elRecent.innerHTML = '<p class="sa-empty" style="color:var(--accent-danger)">Gagal memuat: ' + e.message + '</p>';
      if (elUsers) elUsers.textContent = 'Err';
    }
  }

  /* ── USERS TAB ──────────────────────────────────────────── */
  async function saLoadUsers() {
    const container = document.getElementById('sa-user-list');
    if (!container) return;
    container.innerHTML = '<p class="sa-empty">Memuat daftar pengguna...</p>';

    try {
      saAllUsers = await saFetchAllUsers();

      if (saAllUsers.length === 0) {
        container.innerHTML = '<p class="sa-empty">Tidak ada user ditemukan.</p>';
        return;
      }

      container.innerHTML = saAllUsers.map(u => {
        const isSelf = u.uid === currentUser.uid;
        const isAdmin = u.role === 'superadmin';
        return `
          <div class="sa-user-item" style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:var(--bg-card);border:1.5px solid var(--border-primary);border-radius:var(--radius-md);margin-bottom:8px;gap:12px;flex-wrap:wrap;">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-weight:600;font-size:0.9rem;">${u.displayName}</span>
                ${isSelf ? '<span style="font-size:0.68rem;color:var(--accent-primary);background:rgba(99,102,241,0.1);padding:1px 6px;border-radius:999px;">Kamu</span>' : ''}
                ${isAdmin ? '<span style="font-size:0.68rem;color:#dc2626;background:rgba(220,38,38,0.1);padding:1px 6px;border-radius:999px;font-weight:700;">🛡️ superadmin</span>' : ''}
              </div>
              <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px;">${u.email} · <span style="font-family:monospace">${u.uid.slice(0, 12)}…</span> · ${u.classCount} kelas</div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button class="btn btn-secondary" style="font-size:0.72rem;padding:4px 10px;" data-sa-view-uid="${u.uid}" data-sa-view-name="${u.displayName}">📚 Kelas</button>
              ${!isSelf ? `<button class="btn btn-secondary" style="font-size:0.72rem;padding:4px 10px;" data-sa-toggle-uid="${u.uid}" data-sa-toggle-role="${u.role}">${isAdmin ? '⬇ Jadikan User' : '⬆ Jadikan Admin'}</button>` : ''}
            </div>
          </div>
        `;
      }).join('');

      // Search filter
      const searchInput = document.getElementById('sa-search-users');
      if (searchInput) {
        searchInput.oninput = () => {
          const q = searchInput.value.toLowerCase();
          container.querySelectorAll('.sa-user-item').forEach((el, i) => {
            const u = saAllUsers[i];
            el.style.display = (!q || u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) ? '' : 'none';
          });
        };
      }

      // Event: lihat kelas user
      container.querySelectorAll('[data-sa-view-uid]').forEach(btn => {
        btn.addEventListener('click', () => {
          saViewingUserUid = btn.dataset.saViewUid;
          const userName = btn.dataset.saViewName || saViewingUserUid;
          saTabActive = 'classes';
          document.querySelectorAll('[data-sa-tab]').forEach(b => b.classList.toggle('active', b.dataset.saTab === 'classes'));
          document.querySelectorAll('.sa-tab-content').forEach(c => c.classList.remove('active'));
          const p = document.getElementById('sa-content-classes');
          if (p) p.classList.add('active');
          saRenderClassesFor(saViewingUserUid, userName, document.getElementById('sa-class-list'));
        });
      });

      // Event: toggle role
      container.querySelectorAll('[data-sa-toggle-uid]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uid = btn.dataset.saToggleUid;
          const currentRole = btn.dataset.saToggleRole;
          const newRole = currentRole === 'superadmin' ? 'user' : 'superadmin';

          if (newRole === 'superadmin') {
            if (!confirm('Jadikan user ini superadmin? Mereka bisa melihat semua data user.')) return;
          } else {
            if (!confirm('Hapus role superadmin dari user ini?')) return;
          }
          btn.disabled = true;
          try {
            // ✅ Update /admins/{uid} sesuai firestore.rules
            const adminRef = db.collection('admins').doc(uid);
            const adminSnap = await adminRef.get();
            if (adminSnap.exists) {
              await adminRef.update({ role: newRole });
            } else {
              // Buat doc /admins/{uid} baru kalau belum ada
              await adminRef.set({ role: newRole, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
            }
            showToast(`Role diubah menjadi "${newRole}".`, 'success');
            writeLog('admin', { action: 'change_role', targetUid: uid, newRole });
            await saLoadUsers();
          } catch (e) {
            showToast('Gagal ubah role: ' + e.message, 'error');
            btn.disabled = false;
          }
        });
      });

    } catch (e) {
      console.error('[SA] saLoadUsers error:', e);
      container.innerHTML = `<p class="sa-empty" style="color:var(--accent-danger)">Gagal memuat: ${e.message}</p>`;
    }

    // Bind refresh button
    const refreshBtn = document.getElementById('btn-sa-refresh-users');
    if (refreshBtn && !refreshBtn._bound) {
      refreshBtn._bound = true;
      refreshBtn.addEventListener('click', () => saLoadUsers());
    }
  }

  /* ── CLASSES TAB ────────────────────────────────────────── */
  async function saLoadClasses() {
    const container = document.getElementById('sa-class-list');
    if (!container) return;

    // Reset saViewingUserUid agar tab ini selalu tampilkan SEMUA kelas
    saViewingUserUid = null;

    container.innerHTML = '<p class="sa-empty">Memuat semua kelas...</p>';

    try {
      // Ambil semua user dulu
      if (saAllUsers.length === 0) {
        saAllUsers = await saFetchAllUsers();
      }

      // Buat map uid → displayName
      const userMap = {};
      saAllUsers.forEach(u => { userMap[u.uid] = u.displayName || '–'; });

      // Fetch semua kelas dari semua user secara paralel
      const allClasses = [];
      await Promise.all(saAllUsers.map(async u => {
        try {
          const snap = await db.collection('users').doc(u.uid).collection('classes').get();
          snap.docs.forEach(doc => {
            allClasses.push({
              uid: u.uid,
              userName: u.displayName || '–',
              classId: doc.id,
              ...doc.data(),
            });
          });
        } catch (e) { /* skip */ }
      }));

      // Sort by updatedAt desc
      allClasses.sort((a, b) => {
        const ta = a.updatedAt ? a.updatedAt.toMillis() : 0;
        const tb = b.updatedAt ? b.updatedAt.toMillis() : 0;
        return tb - ta;
      });

      saAllClasses = allClasses;

      if (allClasses.length === 0) {
        container.innerHTML = '<p class="sa-empty">Belum ada kelas terdaftar.</p>';
        return;
      }

      function renderClassList(list) {
        if (list.length === 0) {
          container.querySelector('#sa-classes-body').innerHTML = '<p class="sa-empty">Tidak ada kelas yang cocok.</p>';
          return;
        }
        container.querySelector('#sa-classes-body').innerHTML = list.map(cls => {
          const updatedAt = cls.updatedAt ? new Date(cls.updatedAt.toDate()).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' }) : '–';
          return `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;background:var(--bg-card);border:1.5px solid var(--border-primary);border-radius:var(--radius-md);gap:12px;flex-wrap:wrap;">
              <div style="flex:1;min-width:0;">
                <p style="font-weight:600;font-size:0.92rem;">${cls.name || '(tanpa nama)'}</p>
                <p style="font-size:0.75rem;color:var(--text-muted);">
                  👤 ${cls.userName} &nbsp;·&nbsp; ${cls.studentCount || 0} siswa &nbsp;·&nbsp; Update: ${updatedAt}
                </p>
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0;">
                <button class="btn btn-secondary" style="font-size:0.72rem;padding:4px 10px;"
                  data-sa-peek-class="${cls.classId}" data-sa-peek-uid="${cls.uid}" data-sa-peek-name="${cls.userName}">👁 Lihat</button>
                <button class="btn btn-danger" style="font-size:0.72rem;padding:4px 10px;"
                  data-sa-del-class="${cls.classId}" data-sa-del-uid="${cls.uid}" data-sa-del-name="${cls.name || ''}">🗑 Hapus</button>
              </div>
            </div>
          `;
        }).join('');

        // Bind events
        container.querySelectorAll('[data-sa-peek-class]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const cid = btn.dataset.saPeekClass;
            const puid = btn.dataset.saPeekUid;
            const uname = btn.dataset.saPeekName;
            await saViewClassDetail(puid, cid, uname, container);
          });
        });

        container.querySelectorAll('[data-sa-del-class]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const cid = btn.dataset.saDelClass;
            const duid = btn.dataset.saDelUid;
            const cname = btn.dataset.saDelName;
            const uname = userMap[duid] || duid;
            if (!confirm(`Hapus kelas "${cname}" milik ${uname}?\nData akan hilang permanen.`)) return;
            btn.disabled = true;
            try {
              const classRef = db.collection('users').doc(duid).collection('classes').doc(cid);
              try { await classRef.collection('data').doc('state').delete(); } catch(e){}
              try {
                const a = await classRef.collection('attendance').get();
                const b1 = db.batch(); a.docs.forEach(d => b1.delete(d.ref)); await b1.commit();
              } catch(e){}
              try {
                const n = await classRef.collection('nilai').get();
                const b2 = db.batch(); n.docs.forEach(d => b2.delete(d.ref)); await b2.commit();
              } catch(e){}
              await classRef.delete();
              showToast(`Kelas "${cname}" dihapus.`, 'success');
              writeLog('class_delete', { className: cname });
              await saLoadClasses();
            } catch(e) {
              showToast('Gagal hapus: ' + e.message, 'error');
              btn.disabled = false;
            }
          });
        });
      }

      container.innerHTML = `
        <div style="margin-bottom:10px;font-size:0.82rem;color:var(--text-secondary);">
          Total: <strong>${allClasses.length}</strong> kelas dari <strong>${saAllUsers.length}</strong> pengguna
        </div>
        <div id="sa-classes-body" style="display:flex;flex-direction:column;gap:8px;"></div>
      `;

      renderClassList(allClasses);

      // Bind search
      const searchInput = document.getElementById('sa-search-classes');
      if (searchInput) {
        searchInput.value = '';
        searchInput.oninput = () => {
          const q = searchInput.value.toLowerCase();
          const filtered = !q ? allClasses : allClasses.filter(c =>
            (c.name || '').toLowerCase().includes(q) || (c.userName || '').toLowerCase().includes(q)
          );
          renderClassList(filtered);
        };
      }

    } catch (e) {
      console.error('[SA] saLoadClasses error:', e);
      container.innerHTML = `<p class="sa-empty" style="color:var(--accent-danger)">Gagal memuat: ${e.message}</p>`;
    }

    const refreshBtn = document.getElementById('btn-sa-refresh-classes');
    if (refreshBtn && !refreshBtn._bound) {
      refreshBtn._bound = true;
      refreshBtn.addEventListener('click', () => saLoadClasses());
    }
  }

  async function saRenderClassesFor(uid, userName, container) {
    if (!container) return;
    container.innerHTML = '<p class="sa-empty">Memuat kelas...</p>';

    try {
      const snap = await db.collection('users').doc(uid).collection('classes').orderBy('createdAt', 'asc').get();

      let html = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <div>
            <span style="font-size:0.85rem;color:var(--text-secondary);">Kelas milik:</span>
            <strong style="font-size:1rem;">${userName}</strong>
            <span style="font-size:0.72rem;color:var(--text-muted);font-family:monospace;margin-left:6px;">${uid.slice(0, 12)}…</span>
          </div>
          <button class="btn btn-secondary" id="sa-back-to-users-btn" style="font-size:0.78rem;">← Kembali ke Pengguna</button>
        </div>
      `;

      if (snap.empty) {
        html += '<p class="sa-empty" style="font-style:italic;">User ini belum punya kelas.</p>';
      } else {
        html += '<div style="display:flex;flex-direction:column;gap:8px;">';
        snap.docs.forEach(doc => {
          const cls = doc.data();
          const classId = doc.id;
          const updatedAt = cls.updatedAt ? new Date(cls.updatedAt.toDate()).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' }) : '–';
          html += `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 16px;background:var(--bg-card);border:1.5px solid var(--border-primary);border-radius:var(--radius-md);gap:12px;flex-wrap:wrap;">
              <div>
                <p style="font-weight:600;font-size:0.92rem;">${cls.name || '(tanpa nama)'}</p>
                <p style="font-size:0.75rem;color:var(--text-muted);">${cls.studentCount || 0} siswa · Update: ${updatedAt} · ID: ${classId.slice(0, 8)}…</p>
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0;">
                <button class="btn btn-secondary" style="font-size:0.72rem;padding:4px 10px;" data-sa-peek-class="${classId}" data-sa-peek-uid="${uid}">👁 Lihat</button>
                <button class="btn btn-danger" style="font-size:0.72rem;padding:4px 10px;" data-sa-del-class="${classId}" data-sa-del-uid="${uid}" data-sa-del-name="${cls.name || ''}">🗑 Hapus</button>
              </div>
            </div>
          `;
        });
        html += '</div>';
      }

      container.innerHTML = html;

      document.getElementById('sa-back-to-users-btn').addEventListener('click', () => {
        saViewingUserUid = null;
        saTabActive = 'users';
        document.querySelectorAll('[data-sa-tab]').forEach(b => b.classList.toggle('active', b.dataset.saTab === 'users'));
        document.querySelectorAll('.sa-tab-content').forEach(c => c.classList.remove('active'));
        const p = document.getElementById('sa-content-users');
        if (p) p.classList.add('active');
        saLoadUsers();
      });

      container.querySelectorAll('[data-sa-peek-class]').forEach(btn => {
        btn.addEventListener('click', async () => {
          await saViewClassDetail(btn.dataset.saPeekUid, btn.dataset.saPeekClass, userName, container);
        });
      });

      container.querySelectorAll('[data-sa-del-class]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const cid = btn.dataset.saDelClass;
          const duid = btn.dataset.saDelUid;
          const cname = btn.dataset.saDelName;
          if (!confirm(`Hapus kelas "${cname}" milik ${userName}?\nData akan hilang permanen.`)) return;
          btn.disabled = true;
          try {
            // Hapus sub-collections: data/state, attendance, nilai
            const classRef = db.collection('users').doc(duid).collection('classes').doc(cid);
            try { await classRef.collection('data').doc('state').delete(); } catch (e) { }
            try {
              const attSnap = await classRef.collection('attendance').get();
              const batch1 = db.batch();
              attSnap.docs.forEach(d => batch1.delete(d.ref));
              await batch1.commit();
            } catch (e) { }
            try {
              const nilaiSnap = await classRef.collection('nilai').get();
              const batch2 = db.batch();
              nilaiSnap.docs.forEach(d => batch2.delete(d.ref));
              await batch2.commit();
            } catch (e) { }
            await classRef.delete();
            showToast(`Kelas "${cname}" dihapus.`, 'success');
            await saRenderClassesFor(duid, userName, container);
          } catch (e) {
            showToast('Gagal hapus: ' + e.message, 'error');
            btn.disabled = false;
          }
        });
      });

    } catch (e) {
      container.innerHTML = `<p class="sa-empty" style="color:var(--accent-danger)">Gagal memuat: ${e.message}</p>`;
    }
  }

  /* ── CLASS DETAIL (read-only) — dengan rekap absensi & nilai ── */
  async function saViewClassDetail(uid, classId, userName, container) {
    container.innerHTML = '<p class="sa-empty">Memuat data kelas...</p>';

    try {
      const classRef = db.collection('users').doc(uid).collection('classes').doc(classId);
      const [clsSnap, stateSnap, attSnap, nilaiSnap] = await Promise.all([
        classRef.get(),
        classRef.collection('data').doc('state').get(),
        classRef.collection('attendance').get(),
        classRef.collection('nilai').get(),
      ]);

      const clsData = clsSnap.exists ? clsSnap.data() : {};
      const stateData = stateSnap.exists ? stateSnap.data() : {};
      const students = stateData.students || [];
      const rows = stateData.rows || 0;
      const cols = stateData.cols || 0;

      // Proses attendance
      const attDocs = attSnap.docs.filter(d => d.id !== '_meta').sort((a, b) => a.id.localeCompare(b.id));
      const nilaiDocs = nilaiSnap.docs.sort((a, b) => a.id.localeCompare(b.id));
      const attByDate = {};
      attDocs.forEach(d => { attByDate[d.id] = d.data(); });
      const nilaiByDate = {};
      nilaiDocs.forEach(d => { nilaiByDate[d.id] = d.data(); });
      const dates = attDocs.map(d => d.id);
      const nilaiDates = nilaiDocs.map(d => d.id);

      // Header
      let html = `
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
          <button class="btn btn-secondary" id="sa-back-to-classes-btn" style="font-size:0.78rem;">← Kembali</button>
          <span style="font-family:var(--font-display);font-size:1.1rem;font-weight:700;">${clsData.name || '(tanpa nama)'}</span>
          <span style="font-size:0.75rem;color:var(--text-muted);">oleh ${userName}</span>
        </div>

        <!-- Stat cards -->
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px;margin-bottom:14px;">
          <div class="stat-card"><div class="stat-value">${students.length}</div><div class="stat-label">Siswa</div></div>
          <div class="stat-card"><div class="stat-value">${rows}×${cols}</div><div class="stat-label">Grid</div></div>
          <div class="stat-card"><div class="stat-value">${attDocs.length}</div><div class="stat-label">Hari Absensi</div></div>
          <div class="stat-card"><div class="stat-value">${nilaiDocs.length}</div><div class="stat-label">Hari Nilai</div></div>
        </div>

        <!-- Sub-tabs -->
        <div style="display:flex;gap:6px;margin-bottom:12px;border-bottom:1.5px solid var(--border-primary);padding-bottom:8px;">
          <button class="btn btn-primary" id="sa-detail-tab-att" style="font-size:0.78rem;">📋 Rekap Absensi</button>
          <button class="btn btn-secondary" id="sa-detail-tab-nilai" style="font-size:0.78rem;">📊 Rekap Nilai</button>
          <button class="btn btn-secondary" id="sa-detail-tab-siswa" style="font-size:0.78rem;">👥 Daftar Siswa</button>
        </div>

        <div id="sa-detail-content"></div>
      `;

      container.innerHTML = html;

      document.getElementById('sa-back-to-classes-btn').addEventListener('click', () => {
        saRenderClassesFor(uid, userName, container);
      });

      // Render rekap absensi
      function renderRekapAtt() {
        document.getElementById('sa-detail-tab-att').className = 'btn btn-primary';
        document.getElementById('sa-detail-tab-nilai').className = 'btn btn-secondary';
        document.getElementById('sa-detail-tab-siswa').className = 'btn btn-secondary';
        document.getElementById('sa-detail-tab-att').style.fontSize = '0.78rem';
        document.getElementById('sa-detail-tab-nilai').style.fontSize = '0.78rem';
        document.getElementById('sa-detail-tab-siswa').style.fontSize = '0.78rem';

        const content = document.getElementById('sa-detail-content');
        if (dates.length === 0) {
          content.innerHTML = '<p class="sa-empty" style="font-style:italic;">Belum ada data absensi.</p>';
          return;
        }

        const statusColor = { H: '#16a34a', S: '#d97706', I: '#2563eb', A: '#dc2626' };
        const statusBg   = { H: 'rgba(22,163,74,0.12)', S: 'rgba(217,119,6,0.12)', I: 'rgba(37,99,235,0.12)', A: 'rgba(220,38,38,0.12)' };

        let thead = `<tr>
          <th style="text-align:left;padding:6px 8px;position:sticky;left:0;background:var(--bg-card);z-index:1;">Nama</th>
          ${dates.map(d => {
            const dd = new Date(d + 'T00:00:00');
            const day = dd.toLocaleDateString('id-ID', { day:'numeric', month:'short', timeZone: 'Asia/Jakarta' });
            const dow = dd.toLocaleDateString('id-ID', { weekday:'short', timeZone: 'Asia/Jakarta' });
            return `<th style="padding:6px 4px;text-align:center;font-size:0.72rem;min-width:44px;"><div>${day}</div><div style="opacity:0.6;font-weight:400">${dow}</div></th>`;
          }).join('')}
          <th style="padding:6px 8px;text-align:center;background:var(--bg-secondary);">H</th>
          <th style="padding:6px 8px;text-align:center;background:var(--bg-secondary);">S</th>
          <th style="padding:6px 8px;text-align:center;background:var(--bg-secondary);">I</th>
          <th style="padding:6px 8px;text-align:center;background:var(--bg-secondary);">A</th>
        </tr>`;

        let tbody = '';
        students.forEach(s => {
          let totH=0,totS=0,totI=0,totA=0;
          const cells = dates.map(d => {
            const st = (attByDate[d] && attByDate[d][s.id]) || '–';
            if (st==='H') totH++;
            else if (st==='S') totS++;
            else if (st==='I') totI++;
            else if (st==='A') totA++;
            const c = statusColor[st] || 'var(--text-muted)';
            const bg = statusBg[st] || 'transparent';
            return `<td style="text-align:center;padding:4px;"><span style="display:inline-block;width:26px;height:26px;line-height:26px;border-radius:50%;font-size:0.72rem;font-weight:700;color:${c};background:${bg};">${st}</span></td>`;
          }).join('');
          tbody += `<tr style="border-top:1px solid var(--border-primary);">
            <td style="padding:6px 8px;font-size:0.82rem;position:sticky;left:0;background:var(--bg-card);z-index:1;white-space:nowrap;">${s.name}</td>
            ${cells}
            <td style="text-align:center;font-weight:700;color:#16a34a;background:var(--bg-secondary);padding:4px 8px;">${totH}</td>
            <td style="text-align:center;font-weight:700;color:#d97706;background:var(--bg-secondary);padding:4px 8px;">${totS}</td>
            <td style="text-align:center;font-weight:700;color:#2563eb;background:var(--bg-secondary);padding:4px 8px;">${totI}</td>
            <td style="text-align:center;font-weight:700;color:#dc2626;background:var(--bg-secondary);padding:4px 8px;">${totA}</td>
          </tr>`;
        });

        content.innerHTML = `
          <div style="overflow-x:auto;border:1.5px solid var(--border-primary);border-radius:var(--radius-md);max-height:420px;overflow-y:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.82rem;">
              <thead style="background:var(--bg-card);position:sticky;top:0;z-index:2;">${thead}</thead>
              <tbody>${tbody}</tbody>
            </table>
          </div>`;
      }

      // Render rekap nilai
      function renderRekapNilai() {
        document.getElementById('sa-detail-tab-att').className = 'btn btn-secondary';
        document.getElementById('sa-detail-tab-nilai').className = 'btn btn-primary';
        document.getElementById('sa-detail-tab-siswa').className = 'btn btn-secondary';
        document.getElementById('sa-detail-tab-att').style.fontSize = '0.78rem';
        document.getElementById('sa-detail-tab-nilai').style.fontSize = '0.78rem';
        document.getElementById('sa-detail-tab-siswa').style.fontSize = '0.78rem';

        const content = document.getElementById('sa-detail-content');
        if (nilaiDates.length === 0) {
          content.innerHTML = '<p class="sa-empty" style="font-style:italic;">Belum ada data nilai.</p>';
          return;
        }

        const scoreColor = v => v === null ? 'var(--text-muted)' : v >= 85 ? '#16a34a' : v >= 70 ? '#2563eb' : v >= 55 ? '#d97706' : '#dc2626';

        let thead = `<tr>
          <th style="text-align:left;padding:6px 8px;position:sticky;left:0;background:var(--bg-card);z-index:1;">Nama</th>
          ${nilaiDates.map(d => {
            const dd = new Date(d + 'T00:00:00');
            const day = dd.toLocaleDateString('id-ID', { day:'numeric', month:'short', timeZone: 'Asia/Jakarta' });
            const dow = dd.toLocaleDateString('id-ID', { weekday:'short', timeZone: 'Asia/Jakarta' });
            const type = nilaiByDate[d]?._type === 'monday' ? '📅' : '📝';
            return `<th style="padding:6px 4px;text-align:center;font-size:0.72rem;min-width:48px;"><div>${type} ${day}</div><div style="opacity:0.6;font-weight:400">${dow}</div></th>`;
          }).join('')}
          <th style="padding:6px 8px;text-align:center;background:var(--bg-secondary);">Avg</th>
        </tr>`;

        let tbody = '';
        students.forEach(s => {
          const scores = nilaiDates.map(d => nilaiByDate[d]?.[s.id] ?? null);
          const existing = scores.filter(v => v !== null);
          const avg = existing.length > 0 ? (existing.reduce((a,b) => a+b, 0) / existing.length).toFixed(1) : null;

          const cells = scores.map(v => {
            const c = scoreColor(v);
            return `<td style="text-align:center;padding:4px;font-weight:600;color:${c};font-size:0.82rem;">${v !== null ? v : '–'}</td>`;
          }).join('');

          tbody += `<tr style="border-top:1px solid var(--border-primary);">
            <td style="padding:6px 8px;font-size:0.82rem;position:sticky;left:0;background:var(--bg-card);z-index:1;white-space:nowrap;">${s.name}</td>
            ${cells}
            <td style="text-align:center;font-weight:700;color:${scoreColor(avg ? parseFloat(avg) : null)};background:var(--bg-secondary);padding:4px 8px;">${avg ?? '–'}</td>
          </tr>`;
        });

        content.innerHTML = `
          <div style="overflow-x:auto;border:1.5px solid var(--border-primary);border-radius:var(--radius-md);max-height:420px;overflow-y:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.82rem;">
              <thead style="background:var(--bg-card);position:sticky;top:0;z-index:2;">${thead}</thead>
              <tbody>${tbody}</tbody>
            </table>
          </div>`;
      }

      // Render daftar siswa
      function renderDaftarSiswa() {
        document.getElementById('sa-detail-tab-att').className = 'btn btn-secondary';
        document.getElementById('sa-detail-tab-nilai').className = 'btn btn-secondary';
        document.getElementById('sa-detail-tab-siswa').className = 'btn btn-primary';
        document.getElementById('sa-detail-tab-att').style.fontSize = '0.78rem';
        document.getElementById('sa-detail-tab-nilai').style.fontSize = '0.78rem';
        document.getElementById('sa-detail-tab-siswa').style.fontSize = '0.78rem';

        const content = document.getElementById('sa-detail-content');
        if (students.length === 0) {
          content.innerHTML = '<p class="sa-empty" style="font-style:italic;">Tidak ada siswa.</p>';
          return;
        }
        content.innerHTML = `
          <div style="border:1.5px solid var(--border-primary);border-radius:var(--radius-md);overflow:hidden;max-height:420px;overflow-y:auto;">
            ${students.map((s, i) => {
              const gIcon = s.gender === 'female' ? '👩' : '👨';
              const statusColor = s.status === 'present' ? '#16a34a' : '#dc2626';
              const statusLabel = s.status === 'present' ? 'Hadir' : 'Absen';
              return `<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;${i > 0 ? 'border-top:1px solid var(--border-primary);' : ''}">
                <span style="font-size:0.75rem;color:var(--text-muted);width:24px;text-align:right;">${i+1}.</span>
                <span>${gIcon}</span>
                <span style="flex:1;font-size:0.85rem;">${s.name}</span>
                <span style="font-size:0.72rem;font-weight:600;color:${statusColor};">${statusLabel}</span>
              </div>`;
            }).join('')}
          </div>`;
      }

      // Bind tab buttons
      document.getElementById('sa-detail-tab-att').addEventListener('click', renderRekapAtt);
      document.getElementById('sa-detail-tab-nilai').addEventListener('click', renderRekapNilai);
      document.getElementById('sa-detail-tab-siswa').addEventListener('click', renderDaftarSiswa);

      // Default: tampilkan rekap absensi
      renderRekapAtt();

    } catch (e) {
      container.innerHTML = `<p class="sa-empty" style="color:var(--accent-danger)">Gagal memuat: ${e.message}</p>`;
    }
  }

  /* ── LOGS TAB ───────────────────────────────────────────── */

  // Jumlah log yang ditampilkan per halaman
  const LOG_PAGE_SIZE = 50;
  let _logsLastDoc = null;
  let _logsCurrentFilter = 'all';
  let _logsDateFrom = '';   // 'YYYY-MM-DD' atau ''
  let _logsDateTo   = '';   // 'YYYY-MM-DD' atau ''
  let _logsAllDocs  = [];   // semua docs dari Firestore, di-filter client-side

  /**
   * Tulis satu entri log ke /logs di Firestore.
   * Dipanggil dari berbagai tempat di file ini.
   * Fire-and-forget: tidak throw, tidak await di caller kritis.
   */
  async function writeLog(type, detail = {}) {
    if (!currentUser) return;
    try {
      await db.collection('logs').add({
        uid: currentUser.uid,
        displayName: currentUser.displayName || currentUser.email || '',
        email: currentUser.email || '',
        type,                                          // e.g. 'login', 'class_create', ...
        detail,                                        // object bebas per tipe
        ts: firebase.firestore.FieldValue.serverTimestamp(),
      });
    } catch (e) {
      // Jangan ganggu flow utama jika logging gagal
      console.warn('[LOG] writeLog failed:', e.message);
    }
  }

  // Expose ke window agar bisa dipanggil dari app-core jika perlu
  window._K_writeLog = writeLog;

  /**
   * Format timestamp Firestore → string lokal sesuai bahasa aktif
   */
  function _fmtLogTime(ts) {
    if (!ts) return '–';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    const locale = (window._K_state && window._K_state.lang === 'ja') ? 'ja-JP'
                 : (window._K_state && window._K_state.lang === 'id') ? 'id-ID'
                 : 'en-US';
    return d.toLocaleString(locale, {
      timeZone: 'Asia/Jakarta',
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  /**
   * Ikon SVG kecil per tipe log
   */
  function _logIcon(type) {
    const icons = {
      login:          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:14px;height:14px;"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>',
      logout:         '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:14px;height:14px;"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
      class_create:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:14px;height:14px;"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="8" x2="12" y2="14"/><line x1="9" y1="11" x2="15" y2="11"/></svg>',
      class_delete:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:14px;height:14px;"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>',
      attendance:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:14px;height:14px;"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M9 16l2 2 4-4"/></svg>',
      shuffle:        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:14px;height:14px;"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/></svg>',
      student_add:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:14px;height:14px;"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>',
      student_delete: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="width:14px;height:14px;"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="23" y1="11" x2="17" y2="11"/></svg>',
      admin:          '<svg viewBox="0 0 24 24" fill="currentColor" style="width:14px;height:14px;"><path d="M12 1l3.22 3.22h4.56v4.56L23 12l-3.22 3.22v4.56h-4.56L12 23l-3.22-3.22H4.22v-4.56L1 12l3.22-3.22V4.22h4.56L12 1z"/></svg>',
    };
    return icons[type] || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
  }

  /**
   * Warna badge per tipe log
   */
  function _logColor(type) {
    const map = {
      login:          { bg: 'rgba(37,99,235,0.12)',  color: '#2563eb' },
      logout:         { bg: 'rgba(107,114,128,0.12)', color: '#6b7280' },
      class_create:   { bg: 'rgba(22,163,74,0.12)',  color: '#16a34a' },
      class_delete:   { bg: 'rgba(220,38,38,0.12)',  color: '#dc2626' },
      attendance:     { bg: 'rgba(217,119,6,0.12)',  color: '#d97706' },
      shuffle:        { bg: 'rgba(139,92,246,0.12)', color: '#7c3aed' },
      student_add:    { bg: 'rgba(22,163,74,0.12)',  color: '#16a34a' },
      student_delete: { bg: 'rgba(220,38,38,0.12)',  color: '#dc2626' },
      admin:          { bg: 'rgba(220,38,38,0.15)',  color: '#dc2626' },
    };
    return map[type] || { bg: 'rgba(107,114,128,0.1)', color: '#6b7280' };
  }

  /**
   * Render daftar log ke dalam container.
   * docs: array of Firestore DocumentSnapshot
   */
  function _renderLogDocs(docs, container, append = false) {
    if (!append) container.innerHTML = '';

    if (docs.length === 0 && !append) {
      container.innerHTML = `<p class="sa-empty" style="font-style:italic;">${t('sa_log_empty')}</p>`;
      return;
    }

    const frag = document.createDocumentFragment();
    docs.forEach(doc => {
      const d = doc.data();
      const typeKey = 'sa_log_type_' + (d.type || 'unknown');
      const typeLabel = t(typeKey);
      const { bg, color } = _logColor(d.type);
      const icon = _logIcon(d.type);
      const timeStr = _fmtLogTime(d.ts);

      // Detail string (opsional, misal nama kelas)
      let detailStr = '';
      if (d.detail) {
        if (d.detail.className) detailStr = `"${d.detail.className}"`;
        else if (d.detail.studentName) detailStr = `"${d.detail.studentName}"`;
        else if (d.detail.date) detailStr = d.detail.date;
        else if (d.detail.targetEmail) detailStr = d.detail.targetEmail;
      }

      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border-bottom:1px solid var(--border-primary);';
      row.innerHTML = `
        <span style="flex-shrink:0;margin-top:2px;padding:4px;border-radius:6px;background:${bg};color:${color};">${icon}</span>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="font-weight:600;font-size:0.85rem;color:${color};">${typeLabel}</span>
            ${detailStr ? `<span style="font-size:0.8rem;color:var(--text-secondary);">${detailStr}</span>` : ''}
          </div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px;">
            <span>${d.displayName || d.email || '–'}</span>
            <span style="margin:0 4px;">·</span>
            <span style="font-family:monospace;font-size:0.7rem;">${(d.uid || '').slice(0,10)}…</span>
          </div>
        </div>
        <span style="flex-shrink:0;font-size:0.72rem;color:var(--text-muted);white-space:nowrap;margin-top:2px;">${timeStr}</span>
      `;
      frag.appendChild(row);
    });
    container.appendChild(frag);
  }

  /**
   * Terapkan semua filter aktif (_logsCurrentFilter, _logsDateFrom, _logsDateTo)
   * ke _logsAllDocs (sudah ada di memory) dan render hasilnya.
   * Tidak ada network call — instan.
   */
  function _applyLogFilters() {
    const container = document.getElementById('sa-log-list');
    if (!container) return;

    let docs = _logsAllDocs;

    // Filter tipe
    if (_logsCurrentFilter && _logsCurrentFilter !== 'all') {
      docs = docs.filter(d => d.data().type === _logsCurrentFilter);
    }

    // Filter tanggal — bandingkan string 'YYYY-MM-DD' dengan ts
    if (_logsDateFrom || _logsDateTo) {
      docs = docs.filter(d => {
        const ts = d.data().ts;
        if (!ts) return false;
        // Format tanggal lokal WIB ke 'YYYY-MM-DD'
        const dateStr = ts.toDate().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
        if (_logsDateFrom && dateStr < _logsDateFrom) return false;
        if (_logsDateTo   && dateStr > _logsDateTo)   return false;
        return true;
      });
    }

    container.innerHTML = '';

    if (docs.length === 0) {
      container.innerHTML = `<p class="sa-empty" style="font-style:italic;">${t('sa_log_empty')}</p>`;
      return;
    }

    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'border:1.5px solid var(--border-primary);border-radius:var(--radius-md);overflow:hidden;max-height:480px;overflow-y:auto;';
    container.appendChild(wrapper);
    _renderLogDocs(docs, wrapper);
  }

  async function saLoadLogs(filterOverride) {
    const container = document.getElementById('sa-log-list');
    if (!container) return;

    // ── Bind semua kontrol satu kali ────────────────────────────
    const refreshBtn = document.getElementById('btn-sa-refresh-logs');
    if (refreshBtn && !refreshBtn._bound) {
      refreshBtn._bound = true;
      refreshBtn.addEventListener('click', () => {
        // Fetch ulang dari Firestore (reset cache)
        _logsAllDocs = [];
        saLoadLogs(_logsCurrentFilter);
      });
    }

    const clearBtn = document.getElementById('btn-sa-clear-logs');
    if (clearBtn && !clearBtn._bound) {
      clearBtn._bound = true;
      clearBtn.addEventListener('click', async () => {
        if (!confirm(t('sa_log_clear_confirm'))) return;
        clearBtn.disabled = true;
        try {
          let snap = await db.collection('logs').limit(400).get();
          while (!snap.empty) {
            const batch = db.batch();
            snap.docs.forEach(d => batch.delete(d.ref));
            await batch.commit();
            snap = await db.collection('logs').limit(400).get();
          }
          _logsAllDocs = [];
          showToast(t('sa_log_cleared'), 'success');
          container.innerHTML = `<p class="sa-empty" style="font-style:italic;">${t('sa_log_empty')}</p>`;
        } catch (e) {
          showToast(t('sa_log_err') + e.message, 'error');
        } finally {
          clearBtn.disabled = false;
        }
      });
    }

    // Filter tipe
    const filterSel = document.getElementById('sa-log-filter');
    if (filterSel && !filterSel._logBound) {
      filterSel._logBound = true;
      filterSel.addEventListener('change', () => {
        _logsCurrentFilter = filterSel.value;
        _applyLogFilters();
      });
    }

    // Filter tanggal from
    const dateFrom = document.getElementById('sa-log-date-from');
    if (dateFrom && !dateFrom._logBound) {
      dateFrom._logBound = true;
      dateFrom.addEventListener('change', () => {
        _logsDateFrom = dateFrom.value;
        // Jika from > to, reset to
        if (_logsDateTo && _logsDateFrom > _logsDateTo) {
          _logsDateTo = '';
          const dateTo = document.getElementById('sa-log-date-to');
          if (dateTo) dateTo.value = '';
        }
        _applyLogFilters();
      });
    }

    // Filter tanggal to
    const dateTo = document.getElementById('sa-log-date-to');
    if (dateTo && !dateTo._logBound) {
      dateTo._logBound = true;
      dateTo.addEventListener('change', () => {
        _logsDateTo = dateTo.value;
        _applyLogFilters();
      });
    }

    // Tombol reset filter tanggal
    const clearDateBtn = document.getElementById('btn-sa-log-clear-date');
    if (clearDateBtn && !clearDateBtn._logBound) {
      clearDateBtn._logBound = true;
      clearDateBtn.addEventListener('click', () => {
        _logsDateFrom = '';
        _logsDateTo   = '';
        if (dateFrom) dateFrom.value = '';
        if (dateTo)   dateTo.value   = '';
        _applyLogFilters();
      });
    }

    // ── Set filter aktif ─────────────────────────────────────────
    if (filterOverride !== undefined) _logsCurrentFilter = filterOverride;
    if (filterSel) filterSel.value = _logsCurrentFilter;

    // ── Jika cache masih ada, langsung apply filter (tidak fetch ulang) ──
    if (_logsAllDocs.length > 0) {
      _applyLogFilters();
      return;
    }

    // ── Fetch dari Firestore ─────────────────────────────────────
    container.innerHTML = `<p class="sa-empty">${t('sa_log_loading')}</p>`;

    try {
      // Ambil semua log tanpa orderBy (hindari kebutuhan composite index).
      // Limit 500 sudah cukup untuk hampir semua kasus.
      const snap = await db.collection('logs').limit(500).get();

      // Sort terbaru dulu, simpan di cache memory
      _logsAllDocs = snap.docs.slice().sort((a, b) => {
        const ta = a.data().ts ? a.data().ts.toMillis() : 0;
        const tb = b.data().ts ? b.data().ts.toMillis() : 0;
        return tb - ta;
      });

      _applyLogFilters();

    } catch (e) {
      console.error('[SA] saLoadLogs error:', e);
      container.innerHTML = `<p class="sa-empty" style="color:var(--accent-danger)">${t('sa_log_err')}${e.message}</p>`;
    }
  }

  /* ── SETTINGS TAB ───────────────────────────────────────── */
  function saLoadSettings() {
    // Bind: Tambah admin baru berdasarkan email
    const btnAddAdmin = document.getElementById('btn-sa-add-admin');
    if (btnAddAdmin && !btnAddAdmin._bound) {
      btnAddAdmin._bound = true;
      btnAddAdmin.addEventListener('click', async () => {
        const emailInput = document.getElementById('sa-new-admin-email');
        const email = emailInput ? emailInput.value.trim() : '';
        if (!email) { showToast('Isi email terlebih dahulu.', 'warning'); return; }
        // Cari UID berdasarkan email dari daftar user yang sudah dimuat
        const found = saAllUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
        if (!found) { showToast('User dengan email tersebut tidak ditemukan. Muat ulang tab Pengguna dulu.', 'warning'); return; }
        btnAddAdmin.disabled = true;
        try {
          // ✅ Tulis ke /admins/{uid} sesuai firestore.rules
          const adminRef = db.collection('admins').doc(found.uid);
          await adminRef.set({
            role: 'superadmin',
            displayName: found.displayName,
            email: found.email,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          }, { merge: true });
          showToast(`${found.displayName} dijadikan superadmin.`, 'success');
          if (emailInput) emailInput.value = '';
          await saLoadAdminList();
        } catch (e) {
          showToast('Gagal tambah admin: ' + e.message, 'error');
        } finally {
          btnAddAdmin.disabled = false;
        }
      });
    }

    // Bind: simpan batas kelas & siswa (UI-only, simpan ke /admins/config jika perlu)
    const btnMaxClasses = document.getElementById('btn-sa-save-max-classes');
    if (btnMaxClasses && !btnMaxClasses._bound) {
      btnMaxClasses._bound = true;
      btnMaxClasses.addEventListener('click', () => showToast('Pengaturan batas kelas disimpan (lokal).', 'success'));
    }
    const btnMaxStudents = document.getElementById('btn-sa-save-max-students');
    if (btnMaxStudents && !btnMaxStudents._bound) {
      btnMaxStudents._bound = true;
      btnMaxStudents.addEventListener('click', () => showToast('Pengaturan batas siswa disimpan (lokal).', 'success'));
    }

    // Bind: nuke all (danger zone)
    const btnNuke = document.getElementById('btn-sa-nuke-all');
    if (btnNuke && !btnNuke._bound) {
      btnNuke._bound = true;
      btnNuke.addEventListener('click', () => {
        if (!confirm('⚠️ HAPUS SEMUA DATA USER?\nIni TIDAK BISA dibatalkan!')) return;
        if (!confirm('Yakin 100%? Ketik OK untuk konfirmasi akhir.')) return;
        showToast('Fitur ini dinonaktifkan demi keamanan.', 'error');
      });
    }

    saLoadAdminList();
  }

  async function saLoadAdminList() {
    const container = document.getElementById('sa-admin-list');
    if (!container) return;
    container.innerHTML = '<p class="sa-empty">Memuat...</p>';
    try {
      // ✅ Baca dari /admins/{uid} sesuai firestore.rules
      const snap = await db.collection('admins').where('role', '==', 'superadmin').get();
      if (snap.empty) {
        container.innerHTML = '<p class="sa-empty">Belum ada superadmin terdaftar.</p>';
        return;
      }
      container.innerHTML = snap.docs.map(doc => {
        const d = doc.data();
        const isSelf = doc.id === currentUser.uid;
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--bg-card);border:1.5px solid var(--border-primary);border-radius:var(--radius-md);margin-bottom:6px;">
            <div>
              <span style="font-weight:600;font-size:0.88rem;">${d.displayName || '–'}</span>
              <span style="font-size:0.75rem;color:var(--text-muted);margin-left:8px;">${d.email || '–'}</span>
              ${isSelf ? '<span style="font-size:0.68rem;color:var(--accent-primary);margin-left:6px;">(Kamu)</span>' : ''}
            </div>
            ${!isSelf ? `<button class="btn btn-secondary" style="font-size:0.72rem;padding:3px 8px;" data-sa-revoke="${doc.id}">Cabut</button>` : ''}
          </div>
        `;
      }).join('');

      container.querySelectorAll('[data-sa-revoke]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uid = btn.dataset.saRevoke;
          if (!confirm('Cabut hak superadmin user ini?')) return;
          btn.disabled = true;
          try {
            // ✅ Update /admins/{uid} sesuai firestore.rules
            await db.collection('admins').doc(uid).update({ role: 'user' });
            showToast('Hak superadmin dicabut.', 'success');
            await saLoadAdminList();
          } catch (e) {
            showToast('Gagal: ' + e.message, 'error');
            btn.disabled = false;
          }
        });
      });
    } catch (e) {
      container.innerHTML = `<p class="sa-empty" style="color:var(--accent-danger)">Gagal: ${e.message}</p>`;
    }
  }

  /* ============================================================
     INIT & EVENT BINDINGS
  ============================================================ */
  function init() {
    loadState();

    if (state.students.length === 0) {
      state.students = DEFAULT_STUDENTS.map(s => ({
        id: generateId(), name: s.name, gender: s.gender, status: 'present',
      }));
      state.seats = initSeats(state.rows, state.cols);
      state.students.forEach((student, i) => {
        if (state.seats[i]) state.seats[i].studentId = student.id;
      });
      saveState();
    } else {
      state.seats = initSeats(state.rows, state.cols);
    }

    applyTheme();
    applyLang();
    applyPOV();
    applyBackground();
    syncGridInputs();

    initModals();
    initStudentTabs();
    injectSuperAdminButtons();
    renderAll();
    bindEvents();
    startNetworkMonitor();
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    /* ── VIEW TABS (desktop) ── */
    document.querySelectorAll('#view-tabs button').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    /* ── MOBILE BOTTOM NAV ── */
    document.querySelectorAll('#bottom-nav .bottom-nav-btn[data-view]').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    /* ── DARK MODE ── */
    document.getElementById('btn-darkmode').addEventListener('click', () => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      applyTheme(); saveState();
    });

    /* ── LANGUAGE ── */
    const langGlobeBtn = document.getElementById('btn-lang-globe');
    const langDropdown = document.getElementById('lang-dropdown');
    langGlobeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      langDropdown.classList.toggle('open');
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#lang-picker')) langDropdown.classList.remove('open');
    });
    document.querySelectorAll('#lang-dropdown .lang-option').forEach(btn => {
      btn.addEventListener('click', () => {
        state.lang = btn.dataset.lang;
        langDropdown.classList.remove('open');
        applyLang(); saveState();
      });
    });

    /* ── POV TOGGLES ── */
    function bindPovToggle(containerId) {
      const container = document.getElementById(containerId);
      if (!container) return;
      container.querySelectorAll('button[data-pov]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.pov = btn.dataset.pov;
          applyPOV(); saveState();
        });
      });
    }
    bindPovToggle('pov-toggle');
    bindPovToggle('pov-toggle-mobile');

    /* ── SHUFFLE ── */
    document.getElementById('btn-shuffle').addEventListener('click', () => {
      shuffleSeats();
      writeLog('shuffle');
    });
    document.getElementById('btn-shuffle-mobile').addEventListener('click', () => {
      shuffleSeats();
      writeLog('shuffle');
    });

    /* ── OPEN MODALS ── */
    document.getElementById('btn-open-students').addEventListener('click', () => {
      renderStudentList(); openModal('modal-students');
    });
    document.getElementById('btn-students-mobile').addEventListener('click', () => {
      renderStudentList(); openModal('modal-students');
    });
    document.getElementById('btn-open-settings').addEventListener('click', () => openModal('modal-settings'));
    document.getElementById('btn-settings-mobile').addEventListener('click', () => openModal('modal-settings'));

    /* ── ATTENDANCE ── */
    document.getElementById('btn-open-attendance').addEventListener('click', openAttendanceModal);
    document.getElementById('btn-attendance-mobile').addEventListener('click', openAttendanceModal);
    document.getElementById('input-att-date').addEventListener('change', async e => {
      await loadAttForDate(e.target.value);
    });
    document.getElementById('btn-att-all-hadir').addEventListener('click', () => {
      state.students.forEach(s => { attTemp[s.id] = 'H'; });
      renderAttStudentList();
    });
    document.getElementById('btn-att-all-alpa').addEventListener('click', () => {
      state.students.forEach(s => { attTemp[s.id] = 'A'; });
      renderAttStudentList();
    });
    document.getElementById('btn-save-attendance').addEventListener('click', () => {
      saveAttendance();
      const dateVal = document.getElementById('input-att-date').value;
      writeLog('attendance', { date: dateVal });
    });

    /* ── REKAP ── */
    document.getElementById('btn-rekap-filter').addEventListener('click', async () => {
      const from = document.getElementById('rekap-from').value;
      const to = document.getElementById('rekap-to').value;
      if (!from || !to) { showToast(t('toast_att_no_date'), 'warning'); return; }
      await renderRekap(from, to);
    });
    document.getElementById('btn-print-rekap').addEventListener('click', () => window.print());
    document.getElementById('btn-delete-date').addEventListener('click', deleteAttDate);
    document.getElementById('btn-open-rekap-att').addEventListener('click', openRekapModal);

    /* ── REKAP NILAI ── */
    document.getElementById('btn-open-rekap-nilai').addEventListener('click', openRekapNilai);
    document.getElementById('btn-nilai-filter').addEventListener('click', async () => {
      const from = document.getElementById('nilai-from').value;
      const to = document.getElementById('nilai-to').value;
      if (!from || !to) return;
      await renderRekapNilai(from, to);
    });
    document.getElementById('chk-include-zero').addEventListener('change', async () => {
      const from = document.getElementById('nilai-from').value;
      const to = document.getElementById('nilai-to').value;
      if (from && to) await renderRekapNilai(from, to);
    });
    document.getElementById('btn-print-nilai').addEventListener('click', () => window.print());
    document.querySelectorAll('[data-nilai-tab]').forEach(btn => {
      btn.addEventListener('click', async () => {
        nilaiRekapTab = btn.dataset.nilaiTab;
        document.querySelectorAll('[data-nilai-tab]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const from = document.getElementById('nilai-from').value;
        const to = document.getElementById('nilai-to').value;
        if (from && to) await renderRekapNilai(from, to);
      });
    });

    /* ── ATTENDANCE IMPORT/EXPORT ── */
    document.getElementById('btn-rekap-export-json').addEventListener('click', exportAttendanceJSON);
    document.getElementById('input-rekap-import-json').addEventListener('change', async e => {
      const file = e.target.files[0];
      if (file) { await importAttendanceJSON(file); e.target.value = ''; }
    });
    document.getElementById('btn-rekap-export-csv').addEventListener('click', exportAttendanceCSV);
    document.getElementById('input-rekap-import-csv').addEventListener('change', async e => {
      const file = e.target.files[0];
      if (file) { await importAttendanceCSV(file); e.target.value = ''; }
    });

    /* ── GRID SIZE ── */
    document.getElementById('btn-apply-grid').addEventListener('click', applyGridSize);
    document.getElementById('btn-edit-formasi').addEventListener('click', toggleFormasiMode);
    document.getElementById('btn-show-stats').addEventListener('click', () => {
      const panel = document.getElementById('stats-panel');
      const wasOpen = panel.classList.contains('show');
      showStats();
      if (!wasOpen && panel.classList.contains('show')) pushBackState('stats-panel');
    });
    document.getElementById('input-rows').addEventListener('keydown', e => { if (e.key === 'Enter') applyGridSize(); });
    document.getElementById('input-cols').addEventListener('keydown', e => { if (e.key === 'Enter') applyGridSize(); });

    /* ── ADD STUDENT ── */
    document.getElementById('btn-add-student').addEventListener('click', () => {
      const name = document.getElementById('input-student-name').value.trim();
      if (!name) { showToast('Please enter a name.', 'warning'); return; }
      const detected = guessGenderFromName(name);
      const gender = detected || document.getElementById('select-student-gender').value;
      document.getElementById('select-student-gender').value = gender;
      addStudent(name, gender);
      document.getElementById('input-student-name').value = '';
      renderStudentList(); renderGrid(); renderPickerPool();
      showToast(t('toast_student_added'), 'success');
      writeLog('student_add', { studentName: name });
      document.querySelector('[data-student-tab="list"]').click();
    });
    document.getElementById('input-student-name').addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('btn-add-student').click();
    });

    /* ── BULK SAVE ── */
    document.getElementById('btn-bulk-add').addEventListener('click', () => {
      const lines = document.getElementById('textarea-bulk').value
        .split('\n').map(l => l.trim()).filter(Boolean);
      if (lines.length === 0) { showToast('Enter at least one name.', 'warning'); return; }

      const existingByName = {};
      state.students.forEach(s => { existingByName[s.name.toLowerCase()] = s; });

      const genderMap = {};
      lines.forEach(name => {
        const g = guessGenderFromName(name);
        genderMap[name.toLowerCase()] = g || 'male';
      });

      const newStudentList = [];
      let addedCount = 0;
      lines.forEach(name => {
        const key = name.toLowerCase();
        const detectedGender = genderMap[key];
        if (existingByName[key]) {
          const existing = existingByName[key];
          if (detectedGender) existing.gender = detectedGender;
          newStudentList.push(existing);
          delete existingByName[key];
        } else {
          newStudentList.push({ id: generateId(), name, gender: detectedGender || 'male', status: 'present' });
          addedCount++;
        }
      });

      const removedIds = new Set(Object.values(existingByName).map(s => s.id));
      const removedCount = removedIds.size;

      state.seats.forEach(seat => {
        if (seat.studentId && removedIds.has(seat.studentId)) seat.studentId = null;
      });

      state.students = newStudentList;

      const assignedIds = new Set(state.seats.map(s => s.studentId).filter(Boolean));
      const unassigned = newStudentList.filter(s => s.status === 'present' && !assignedIds.has(s.id));
      const emptySeats = state.seats
        .map((s, i) => ({ seat: s, i }))
        .filter(({ seat }) => !seat.disabled && !seat.studentId);

      unassigned.forEach((student, idx) => {
        if (emptySeats[idx]) emptySeats[idx].seat.studentId = student.id;
      });

      const totalSeats = state.rows * state.cols;
      if (newStudentList.length > totalSeats) {
        state.cols = Math.ceil(newStudentList.length / state.rows);
        state.seats = initSeats(state.rows, state.cols);
        syncGridInputs();
        const presentStudents = newStudentList.filter(s => s.status === 'present');
        presentStudents.forEach((student, idx) => {
          if (state.seats[idx]) state.seats[idx].studentId = student.id;
        });
      }

      saveState();
      renderStudentList(); renderGrid(); renderPickerPool();

      const msg = [
        addedCount > 0 ? `+${addedCount} ${t('word_added')}` : '',
        removedCount > 0 ? `-${removedCount} ${t('word_removed')}` : '',
        `${newStudentList.length} ${t('word_total')}`,
      ].filter(Boolean).join(' · ');
      showToast(msg, 'success');
      document.querySelector('[data-student-tab="list"]').click();
    });

    /* ── MARK ALL ── */
    document.getElementById('btn-mark-all-present').addEventListener('click', () => {
      state.students.forEach(s => s.status = 'present');
      saveState(); renderStudentList(); renderGrid(); renderPickerPool();
      showToast(t('toast_all_present'), 'success');
    });
    document.getElementById('btn-mark-all-absent').addEventListener('click', () => {
      state.students.forEach(s => s.status = 'absent');
      state.seats.forEach(seat => { if (!seat.locked) seat.studentId = null; });
      saveState(); renderStudentList(); renderGrid(); renderPickerPool();
      showToast(t('toast_all_absent'), 'info');
    });

    document.getElementById('btn-sort-alpha').addEventListener('click', () => {
      state.students.sort((a, b) => a.name.localeCompare(b.name));
      saveState(); renderStudentList(); renderGrid();
      showToast(t('toast_sort_alpha'), 'success');
    });
    document.getElementById('btn-sort-status').addEventListener('click', () => {
      state.students.sort((a, b) => (b.status === 'present' ? 1 : 0) - (a.status === 'present' ? 1 : 0));
      saveState(); renderStudentList();
      showToast(t('toast_sort_status'), 'success');
    });

    document.getElementById('btn-reset-defaults').addEventListener('click', () => {
      if (confirm(t('toast_reset_confirm'))) {
        resetToDefaults();
        closeModal('modal-students');
      }
    });

    document.getElementById('btn-fix-gender').addEventListener('click', () => {
      let fixed = 0;
      state.students.forEach(s => {
        const detected = guessGenderFromName(s.name);
        if (detected && detected !== s.gender) {
          s.gender = detected;
          fixed++;
        }
      });
      saveState(); renderStudentList(); renderGrid();
      showToast(fixed > 0 ? fixed + ' ' + t('toast_fix_gender') : t('toast_fix_gender_ok'), 'success');
    });

    /* ── EDIT STUDENT ── */
    document.getElementById('btn-save-edit').addEventListener('click', () => {
      const id = document.getElementById('edit-student-id').value;
      const name = document.getElementById('edit-student-name').value.trim();
      const gender = document.getElementById('edit-student-gender').value;
      const status = document.getElementById('edit-student-status').value;

      if (!id) { showToast('Error: ID siswa tidak ditemukan.', 'error'); return; }
      if (!name) { showToast('Please enter a name.', 'warning'); return; }
      if (!state.students.find(s => s.id === id)) {
        showToast('Error: Siswa tidak ditemukan.', 'error');
        closeModal('modal-edit-student');
        return;
      }

      updateStudent(id, { name, gender, status });
      renderStudentList(); renderGrid(); renderPickerPool();
      closeModal('modal-edit-student');
      showToast(t('toast_student_updated'), 'success');
    });

    /* ── PICKER ── */
    document.getElementById('focus-close-btn').addEventListener('click', closeFocusMode);
    document.getElementById('focus-overlay').addEventListener('click', e => {
      if (e.target === document.getElementById('focus-overlay')) closeFocusMode();
    });

    document.getElementById('btn-pick').addEventListener('click', pickName);
    document.getElementById('btn-undo-pick').addEventListener('click', undoPick);

    document.getElementById('chk-allow-repeat').addEventListener('change', e => {
      state.pickerAllowRepeat = e.target.checked;
      saveState(); renderPickerPool();
    });
    document.getElementById('chk-allow-repeat').checked = state.pickerAllowRepeat;

    document.getElementById('btn-clear-history').addEventListener('click', () => {
      state.pickerHistory = [];
      document.getElementById('picker-name-display').classList.add('hidden');
      document.getElementById('picker-placeholder').classList.remove('hidden');
      document.getElementById('picker-avatar').style.display = 'none';
      document.getElementById('picker-display').classList.remove('picking', 'picked');
      document.querySelectorAll('.seat-card.seat-highlighted').forEach(c => c.classList.remove('seat-highlighted'));
      saveState(); renderPickerHistory(); renderPickerPool();
    });

    /* ── EXPORT / IMPORT ── */
    document.getElementById('btn-export').addEventListener('click', exportData);
    document.getElementById('input-import').addEventListener('change', e => {
      const file = e.target.files[0];
      if (file) { importData(file); e.target.value = ''; }
    });

    /* ── BACKGROUND IMAGE ── */
    document.getElementById('input-bg-image').addEventListener('change', e => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) {
        showToast('File harus berupa gambar!', 'error');
        e.target.value = '';
        return;
      }
      handleBgUpload(file);
      e.target.value = '';
    });

    document.getElementById('btn-clear-bg').addEventListener('click', async () => {
      state.bgImage = null;
      applyBackground();
      try { localStorage.removeItem(bgKey()); } catch (e) { }
      if (currentUser) await deleteBgFromFirestore();
      showToast(t('toast_bg_cleared'), 'info');
    });

    /* ── CLEAR ALL DATA ── */
    document.getElementById('btn-clear-all-data').addEventListener('click', () => {
      if (confirm(t('toast_clear_confirm'))) {
        localStorage.removeItem(LS_KEY);
        localStorage.removeItem(bgKey());
        location.reload();
      }
    });

    /* ── AUTH EVENTS ── */
    document.getElementById('btn-email-login').addEventListener('click', async () => {
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;
      if (!email || !password) { showLoginError('Isi email dan password!'); return; }
      const btn = document.getElementById('btn-email-login');
      btn.disabled = true; btn.textContent = 'Memproses...';
      try {
        await auth.signInWithEmailAndPassword(email, password);
      } catch (e) {
        showLoginError(friendlyError(e.code));
        btn.disabled = false; btn.textContent = 'Masuk';
      }
    });

    document.getElementById('login-password').addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('btn-email-login').click();
    });

    document.getElementById('btn-email-register').addEventListener('click', async () => {
      const name = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const pass = document.getElementById('reg-password').value;
      const confirm2 = document.getElementById('reg-confirm').value;
      if (!name) { showLoginError('Isi nama lengkap!'); return; }
      if (!email) { showLoginError('Isi email!'); return; }
      if (pass.length < 6) { showLoginError('Password min. 6 karakter.'); return; }
      if (pass !== confirm2) { showLoginError('Password tidak cocok!'); return; }
      const btn = document.getElementById('btn-email-register');
      btn.disabled = true; btn.textContent = 'Mendaftar...';
      try {
        const cred = await auth.createUserWithEmailAndPassword(email, pass);
        await cred.user.updateProfile({ displayName: name });
      } catch (e) {
        showLoginError(friendlyError(e.code));
        btn.disabled = false; btn.textContent = 'Daftar';
      }
    });

    document.getElementById('btn-forgot').addEventListener('click', async () => {
      const emailField = document.getElementById('login-email');
      const email = emailField.value.trim();
      if (!email) {
        showLoginError('Isi email kamu dulu, lalu klik "Lupa password?"');
        emailField.focus();
        return;
      }
      const btn = document.getElementById('btn-forgot');
      btn.textContent = 'Mengirim...';
      btn.style.pointerEvents = 'none';
      try {
        await auth.sendPasswordResetEmail(email);
        const errEl = document.getElementById('login-error');
        errEl.className = 'login-error show';
        errEl.style.cssText = 'display:block;background:rgba(22,163,74,0.1);border-color:rgba(22,163,74,0.3);color:#16a34a;';
        errEl.textContent = '✓ Link reset password dikirim ke ' + email + '. Cek inbox & folder spam kamu!';
      } catch (e) {
        showLoginError(friendlyError(e.code));
      } finally {
        btn.textContent = 'Lupa password?';
        btn.style.pointerEvents = '';
      }
    });

    document.getElementById('btn-google-login').addEventListener('click', async () => {
      try {
        await auth.signInWithPopup(googleProvider);
      } catch (e) {
        showLoginError(friendlyError(e.code));
      }
    });

    document.getElementById('btn-logout').addEventListener('click', async () => {
      // Log SEBELUM signOut agar currentUser masih ada
      await writeLog('logout');
      await auth.signOut();
      document.getElementById('user-dropdown').classList.remove('open');
      currentClassId = null;
      isSuperAdmin = false;
      updateSuperAdminUI();
    });

    document.getElementById('btn-user-avatar').addEventListener('click', e => {
      e.stopPropagation();
      document.getElementById('user-dropdown').classList.toggle('open');
    });
    document.addEventListener('click', () => {
      document.getElementById('user-dropdown').classList.remove('open');
    });

    /* ── CLASS MANAGEMENT ── */
    document.getElementById('seating-class-name').addEventListener('click', () => openClassSelector());
    document.getElementById('btn-switch-class').addEventListener('click', () => {
      document.getElementById('user-dropdown').classList.remove('open');
      openClassSelector();
    });
    document.getElementById('btn-close-classes').addEventListener('click', () => closeModal('modal-classes'));

    document.getElementById('btn-create-class').addEventListener('click', async () => {
      const name = document.getElementById('input-new-class').value.trim();
      if (!name) { showToast(t('toast_class_empty_name'), 'warning'); return; }

      const btn = document.getElementById('btn-create-class');
      if (btn.disabled) return;
      btn.disabled = true;

      try {
        const ref = await db.collection('users').doc(currentUser.uid)
          .collection('classes').add({
            name,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            studentCount: 0,
          });

        document.getElementById('input-new-class').value = '';

        const fresh = buildFreshState();
        const classDocRef = db.collection('users').doc(currentUser.uid).collection('classes').doc(ref.id);
        await classDocRef.collection('data').doc('state').set(fresh);

        await selectClass(ref.id);
        closeModal('modal-classes');
        showToast('Kelas "' + name + '" dibuat!', 'success');
        writeLog('class_create', { className: name, classId: ref.id });
      } catch (e) {
        showToast('Gagal buat kelas: ' + e.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });

    /* ── LOG HOOK: delete student (event delegation, tidak ubah app-core) ── */
    // Tangkap klik tombol delete siswa SEBELUM app-core memprosesnya,
    // baca nama siswa saat itu, lalu log.
    document.getElementById('student-list-ul').addEventListener('click', e => {
      const btn = e.target.closest('[data-action="delete"]');
      if (!btn || !currentUser) return;
      const id = btn.dataset.id;
      const student = (state.students || []).find(s => s.id === id);
      if (student) writeLog('student_delete', { studentName: student.name });
    }, true); // capture phase → sebelum app-core stop-propagation-nya

    /* ── LOG HOOK: hapus kelas oleh SA (via class-list, event delegation) ── */
    // Bind ini di-re-evaluate setiap saLoadClasses render ulang DOM,
    // jadi kita pakai event delegation pada parent statis.
    document.getElementById('modal-superadmin').addEventListener('click', e => {
      const btn = e.target.closest('[data-sa-del-class]');
      if (!btn || !currentUser) return;
      const cname = btn.dataset.saDelName || '';
      // Log ditulis saat tombol diklik (sebelum confirm), jika user cancel tidak masalah —
      // atau bisa juga setelah berhasil dihapus (di saLoadClasses sudah ada showToast success).
      // Pilihan: log setelah berhasil sudah di-handle di saLoadClasses bind click.
      // Cukup pastikan kita tidak double-log. Flag sudah ada di saLoadClasses.
    });
  }

  /* ============================================================
     AUTH STATE OBSERVER
  ============================================================ */
  /**
   * Pastikan dokumen /users/{uid} benar-benar exist dengan minimal 1 field.
   * Tanpa ini dokumen jadi "phantom" — hanya punya subcollection tapi tidak
   * muncul saat di-query dengan db.collection('users').get().
   */
  async function ensureUserDocument(user) {
    try {
      await db.collection('users').doc(user.uid).set({
        email: user.email || '',
        displayName: user.displayName || '',
        lastLoginAt: firebase.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
    } catch (e) {
      console.warn('[ensureUserDocument] gagal:', e.message);
    }
  }

  auth.onAuthStateChanged(async user => {
    if (user) {
      currentUser = user;
      showApp();
      updateUserUI(user);

      // Pastikan dokumen /users/{uid} exist (bukan phantom)
      await ensureUserDocument(user);

      // Log login
      writeLog('login');

      // Cek & set superadmin role
      await checkAndSetSuperAdmin();

      const bgFromCloud = await loadBgFromFirestore();
      if (bgFromCloud) {
        state.bgImage = bgFromCloud;
        try { localStorage.setItem(bgKey(), bgFromCloud); } catch (e) { }
        applyBackground();
      }

      await loadUserClasses();
    } else {
      try { localStorage.removeItem(bgKey()); } catch (e) { }
      currentUser = null;
      currentClassId = null;
      isSuperAdmin = false;
      state.bgImage = null;
      applyBackground();
      updateClassChip(null);
      updateSuperAdminUI();
      showLoginScreen();
    }
  });

  /* ============================================================
     START
  ============================================================ */
  init();

})();