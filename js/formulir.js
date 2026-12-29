(function () {
  const {
    SCHOOLS,
    initStore,
    addRegistrant,
    saveDraft,
    loadDraft,
    clearDraft,
    syncPendingQueue,
    readFileCompressed,
    formatDateID
  } = window.PPDBStore;

  const navTabs = document.querySelectorAll('.nav-tab[data-target]');
  const sections = document.querySelectorAll('.menu-section');
  const kegiatanFilters = document.getElementById('kegiatanFilters');
  const kegiatanGrid = document.getElementById('kegiatanGrid');
  const brochureTableBody = document.getElementById('brochureTableBody');
  const schoolSelectorGrid = document.getElementById('schoolSelectorGrid');
  const ppdbForm = document.getElementById('ppdbForm');
  const receiptModal = document.getElementById('receiptModal');
  const receiptContent = document.getElementById('receiptContent');
  const toastEl = document.getElementById('toast');
  const connBadge = document.getElementById('connBadge');
  const connLabel = document.getElementById('connLabel');

  let activeFilter = 'ALL';
  let lastSavedRecord = null;
  const currentDocs = { kk: null, akta: null, foto: null };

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
    connLabel.textContent = online ? 'Online' : 'Offline (Lokal)';
  }

  function switchMenu(targetId) {
    navTabs.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.target === targetId);
    });
    sections.forEach((sec) => {
      sec.classList.toggle('active', sec.id === targetId);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  navTabs.forEach((btn) => {
    btn.addEventListener('click', () => switchMenu(btn.dataset.target));
  });

  document.getElementById('heroBtnDaftar').addEventListener('click', () => switchMenu('menu-formulir'));
  document.getElementById('heroBtnBrosur').addEventListener('click', () => switchMenu('menu-brosur'));
  document.getElementById('brosurBtnDaftar').addEventListener('click', () => switchMenu('menu-formulir'));

  // Render Menu 1: Kegiatan Sekolah
  function renderKegiatanFilters() {
    const items = [{ id: 'ALL', label: 'Semua Jenjang' }, ...SCHOOLS.map((s) => ({ id: s.id, label: s.name }))];
    kegiatanFilters.innerHTML = items
      .map(
        (item) =>
          `<button type="button" class="pill-btn ${activeFilter === item.id ? 'active' : ''}" data-filter="${escapeHtml(item.id)}">${escapeHtml(item.label)}</button>`
      )
      .join('');

    kegiatanFilters.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        renderKegiatanFilters();
        renderKegiatanCards();
      });
    });
  }

  function renderKegiatanCards() {
    const list = activeFilter === 'ALL' ? SCHOOLS : SCHOOLS.filter((s) => s.id === activeFilter);
    kegiatanGrid.innerHTML = list
      .map(
        (s) => `
      <article class="card school-card">
        <div>
          <span class="school-tag ${s.id.includes('Boarding') ? 'gold' : ''}">${escapeHtml(s.badge)}</span>
          <h4>${escapeHtml(s.fullName)}</h4>
          <p style="font-size:0.86rem; color:var(--text-muted); margin-bottom:10px;">${escapeHtml(s.subtitle)}</p>
          <ul class="activity-list">
            ${s.activities.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
          </ul>
        </div>
        <div>
          <div class="schedule-box" style="margin-bottom:12px;">
            <strong>⏰ Jadwal:</strong> ${escapeHtml(s.schedule)}
          </div>
          <button type="button" class="btn btn-outline btn-sm" style="width:100%;" data-pick-school="${escapeHtml(s.id)}">
            📝 Daftar ke ${escapeHtml(s.name)}
          </button>
        </div>
      </article>
    `
      )
      .join('');

    kegiatanGrid.querySelectorAll('[data-pick-school]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const schoolId = btn.dataset.pickSchool;
        selectSchoolInForm(schoolId);
        switchMenu('menu-formulir');
        persistDraftFromForm();
        showToast(`Jenjang ${schoolId} dipilih pada formulir.`);
      });
    });
  }

  // Render Menu 2: Brosur Table
  function renderBrochureTable() {
    brochureTableBody.innerHTML = SCHOOLS.map(
      (s) => `
      <tr>
        <td>
          <strong>${escapeHtml(s.fullName)}</strong><br />
          <span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(s.subtitle)}</span>
        </td>
        <td>${escapeHtml(s.schedule)}</td>
        <td>${escapeHtml(s.facilities.join(', '))}</td>
        <td><strong>${escapeHtml(s.tuitionInfo)}</strong></td>
      </tr>
    `
    ).join('');
  }

  // Render Menu 3: School Selector
  function renderSchoolSelector() {
    schoolSelectorGrid.innerHTML = SCHOOLS.map(
      (s, idx) => `
      <div class="school-option">
        <input type="radio" name="sekolah" id="school_${idx}" value="${escapeHtml(s.id)}" required />
        <label for="school_${idx}">
          <span class="opt-title">${escapeHtml(s.name)}</span>
          <span class="opt-sub">${escapeHtml(s.subtitle)}</span>
        </label>
      </div>
    `
    ).join('');
  }

  function selectSchoolInForm(schoolId) {
    const radio = schoolSelectorGrid.querySelector(`input[name="sekolah"][value="${schoolId}"]`);
    if (radio) radio.checked = true;
  }

  // ===== Upload Berkas (KK, Akta, Pas Foto 3x4) =====
  function setupDocUploader(key, inputId, previewId, infoId, cardId, clearId, defaultInfo) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    const info = document.getElementById(infoId);
    const card = document.getElementById(cardId);
    const clearBtn = document.getElementById(clearId);

    function renderDocState() {
      const doc = currentDocs[key];
      if (!doc) {
        preview.innerHTML = 'Belum ada file';
        info.textContent = defaultInfo;
        card.classList.remove('has-file');
        clearBtn.classList.add('hidden');
        return;
      }
      card.classList.add('has-file');
      clearBtn.classList.remove('hidden');
      info.textContent = `${doc.name} (${doc.sizeKb} KB)`;
      if (doc.dataUrl && doc.dataUrl.startsWith('data:image/')) {
        preview.innerHTML = `<img src="${doc.dataUrl}" alt="${escapeHtml(doc.name)}" />`;
      } else {
        preview.innerHTML = `<span>📄 ${escapeHtml(doc.name)}</span>`;
      }
    }

    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) {
        showToast('Ukuran file maksimal 8 MB.');
        input.value = '';
        return;
      }
      try {
        const compressed = await readFileCompressed(file, key === 'foto' ? 720 : 1280, 0.78);
        currentDocs[key] = compressed;
        renderDocState();
        showToast(`Berkas ${file.name} siap (${compressed.sizeKb} KB).`);
      } catch {
        showToast('Gagal memproses file berkas.');
      }
    });

    clearBtn.addEventListener('click', () => {
      currentDocs[key] = null;
      input.value = '';
      renderDocState();
    });

    return renderDocState;
  }

  const resetKkUI = setupDocUploader('kk', 'docKk', 'previewKk', 'infoKk', 'cardDocKk', 'clearKk', 'Opsional');
  const resetAktaUI = setupDocUploader('akta', 'docAkta', 'previewAkta', 'infoAkta', 'cardDocAkta', 'clearAkta', 'Opsional');
  const resetFotoUI = setupDocUploader('foto', 'docFoto', 'previewFoto', 'infoFoto', 'cardDocFoto', 'clearFoto', 'Tampil di Kartu');

  function clearAllDocsUI() {
    currentDocs.kk = null;
    currentDocs.akta = null;
    currentDocs.foto = null;
    document.getElementById('docKk').value = '';
    document.getElementById('docAkta').value = '';
    document.getElementById('docFoto').value = '';
    resetKkUI();
    resetAktaUI();
    resetFotoUI();
  }

  // ===== Auto-Save Draft =====
  const DRAFT_FIELDS = [
    'namaLengkap', 'tempatLahir', 'tanggalLahir', 'nik', 'nisn',
    'asalSekolah', 'anakKe', 'alamat', 'namaAyah', 'pekerjaanAyah',
    'namaIbu', 'pekerjaanIbu', 'noWa', 'email', 'jalur', 'catatan'
  ];

  function persistDraftFromForm() {
    const draft = {};
    DRAFT_FIELDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) draft[id] = el.value;
    });
    const sch = ppdbForm.querySelector('input[name="sekolah"]:checked');
    const jk = ppdbForm.querySelector('input[name="jenisKelamin"]:checked');
    if (sch) draft.sekolah = sch.value;
    if (jk) draft.jenisKelamin = jk.value;
    saveDraft(draft);
  }

  function restoreDraftToForm() {
    const draft = loadDraft();
    if (!draft) return;
    DRAFT_FIELDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el && draft[id] !== undefined) el.value = draft[id];
    });
    if (draft.sekolah) selectSchoolInForm(draft.sekolah);
    if (draft.jenisKelamin) {
      const jkEl = ppdbForm.querySelector(`input[name="jenisKelamin"][value="${draft.jenisKelamin}"]`);
      if (jkEl) jkEl.checked = true;
    }
  }

  ppdbForm.addEventListener('input', persistDraftFromForm);
  ppdbForm.addEventListener('change', persistDraftFromForm);

  document.getElementById('btnResetForm').addEventListener('click', () => {
    ppdbForm.reset();
    clearAllDocsUI();
    clearDraft();
    showToast('Formulir dan draf telah dikosongkan.');
  });

  // ===== Query Parameter Fallback (Share Link) =====
  function applyUrlParams() {
    try {
      const params = new URLSearchParams(window.location.search);
      const menu = params.get('menu') || params.get('mode');
      const sekolah = params.get('sekolah');
      if (menu === 'formulir' || menu === 'form') switchMenu('menu-formulir');
      else if (menu === 'brosur') switchMenu('menu-brosur');
      else if (menu === 'kegiatan') switchMenu('menu-kegiatan');

      if (sekolah) {
        selectSchoolInForm(sekolah);
        switchMenu('menu-formulir');
      }
    } catch (_) {}
  }

  // ===== Submit Form =====
  ppdbForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const sekolahEl = ppdbForm.querySelector('input[name="sekolah"]:checked');
    const jkEl = ppdbForm.querySelector('input[name="jenisKelamin"]:checked');

    if (!sekolahEl) {
      showToast('Silakan pilih jenjang sekolah tujuan terlebih dahulu.');
      schoolSelectorGrid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const namaLengkap = document.getElementById('namaLengkap').value.trim();
    const tempatLahir = document.getElementById('tempatLahir').value.trim();
    const tanggalLahir = document.getElementById('tanggalLahir').value;
    const asalSekolah = document.getElementById('asalSekolah').value.trim();
    const alamat = document.getElementById('alamat').value.trim();
    const namaAyah = document.getElementById('namaAyah').value.trim();
    const namaIbu = document.getElementById('namaIbu').value.trim();
    const noWa = document.getElementById('noWa').value.trim();

    if (!jkEl) {
      showToast('Silakan pilih jenis kelamin calon siswa.');
      return;
    }

    if (!namaLengkap || !tempatLahir || !tanggalLahir || !asalSekolah || !alamat || !namaAyah || !namaIbu || !noWa) {
      showToast('Mohon lengkapi semua kolom wajib bertanda *');
      return;
    }

    const submitBtn = document.getElementById('btnSubmitForm');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Menyimpan...';

    const payload = {
      sekolah: sekolahEl.value,
      namaLengkap,
      jenisKelamin: jkEl.value,
      tempatLahir,
      tanggalLahir,
      nik: document.getElementById('nik').value.trim() || '-',
      nisn: document.getElementById('nisn').value.trim() || '-',
      asalSekolah,
      anakKe: document.getElementById('anakKe').value.trim() || '-',
      alamat,
      namaAyah,
      pekerjaanAyah: document.getElementById('pekerjaanAyah').value.trim() || '-',
      namaIbu,
      pekerjaanIbu: document.getElementById('pekerjaanIbu').value.trim() || '-',
      noWa,
      email: document.getElementById('email').value.trim() || '-',
      jalur: document.getElementById('jalur').value,
      catatan: document.getElementById('catatan').value.trim() || '-',
      docs: {
        kk: currentDocs.kk ? { ...currentDocs.kk } : null,
        akta: currentDocs.akta ? { ...currentDocs.akta } : null,
        foto: currentDocs.foto ? { ...currentDocs.foto } : null
      }
    };

    try {
      const saved = await addRegistrant(payload);
      lastSavedRecord = saved;
      showReceipt(saved);
      ppdbForm.reset();
      clearAllDocsUI();
      clearDraft();
      showToast('Pendaftaran berhasil disimpan!');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = '✅ Kirim Pendaftaran';
    }
  });

  function showReceipt(rec) {
    const fotoHtml =
      rec.docs && rec.docs.foto && rec.docs.foto.dataUrl
        ? `<img src="${rec.docs.foto.dataUrl}" alt="Pas Foto 3x4" />`
        : '<span>Pas Foto<br/>3×4</span>';

    const berkasList = [
      rec.docs && rec.docs.kk ? 'KK ✓' : 'KK -',
      rec.docs && rec.docs.akta ? 'Akta ✓' : 'Akta -',
      rec.docs && rec.docs.foto ? 'Foto ✓' : 'Foto -'
    ].join(' • ');

    receiptContent.innerHTML = `
      <div class="kartu-pendaftaran">
        <div class="kartu-head">
          <div>
            <div style="font-size:0.72rem; letter-spacing:0.6px; color:#f9e28b; font-weight:700;">KARTU BUKTI PENDAFTARAN PPDB</div>
            <div style="font-size:1.05rem; font-weight:800;">YAYASAN AL-ISHLAH</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:0.95rem; font-weight:800; color:#f9e28b;">${escapeHtml(rec.noPendaftaran)}</div>
            <div style="font-size:0.72rem; color:#d1e7dd;">${escapeHtml(formatDateID(rec.tanggalDaftar))}</div>
          </div>
        </div>
        <div class="kartu-body">
          <div class="kartu-foto">${fotoHtml}</div>
          <div>
            <div class="receipt-row"><span>Jenjang Sekolah</span><strong>${escapeHtml(rec.sekolah)}</strong></div>
            <div class="receipt-row"><span>Nama Calon Siswa</span><strong>${escapeHtml(rec.namaLengkap)}</strong></div>
            <div class="receipt-row"><span>Jenis Kelamin</span><strong>${escapeHtml(rec.jenisKelamin)}</strong></div>
            <div class="receipt-row"><span>Tempat, Tgl Lahir</span><span>${escapeHtml(rec.tempatLahir)}, ${escapeHtml(rec.tanggalLahir)}</span></div>
            <div class="receipt-row"><span>Asal Sekolah</span><span>${escapeHtml(rec.asalSekolah)}</span></div>
            <div class="receipt-row"><span>Orang Tua</span><span>${escapeHtml(rec.namaAyah)} / ${escapeHtml(rec.namaIbu)}</span></div>
            <div class="receipt-row"><span>No. WhatsApp</span><span>${escapeHtml(rec.noWa)}</span></div>
            <div class="receipt-row"><span>Jalur</span><span>${escapeHtml(rec.jalur)}</span></div>
            <div class="receipt-row"><span>Berkas</span><span>${escapeHtml(berkasList)}</span></div>
            <div class="receipt-row"><span>Status</span><span class="badge badge-wait">${escapeHtml(rec.status)}</span></div>
          </div>
        </div>
      </div>
    `;
    receiptModal.classList.add('open');
  }

  document.getElementById('btnDownloadJsonReceipt').addEventListener('click', () => {
    if (!lastSavedRecord) return;
    const blob = new Blob([JSON.stringify(lastSavedRecord, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bukti_${lastSavedRecord.noPendaftaran}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  function closeReceipt() {
    receiptModal.classList.remove('open');
  }

  document.getElementById('closeReceiptBtn').addEventListener('click', closeReceipt);
  document.getElementById('doneReceiptBtn').addEventListener('click', closeReceipt);
  receiptModal.addEventListener('click', (e) => {
    if (e.target === receiptModal) closeReceipt();
  });

  // Initialize
  window.addEventListener('DOMContentLoaded', async () => {
    updateConnectionUI();
    window.addEventListener('online', () => {
      updateConnectionUI();
      showToast('Koneksi kembali Online. Menyinkronkan antrean...');
      syncPendingQueue();
    });
    window.addEventListener('offline', () => {
      updateConnectionUI();
      showToast('Mode Offline aktif. Pendaftaran tetap tersimpan di perangkat.');
    });

    await initStore();
    renderKegiatanFilters();
    renderKegiatanCards();
    renderBrochureTable();
    renderSchoolSelector();
    restoreDraftToForm();
    applyUrlParams();
  });
})();
