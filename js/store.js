// Shared Data Store (IndexedDB + localStorage + Sync Queue + Cloud Webhook + Akun Panitia)
(function (global) {
  const STORAGE_KEYS = {
    REGISTRATIONS: 'ppdb_alishlah_registrants_v1',
    DRAFT: 'ppdb_alishlah_draft_v1',
    SYNC_QUEUE: 'ppdb_alishlah_sync_queue_v1',
    ACCOUNTS: 'ppdb_alishlah_accounts_v1',
    SESSION: 'ppdb_alishlah_session_v1',
    WEBHOOK_URL: 'ppdb_alishlah_webhook_url_v1'
  };

  const IDB_CONFIG = {
    DB_NAME: 'PPDB_Yayasan_AlIshlah_DB',
    VERSION: 1,
    STORE_REGISTRATIONS: 'registrations',
    STORE_META: 'meta'
  };

  const CHANNEL_NAME = 'ppdb_alishlah_sync';

  const SCHOOLS = [
    {
      id: 'TK',
      name: 'TK',
      fullName: 'TK Islam Al-Ishlah',
      shortSheet: 'TK',
      subtitle: 'Usia 4–6 Tahun • Bermain & Karakter Islami',
      badge: 'Pendidikan Anak Usia Dini',
      schedule: 'Senin–Jumat, 07.30–11.30 WIB',
      tuitionInfo: 'Uang Pangkal Rp 2.500.000 • SPP Rp 250.000/bulan',
      activities: [
        'Pembiasaan doa harian, adab Islami, dan hafalan surat pendek (Juz Amma)',
        'Motorik halus & kasar melalui permainan edukatif dan berkebun',
        'Pengenalan calistung ceria, mewarnai, dan seni musik Islami',
        'Outing class edukatif & manasik haji cilik setiap semester'
      ],
      facilities: ['Ruang kelas ber-AC & ramah anak', 'Area bermain indoor & outdoor', 'Perpustakaan mini bergambar']
    },
    {
      id: 'SD',
      name: 'SD',
      fullName: 'SD Islam Terpadu Al-Ishlah',
      shortSheet: 'SD',
      subtitle: 'Kelas 1–6 • Kurikulum Nasional & Tahfidz',
      badge: 'Sekolah Dasar',
      schedule: 'Senin–Jumat, 07.00–14.00 WIB',
      tuitionInfo: 'Uang Pangkal Rp 4.500.000 • SPP Rp 400.000/bulan',
      activities: [
        'Program Tahfidz Al-Qur’an target minimal 2 Juz saat lulus',
        'Ekstrakurikuler Pramuka, Panahan, Pencak Silat, dan Futsal',
        'Klinik Sains, Robotik dasar, dan Bahasa Arab & Inggris aktif',
        'Shalat Dhuha & Dzuhur berjamaah serta pembiasaan sedekah Jumat'
      ],
      facilities: ['Lab Komputer & IPA', 'Masjid & Aula Serbaguna', 'Lapangan Olahraga & Kantin Sehat']
    },
    {
      id: 'SMP Boarding School',
      name: 'SMP Boarding School',
      fullName: 'SMP Al-Ishlah (Boarding School)',
      shortSheet: 'SMP Boarding',
      subtitle: 'Program Asrama • Tahfidz & Kepemimpinan',
      badge: 'SMP Berasrama',
      schedule: 'Full Asrama 24 Jam (Terjadwal Terpadu)',
      tuitionInfo: 'Uang Pangkal Rp 7.500.000 • SPP + Asrama & Makan Rp 1.350.000/bulan',
      activities: [
        'Halaqah Tahfidz intensif (Subuh & Maghrib) target 5–10 Juz',
        'Kajian kitab kuning dasar, Fiqih, dan pembinaan karakter kemandirian',
        'Bilingual Day (Bahasa Arab & Bahasa Inggris) di lingkungan asrama',
        'Organisasi santri, bela diri, jurnalistik, dan olimpiade sains'
      ],
      facilities: ['Asrama Putra & Putri terpisah', 'Makan bergizi 3x sehari + laundry', 'Klinik kesehatan 24 jam & musyrif/ah']
    },
    {
      id: 'SMP Full Day School',
      name: 'SMP Full Day School',
      fullName: 'SMP Al-Ishlah (Full Day School)',
      shortSheet: 'SMP FullDay',
      subtitle: 'Pulang Sore • Akademik Unggul & Karakter',
      badge: 'SMP Non-Asrama',
      schedule: 'Senin–Jumat, 07.00–15.30 WIB',
      tuitionInfo: 'Uang Pangkal Rp 6.000.000 • SPP Rp 650.000/bulan',
      activities: [
        'Kurikulum Merdeka terintegrasi nilai-nilai keislaman & tahsin Al-Qur’an',
        'Klub Olimpiade Matematika, IPA, IPS, serta Coding & Desain Grafis',
        'Shalat Dhuha, Dzuhur, dan Ashar berjamaah di sekolah',
        'Ekstrakurikuler Basket, Badminton, Paskibra, dan Karya Ilmiah Remaja'
      ],
      facilities: ['Kelas multimedia & Lab Komputer', 'Lab IPA lengkap', 'Perpustakaan digital & masjid']
    },
    {
      id: 'SMA',
      name: 'SMA',
      fullName: 'SMA Islam Al-Ishlah',
      shortSheet: 'SMA',
      subtitle: 'Persiapan PTN & Karier • Sains, Sosial & Bahasa',
      badge: 'Sekolah Menengah Atas',
      schedule: 'Senin–Jumat, 07.00–15.30 WIB',
      tuitionInfo: 'Uang Pangkal Rp 6.500.000 • SPP Rp 700.000/bulan',
      activities: [
        'Bimbingan intensif UTBK-SNBT dan persiapan masuk PTN favorit',
        'Riset ilmiah remaja, debat Bahasa Inggris, dan kewirausahaan muda',
        'Mentoring keislaman pekanan, kepemimpinan OSIS, dan bakti sosial',
        'Ekstrakurikuler Fotografi, Sinematografi, Futsal, dan Palang Merah Remaja'
      ],
      facilities: ['Lab Fisika, Kimia, Biologi & Komputer', 'Ruang Konseling Karier & PTN', 'Lapangan serbaguna & Masjid']
    },
    {
      id: 'Madrasah Aliyah',
      name: 'Madrasah Aliyah',
      fullName: 'Madrasah Aliyah (MA) Al-Ishlah',
      shortSheet: 'MA',
      subtitle: 'Peminatan IPA, IPS & Keagamaan • Tafaqquh Fiddin',
      badge: 'Madrasah Aliyah',
      schedule: 'Senin–Sabtu, 07.00–14.30 WIB',
      tuitionInfo: 'Uang Pangkal Rp 5.500.000 • SPP Rp 550.000/bulan',
      activities: [
        'Pendalaman Ulumul Qur’an, Hadits, Fiqih, Ushul Fiqih, dan Bahasa Arab aktif',
        'Program Tahfidz bersanad serta persiapan studi ke Timur Tengah & PTKIN',
        'Latihan khitobah/ceramah 3 bahasa (Indonesia, Arab, Inggris)',
        'Kajian kitab turats, kaligrafi, hadroh, dan pengabdian masyarakat'
      ],
      facilities: ['Perpustakaan Kitab & Literatur Islam', 'Lab Bahasa & Komputer', 'Masjid Jami’ & Aula Kajian']
    }
  ];

  const GENDERS = ['Laki-laki', 'Perempuan'];
  const DEFAULT_ACCOUNTS = [
    { username: 'panitia', nama: 'Panitia PPDB Al-Ishlah', password: '123456', role: 'Admin', aktif: 'Ya' }
  ];

  let dbInstance = null;
  let registrationsCache = [];
  let channel = null;

  try {
    if ('BroadcastChannel' in global) {
      channel = new BroadcastChannel(CHANNEL_NAME);
    }
  } catch (_) {}

  function notifyUpdated() {
    if (channel) {
      channel.postMessage({ type: 'UPDATED', timestamp: Date.now() });
    }
  }

  // ===== IndexedDB Layer =====
  function initDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve) => {
      if (!('indexedDB' in global)) {
        resolve(null);
        return;
      }
      try {
        const req = global.indexedDB.open(IDB_CONFIG.DB_NAME, IDB_CONFIG.VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_CONFIG.STORE_REGISTRATIONS)) {
            db.createObjectStore(IDB_CONFIG.STORE_REGISTRATIONS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(IDB_CONFIG.STORE_META)) {
            db.createObjectStore(IDB_CONFIG.STORE_META, { keyPath: 'key' });
          }
        };
        req.onsuccess = (e) => {
          dbInstance = e.target.result;
          resolve(dbInstance);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  function readIDBRegistrations() {
    return new Promise(async (resolve) => {
      const db = await initDB();
      if (!db) return resolve(null);
      try {
        const tx = db.transaction(IDB_CONFIG.STORE_REGISTRATIONS, 'readonly');
        const store = tx.objectStore(IDB_CONFIG.STORE_REGISTRATIONS);
        const req = store.getAll();
        req.onsuccess = () => {
          const rows = Array.isArray(req.result) ? req.result : [];
          rows.sort((a, b) => String(b.tanggalDaftar || '').localeCompare(String(a.tanggalDaftar || '')));
          resolve(rows);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  function writeIDBRegistrations(list) {
    return new Promise(async (resolve) => {
      const db = await initDB();
      if (!db) return resolve(false);
      try {
        const tx = db.transaction(IDB_CONFIG.STORE_REGISTRATIONS, 'readwrite');
        const store = tx.objectStore(IDB_CONFIG.STORE_REGISTRATIONS);
        store.clear();
        for (const item of list) {
          store.put(item);
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  function stripDocsForLocalStorage(list) {
    // Agar tidak melebihi kuota 5MB localStorage jika foto/KK besar
    return list.map((r) => {
      if (!r.docs) return r;
      const copy = { ...r, docs: {} };
      ['kk', 'akta', 'foto'].forEach((k) => {
        if (r.docs[k]) {
          copy.docs[k] = {
            name: r.docs[k].name,
            sizeKb: r.docs[k].sizeKb,
            driveUrl: r.docs[k].driveUrl || '',
            hasFile: Boolean(r.docs[k].dataUrl || r.docs[k].driveUrl || r.docs[k].hasFile)
          };
        }
      });
      return copy;
    });
  }

  function readLocalRegistrations() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async function initStore() {
    await initDB();
    const idbRows = await readIDBRegistrations();
    const lsRows = readLocalRegistrations();

    if (idbRows && idbRows.length > 0) {
      registrationsCache = idbRows;
    } else if (lsRows.length > 0) {
      registrationsCache = lsRows;
      await writeIDBRegistrations(lsRows);
    } else {
      registrationsCache = [];
    }
    return registrationsCache;
  }

  function getRegistrants() {
    if (registrationsCache.length > 0) return registrationsCache;
    return readLocalRegistrations();
  }

  async function saveRegistrants(list) {
    registrationsCache = list;
    await writeIDBRegistrations(list);
    try {
      localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(list));
    } catch {
      try {
        localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(stripDocsForLocalStorage(list)));
      } catch (_) {}
    }
    notifyUpdated();
  }

  function generateRegNumber(existingList) {
    const year = new Date().getFullYear();
    const prefix = `PPDB-${year}-`;
    let maxSeq = 0;
    existingList.forEach((item) => {
      if (item.noPendaftaran && item.noPendaftaran.startsWith(prefix)) {
        const num = parseInt(item.noPendaftaran.replace(prefix, ''), 10);
        if (!isNaN(num) && num > maxSeq) maxSeq = num;
      }
    });
    return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
  }

  // ===== Sync Queue & Cloud Webhook =====
  function getWebhookUrl() {
    return (localStorage.getItem(STORAGE_KEYS.WEBHOOK_URL) || '').trim();
  }

  function setWebhookUrl(url) {
    localStorage.setItem(STORAGE_KEYS.WEBHOOK_URL, String(url || '').trim());
  }

  function getSyncQueue() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SYNC_QUEUE);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function setSyncQueue(q) {
    try {
      localStorage.setItem(STORAGE_KEYS.SYNC_QUEUE, JSON.stringify(q));
    } catch (_) {}
  }

  async function pushRecordToCloud(record) {
    const url = getWebhookUrl();
    if (!url || !navigator.onLine) return false;
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert', data: record })
      });
      return true;
    } catch {
      return false;
    }
  }

  async function syncPendingQueue() {
    const url = getWebhookUrl();
    const queue = getSyncQueue();
    if (!url || !navigator.onLine || queue.length === 0) return { synced: 0, remaining: queue.length };

    const all = getRegistrants();
    const toSync = queue
      .map((id) => all.find((r) => r.id === id))
      .filter(Boolean);

    if (toSync.length === 0) {
      setSyncQueue([]);
      return { synced: 0, remaining: 0 };
    }

    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert_batch', records: toSync })
      });

      const updated = all.map((r) => (queue.includes(r.id) ? { ...r, cloudSynced: true } : r));
      await saveRegistrants(updated);
      setSyncQueue([]);
      return { synced: toSync.length, remaining: 0 };
    } catch {
      return { synced: 0, remaining: queue.length };
    }
  }

  async function pullFromCloud() {
    const url = getWebhookUrl();
    if (!url || !navigator.onLine) return { ok: false, error: 'URL Web App belum diatur atau perangkat offline.' };
    try {
      const sep = url.includes('?') ? '&' : '?';
      const res = await fetch(`${url}${sep}action=list`);
      const json = await res.json();
      if (!json || !json.ok || !Array.isArray(json.records)) {
        return { ok: false, error: (json && json.error) || 'Format respons server tidak sesuai.' };
      }

      const local = getRegistrants();
      const map = new Map();
      local.forEach((r) => map.set(r.id, r));
      json.records.forEach((cr) => {
        const existing = map.get(cr.id);
        if (!existing) {
          map.set(cr.id, { ...cr, cloudSynced: true });
        } else {
          // Pertahankan berkas lokal jika cloud belum punya dataUrl
          const mergedDocs = {
            kk: (existing.docs && existing.docs.kk && existing.docs.kk.dataUrl) ? existing.docs.kk : (cr.docs && cr.docs.kk) || null,
            akta: (existing.docs && existing.docs.akta && existing.docs.akta.dataUrl) ? existing.docs.akta : (cr.docs && cr.docs.akta) || null,
            foto: (existing.docs && existing.docs.foto && existing.docs.foto.dataUrl) ? existing.docs.foto : (cr.docs && cr.docs.foto) || null
          };
          map.set(cr.id, { ...existing, ...cr, docs: mergedDocs, cloudSynced: true });
        }
      });

      const mergedList = Array.from(map.values()).sort((a, b) =>
        String(b.tanggalDaftar || '').localeCompare(String(a.tanggalDaftar || ''))
      );
      await saveRegistrants(mergedList);
      return { ok: true, count: json.records.length };
    } catch (err) {
      return { ok: false, error: err.message || 'Gagal terhubung ke Google Apps Script.' };
    }
  }

  async function addRegistrant(payload) {
    const list = getRegistrants();
    const record = {
      id: 'reg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      noPendaftaran: generateRegNumber(list),
      tanggalDaftar: new Date().toISOString(),
      status: 'Menunggu Verifikasi',
      adminNote: '',
      cloudSynced: false,
      ...payload
    };

    const nextList = [record, ...list];
    await saveRegistrants(nextList);

    const synced = await pushRecordToCloud(record);
    if (synced) {
      record.cloudSynced = true;
      await saveRegistrants(nextList);
    } else if (getWebhookUrl()) {
      const q = getSyncQueue();
      if (!q.includes(record.id)) {
        q.push(record.id);
        setSyncQueue(q);
      }
    }
    return record;
  }

  async function updateRegistrant(id, patch) {
    const list = getRegistrants();
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
    await saveRegistrants(list);
    await pushRecordToCloud(list[idx]);
    return true;
  }

  async function updateStatus(id, newStatus) {
    return updateRegistrant(id, { status: newStatus });
  }

  async function deleteRegistrant(id) {
    const target = getRegistrants().find((r) => r.id === id);
    const list = getRegistrants().filter((r) => r.id !== id);
    await saveRegistrants(list);
    const url = getWebhookUrl();
    if (url && navigator.onLine && target) {
      try {
        await fetch(url, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'delete', id: target.id, noPendaftaran: target.noPendaftaran, namaLengkap: target.namaLengkap })
        });
      } catch (_) {}
    }
  }

  async function importRegistrants(records, replace = false) {
    if (!Array.isArray(records)) return 0;
    const current = replace ? [] : [...getRegistrants()];
    const existingIds = new Set(current.map((r) => r.id));
    let added = 0;
    records.forEach((rec) => {
      if (rec && rec.namaLengkap && rec.sekolah && rec.jenisKelamin) {
        const id = rec.id && !existingIds.has(rec.id)
          ? rec.id
          : 'reg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
        existingIds.add(id);
        current.push({
          ...rec,
          id,
          noPendaftaran: rec.noPendaftaran || generateRegNumber(current),
          tanggalDaftar: rec.tanggalDaftar || new Date().toISOString(),
          status: rec.status || 'Menunggu Verifikasi'
        });
        added++;
      }
    });
    await saveRegistrants(current);
    return added;
  }

  // ===== Draft Form =====
  function saveDraft(draftObj) {
    try {
      localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(draftObj));
    } catch (_) {}
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DRAFT);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(STORAGE_KEYS.DRAFT);
    } catch (_) {}
  }

  // ===== Akun & Sesi Panitia =====
  function getLocalAccounts() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
      const parsed = raw ? JSON.parse(raw) : null;
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (_) {}
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(DEFAULT_ACCOUNTS));
    return [...DEFAULT_ACCOUNTS];
  }

  function saveLocalAccount(acc) {
    const list = getLocalAccounts();
    const idx = list.findIndex((a) => String(a.username).toLowerCase() === String(acc.username).toLowerCase());
    if (idx !== -1) list[idx] = { ...list[idx], ...acc };
    else list.push(acc);
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(list));
    return list;
  }

  function deleteLocalAccount(username) {
    const list = getLocalAccounts();
    if (list.length <= 1) return { ok: false, reason: 'cannot_delete_last' };
    const next = list.filter((a) => String(a.username).toLowerCase() !== String(username).toLowerCase());
    localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(next));
    return { ok: true, accounts: next };
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(user) {
    if (!user) localStorage.removeItem(STORAGE_KEYS.SESSION);
    else localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(user));
  }

  // ===== Image Compression Helper (KK / Akta / Foto 3x4) =====
  function readFileCompressed(file, maxDim = 1280, quality = 0.78) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('File kosong'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal membaca file'));
      reader.onload = () => {
        const result = reader.result;
        if (!file.type.startsWith('image/')) {
          return resolve({
            name: file.name,
            sizeKb: Math.round(file.size / 1024),
            dataUrl: result
          });
        }
        const img = new Image();
        img.onerror = () => resolve({ name: file.name, sizeKb: Math.round(file.size / 1024), dataUrl: result });
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve({
            name: file.name,
            sizeKb: Math.round((compressed.length * 0.75) / 1024),
            dataUrl: compressed
          });
        };
        img.src = result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function loadSampleData() {
    const now = Date.now();
    const samples = [
      { sekolah: 'TK', namaLengkap: 'Muhammad Rayyan Al-Fatih', jenisKelamin: 'Laki-laki', tempatLahir: 'Bekasi', tanggalLahir: '2021-04-12', nik: '3275011204210001', nisn: '-', asalSekolah: 'PAUD Melati', anakKe: '1', alamat: 'Jl. Kenanga No. 14, Kel. Harapan Jaya', namaAyah: 'Ahmad Fauzi', pekerjaanAyah: 'Pegawai Swasta', namaIbu: 'Siti Aminah', pekerjaanIbu: 'Ibu Rumah Tangga', noWa: '081234567801', email: 'fauzi.ahmad@example.com', jalur: 'Reguler', catatan: 'Tidak ada alergi', status: 'Terverifikasi' },
      { sekolah: 'TK', namaLengkap: 'Aisyah Humaira Putri', jenisKelamin: 'Perempuan', tempatLahir: 'Jakarta', tanggalLahir: '2021-08-20', nik: '3275016008210002', nisn: '-', asalSekolah: 'KB Ceria', anakKe: '2', alamat: 'Perum Al-Ishlah Blok B2 No. 5', namaAyah: 'Hendra Wijaya', pekerjaanAyah: 'Wiraswasta', namaIbu: 'Nurul Hidayah', pekerjaanIbu: 'Guru', noWa: '081234567802', email: 'nurul.h@example.com', jalur: 'Reguler', catatan: '', status: 'Diterima' },
      { sekolah: 'SD', namaLengkap: 'Umar Abdurrahman', jenisKelamin: 'Laki-laki', tempatLahir: 'Bekasi', tanggalLahir: '2019-02-15', nik: '3275011502190003', nisn: '0194512001', asalSekolah: 'TK Islam Al-Ishlah', anakKe: '1', alamat: 'Jl. Flamboyan Raya No. 22', namaAyah: 'Budi Santoso', pekerjaanAyah: 'ASN / PNS', namaIbu: 'Dewi Kartika', pekerjaanIbu: 'Perawat', noWa: '081234567803', email: 'budi.santoso@example.com', jalur: 'Tahfidz', catatan: 'Sudah hafal Juz 30 separuh', status: 'Terverifikasi' },
      { sekolah: 'SD', namaLengkap: 'Khadijah Azzahra', jenisKelamin: 'Perempuan', tempatLahir: 'Depok', tanggalLahir: '2019-06-05', nik: '3276024506190004', nisn: '0194512002', asalSekolah: 'TKIT Permata', anakKe: '3', alamat: 'Jl. Merpati No. 88', namaAyah: 'Ridwan Kamiludin', pekerjaanAyah: 'Dosen', namaIbu: 'Fitriani', pekerjaanIbu: 'Ibu Rumah Tangga', noWa: '081234567804', email: '', jalur: 'Reguler', catatan: '', status: 'Menunggu Verifikasi' },
      { sekolah: 'SMP Boarding School', namaLengkap: 'Zaidan Al-Ghifari', jenisKelamin: 'Laki-laki', tempatLahir: 'Bogor', tanggalLahir: '2013-11-10', nik: '3271031011130005', nisn: '0138821005', asalSekolah: 'SDIT Al-Ishlah', anakKe: '1', alamat: 'Jl. Raya Bogor KM 34', namaAyah: 'Hasan Basri', pekerjaanAyah: 'Pengusaha', namaIbu: 'Rina Marlina', pekerjaanIbu: 'Apoteker', noWa: '081234567805', email: 'hasan.basri@example.com', jalur: 'Tahfidz', catatan: 'Hafalan 3 Juz, siap tinggal di asrama', status: 'Diterima' },
      { sekolah: 'SMP Boarding School', namaLengkap: 'Fatimah Az-Zahra', jenisKelamin: 'Perempuan', tempatLahir: 'Bandung', tanggalLahir: '2013-09-25', nik: '3273016509130006', nisn: '0138821006', asalSekolah: 'SDN 03 Cikarang', anakKe: '2', alamat: 'Komplek Griya Asri Blok C10', namaAyah: 'Yusuf Mansuruddin', pekerjaanAyah: 'Karyawan BUMN', namaIbu: 'Laila Sari', pekerjaanIbu: 'Ibu Rumah Tangga', noWa: '081234567806', email: 'yusuf.m@example.com', jalur: 'Prestasi', catatan: 'Juara 1 MHQ tingkat kecamatan', status: 'Terverifikasi' },
      { sekolah: 'SMP Full Day School', namaLengkap: 'Naufal Hakim', jenisKelamin: 'Laki-laki', tempatLahir: 'Bekasi', tanggalLahir: '2014-01-18', nik: '3275011801140007', nisn: '0147712007', asalSekolah: 'SDIT Al-Ishlah', anakKe: '2', alamat: 'Jl. Ahmad Yani No. 19', namaAyah: 'Dedi Kurniawan', pekerjaanAyah: 'Arsitek', namaIbu: 'Maya Sari', pekerjaanIbu: 'Akuntan', noWa: '081234567807', email: '', jalur: 'Reguler', catatan: '', status: 'Menunggu Verifikasi' },
      { sekolah: 'SMP Full Day School', namaLengkap: 'Nadia Safira', jenisKelamin: 'Perempuan', tempatLahir: 'Jakarta', tanggalLahir: '2013-12-03', nik: '3175024312130008', nisn: '0137712008', asalSekolah: 'SDN Harapan Baru 01', anakKe: '1', alamat: 'Jl. Cempaka Putih No. 7', namaAyah: 'Arif Rahman', pekerjaanAyah: 'Programmer', namaIbu: 'Dina Amelia', pekerjaanIbu: 'Desainer', noWa: '081234567808', email: 'arif.r@example.com', jalur: 'Prestasi', catatan: 'Juara Olimpiade Matematika SD', status: 'Diterima' },
      { sekolah: 'SMA', namaLengkap: 'Fathan Mubarak', jenisKelamin: 'Laki-laki', tempatLahir: 'Bekasi', tanggalLahir: '2011-05-14', nik: '3275011405110009', nisn: '0119923009', asalSekolah: 'SMPN 2 Bekasi', anakKe: '1', alamat: 'Jl. Cut Mutia No. 45', namaAyah: 'Syahrul Gunawan', pekerjaanAyah: 'Dokter', namaIbu: 'Ratna Dewi', pekerjaanIbu: 'Bidan', noWa: '081234567809', email: 'fathan.m@example.com', jalur: 'Prestasi', catatan: 'Minat peminatan Saintek / Kedokteran', status: 'Terverifikasi' },
      { sekolah: 'SMA', namaLengkap: 'Salma Nabilah', jenisKelamin: 'Perempuan', tempatLahir: 'Tangerang', tanggalLahir: '2011-07-29', nik: '3671016907110010', nisn: '0119923010', asalSekolah: 'SMPIT Al-Madinah', anakKe: '2', alamat: 'Perum Taman Wisma Asri Blok E4', namaAyah: 'Imam Santoso', pekerjaanAyah: 'Wiraswasta', namaIbu: 'Sri Wahyuni', pekerjaanIbu: 'Guru', noWa: '081234567810', email: '', jalur: 'Reguler', catatan: '', status: 'Menunggu Verifikasi' },
      { sekolah: 'Madrasah Aliyah', namaLengkap: 'Ahmad Muzammil', jenisKelamin: 'Laki-laki', tempatLahir: 'Cirebon', tanggalLahir: '2011-03-08', nik: '3209010803110011', nisn: '0116654011', asalSekolah: 'MTs Al-Ishlah', anakKe: '3', alamat: 'Jl. Pesantren No. 11', namaAyah: 'K.H. Abdul Hamid', pekerjaanAyah: 'Pengajar / Mubaligh', namaIbu: 'Ustadzah Halimah', pekerjaanIbu: 'Pengajar', noWa: '081234567811', email: 'muzammil@example.com', jalur: 'Tahfidz', catatan: 'Hafal 10 Juz, minat jurusan Keagamaan', status: 'Diterima' },
      { sekolah: 'Madrasah Aliyah', namaLengkap: 'Hafshah Maulida', jenisKelamin: 'Perempuan', tempatLahir: 'Bekasi', tanggalLahir: '2011-10-19', nik: '3275015910110012', nisn: '0116654012', asalSekolah: 'SMP Al-Ishlah Boarding', anakKe: '1', alamat: 'Jl. Kemakmuran No. 30', namaAyah: 'Zainuddin', pekerjaanAyah: 'Pegawai Swasta', namaIbu: 'Mardiah', pekerjaanIbu: 'Penjahit', noWa: '081234567812', email: 'hafshah@example.com', jalur: 'Yatim & Dhuafa', catatan: 'Penerima beasiswa prestasi tahfidz', status: 'Terverifikasi' }
    ];

    const existing = getRegistrants();
    const year = new Date().getFullYear();
    let seq = existing.length;
    const enriched = samples.map((s, idx) => {
      seq += 1;
      return {
        ...s,
        id: 'sample_' + (now + idx),
        noPendaftaran: `PPDB-${year}-${String(seq).padStart(4, '0')}`,
        tanggalDaftar: new Date(now - (samples.length - idx) * 3600 * 1000).toISOString(),
        cloudSynced: false,
        docs: {}
      };
    });
    await saveRegistrants([...enriched, ...existing]);
    return enriched.length;
  }

  function formatDateID(isoString) {
    if (!isoString) return '-';
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(new Date(isoString));
    } catch {
      return isoString;
    }
  }

  function subscribe(callback) {
    if (channel) {
      channel.onmessage = (ev) => {
        if (ev.data && ev.data.type === 'UPDATED') callback();
      };
    }
    global.addEventListener('storage', (ev) => {
      if (ev.key === STORAGE_KEYS.REGISTRATIONS) callback();
    });
  }

  global.PPDBStore = {
    SCHOOLS,
    GENDERS,
    initStore,
    getRegistrants,
    saveRegistrants,
    addRegistrant,
    updateRegistrant,
    updateStatus,
    deleteRegistrant,
    importRegistrants,
    loadSampleData,
    saveDraft,
    loadDraft,
    clearDraft,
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
    readFileCompressed,
    formatDateID,
    subscribe
  };
})(window);
