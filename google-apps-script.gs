// ============================================================================
// GOOGLE APPS SCRIPT - BACKEND PPDB YAYASAN AL-ISHLAH (TK - MA)
// Mendukung:
// 1. Penyimpanan ke Master Sheet ('Semua_Pendaftar')
// 2. Pemisahan otomatis per Sekolah & Jenis Kelamin (12 Sheet: TK_L, TK_P, dst.)
// 3. Upload Berkas (KK, Akta, Pas Foto 3x4) ke Google Drive terpisah per Sekolah/JK
// 4. Manajemen Akun Panitia ('Akun_Panitia') untuk Login lintas perangkat
// ============================================================================

const SPREADSHEET_ID = ''; // Kosongkan jika script dibuat langsung dari Google Sheets (Extensions -> Apps Script)
const DRIVE_ROOT_FOLDER_NAME = 'Berkas_PPDB_Yayasan_AlIshlah';

const SHEET_MASTER = 'Semua_Pendaftar';
const SHEET_ACCOUNTS = 'Akun_Panitia';
const SHEET_LOG = 'Log_Sinkronisasi';

const HEADERS = [
  'ID',
  'No Pendaftaran',
  'Tanggal Daftar',
  'Jenjang Sekolah',
  'Nama Lengkap',
  'Jenis Kelamin',
  'Tempat Lahir',
  'Tanggal Lahir',
  'NIK',
  'NISN',
  'Asal Sekolah',
  'Anak Ke',
  'Alamat Lengkap',
  'Nama Ayah',
  'Pekerjaan Ayah',
  'Nama Ibu',
  'Pekerjaan Ibu',
  'No WhatsApp',
  'Email',
  'Jalur Pendaftaran',
  'Catatan Khusus',
  'Link KK',
  'Link Akta',
  'Link Foto 3x4',
  'Status Verifikasi',
  'Catatan Panitia',
  'Updated At',
  'Raw JSON'
];

const ACCOUNT_HEADERS = ['Username', 'Nama Lengkap', 'Password', 'Role', 'Aktif'];

const SCHOOLS_META = [
  { id: 'TK', short: 'TK' },
  { id: 'SD', short: 'SD' },
  { id: 'SMP Boarding School', short: 'SMP_Boarding' },
  { id: 'SMP Full Day School', short: 'SMP_FullDay' },
  { id: 'SMA', short: 'SMA' },
  { id: 'Madrasah Aliyah', short: 'MA' }
];

function getSS() {
  if (SPREADSHEET_ID) {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet(name, headers) {
  const ss = getSS();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  } else if (sheet.getLastRow() === 0 && headers && headers.length) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function ensureAllSchoolGenderSheets() {
  SCHOOLS_META.forEach(function (s) {
    getOrCreateSheet(s.short + '_Laki_laki', HEADERS);
    getOrCreateSheet(s.short + '_Perempuan', HEADERS);
  });
}

function getTargetSchoolGenderSheetName(sekolah, jenisKelamin) {
  const found = SCHOOLS_META.find(function (s) { return s.id === sekolah; });
  const prefix = found ? found.short : String(sekolah || 'Lainnya').replace(/[^a-zA-Z0-9]+/g, '_');
  const suffix = jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki_laki';
  return prefix + '_' + suffix;
}

function getOrCreateAccountsSheet() {
  const sheet = getOrCreateSheet(SHEET_ACCOUNTS, ACCOUNT_HEADERS);
  if (sheet.getLastRow() <= 1) {
    sheet.appendRow(['panitia', 'Panitia PPDB Al-Ishlah', '123456', 'Admin', 'Ya']);
  }
  return sheet;
}

function getOrCreateSubFolder(parent, name) {
  const folders = parent.getFoldersByName(name);
  if (folders.hasNext()) return folders.next();
  return parent.createFolder(name);
}

function saveBase64DocToDrive(docObj, sekolah, jenisKelamin, regNumber, docLabel) {
  if (!docObj || !docObj.dataUrl || docObj.dataUrl.indexOf('data:') !== 0) {
    return docObj && docObj.driveUrl ? docObj.driveUrl : '';
  }
  try {
    const root = getOrCreateSubFolder(DriveApp.getRootFolder(), DRIVE_ROOT_FOLDER_NAME);
    const schoolFolder = getOrCreateSubFolder(root, String(sekolah || 'Umum').replace(/[\\/:*?"<>|]/g, '_'));
    const genderFolder = getOrCreateSubFolder(schoolFolder, jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki');

    const parts = docObj.dataUrl.split(',');
    const mimeMatch = parts[0].match(/data:([^;]+);base64/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const ext = mimeType.indexOf('pdf') !== -1 ? 'pdf' : (mimeType.indexOf('png') !== -1 ? 'png' : 'jpg');
    const bytes = Utilities.base64Decode(parts[1]);
    const fileName = regNumber + '_' + docLabel + '.' + ext;
    const blob = Utilities.newBlob(bytes, mimeType, fileName);

    const existing = genderFolder.getFilesByName(fileName);
    while (existing.hasNext()) {
      existing.next().setTrashed(true);
    }

    const file = genderFolder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return file.getUrl();
  } catch (err) {
    return '';
  }
}

function appendSyncLog(action, record, note) {
  try {
    const logSheet = getOrCreateSheet(SHEET_LOG, ['Waktu', 'Aksi', 'No Pendaftaran', 'Nama', 'Sekolah', 'JK', 'Keterangan']);
    logSheet.appendRow([
      new Date().toISOString(),
      action,
      record.noPendaftaran || '',
      record.namaLengkap || '',
      record.sekolah || '',
      record.jenisKelamin || '',
      note || ''
    ]);
  } catch (e) {}
}

function buildRowFromRecord(record, kkUrl, aktaUrl, fotoUrl) {
  const cleanRecord = JSON.parse(JSON.stringify(record));
  if (cleanRecord.docs) {
    if (cleanRecord.docs.kk) cleanRecord.docs.kk = { name: cleanRecord.docs.kk.name || 'KK', sizeKb: cleanRecord.docs.kk.sizeKb || 0, driveUrl: kkUrl || cleanRecord.docs.kk.driveUrl || '' };
    if (cleanRecord.docs.akta) cleanRecord.docs.akta = { name: cleanRecord.docs.akta.name || 'Akta', sizeKb: cleanRecord.docs.akta.sizeKb || 0, driveUrl: aktaUrl || cleanRecord.docs.akta.driveUrl || '' };
    if (cleanRecord.docs.foto) cleanRecord.docs.foto = { name: cleanRecord.docs.foto.name || 'Foto3x4', sizeKb: cleanRecord.docs.foto.sizeKb || 0, driveUrl: fotoUrl || cleanRecord.docs.foto.driveUrl || '' };
  }

  return [
    record.id || '',
    record.noPendaftaran || '',
    record.tanggalDaftar || '',
    record.sekolah || '',
    record.namaLengkap || '',
    record.jenisKelamin || '',
    record.tempatLahir || '',
    record.tanggalLahir || '',
    record.nik ? "'" + record.nik : '-',
    record.nisn ? "'" + record.nisn : '-',
    record.asalSekolah || '',
    record.anakKe || '-',
    record.alamat || '',
    record.namaAyah || '',
    record.pekerjaanAyah || '-',
    record.namaIbu || '',
    record.pekerjaanIbu || '-',
    record.noWa ? "'" + record.noWa : '',
    record.email || '-',
    record.jalur || 'Reguler',
    record.catatan || '-',
    kkUrl || '',
    aktaUrl || '',
    fotoUrl || '',
    record.status || 'Menunggu Verifikasi',
    record.adminNote || '',
    new Date().toISOString(),
    JSON.stringify(cleanRecord)
  ];
}

function upsertRowInSheet(sheet, id, regNo, rowValues) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
    for (let i = 0; i < ids.length; i++) {
      if ((id && String(ids[i][0]) === String(id)) || (regNo && String(ids[i][1]) === String(regNo))) {
        sheet.getRange(i + 2, 1, 1, rowValues.length).setValues([rowValues]);
        return 'updated';
      }
    }
  }
  sheet.appendRow(rowValues);
  return 'inserted';
}

function deleteRowFromSheet(sheet, id, regNo) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;
  const ids = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if ((id && String(ids[i][0]) === String(id)) || (regNo && String(ids[i][1]) === String(regNo))) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}

function upsertRecord(masterSheet, record) {
  const docs = record.docs || {};
  const regNo = record.noPendaftaran || record.id || ('PPDB_' + Date.now());
  const kkUrl = saveBase64DocToDrive(docs.kk, record.sekolah, record.jenisKelamin, regNo, 'KK');
  const aktaUrl = saveBase64DocToDrive(docs.akta, record.sekolah, record.jenisKelamin, regNo, 'Akta');
  const fotoUrl = saveBase64DocToDrive(docs.foto, record.sekolah, record.jenisKelamin, regNo, 'Foto3x4');

  const rowValues = buildRowFromRecord(record, kkUrl, aktaUrl, fotoUrl);
  const res = upsertRowInSheet(masterSheet, record.id, record.noPendaftaran, rowValues);

  // Sinkronkan juga ke sheet khusus Sekolah & Jenis Kelamin
  const targetName = getTargetSchoolGenderSheetName(record.sekolah, record.jenisKelamin);
  const targetSheet = getOrCreateSheet(targetName, HEADERS);
  upsertRowInSheet(targetSheet, record.id, record.noPendaftaran, rowValues);

  return res;
}

function deleteRecordEverywhere(masterSheet, id, regNo) {
  const deletedMaster = deleteRowFromSheet(masterSheet, id, regNo);
  SCHOOLS_META.forEach(function (s) {
    const ss = getSS();
    ['Laki_laki', 'Perempuan'].forEach(function (g) {
      const sh = ss.getSheetByName(s.short + '_' + g);
      if (sh) deleteRowFromSheet(sh, id, regNo);
    });
  });
  return deletedMaster;
}

function savePanitiaAccount(acc) {
  if (!acc || !acc.username || !acc.password) return 'invalid';
  const sheet = getOrCreateAccountsSheet();
  const uname = String(acc.username).trim();
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const rows = sheet.getRange(2, 1, lastRow - 1, ACCOUNT_HEADERS.length).getValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toLowerCase() === uname.toLowerCase()) {
        sheet.getRange(i + 2, 1, 1, ACCOUNT_HEADERS.length).setValues([[
          uname,
          acc.nama || uname,
          String(acc.password),
          acc.role || 'Panitia',
          acc.aktif || 'Ya'
        ]]);
        return 'updated';
      }
    }
  }
  sheet.appendRow([uname, acc.nama || uname, String(acc.password), acc.role || 'Panitia', 'Ya']);
  return 'inserted';
}

function deletePanitiaAccount(username) {
  const sheet = getOrCreateAccountsSheet();
  const u = String(username || '').trim().toLowerCase();
  if (!u) return 'invalid';
  const lastRow = sheet.getLastRow();
  if (lastRow <= 2) return 'cannot_delete_last';
  const rows = sheet.getRange(2, 1, lastRow - 1, ACCOUNT_HEADERS.length).getValues();
  for (let i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i][0] || '').trim().toLowerCase() === u) {
      sheet.deleteRow(i + 2);
      return 'deleted';
    }
  }
  return 'not_found';
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'list';
    const ss = getSS();

    if (action === 'ping') {
      getOrCreateSheet(SHEET_MASTER, HEADERS);
      ensureAllSchoolGenderSheets();
      getOrCreateAccountsSheet();
      return jsonResponse({ ok: true, status: 'ready', spreadsheetId: ss.getId() });
    }

    if (action === 'login') {
      const username = String(e.parameter.username || '').trim().toLowerCase();
      const password = String(e.parameter.password || '').trim();
      const accSheet = getOrCreateAccountsSheet();
      const lastRow = accSheet.getLastRow();
      if (lastRow > 1) {
        const rows = accSheet.getRange(2, 1, lastRow - 1, ACCOUNT_HEADERS.length).getValues();
        for (let i = 0; i < rows.length; i++) {
          if (
            String(rows[i][0] || '').trim().toLowerCase() === username &&
            String(rows[i][2] || '').trim() === password &&
            String(rows[i][4] || 'Ya').toLowerCase() !== 'tidak'
          ) {
            return jsonResponse({
              ok: true,
              user: {
                username: String(rows[i][0]),
                nama: String(rows[i][1] || rows[i][0]),
                role: String(rows[i][3] || 'Panitia')
              }
            });
          }
        }
      }
      return jsonResponse({ ok: false, error: 'Username atau password salah' });
    }

    if (action === 'list_accounts') {
      const accSheet = getOrCreateAccountsSheet();
      const lastRow = accSheet.getLastRow();
      const accounts = [];
      if (lastRow > 1) {
        const rows = accSheet.getRange(2, 1, lastRow - 1, ACCOUNT_HEADERS.length).getValues();
        for (let i = 0; i < rows.length; i++) {
          accounts.push({
            username: String(rows[i][0] || ''),
            nama: String(rows[i][1] || ''),
            role: String(rows[i][3] || 'Panitia'),
            aktif: String(rows[i][4] || 'Ya')
          });
        }
      }
      return jsonResponse({ ok: true, accounts: accounts });
    }

    const sheet = getOrCreateSheet(SHEET_MASTER, HEADERS);
    ensureAllSchoolGenderSheets();
    const lastRow = sheet.getLastRow();
    const records = [];

    if (lastRow > 1) {
      const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
      for (let i = 0; i < values.length; i++) {
        const r = values[i];
        let parsed = null;
        if (r[27]) {
          try { parsed = JSON.parse(r[27]); } catch (err) { parsed = null; }
        }
        if (!parsed) {
          parsed = {
            id: String(r[0] || ''),
            noPendaftaran: String(r[1] || ''),
            tanggalDaftar: String(r[2] || ''),
            sekolah: String(r[3] || ''),
            namaLengkap: String(r[4] || ''),
            jenisKelamin: String(r[5] || ''),
            tempatLahir: String(r[6] || ''),
            tanggalLahir: String(r[7] || ''),
            nik: String(r[8] || '').replace(/^'/, ''),
            nisn: String(r[9] || '').replace(/^'/, ''),
            asalSekolah: String(r[10] || ''),
            anakKe: String(r[11] || ''),
            alamat: String(r[12] || ''),
            namaAyah: String(r[13] || ''),
            pekerjaanAyah: String(r[14] || ''),
            namaIbu: String(r[15] || ''),
            pekerjaanIbu: String(r[16] || ''),
            noWa: String(r[17] || '').replace(/^'/, ''),
            email: String(r[18] || ''),
            jalur: String(r[19] || 'Reguler'),
            catatan: String(r[20] || ''),
            docs: {
              kk: r[21] ? { name: 'KK', driveUrl: String(r[21]) } : null,
              akta: r[22] ? { name: 'Akta', driveUrl: String(r[22]) } : null,
              foto: r[23] ? { name: 'Foto3x4', driveUrl: String(r[23]) } : null
            }
          };
        }
        parsed.status = String(r[24] || parsed.status || 'Menunggu Verifikasi');
        parsed.adminNote = String(r[25] || parsed.adminNote || '');
        parsed.updatedAt = String(r[26] || parsed.updatedAt || '');
        parsed.cloudSynced = true;
        if (parsed.id || parsed.noPendaftaran) {
          records.push(parsed);
        }
      }
    }

    return jsonResponse({ ok: true, count: records.length, records: records });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);

    if (payload.action === 'save_account') {
      const res = savePanitiaAccount(payload.account || payload);
      return jsonResponse({ ok: res !== 'invalid', result: res });
    }

    if (payload.action === 'delete_account') {
      const res = deletePanitiaAccount(payload.username);
      return jsonResponse({ ok: res === 'deleted', result: res });
    }

    const masterSheet = getOrCreateSheet(SHEET_MASTER, HEADERS);
    ensureAllSchoolGenderSheets();

    if (payload.action === 'delete') {
      const deleted = deleteRecordEverywhere(masterSheet, payload.id, payload.noPendaftaran);
      appendSyncLog('DELETE', { noPendaftaran: payload.noPendaftaran || payload.id, namaLengkap: payload.namaLengkap || '' }, deleted ? 'Dihapus' : 'Tidak ditemukan');
      return jsonResponse({ ok: true, deleted: deleted });
    }

    if (payload.action === 'upsert_batch' && Array.isArray(payload.records)) {
      let inserted = 0;
      let updated = 0;
      for (let i = 0; i < payload.records.length; i++) {
        const res = upsertRecord(masterSheet, payload.records[i]);
        if (res === 'inserted') inserted++;
        else if (res === 'updated') updated++;
      }
      appendSyncLog('BATCH_SYNC', { noPendaftaran: payload.records.length + ' data', namaLengkap: 'Batch' }, 'Inserted: ' + inserted + ', Updated: ' + updated);
      return jsonResponse({ ok: true, inserted: inserted, updated: updated });
    }

    const record = payload.data || payload.record || payload;
    const result = upsertRecord(masterSheet, record);
    appendSyncLog(result.toUpperCase(), record, 'Status: ' + (record.status || 'Menunggu Verifikasi'));
    return jsonResponse({ ok: true, result: result, noPendaftaran: record.noPendaftaran || '' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}
