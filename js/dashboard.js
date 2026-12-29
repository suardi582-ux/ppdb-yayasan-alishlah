(function () {
  const {
    SCHOOLS,
    GENDERS,
    initStore,
    getRegistrants,
    saveRegistrants,
    updateStatus,
    deleteRegistrant,
    importRegistrants,
    loadSampleData,
    getWebhookUrl,
    setWebhookUrl,
    getSyncQueue,
    syncPendingQueue,
    pullFromCloud,
    getLocalAccounts,
    saveLocalAccount,
    deleteLocalAccount,
    getSession,
    setSession,
    formatDateID,
    subscribe
  } = window.PPDBStore;

  const toastEl = document.getElementById('toast');
  const connBadge = document.getElementById('connBadge');
  const connLabel = document.getElementById('connLabel');

  const panitiaLockScreen = document.getElementById('panitiaLockScreen');
  const panitiaDashboardContent = document.getElementById('panitiaDashboardContent');
  const btnRefreshData = document.getElementById('btnRefreshData');
  const btnManageAccounts = document.getElementById('btnManageAccounts');
  const btnLogoutPanitia = document.getElementById('btnLogoutPanitia');
  const headerPanitiaInfo = document.getElementById('headerPanitiaInfo');

  const kpiTotal = document.getElementById('kpiTotal');
  const kpiPutra = document.getElementById('kpiPutra');
  const kpiPutraPct = document.getElementById('kpiPutraPct');
  const kpiPutri = document.getElementById('kpiPutri');
  const kpiPutriPct = document.getElementById('kpiPutriPct');
  const kpiWait = document.getElementById('kpiWait');
  const kpiVerifiedSub = document.getElementById('kpiVerifiedSub');
  const excelMatrix = document.getElementById('excelMatrix');
  const summaryTableBody = document.getElementById('summaryTableBody');
  const registrantsTableBody = document.getElementById('registrantsTableBody');
  const tableCountInfo = document.getElementById('tableCountInfo');

  const searchInput = document.getElementById('searchInput');
  const filterSekolah = document.getElementById('filterSekolah');
  const filterGender = document.getElementById('filterGender');
  const filterStatus = document.getElementById('filterStatus');

  const webhookUrlInput = document.getElementById('webhookUrlInput');
  const syncQueueBadge = document.getElementById('syncQueueBadge');
  const cloudStatusInfo = document.getElementById('cloudStatusInfo');

  const shareSchoolSelect = document.getElementById('shareSchoolSelect');
  const shareUrlPreview = document.getElementById('shareUrlPreview');
  const btnWaShareLink = document.getElementById('btnWaShareLink');

  const detailModal = document.getElementById('detailModal');
  const detailContent = document.getElementById('detailContent');
  const accountsModal = document.getElementById('accountsModal');
  const accountsListBox = document.getElementById('accountsListBox');

  let currentUser = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    setTimeout(() => toastEl.classList.remove('show'), 3200);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function updateConnectionUI() {
    const online = navigator.onLine;
    connBadge.classList.toggle('offline', !online);
    connLabel.textContent = online ? 'Online' : 'Offline';
  }

  function getDateStamp() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function sanitizeSheetName(name) {
    return name.replace(/[:\\/?*\[\]]/g, '').trim().slice(0, 31);
  }

  function sanitizeFileName(name) {
    return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  }

  // ===== Auth / Login Panitia =====
  function unlockDashboard(user) {
    currentUser = user;
    panitiaLockScreen.classList.add('hidden');
    panitiaDashboardContent.classList.remove('hidden');
    btnRefreshData.classList.remove('hidden');
    btnManageAccounts.classList.remove('hidden');
    btnLogoutPanitia.classList.remove('hidden');
    headerPanitiaInfo.textContent = `${user.nama || user.username} (@${user.username}) • Yayasan Al-Ishlah`;
    webhookUrlInput.value = getWebhookUrl();
    rebuildShareUrl();
    renderAll();
  }

  function lockDashboard() {
    currentUser = null;
    setSession(null);
    panitiaLockScreen.classList.remove('hidden');
    panitiaDashboardContent.classList.add('hidden');
    btnRefreshData.classList.add('hidden');
    btnManageAccounts.classList.add('hidden');
    btnLogoutPanitia.classList.add('hidden');
    headerPanitiaInfo.textContent = 'Yayasan Al-Ishlah • Pantau Data, Cloud Sync & Unduh Excel';
  }

  document.getElementById('loginPanitiaForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    const remember = document.getElementById('loginRemember').checked;
    const errEl = document.getElementById('loginError');
    const btn = document.getElementById('btnLoginSubmit');

    errEl.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Memeriksa...';

    let authedUser = null;
    const cloudUrl = getWebhookUrl();
    if (cloudUrl && navigator.onLine) {
      try {
        const sep = cloudUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${cloudUrl}${sep}action=login&username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`);
        const json = await res.json();
        if (json && json.ok && json.user) authedUser = json.user;
      } catch (_) {}
    }

    if (!authedUser) {
      const match = getLocalAccounts().find(
        (a) => String(a.username).toLowerCase() === username.toLowerCase() && String(a.password) === password
      );
      if (match) authedUser = { username: match.username, nama: match.nama, role: match.role };
    }

    btn.disabled = false;
    btn.textContent = 'Masuk Dashboard Panitia';

    if (authedUser) {
      document.getElementById('loginPassword').value = '';
      if (remember) setSession(authedUser);
      unlockDashboard(authedUser);
      showToast(`Selamat datang, ${authedUser.nama || authedUser.username}!`);
    } else {
      errEl.classList.remove('hidden');
    }
  });

  btnLogoutPanitia.addEventListener('click', () => {
    lockDashboard();
    showToast('Anda telah keluar dari Dashboard Panitia.');
  });

  // ===== Kelola Akun Panitia =====
  async function renderAccountsList() {
    let accounts = getLocalAccounts();
    const cloudUrl = getWebhookUrl();
    if (cloudUrl && navigator.onLine) {
      try {
        const sep = cloudUrl.includes('?') ? '&' : '?';
        const res = await fetch(`${cloudUrl}${sep}action=list_accounts`);
        const json = await res.json();
        if (json && json.ok && Array.isArray(json.accounts) && json.accounts.length > 0) {
          accounts = json.accounts;
        }
      } catch (_) {}
    }

    accountsListBox.innerHTML = accounts
      .map(
        (a) => `
      <div class="account-row">
        <div>
          <strong>${escapeHtml(a.nama || a.username)}</strong>
          <div style="font-size:0.76rem; color:var(--text-muted);">@${escapeHtml(a.username)} • ${escapeHtml(a.role || 'Panitia')}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn btn-ghost btn-sm" data-edit-acc="${escapeHtml(a.username)}" data-edit-nama="${escapeHtml(a.nama || '')}" data-edit-role="${escapeHtml(a.role || 'Panitia')}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-acc="${escapeHtml(a.username)}">Hapus</button>
        </div>
      </div>
    `
      )
      .join('');

    accountsListBox.querySelectorAll('[data-edit-acc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('accUsername').value = btn.dataset.editAcc;
        document.getElementById('accNama').value = btn.dataset.editNama;
        document.getElementById('accRole').value = btn.dataset.editRole;
        document.getElementById('accPassword').value = '';
        document.getElementById('accPassword').focus();
      });
    });

    accountsListBox.querySelectorAll('[data-del-acc]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const uname = btn.dataset.delAcc;
        if (currentUser && currentUser.username.toLowerCase() === uname.toLowerCase()) {
          showToast('Tidak dapat menghapus akun yang sedang login.');
          return;
        }
        if (!confirm(`Hapus akun panitia "${uname}"?`)) return;
        const res = deleteLocalAccount(uname);
        if (!res.ok) {
          showToast('Minimal harus tersisa 1 akun panitia.');
          return;
        }
        const url = getWebhookUrl();
        if (url && navigator.onLine) {
          try {
            await fetch(url, {
              method: 'POST',
              mode: 'no-cors',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'delete_account', username: uname })
            });
          } catch (_) {}
        }
        showToast(`Akun "${uname}" berhasil dihapus.`);
        renderAccountsList();
      });
    });
  }

  btnManageAccounts.addEventListener('click', () => {
    accountsModal.classList.add('open');
    renderAccountsList();
  });

  document.getElementById('btnNewAccount').addEventListener('click', () => {
    document.getElementById('accountForm').reset();
    document.getElementById('accUsername').focus();
  });

  document.getElementById('accountForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('accUsername').value.trim();
    const nama = document.getElementById('accNama').value.trim();
    const role = document.getElementById('accRole').value;
    const password = document.getElementById('accPassword').value.trim();
    if (!username || password.length < 4) return;

    const acc = { username, nama: nama || username, role, password, aktif: 'Ya' };
    saveLocalAccount(acc);

    const url = getWebhookUrl();
    if (url && navigator.onLine) {
      try {
        await fetch(url, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_account', account: acc })
        });
      } catch (_) {}
    }

    document.getElementById('accountForm').reset();
    renderAccountsList();
    showToast(`Akun "${username}" berhasil disimpan.`);
  });

  function closeAccountsModal() {
    accountsModal.classList.remove('open');
  }
  document.getElementById('closeAccountsBtn').addEventListener('click', closeAccountsModal);
  document.getElementById('cancelAccountsBtn').addEventListener('click', closeAccountsModal);

  // ===== Cloud Sync & Share Link =====
  document.getElementById('btnSaveWebhook').addEventListener('click', async () => {
    const val = webhookUrlInput.value.trim();
    setWebhookUrl(val);
    if (!val) {
      cloudStatusInfo.textContent = 'URL Web App dikosongkan (mode lokal aktif).';
      showToast('URL Web App dikosongkan.');
      return;
    }
    cloudStatusInfo.textContent = 'Menguji koneksi ke Google Apps Script...';
    try {
      const sep = val.includes('?') ? '&' : '?';
      const res = await fetch(`${val}${sep}action=ping`);
      const json = await res.json();
      if (json && json.ok) {
        cloudStatusInfo.textContent = `Terhubung ke Spreadsheet ID: ${json.spreadsheetId || 'Aktif'}`;
        showToast('Koneksi Google Sheets berhasil!');
      } else {
        cloudStatusInfo.textContent = 'URL tersimpan, namun respons ping tidak valid.';
      }
    } catch {
      cloudStatusInfo.textContent = 'URL tersimpan. Pastikan akses Web App disetel ke "Anyone".';
    }
  });

  document.getElementById('btnSyncQueue').addEventListener('click', async () => {
    const res = await syncPendingQueue();
    renderAll();
    showToast(res.synced > 0 ? `${res.synced} data antrean berhasil disinkronkan.` : 'Tidak ada antrean offline.');
  });

  document.getElementById('btnPullCloud').addEventListener('click', async () => {
    cloudStatusInfo.textContent = 'Menarik data dari Google Sheets...';
    const res = await pullFromCloud();
    if (res.ok) {
      cloudStatusInfo.textContent = `Berhasil menarik ${res.count} data dari cloud.`;
      renderAll();
      showToast(`${res.count} data cloud berhasil disinkronkan.`);
    } else {
      cloudStatusInfo.textContent = res.error;
      showToast(res.error);
    }
  });

  document.getElementById('btnPushAllCloud').addEventListener('click', async () => {
    const url = getWebhookUrl();
    if (!url) return showToast('Masukkan URL Web App Apps Script terlebih dahulu.');
    const all = getRegistrants();
    if (all.length === 0) return showToast('Belum ada data untuk dikirim.');
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert_batch', records: all })
      });
      const updated = all.map((r) => ({ ...r, cloudSynced: true }));
      await saveRegistrants(updated);
      renderAll();
      showToast(`${all.length} data dikirim ke Google Sheets.`);
    } catch {
      showToast('Gagal mengirim data ke cloud.');
    }
  });

  function rebuildShareUrl() {
    const base = window.location.href.replace(/dashboard\.html.*$/i, 'index.html');
    const sch = shareSchoolSelect.value;
    const url = sch ? `${base}?menu=formulir&sekolah=${encodeURIComponent(sch)}` : `${base}?menu=formulir`;
    shareUrlPreview.value = url;
    const msg = `Assalamu'alaikum. Berikut tautan Formulir Pendaftaran Siswa Baru (PPDB) Yayasan Al-Ishlah${sch ? ' (' + sch + ')' : ''}:\n${url}`;
    btnWaShareLink.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  shareSchoolSelect.addEventListener('change', rebuildShareUrl);
  document.getElementById('btnCopyShareLink').addEventListener('click', () => {
    navigator.clipboard?.writeText(shareUrlPreview.value).catch(() => {});
    showToast('Tautan formulir berhasil disalin.');
  });

  // ===== Filters & Rendering =====
  function populateSchoolDropdowns() {
    const opts = SCHOOLS.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`).join('');
    filterSekolah.innerHTML = '<option value="ALL">Semua Sekolah</option>' + opts;
    shareSchoolSelect.innerHTML = '<option value="">Semua Pilihan Jenjang</option>' + opts;
  }

  function getFilteredList(all) {
    const q = searchInput.value.trim().toLowerCase();
    const sch = filterSekolah.value;
    const gen = filterGender.value;
    const st = filterStatus.value;

    return all.filter((r) => {
      if (sch !== 'ALL' && r.sekolah !== sch) return false;
      if (gen !== 'ALL' && r.jenisKelamin !== gen) return false;
      if (st !== 'ALL' && r.status !== st) return false;
      if (q) {
        const hay = [r.noPendaftaran, r.namaLengkap, r.asalSekolah, r.namaAyah, r.namaIbu, r.noWa, r.sekolah, r.jalur]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderAll() {
    const all = getRegistrants();
    syncQueueBadge.textContent = `Antrean: ${getSyncQueue().length}`;
    renderKPI(all);
    renderExcelMatrix(all);
    renderSummaryTable(all);
    renderRegistrantsTable(getFilteredList(all), all.length);
  }

  function renderKPI(all) {
    const total = all.length;
    const putra = all.filter((r) => r.jenisKelamin === 'Laki-laki').length;
    const putri = all.filter((r) => r.jenisKelamin === 'Perempuan').length;
    const wait = all.filter((r) => r.status === 'Menunggu Verifikasi').length;
    const verified = all.filter((r) => r.status === 'Terverifikasi').length;
    const accepted = all.filter((r) => r.status === 'Diterima').length;

    kpiTotal.textContent = total;
    kpiPutra.textContent = putra;
    kpiPutri.textContent = putri;
    kpiPutraPct.textContent = total ? `${Math.round((putra / total) * 100)}% dari total pendaftar` : '0% dari total pendaftar';
    kpiPutriPct.textContent = total ? `${Math.round((putri / total) * 100)}% dari total pendaftar` : '0% dari total pendaftar';
    kpiWait.textContent = wait;
    kpiVerifiedSub.textContent = `${verified} terverifikasi • ${accepted} diterima`;
  }

  function renderExcelMatrix(all) {
    excelMatrix.innerHTML = SCHOOLS.map((s) => {
      const schoolRows = all.filter((r) => r.sekolah === s.id);
      const cPutra = schoolRows.filter((r) => r.jenisKelamin === 'Laki-laki').length;
      const cPutri = schoolRows.filter((r) => r.jenisKelamin === 'Perempuan').length;

      return `
        <div class="matrix-item">
          <div class="matrix-title">
            <span>${escapeHtml(s.name)}</span>
            <span style="font-size:0.78rem; color:var(--text-muted);">${schoolRows.length} siswa</span>
          </div>
          <div style="display:flex; gap:6px; font-size:0.78rem;">
            <span class="badge badge-putra">L: ${cPutra}</span>
            <span class="badge badge-putri">P: ${cPutri}</span>
          </div>
          <div class="matrix-actions">
            <button type="button" class="btn btn-outline btn-sm" data-export-school="${escapeHtml(s.id)}" data-export-gender="Laki-laki">
              📥 Laki-laki
            </button>
            <button type="button" class="btn btn-outline btn-sm" data-export-school="${escapeHtml(s.id)}" data-export-gender="Perempuan">
              📥 Perempuan
            </button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" style="width:100%; font-size:0.78rem;" data-export-school="${escapeHtml(s.id)}" data-export-gender="BOTH">
            📑 Download 2 Sheet (L &amp; P)
          </button>
        </div>
      `;
    }).join('');

    excelMatrix.querySelectorAll('[data-export-school]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const schoolId = btn.dataset.exportSchool;
        const gender = btn.dataset.exportGender;
        if (gender === 'BOTH') exportSchoolSplitWB(schoolId);
        else exportSingleSchoolGender(schoolId, gender);
      });
    });
  }

  function renderSummaryTable(all) {
    let totL = 0, totP = 0, totWait = 0, totVer = 0, totAcc = 0;

    const rowsHtml = SCHOOLS.map((s) => {
      const list = all.filter((r) => r.sekolah === s.id);
      const l = list.filter((r) => r.jenisKelamin === 'Laki-laki').length;
      const p = list.filter((r) => r.jenisKelamin === 'Perempuan').length;
      const w = list.filter((r) => r.status === 'Menunggu Verifikasi').length;
      const v = list.filter((r) => r.status === 'Terverifikasi').length;
      const a = list.filter((r) => r.status === 'Diterima').length;
      totL += l; totP += p; totWait += w; totVer += v; totAcc += a;

      return `
        <tr>
          <td><strong>${escapeHtml(s.fullName)}</strong></td>
          <td><span class="badge badge-putra">${l}</span></td>
          <td><span class="badge badge-putri">${p}</span></td>
          <td><strong>${list.length}</strong></td>
          <td>${w}</td>
          <td>${v}</td>
          <td>${a}</td>
        </tr>
      `;
    }).join('');

    summaryTableBody.innerHTML =
      rowsHtml +
      `<tr style="background:var(--emerald-50); font-weight:800;">
        <td>TOTAL KESELURUHAN</td><td>${totL}</td><td>${totP}</td><td>${all.length}</td><td>${totWait}</td><td>${totVer}</td><td>${totAcc}</td>
      </tr>`;
  }

  function renderRegistrantsTable(filtered, totalCount) {
    tableCountInfo.textContent = `Menampilkan ${filtered.length} dari ${totalCount} data pendaftar.`;

    if (filtered.length === 0) {
      registrantsTableBody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center; padding:32px; color:var(--text-muted);">
            Belum ada data pendaftar yang sesuai filter.
          </td>
        </tr>
      `;
      return;
    }

    registrantsTableBody.innerHTML = filtered
      .map((r, idx) => {
        const gBadge =
          r.jenisKelamin === 'Laki-laki'
            ? '<span class="badge badge-putra">Laki-laki</span>'
            : '<span class="badge badge-putri">Perempuan</span>';

        const docs = r.docs || {};
        const docBadges = [
          docs.kk ? 'KK' : null,
          docs.akta ? 'Akta' : null,
          docs.foto ? 'Foto' : null
        ].filter(Boolean);

        return `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(r.noPendaftaran)}</strong><br /><span style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml(formatDateID(r.tanggalDaftar))}</span></td>
            <td><strong>${escapeHtml(r.namaLengkap)}</strong><br /><span style="font-size:0.76rem; color:var(--text-muted);">Asal: ${escapeHtml(r.asalSekolah)}</span></td>
            <td>${gBadge}</td>
            <td><strong>${escapeHtml(r.sekolah)}</strong><br /><span style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml(r.jalur)}</span></td>
            <td><span style="font-size:0.78rem;">${docBadges.length ? docBadges.join(', ') + ' ✓' : '-'}</span></td>
            <td>${escapeHtml(r.noWa)}</td>
            <td>
              <select class="form-control" style="padding:5px 8px; font-size:0.8rem; min-width:155px;" data-status-id="${escapeHtml(r.id)}">
                <option value="Menunggu Verifikasi" ${r.status === 'Menunggu Verifikasi' ? 'selected' : ''}>Menunggu Verifikasi</option>
                <option value="Terverifikasi" ${r.status === 'Terverifikasi' ? 'selected' : ''}>Terverifikasi</option>
                <option value="Diterima" ${r.status === 'Diterima' ? 'selected' : ''}>Diterima</option>
              </select>
            </td>
            <td class="no-print" style="white-space:nowrap;">
              <button type="button" class="btn btn-ghost btn-sm" data-detail-id="${escapeHtml(r.id)}">👁️ Detail</button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-id="${escapeHtml(r.id)}" title="Hapus data">🗑️</button>
            </td>
          </tr>
        `;
      })
      .join('');

    registrantsTableBody.querySelectorAll('[data-status-id]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        if (await updateStatus(sel.dataset.statusId, sel.value)) {
          showToast(`Status diperbarui menjadi "${sel.value}".`);
          renderAll();
        }
      });
    });

    registrantsTableBody.querySelectorAll('[data-detail-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = getRegistrants().find((x) => x.id === btn.dataset.detailId);
        if (rec) openDetailModal(rec);
      });
    });

    registrantsTableBody.querySelectorAll('[data-delete-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.deleteId;
        const rec = getRegistrants().find((x) => x.id === id);
        if (!rec) return;
        if (confirm(`Hapus data pendaftar "${rec.namaLengkap}" (${rec.noPendaftaran})?`)) {
          await deleteRegistrant(id);
          showToast('Data pendaftar berhasil dihapus.');
          renderAll();
        }
      });
    });
  }

  function renderDocPreviewBox(label, docObj) {
    if (!docObj) {
      return `<div class="upload-card"><strong style="font-size:0.82rem;">${label}</strong><div class="upload-preview">Tidak diunggah</div></div>`;
    }
    let inner = `<span>📄 ${escapeHtml(docObj.name || label)}</span>`;
    if (docObj.dataUrl && docObj.dataUrl.startsWith('data:image/')) {
      inner = `<img src="${docObj.dataUrl}" alt="${escapeHtml(label)}" />`;
    }
    const driveBtn = docObj.driveUrl
      ? `<a href="${escapeHtml(docObj.driveUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Buka Drive ↗</a>`
      : '';
    return `<div class="upload-card has-file"><strong style="font-size:0.82rem;">${label}</strong><div class="upload-preview">${inner}</div>${driveBtn}</div>`;
  }

  function openDetailModal(rec) {
    const statusBadgeClass =
      rec.status === 'Diterima' ? 'badge-acc' : rec.status === 'Terverifikasi' ? 'badge-ok' : 'badge-wait';
    const docs = rec.docs || {};

    detailContent.innerHTML = `
      <div class="receipt-box" style="margin-bottom:14px;">
        <div style="text-align:center; margin-bottom:12px;">
          <div style="font-size:0.78rem; color:var(--text-muted); text-transform:uppercase; font-weight:700;">Formulir Pendaftaran PPDB Yayasan Al-Ishlah</div>
          <div style="font-size:1.3rem; font-weight:800; color:var(--emerald-900); margin-top:4px;">${escapeHtml(rec.noPendaftaran)}</div>
          <div style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(formatDateID(rec.tanggalDaftar))}</div>
        </div>
        <div class="receipt-row"><span>Jenjang Sekolah</span><strong>${escapeHtml(rec.sekolah)}</strong></div>
        <div class="receipt-row"><span>Status</span><span class="badge ${statusBadgeClass}">${escapeHtml(rec.status)}</span></div>
        <div class="receipt-row"><span>Nama Lengkap</span><strong>${escapeHtml(rec.namaLengkap)}</strong></div>
        <div class="receipt-row"><span>Jenis Kelamin</span><strong>${escapeHtml(rec.jenisKelamin)}</strong></div>
        <div class="receipt-row"><span>Tempat, Tanggal Lahir</span><span>${escapeHtml(rec.tempatLahir)}, ${escapeHtml(rec.tanggalLahir)}</span></div>
        <div class="receipt-row"><span>NIK / NISN</span><span>${escapeHtml(rec.nik || '-')} / ${escapeHtml(rec.nisn || '-')}</span></div>
        <div class="receipt-row"><span>Asal Sekolah</span><span>${escapeHtml(rec.asalSekolah)}</span></div>
        <div class="receipt-row"><span>Alamat Domisili</span><span style="text-align:right; max-width:60%;">${escapeHtml(rec.alamat)}</span></div>
        <div class="receipt-row"><span>Nama Ayah / Ibu</span><span>${escapeHtml(rec.namaAyah)} / ${escapeHtml(rec.namaIbu)}</span></div>
        <div class="receipt-row"><span>No. WhatsApp</span><strong>${escapeHtml(rec.noWa)}</strong></div>
        <div class="receipt-row"><span>Jalur</span><span>${escapeHtml(rec.jalur)}</span></div>
        <div class="receipt-row"><span>Catatan</span><span style="text-align:right; max-width:60%;">${escapeHtml(rec.catatan || '-')}</span></div>
      </div>
      <h4 style="font-size:0.92rem; color:var(--emerald-900); margin-bottom:8px;">📎 Berkas Persyaratan</h4>
      <div class="upload-grid">
        ${renderDocPreviewBox('Kartu Keluarga (KK)', docs.kk)}
        ${renderDocPreviewBox('Akta Kelahiran', docs.akta)}
        ${renderDocPreviewBox('Pas Foto 3×4', docs.foto)}
      </div>
    `;
    detailModal.classList.add('open');
  }

  function closeDetailModal() {
    detailModal.classList.remove('open');
  }

  // ===== EXCEL EXPORT (SheetJS) =====
  function ensureXLSX() {
    if (typeof window.XLSX === 'undefined') {
      showToast('Library Excel belum termuat. Periksa file assets/xlsx.full.min.js.');
      return false;
    }
    return true;
  }

  const EXCEL_HEADERS = [
    'No', 'No. Pendaftaran', 'Tanggal Daftar', 'Jenjang Sekolah', 'Nama Lengkap', 'Jenis Kelamin',
    'Tempat Lahir', 'Tanggal Lahir', 'NIK', 'NISN', 'Asal Sekolah', 'Anak Ke-', 'Alamat Lengkap',
    'Nama Ayah', 'Pekerjaan Ayah', 'Nama Ibu', 'Pekerjaan Ibu', 'No. WhatsApp', 'Email',
    'Jalur Pendaftaran', 'Catatan Khusus', 'Status'
  ];

  function buildRegistrantSheet(records) {
    const aoa = [EXCEL_HEADERS];
    if (records.length === 0) {
      aoa.push(['-', 'Belum ada pendaftar pada kategori ini']);
    } else {
      records.forEach((r, idx) => {
        aoa.push([
          idx + 1, r.noPendaftaran || '', formatDateID(r.tanggalDaftar), r.sekolah || '', r.namaLengkap || '',
          r.jenisKelamin || '', r.tempatLahir || '', r.tanggalLahir || '', r.nik || '-', r.nisn || '-',
          r.asalSekolah || '', r.anakKe || '-', r.alamat || '', r.namaAyah || '', r.pekerjaanAyah || '-',
          r.namaIbu || '', r.pekerjaanIbu || '-', r.noWa || '', r.email || '-', r.jalur || '', r.catatan || '-',
          r.status || 'Menunggu Verifikasi'
        ]);
      });
    }
    const ws = window.XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 5 }, { wch: 18 }, { wch: 19 }, { wch: 21 }, { wch: 28 }, { wch: 13 },
      { wch: 15 }, { wch: 13 }, { wch: 18 }, { wch: 13 }, { wch: 22 }, { wch: 9 },
      { wch: 32 }, { wch: 20 }, { wch: 18 }, { wch: 20 }, { wch: 18 }, { wch: 16 },
      { wch: 24 }, { wch: 18 }, { wch: 26 }, { wch: 20 }
    ];
    return ws;
  }

  function buildSummarySheet(all) {
    const aoa = [
      ['REKAPITULASI PENDAFTAR PPDB YAYASAN AL-ISHLAH'],
      ['Tanggal Export', formatDateID(new Date().toISOString())],
      [],
      ['Jenjang Sekolah', 'Laki-laki (Putra)', 'Perempuan (Putri)', 'Total', 'Menunggu Verifikasi', 'Terverifikasi', 'Diterima']
    ];
    let tL = 0, tP = 0, tAll = 0, tW = 0, tV = 0, tA = 0;
    SCHOOLS.forEach((s) => {
      const list = all.filter((r) => r.sekolah === s.id);
      const l = list.filter((r) => r.jenisKelamin === 'Laki-laki').length;
      const p = list.filter((r) => r.jenisKelamin === 'Perempuan').length;
      const w = list.filter((r) => r.status === 'Menunggu Verifikasi').length;
      const v = list.filter((r) => r.status === 'Terverifikasi').length;
      const a = list.filter((r) => r.status === 'Diterima').length;
      tL += l; tP += p; tAll += list.length; tW += w; tV += v; tA += a;
      aoa.push([s.fullName, l, p, list.length, w, v, a]);
    });
    aoa.push(['TOTAL KESELURUHAN', tL, tP, tAll, tW, tV, tA]);
    const ws = window.XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 36 }, { wch: 18 }, { wch: 18 }, { wch: 10 }, { wch: 20 }, { wch: 15 }, { wch: 12 }];
    return ws;
  }

  function exportAllSplitWB() {
    if (!ensureXLSX()) return;
    const all = getRegistrants();
    if (all.length === 0) return showToast('Belum ada data pendaftar untuk diunduh.');

    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, buildSummarySheet(all), 'Rekapitulasi');
    window.XLSX.utils.book_append_sheet(wb, buildRegistrantSheet(all), 'Semua Pendaftar');
    SCHOOLS.forEach((s) => {
      GENDERS.forEach((g) => {
        const subset = all.filter((r) => r.sekolah === s.id && r.jenisKelamin === g);
        window.XLSX.utils.book_append_sheet(wb, buildRegistrantSheet(subset), sanitizeSheetName(`${s.shortSheet} - ${g}`));
      });
    });
    const filename = `PPDB_Al-Ishlah_Lengkap_PerSekolah_JK_${getDateStamp()}.xlsx`;
    window.XLSX.writeFile(wb, filename);
    showToast(`Berhasil mengunduh ${filename}`);
  }

  function exportByGenderPerSchool(gender) {
    if (!ensureXLSX()) return;
    const all = getRegistrants().filter((r) => r.jenisKelamin === gender);
    if (all.length === 0) return showToast(`Belum ada data pendaftar ${gender}.`);

    const wb = window.XLSX.utils.book_new();
    SCHOOLS.forEach((s) => {
      const subset = all.filter((r) => r.sekolah === s.id);
      window.XLSX.utils.book_append_sheet(wb, buildRegistrantSheet(subset), sanitizeSheetName(`${s.shortSheet} - ${gender === 'Laki-laki' ? 'L' : 'P'}`));
    });
    const filename = `PPDB_Al-Ishlah_${sanitizeFileName(gender)}_PerSekolah_${getDateStamp()}.xlsx`;
    window.XLSX.writeFile(wb, filename);
    showToast(`Berhasil mengunduh ${filename}`);
  }

  function exportSchoolSplitWB(schoolId) {
    if (!ensureXLSX()) return;
    const school = SCHOOLS.find((s) => s.id === schoolId);
    const list = getRegistrants().filter((r) => r.sekolah === schoolId);
    if (list.length === 0) return showToast(`Belum ada data pendaftar di ${school ? school.name : schoolId}.`);

    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, buildRegistrantSheet(list.filter((r) => r.jenisKelamin === 'Laki-laki')), sanitizeSheetName(`${school.shortSheet} - Laki-laki`));
    window.XLSX.utils.book_append_sheet(wb, buildRegistrantSheet(list.filter((r) => r.jenisKelamin === 'Perempuan')), sanitizeSheetName(`${school.shortSheet} - Perempuan`));
    const filename = `PPDB_${sanitizeFileName(school.name)}_L_dan_P_${getDateStamp()}.xlsx`;
    window.XLSX.writeFile(wb, filename);
    showToast(`Berhasil mengunduh ${filename}`);
  }

  function exportSingleSchoolGender(schoolId, gender) {
    if (!ensureXLSX()) return;
    const school = SCHOOLS.find((s) => s.id === schoolId);
    const list = getRegistrants().filter((r) => r.sekolah === schoolId && r.jenisKelamin === gender);
    if (list.length === 0) return showToast(`Belum ada data ${gender} untuk ${school ? school.name : schoolId}.`);

    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, buildRegistrantSheet(list), sanitizeSheetName(`${school.shortSheet} - ${gender}`));
    const filename = `PPDB_${sanitizeFileName(school.name)}_${sanitizeFileName(gender)}_${getDateStamp()}.xlsx`;
    window.XLSX.writeFile(wb, filename);
    showToast(`Berhasil mengunduh ${filename}`);
  }

  function exportFiltered() {
    if (!ensureXLSX()) return;
    const filtered = getFilteredList(getRegistrants());
    if (filtered.length === 0) return showToast('Tidak ada data pada filter saat ini.');

    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, buildRegistrantSheet(filtered), 'Data Terfilter');
    const filename = `PPDB_Al-Ishlah_Filter_${getDateStamp()}.xlsx`;
    window.XLSX.writeFile(wb, filename);
    showToast(`Berhasil mengunduh ${filename}`);
  }

  // ===== Event Listeners =====
  btnRefreshData.addEventListener('click', () => { renderAll(); showToast('Data terbaru telah dimuat.'); });
  document.getElementById('btnExportMasterTop').addEventListener('click', exportAllSplitWB);
  document.getElementById('btnExportAllSplit').addEventListener('click', exportAllSplitWB);
  document.getElementById('btnExportOnlyPutra').addEventListener('click', () => exportByGenderPerSchool('Laki-laki'));
  document.getElementById('btnExportOnlyPutri').addEventListener('click', () => exportByGenderPerSchool('Perempuan'));
  document.getElementById('btnExportFiltered').addEventListener('click', exportFiltered);

  document.getElementById('btnLoadSample').addEventListener('click', async () => {
    const added = await loadSampleData();
    renderAll();
    showToast(`${added} data contoh pendaftar ditambahkan.`);
  });

  document.getElementById('btnBackupJson').addEventListener('click', () => {
    const data = getRegistrants();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_ppdb_alishlah_${getDateStamp()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON berhasil diunduh.');
  });

  document.getElementById('inputRestoreJson').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(reader.result);
        const count = await importRegistrants(parsed, false);
        renderAll();
        showToast(`${count} data berhasil diimpor dari backup.`);
      } catch {
        showToast('File JSON tidak valid.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  document.getElementById('btnClearAll').addEventListener('click', async () => {
    const total = getRegistrants().length;
    if (total === 0) return showToast('Data sudah kosong.');
    if (confirm(`Yakin ingin menghapus SEMUA (${total}) data pendaftar?`)) {
      await saveRegistrants([]);
      renderAll();
      showToast('Semua data pendaftar telah dihapus.');
    }
  });

  searchInput.addEventListener('input', () => renderRegistrantsTable(getFilteredList(getRegistrants()), getRegistrants().length));
  filterSekolah.addEventListener('change', () => renderRegistrantsTable(getFilteredList(getRegistrants()), getRegistrants().length));
  filterGender.addEventListener('change', () => renderRegistrantsTable(getFilteredList(getRegistrants()), getRegistrants().length));
  filterStatus.addEventListener('change', () => renderRegistrantsTable(getFilteredList(getRegistrants()), getRegistrants().length));

  document.getElementById('closeDetailBtn').addEventListener('click', closeDetailModal);
  document.getElementById('doneDetailBtn').addEventListener('click', closeDetailModal);
  detailModal.addEventListener('click', (e) => {
    if (e.target === detailModal) closeDetailModal();
  });

  subscribe(() => {
    if (currentUser) {
      renderAll();
      showToast('Data pendaftar baru diterima!');
    }
  });

  // Init
  window.addEventListener('DOMContentLoaded', async () => {
    updateConnectionUI();
    window.addEventListener('online', updateConnectionUI);
    window.addEventListener('offline', updateConnectionUI);

    await initStore();
    populateSchoolDropdowns();

    const savedSession = getSession();
    if (savedSession) {
      unlockDashboard(savedSession);
    }
  });
})();
