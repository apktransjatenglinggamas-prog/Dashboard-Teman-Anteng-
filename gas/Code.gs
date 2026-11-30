/**
 * ============================================================================
 * DASHBOARD TEMAN ANTENG - GOOGLE APPS SCRIPT (ES5)
 * BRT TransJateng KOR01 Purwokerto - Purbalingga
 * ============================================================================
 * Arsitektur:
 * - Script ini dipasang di Spreadsheet KHUSUS DASHBOARD (terpisah dari Mobile).
 * - Hanya melakukan READ-ONLY ke MASTER_DB, DB_TIMER, DB_PPA, DB_PRAMUJASA, DB_KASIR.
 * - Semua hasil penggabungan ditulis secara idempoten ke sheet DATA_ANALYTICS
 *   di Spreadsheet Dashboard aktif menggunakan LockService.
 * - 100% kompatibel ES5 (hanya var, function, for-loop standar).
 * ============================================================================
 */

var CONFIG = {
  SPREADSHEET_IDS: {
    MASTER_DB: "1YV4mBF9uswh2YC5ZLM5aMR_xHS1CzFhFaryTZ-xP8zA",
    DB_TIMER: "10OF6KcJimz2_4YuaK5_HfeUNVi7FbhQ_3yaQapUWv6k",
    DB_PPA: "1ltq9AaMp07cJxP9a5narcMZ0-pjor28sL2EWIiPJd5U",
    DB_PRAMUJASA: "1nDL-bJAXMTIwDfk1Uzed79J1Y0QlU14QBRUKGOGCdcg",
    DB_KASIR: "1csU-WshTDGXqjXjcQru-U2j5dwR9JtNbBKHLEqnBuzU"
  },
  SHEETS: {
    ANALYTICS: "DATA_ANALYTICS",
    SYNC_LOG: "SYNC_LOG",
    MASTER_RIT: ["MASTER_RIT"],
    MASTER_JADWAL: ["MASTER_JADWAL"],
    MASTER_POS: ["MASTER_POS"],
    MASTER_HALTE: ["MASTER_HALTE"],
    MASTER_PRAMUDI: ["MASTER_PRAMUDI"],
    MASTER_JARAK: ["MASTER_JARAK"],
    USER_LOGIN: ["USER_LOGIN"],
    TIMER: ["DATA_TIMER", "DB_TIMER", "TIMER"],
    PPA: ["DATA_PPA", "DATA PPA", "DB_PPA", "PPA"],
    PRAMUJASA: ["DATA_PRAMUJASA", "DB_PRAMUJASA", "PRAMUJASA"],
    KASIR: ["DATA_KASIR", "DB_KASIR", "KASIR"],
    LOST_FOUND: ["DATA_LOST_FOUND", "DB_LOST_FOUND", "LOST_FOUND"]
  },
  TARGET: {
    PENUMPANG_HARIAN: 5000,
    PENDAPATAN_HARIAN: 1200000,
    KAPASITAS_BUS: 40
  },
  TIMEZONE: "Asia/Jakarta",
  TRIGGER_INTERVAL_MINUTES: 5
};

var ANALYTICS_HEADERS = [
  "ID_PERJALANAN",
  "TANGGAL",
  "KORIDOR",
  "ARMADA",
  "ARMADA_DIGANTI",
  "IS_CADANGAN",
  "RIT",
  "SHIFT",
  "TERMINAL_AWAL",
  "TERMINAL_AKHIR",
  "ARAH",
  "JARAK_KM",
  "JADWAL_BERANGKAT",
  "JAM_BERANGKAT_AKTUAL",
  "JAM_TIBA_AKHIR",
  "JAM_TIBA_PRAMUJASA",
  "SELISIH_JADWAL_MENIT",
  "WAKTU_TEMPUH_TOTAL",
  "PRAMUDI",
  "PRAMUJASA",
  "KASIR",
  "POS_PPA",
  "JAM_TIBA_POS",
  "WAKTU_TEMPUH_POS",
  "HEADWAY_POS",
  "KECEPATAN_RATA_RATA",
  "PNP_TIMER_TOTAL",
  "PNP_TIMER_TRANSIT",
  "PNP_TIMER_TURUN",
  "PNP_PPA_ALL",
  "PNP_PPA_NAIK",
  "PNP_PPA_TURUN",
  "PNP_PRAMUJASA",
  "PNP_PRAMUJASA_TURUN",
  "PRAMUJASA_TUNAI",
  "PRAMUJASA_NONTUNAI",
  "PRAMUJASA_MANUAL",
  "PNP_KASIR",
  "PENDAPATAN_KASIR",
  "KASIR_TUNAI",
  "KASIR_NONTUNAI",
  "KASIR_MANUAL",
  "TUNAI_UMUM",
  "TUNAI_PELAJAR",
  "TUNAI_BURUH",
  "TUNAI_LANSIA",
  "TUNAI_VETERAN",
  "TUNAI_DISABILITAS",
  "NONTUNAI_UMUM",
  "NONTUNAI_PELAJAR",
  "NONTUNAI_BURUH",
  "NONTUNAI_LANSIA",
  "NONTUNAI_VETERAN",
  "NONTUNAI_DISABILITAS",
  "MANUAL_UMUM",
  "MANUAL_PELAJAR",
  "MANUAL_BURUH",
  "MANUAL_LANSIA",
  "MANUAL_VETERAN",
  "MANUAL_DISABILITAS",
  "SELISIH_PNP_PRAMUJASA_KASIR",
  "HAS_TIMER",
  "HAS_PPA",
  "HAS_PRAMUJASA",
  "HAS_KASIR",
  "STATUS_KELENGKAPAN",
  "STATUS_VALIDASI_TIMER",
  "STATUS_VALIDASI_PRAMUJASA",
  "STATUS_VALIDASI_KASIR",
  "ID_KENDALA",
  "KETERANGAN",
  "LAST_SYNC_AT"
];

/**
 * ============================================================================
 * 1. MENU SPREADSHEET & TRIGGER OTOMATIS
 * ============================================================================
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Teman Anteng Dashboard")
    .addItem("Sinkronkan Semua Data (syncGabungan)", "syncGabunganManual")
    .addItem("Sinkronkan Hari Ini Saja", "syncHariIniManual")
    .addSeparator()
    .addItem("Pasang Trigger Otomatis (5 Menit)", "setupTriggers")
    .addToUi();
}

function syncGabunganManual() {
  var result = syncGabungan("");
  SpreadsheetApp.getUi().alert(
    "Sinkronisasi selesai!\nTotal diproses: " + result.synced_rows +
    "\nBaris baru: " + result.inserted +
    "\nBaris diperbarui: " + result.updated
  );
}

function syncHariIniManual() {
  var today = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd");
  var result = syncGabungan(today);
  SpreadsheetApp.getUi().alert(
    "Sinkronisasi tanggal " + today + " selesai!\nTotal diproses: " + result.synced_rows +
    "\nBaris baru: " + result.inserted +
    "\nBaris diperbarui: " + result.updated
  );
}

/**
 * Pasang time-driven trigger agar syncGabungan berjalan otomatis setiap 5 menit.
 */
function setupTriggers() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    var fnName = triggers[i].getHandlerFunction();
    if (fnName === "syncGabungan" || fnName === "scheduledSyncGabungan") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }

  ScriptApp.newTrigger("scheduledSyncGabungan")
    .timeBased()
    .everyMinutes(CONFIG.TRIGGER_INTERVAL_MINUTES)
    .create();

  return {
    status: "success",
    message: "Trigger syncGabungan otomatis setiap " + CONFIG.TRIGGER_INTERVAL_MINUTES + " menit berhasil dipasang."
  };
}

/**
 * Wrapper tanpa argumen untuk Time-driven Trigger (karena trigger mengirim event object).
 */
function scheduledSyncGabungan() {
  return syncGabungan("");
}

/**
 * ============================================================================
 * 2. ENDPOINT WEB APP (doGet)
 * ============================================================================
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = trimStr_(params.action || "getDashboardData");

    if (action === "auth.login") {
      return jsonResponse_(handleAuthLogin_(params));
    }

    if (action === "syncNow") {
      var syncTanggal = normalizeDateStr_(params.tanggal || "");
      var syncRes = syncGabungan(syncTanggal);
      return jsonResponse_({
        status: "success",
        message: "Sinkronisasi gabungan selesai.",
        data: syncRes
      });
    }

    if (action === "getDetailHalte") {
      var detailTanggal = normalizeDateStr_(params.tanggal || "");
      if (!detailTanggal) {
        detailTanggal = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd");
      }
      var idFilter = trimStr_(params.id_perjalanan || "").toUpperCase();
      var shiftFilter = normalizeShift_(params.shift || "");
      return jsonResponse_({
        status: "success",
        data: getDetailHalteData_(detailTanggal, idFilter, shiftFilter)
      });
    }

    if (action === "getDashboardData" || action === "dashboard.get") {
      return jsonResponse_({
        status: "success",
        data: getDashboardDataPayload_(params)
      });
    }

    return jsonResponse_({
      status: "error",
      message: "Action tidak dikenal: " + action
    });
  } catch (err) {
    return jsonResponse_({
      status: "error",
      message: err && err.message ? err.message : String(err)
    });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * ============================================================================
 * 3. AUTH LOGIN (READ-ONLY DARI MASTER_DB -> USER_LOGIN)
 * ============================================================================
 */
function handleAuthLogin_(params) {
  var username = trimStr_(params.username || "");
  var password = trimStr_(params.password || "");

  if (!username || !password) {
    return { status: "error", message: "Username dan password wajib diisi." };
  }

  var ssMaster = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.MASTER_DB);
  var users = readSheetObjects_(ssMaster, CONFIG.SHEETS.USER_LOGIN, false);

  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    var rowUser = trimStr_(getField_(u, ["USERNAME", "USER_NAME", "USER", "ID_USER"]));
    var rowPass = trimStr_(getField_(u, ["PASSWORD", "PASS", "PIN"]));
    var rowStatus = trimStr_(getField_(u, ["STATUS", "AKTIF", "IS_ACTIVE"])).toUpperCase();

    if (rowUser.toLowerCase() === username.toLowerCase()) {
      if (rowStatus && (rowStatus === "NONAKTIF" || rowStatus === "INACTIVE" || rowStatus === "0" || rowStatus === "FALSE")) {
        return { status: "error", message: "Akun tidak aktif. Hubungi admin." };
      }
      if (rowPass === password) {
        var nama = trimStr_(getField_(u, ["NAMA", "NAMA_LENGKAP", "NAME", "DISPLAY_NAME"])) || rowUser.toUpperCase();
        var role = trimStr_(getField_(u, ["ROLE", "PERAN", "HAK_AKSES", "LEVEL"])) || "SPV";
        return {
          status: "success",
          user: {
            username: rowUser,
            nama: nama,
            role: role.toUpperCase()
          }
        };
      }
      return { status: "error", message: "Password salah." };
    }
  }

  return { status: "error", message: "Username tidak ditemukan di USER_LOGIN." };
}

/**
 * ============================================================================
 * 4. FUNGSI UTAMA: syncGabungan(tanggalOpsional)
 * ============================================================================
 */
function syncGabungan(tanggalOpsional) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var filterDate = normalizeDateStr_(tanggalOpsional || "");
    var nowIso = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm:ss");

    // 1. Buka semua spreadsheet sumber (READ-ONLY)
    var ssMaster = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.MASTER_DB);
    var ssTimer = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_TIMER);
    var ssPpa = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_PPA);
    var ssPramujasa = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_PRAMUJASA);
    var ssKasir = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_KASIR);

    // 2. Baca Master Referensi
    var masterRit = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_RIT, false);
    var masterJadwal = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_JADWAL, false);
    var masterPos = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_POS, false);
    var masterPramudi = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PRAMUDI, false);
    var masterJarak = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_JARAK, false);

    var masterRitIndex = buildMasterRitIndex_(masterRit);
    var masterJadwalIndex = buildMasterJadwalIndex_(masterJadwal);
    var masterPosIndex = buildMasterPosIndex_(masterPos);
    var masterPramudiIndex = buildMasterPramudiIndex_(masterPramudi);
    var masterJarakIndex = buildMasterJarakIndex_(masterJarak);

    // 3. Baca 4 Database Operasional secara dinamis (berdasarkan header baris 1)
    var timerRows = readSheetObjects_(ssTimer, CONFIG.SHEETS.TIMER, true);
    var ppaRows = readSheetObjects_(ssPpa, CONFIG.SHEETS.PPA, true);
    var pramujasaRows = readSheetObjects_(ssPramujasa, CONFIG.SHEETS.PRAMUJASA, true);
    var kasirRows = readSheetObjects_(ssKasir, CONFIG.SHEETS.KASIR, true);

    // 4. Gabungkan berdasarkan ID_PERJALANAN
    var tripMap = {};
    var tripKeys = [];

    function ensureTrip(rawId, fallbackDate) {
      var parsed = parseIdPerjalanan_(rawId, fallbackDate);
      if (!parsed.id_perjalanan) return null;
      if (filterDate && parsed.tanggal && parsed.tanggal !== filterDate) {
        return null;
      }

      var key = parsed.id_perjalanan;
      if (!tripMap[key]) {
        tripKeys.push(key);
        tripMap[key] = createEmptyAnalyticsRow_(parsed);
      }
      return tripMap[key];
    }

    // 4A. Proses DB_TIMER
    for (var i = 0; i < timerRows.length; i++) {
      var tr = timerRows[i];
      var tId = trimStr_(getField_(tr, ["ID_PERJALANAN"]));
      var tDate = normalizeDateStr_(getField_(tr, ["TANGGAL_OPERASIONAL", "TANGGAL"]));
      var recT = ensureTrip(tId, tDate);
      if (!recT) continue;

      recT.HAS_TIMER = true;
      if (tDate && !recT.TANGGAL) recT.TANGGAL = tDate;

      var jadwalBerangkat = extractValidTimeStr_(getField_(tr, ["JADWAL_BERANGKAT"]));
      var jamBerangkatAktual = extractValidTimeStr_(getField_(tr, ["JAM_BERANGKAT_AKTUAL"]));
      var totalPnpTimer = toNum_(getField_(tr, ["TOTAL_PENUMPANG"]));
      var transitTimer = toNum_(getField_(tr, ["PENUMPAMG_TRANSIT", "PENUMPANG_TRANSIT"]));
      var turunTimer = toNum_(getField_(tr, ["PENUMPANG_TURUN"]));
      var waktuTempuhTimer = toNullableNum_(getField_(tr, ["WAKTU_TEMPUH"]));
      var idKendala = trimStr_(getField_(tr, ["ID_KENDALA"]));
      var ketTimer = trimStr_(getField_(tr, ["KETERANGAN"]));
      var statusTimer = trimStr_(getField_(tr, ["STATUS_VALIDASI"]));
      var lokasiTimer = trimStr_(getField_(tr, ["ID_LOKASI_TIMER", "LOKASI_TIMER"])).toUpperCase();

      if (jadwalBerangkat && !recT.JADWAL_BERANGKAT) recT.JADWAL_BERANGKAT = jadwalBerangkat;
      if (jamBerangkatAktual && !recT.JAM_BERANGKAT_AKTUAL) recT.JAM_BERANGKAT_AKTUAL = jamBerangkatAktual;
      if (lokasiTimer && !recT.TERMINAL_AWAL) {
        if (lokasiTimer.indexOf("BULUPITU") !== -1) recT.TERMINAL_AWAL = "BULUPITU";
        else if (lokasiTimer.indexOf("BUKATEJA") !== -1) recT.TERMINAL_AWAL = "BUKATEJA";
      }

      recT.PNP_TIMER_TOTAL += totalPnpTimer;
      recT.PNP_TIMER_TRANSIT += transitTimer;
      recT.PNP_TIMER_TURUN += turunTimer;
      if (waktuTempuhTimer !== null && waktuTempuhTimer > 0) {
        recT.WAKTU_TEMPUH_TIMER = waktuTempuhTimer;
      }
      if (idKendala && idKendala !== "-") {
        recT.ID_KENDALA = appendUniqueText_(recT.ID_KENDALA, idKendala);
      }
      if (ketTimer && ketTimer !== "-") {
        recT.KETERANGAN = appendUniqueText_(recT.KETERANGAN, "[TIMER] " + ketTimer);
      }
      if (statusTimer) recT.STATUS_VALIDASI_TIMER = statusTimer;
    }

    // 4B. Proses DB_PPA
    for (var j = 0; j < ppaRows.length; j++) {
      var pr = ppaRows[j];
      var pId = trimStr_(getField_(pr, ["ID_PERJALANAN"]));
      var pDate = normalizeDateStr_(getField_(pr, ["TANGGAL", "TANGGAL_OPERASIONAL"]));
      var recP = ensureTrip(pId, pDate);
      if (!recP) continue;

      recP.HAS_PPA = true;
      var posName = trimStr_(getField_(pr, ["POS", "LOKASI_POS_PPA", "POS_PPA", "ID_POS", "LOKASI"]));
      var arahPpa = trimStr_(getField_(pr, ["ARAH"])).toUpperCase();
      var jamTibaPos = extractValidTimeStr_(getField_(pr, ["JAM_TIBA", "JAM_TIBA_POS"]));
      var waktuPos = parseDurationMinutes_(getField_(pr, [
        "WAKTU_TEMPUH",
        "WAKTU_TEMPUH_POS",
        "WAKTU_TEMPUH_POS_PPA",
        "TEMPUH_POS_PPA",
        "TEMPUH_POS",
        "DURASI_POS",
        "DURASI",
        "WAKTU_TEMPUH_MENIT",
        "WAKTU_TEMPUH_(MENIT)"
      ]));
      var headwayPos = parseDurationMinutes_(getField_(pr, [
        "HEADWAY_POS",
        "HEADWAY",
        "HEADWAY_LAMBUNG_DEPAN",
        "HEADWAY_POS_PPA",
        "HEADWAY_MENIT",
        "HEADWAY_(MENIT)"
      ]));
      var allPnp = toNum_(getField_(pr, ["ALL_PNP", "TOTAL_PENUMPANG"]));
      var naikPnp = toNum_(getField_(pr, ["NAIK_PNP", "PNP_NAIK"]));
      var turunPnp = toNum_(getField_(pr, ["TURUN_PNP", "PNP_TURUN"]));
      var pramudiPpa = trimStr_(getField_(pr, ["PRAMUDI", "NAMA_PRAMUDI", "ID_PRAMUDI"]));
      var ketPpa = trimStr_(getField_(pr, ["KETERANGAN"]));

      if (posName) {
        recP.POS_PPA = masterPosIndex[posName.toUpperCase()] || posName;
      }
      if (arahPpa) recP.ARAH = arahPpa;
      if (jamTibaPos) recP.JAM_TIBA_POS = jamTibaPos;
      if (waktuPos !== null) recP.WAKTU_TEMPUH_POS = waktuPos;
      if (headwayPos !== null) recP.HEADWAY_POS = headwayPos;
      recP.PNP_PPA_ALL += allPnp;
      recP.PNP_PPA_NAIK += naikPnp;
      recP.PNP_PPA_TURUN += turunPnp;
      if (isRealName_(pramudiPpa)) {
        recP.PRAMUDI = masterPramudiIndex[pramudiPpa.toUpperCase()] || pramudiPpa;
      }
      if (ketPpa && ketPpa !== "-") {
        recP.KETERANGAN = appendUniqueText_(recP.KETERANGAN, "[PPA] " + ketPpa);
      }
    }

    // 4C. Proses DB_PRAMUJASA (DATA_PRAMUJASA)
    for (var k = 0; k < pramujasaRows.length; k++) {
      var pj = pramujasaRows[k];
      var pjId = trimStr_(getField_(pj, ["ID_PERJALANAN"]));
      var pjCreatedDate = normalizeDateStr_(getField_(pj, ["CREATED_AT", "TANGGAL"]));
      var recPj = ensureTrip(pjId, pjCreatedDate);
      if (!recPj) continue;

      recPj.HAS_PRAMUJASA = true;
      var namaPj = trimStr_(getField_(pj, ["ID_PRAMUJASA", "PRAMUJASA", "NAMA_PRAMUJASA", "CREATED_BY"]));
      var shiftPj = normalizeShift_(getField_(pj, ["SHIFT"]));
      var jamTibaPj = extractValidTimeStr_(getField_(pj, ["JAM_TIBA"]));
      var naikPj = toNum_(getField_(pj, ["TOTAL_PNP_NAIK", "TOTAL_PENUMPANG"]));
      var turunPj = toNum_(getField_(pj, ["TOTAL_PNP_TURUN", "PENUMPANG_TURUN"]));
      var tunaiPj = toNum_(getField_(pj, ["TOTAL_TUNAI"]));
      var nonTunaiPj = toNum_(getField_(pj, ["TOTAL_NON_TUNAI", "TOTAL_NONTUNAI"]));
      var manualPj = toNum_(getField_(pj, ["TOTAL_MANUAL"]));
      var statusPj = trimStr_(getField_(pj, ["STATUS_VALIDASI"]));
      var ketPj = trimStr_(getField_(pj, ["KETERANGAN"]));

      if (isRealName_(namaPj)) recPj.PRAMUJASA = namaPj;
      if (shiftPj && !recPj.SHIFT) recPj.SHIFT = shiftPj;
      if (jamTibaPj) {
        recPj.JAM_TIBA_PRAMUJASA = jamTibaPj;
        recPj.JAM_TIBA_AKHIR = jamTibaPj;
      }

      recPj.PNP_PRAMUJASA += naikPj;
      recPj.PNP_PRAMUJASA_TURUN += turunPj;
      recPj.PRAMUJASA_TUNAI += tunaiPj;
      recPj.PRAMUJASA_NONTUNAI += nonTunaiPj;
      recPj.PRAMUJASA_MANUAL += manualPj;

      if (statusPj) recPj.STATUS_VALIDASI_PRAMUJASA = statusPj;
      if (ketPj && ketPj !== "-") {
        recPj.KETERANGAN = appendUniqueText_(recPj.KETERANGAN, "[PRAMUJASA] " + ketPj);
      }
    }

    // 4D. Proses DB_KASIR (DATA_KASIR) - dukung variasi double underscore NONTUNAI__LANSIA dll
    for (var m = 0; m < kasirRows.length; m++) {
      var ks = kasirRows[m];
      var ksId = trimStr_(getField_(ks, ["ID_PERJALANAN"]));
      var ksCreatedDate = normalizeDateStr_(getField_(ks, ["CREATED_AT", "TANGGAL"]));
      var recKs = ensureTrip(ksId, ksCreatedDate);
      if (!recKs) continue;

      recKs.HAS_KASIR = true;
      var namaKasir = trimStr_(getField_(ks, ["CREATED_BY", "KASIR", "ID_KASIR", "UPDATED_BY"]));
      var statusKs = trimStr_(getField_(ks, ["STATUS_VALIDASI"]));
      var ketKs = trimStr_(getField_(ks, ["KETERANGAN"]));

      if (isRealName_(namaKasir)) recKs.KASIR = namaKasir;
      if (statusKs) recKs.STATUS_VALIDASI_KASIR = statusKs;
      if (ketKs && ketKs !== "-") {
        recKs.KETERANGAN = appendUniqueText_(recKs.KETERANGAN, "[KASIR] " + ketKs);
      }

      var tUmum = toNum_(getField_(ks, ["TUNAI_UMUM"]));
      var tPelajar = toNum_(getField_(ks, ["TUNAI_PELAJAR"]));
      var tBuruh = toNum_(getField_(ks, ["TUNAI_BURUH"]));
      var tLansia = toNum_(getField_(ks, ["TUNAI_LANSIA"]));
      var tVeteran = toNum_(getField_(ks, ["TUNAI_VETERAN"]));
      var tDis = toNum_(getField_(ks, ["TUNAI_DISABILITAS"]));

      var ntUmum = toNum_(getField_(ks, ["NONTUNAI_UMUM", "NON_TUNAI_UMUM"]));
      var ntPelajar = toNum_(getField_(ks, ["NONTUNAI_PELAJAR", "NON_TUNAI_PELAJAR"]));
      var ntBuruh = toNum_(getField_(ks, ["NONTUNAI_BURUH", "NON_TUNAI_BURUH"]));
      var ntLansia = toNum_(getField_(ks, ["NONTUNAI__LANSIA", "NONTUNAI_LANSIA", "NON_TUNAI_LANSIA"]));
      var ntVeteran = toNum_(getField_(ks, ["NONTUNAI__VETERAN", "NONTUNAI_VETERAN", "NON_TUNAI_VETERAN"]));
      var ntDis = toNum_(getField_(ks, ["NONTUNAI__DISABILITAS", "NONTUNAI_DISABILITAS", "NON_TUNAI_DISABILITAS"]));

      var mnUmum = toNum_(getField_(ks, ["MANUAL_UMUM"]));
      var mnPelajar = toNum_(getField_(ks, ["MANUAL_PELAJAR"]));
      var mnBuruh = toNum_(getField_(ks, ["MANUAL_BURUH"]));
      var mnLansia = toNum_(getField_(ks, ["MANUAL_LANSIA"]));
      var mnVeteran = toNum_(getField_(ks, ["MANUAL_VETERAN"]));
      var mnDis = toNum_(getField_(ks, ["MANUAL_DISABILITAS"]));

      recKs.TUNAI_UMUM += tUmum;
      recKs.TUNAI_PELAJAR += tPelajar;
      recKs.TUNAI_BURUH += tBuruh;
      recKs.TUNAI_LANSIA += tLansia;
      recKs.TUNAI_VETERAN += tVeteran;
      recKs.TUNAI_DISABILITAS += tDis;

      recKs.NONTUNAI_UMUM += ntUmum;
      recKs.NONTUNAI_PELAJAR += ntPelajar;
      recKs.NONTUNAI_BURUH += ntBuruh;
      recKs.NONTUNAI_LANSIA += ntLansia;
      recKs.NONTUNAI_VETERAN += ntVeteran;
      recKs.NONTUNAI_DISABILITAS += ntDis;

      recKs.MANUAL_UMUM += mnUmum;
      recKs.MANUAL_PELAJAR += mnPelajar;
      recKs.MANUAL_BURUH += mnBuruh;
      recKs.MANUAL_LANSIA += mnLansia;
      recKs.MANUAL_VETERAN += mnVeteran;
      recKs.MANUAL_DISABILITAS += mnDis;

      recKs.KASIR_TUNAI += (tUmum + tPelajar + tBuruh + tLansia + tVeteran + tDis);
      recKs.KASIR_NONTUNAI += (ntUmum + ntPelajar + ntBuruh + ntLansia + ntVeteran + ntDis);
      recKs.KASIR_MANUAL += (mnUmum + mnPelajar + mnBuruh + mnLansia + mnVeteran + mnDis);

      var totPnpKs = toNum_(getField_(ks, ["TOTAL_PENUMPANG"]));
      if (totPnpKs === 0) {
        totPnpKs =
          tUmum + tPelajar + tBuruh + tLansia + tVeteran + tDis +
          ntUmum + ntPelajar + ntBuruh + ntLansia + ntVeteran + ntDis +
          mnUmum + mnPelajar + mnBuruh + mnLansia + mnVeteran + mnDis;
      }
      recKs.PNP_KASIR += totPnpKs;
      recKs.PENDAPATAN_KASIR += toNum_(getField_(ks, ["TOTAL_PENDAPATAN"]));
    }

    // 5. Enrich dari MASTER_RIT / MASTER_JADWAL & Hitung Metrik Operasional
    var mergedRows = [];
    for (var n = 0; n < tripKeys.length; n++) {
      var rec = tripMap[tripKeys[n]];
      enrichAnalyticsRow_(
        rec,
        masterRitIndex,
        masterJadwalIndex,
        masterPramudiIndex,
        masterJarakIndex,
        nowIso
      );
      mergedRows.push(rec);
    }

    // Urutkan berdasarkan Tanggal ASC lalu ID_PERJALANAN ASC
    mergedRows.sort(function (a, b) {
      if (a.TANGGAL < b.TANGGAL) return -1;
      if (a.TANGGAL > b.TANGGAL) return 1;
      if (a.ID_PERJALANAN < b.ID_PERJALANAN) return -1;
      if (a.ID_PERJALANAN > b.ID_PERJALANAN) return 1;
      return 0;
    });

    // 6. Tulis secara idempoten (update in-place atau append) ke DATA_ANALYTICS
    var writeStats = upsertAnalyticsSheet_(mergedRows);

    return {
      synced_rows: mergedRows.length,
      inserted: writeStats.inserted,
      updated: writeStats.updated,
      filter_tanggal: filterDate || "SEMUA",
      timestamp: nowIso
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * 5. ENRICHMENT & PENULISAN IDEMPOTEN KE DATA_ANALYTICS
 * ============================================================================
 */
function createEmptyAnalyticsRow_(parsed) {
  var isBulupituStart =
    parsed.armada.indexOf("LB08") === 0 ||
    parsed.armada.indexOf("LB09") === 0 ||
    parsed.armada.indexOf("LB10") === 0 ||
    parsed.armada.indexOf("LB11") === 0 ||
    parsed.armada.indexOf("LB12") === 0 ||
    parsed.armada.indexOf("LB13") === 0 ||
    parsed.armada.indexOf("LB14") === 0;
  var ritNum = parsed.rit_num || 1;
  var evenRit = (ritNum % 2 === 0);
  var defaultAwal = isBulupituStart
    ? (evenRit ? "BUKATEJA" : "BULUPITU")
    : (evenRit ? "BULUPITU" : "BUKATEJA");
  var defaultAkhir = defaultAwal === "BULUPITU" ? "BUKATEJA" : "BULUPITU";

  return {
    ID_PERJALANAN: parsed.id_perjalanan,
    TANGGAL: parsed.tanggal,
    KORIDOR: parsed.koridor,
    ARMADA: parsed.armada,
    ARMADA_DIGANTI: parsed.armada_diganti,
    IS_CADANGAN: parsed.is_cadangan ? "YA" : "TIDAK",
    RIT: parsed.rit,
    SHIFT: parsed.shift,
    TERMINAL_AWAL: defaultAwal,
    TERMINAL_AKHIR: defaultAkhir,
    ARAH: defaultAwal + " - " + defaultAkhir,
    JARAK_KM: defaultAwal === "BULUPITU" ? 29 : 43,
    JADWAL_BERANGKAT: "",
    JAM_BERANGKAT_AKTUAL: "",
    JAM_TIBA_AKHIR: "",
    JAM_TIBA_PRAMUJASA: "",
    SELISIH_JADWAL_MENIT: "",
    WAKTU_TEMPUH_TOTAL: "",
    WAKTU_TEMPUH_TIMER: "",
    PRAMUDI: "BELUM_TERDATA",
    PRAMUJASA: "-",
    KASIR: "-",
    POS_PPA: "",
    JAM_TIBA_POS: "",
    WAKTU_TEMPUH_POS: "",
    HEADWAY_POS: "",
    KECEPATAN_RATA_RATA: "",
    PNP_TIMER_TOTAL: 0,
    PNP_TIMER_TRANSIT: 0,
    PNP_TIMER_TURUN: 0,
    PNP_PPA_ALL: 0,
    PNP_PPA_NAIK: 0,
    PNP_PPA_TURUN: 0,
    PNP_PRAMUJASA: 0,
    PNP_PRAMUJASA_TURUN: 0,
    PRAMUJASA_TUNAI: 0,
    PRAMUJASA_NONTUNAI: 0,
    PRAMUJASA_MANUAL: 0,
    PNP_KASIR: 0,
    PENDAPATAN_KASIR: 0,
    KASIR_TUNAI: 0,
    KASIR_NONTUNAI: 0,
    KASIR_MANUAL: 0,
    TUNAI_UMUM: 0,
    TUNAI_PELAJAR: 0,
    TUNAI_BURUH: 0,
    TUNAI_LANSIA: 0,
    TUNAI_VETERAN: 0,
    TUNAI_DISABILITAS: 0,
    NONTUNAI_UMUM: 0,
    NONTUNAI_PELAJAR: 0,
    NONTUNAI_BURUH: 0,
    NONTUNAI_LANSIA: 0,
    NONTUNAI_VETERAN: 0,
    NONTUNAI_DISABILITAS: 0,
    MANUAL_UMUM: 0,
    MANUAL_PELAJAR: 0,
    MANUAL_BURUH: 0,
    MANUAL_LANSIA: 0,
    MANUAL_VETERAN: 0,
    MANUAL_DISABILITAS: 0,
    SELISIH_PNP_PRAMUJASA_KASIR: 0,
    HAS_TIMER: false,
    HAS_PPA: false,
    HAS_PRAMUJASA: false,
    HAS_KASIR: false,
    STATUS_KELENGKAPAN: "",
    STATUS_VALIDASI_TIMER: "",
    STATUS_VALIDASI_PRAMUJASA: "",
    STATUS_VALIDASI_KASIR: "",
    ID_KENDALA: "",
    KETERANGAN: "",
    LAST_SYNC_AT: ""
  };
}

function enrichAnalyticsRow_(rec, masterRitIndex, masterJadwalIndex, masterPramudiIndex, masterJarakIndex, nowIso) {
  var armLookup = rec.ARMADA_DIGANTI || rec.ARMADA;
  var keyExact = rec.TANGGAL + "|" + rec.ARMADA + "|" + rec.RIT;
  var keyFallback = rec.TANGGAL + "|" + armLookup + "|" + rec.RIT;
  var keyGen = rec.ARMADA + "|" + rec.RIT;
  var keyGenFallback = armLookup + "|" + rec.RIT;

  var mRit =
    masterRitIndex[keyExact] ||
    masterRitIndex[keyFallback] ||
    masterRitIndex[keyGen] ||
    masterRitIndex[keyGenFallback] ||
    null;

  if (mRit) {
    var mPramudi = trimStr_(getField_(mRit, ["PRAMUDI", "NAMA_PRAMUDI", "ID_PRAMUDI"]));
    var mPramujasa = trimStr_(getField_(mRit, ["PRAMUJASA", "NAMA_PRAMUJASA"]));
    var mAwal = expandTerminalCode_(getField_(mRit, ["TERMINAL_AWAL"]));
    var mAkhir = expandTerminalCode_(getField_(mRit, ["TERMINAL_AKHIR"]));
    var mArah = trimStr_(getField_(mRit, ["ARAH"])).toUpperCase();
    var mJam = normalizeTimeStr_(getField_(mRit, ["JAM_BERANGKAT", "JADWAL_BERANGKAT"]));
    var mShift = normalizeShift_(getField_(mRit, ["SHIFT"]));

    if (!isRealName_(rec.PRAMUDI) && isRealName_(mPramudi)) {
      rec.PRAMUDI = masterPramudiIndex[mPramudi.toUpperCase()] || mPramudi;
    }
    if ((rec.PRAMUJASA === "-" || !rec.PRAMUJASA) && isRealName_(mPramujasa)) {
      rec.PRAMUJASA = mPramujasa;
    }
    if (mAwal) rec.TERMINAL_AWAL = mAwal;
    if (mAkhir) rec.TERMINAL_AKHIR = mAkhir;
    if (mArah) rec.ARAH = mArah;
    else if (rec.TERMINAL_AWAL && rec.TERMINAL_AKHIR) {
      rec.ARAH = rec.TERMINAL_AWAL + " - " + rec.TERMINAL_AKHIR;
    }
    if (mJam && !rec.JADWAL_BERANGKAT) rec.JADWAL_BERANGKAT = mJam;
    if (mShift && !rec.SHIFT) rec.SHIFT = mShift;
  }

  var mJadwal = masterJadwalIndex[keyGen] || masterJadwalIndex[keyGenFallback] || null;
  if (mJadwal) {
    var jJam = normalizeTimeStr_(getField_(mJadwal, ["JAM_BERANGKAT", "JADWAL_BERANGKAT", "JAM"]));
    var jAwal = expandTerminalCode_(getField_(mJadwal, ["TERMINAL_AWAL"]));
    var jAkhir = expandTerminalCode_(getField_(mJadwal, ["TERMINAL_AKHIR"]));
    var jJarak = toNullableNum_(getField_(mJadwal, ["JARAK_KM", "JARAK"]));
    if (jJam && !rec.JADWAL_BERANGKAT) rec.JADWAL_BERANGKAT = jJam;
    if (jAwal) rec.TERMINAL_AWAL = jAwal;
    if (jAkhir) rec.TERMINAL_AKHIR = jAkhir;
    if (jJarak !== null && jJarak > 0) rec.JARAK_KM = jJarak;
  }

  var mJarak =
    (masterJarakIndex && (
      masterJarakIndex[rec.KORIDOR + "|" + rec.ARMADA + "|" + rec.RIT] ||
      masterJarakIndex[rec.KORIDOR + "|" + armLookup + "|" + rec.RIT] ||
      masterJarakIndex[keyGen] ||
      masterJarakIndex[keyGenFallback]
    )) || null;
  if (mJarak) {
    var dAwal = expandTerminalCode_(getField_(mJarak, ["LOKASI_AWAL", "TERMINAL_AWAL"]));
    var dAkhir = expandTerminalCode_(getField_(mJarak, ["LOKASI_AKHIR", "TERMINAL_AKHIR"]));
    var dKm = toNullableNum_(getField_(mJarak, ["JARAK_KM", "JARAK"]));
    if (dAwal) rec.TERMINAL_AWAL = dAwal;
    if (dAkhir) rec.TERMINAL_AKHIR = dAkhir;
    if (dKm !== null && dKm > 0) rec.JARAK_KM = dKm;
  } else {
    if (rec.TERMINAL_AWAL === "BULUPITU") {
      rec.JARAK_KM = 29;
    } else if (rec.TERMINAL_AWAL === "BUKATEJA") {
      rec.JARAK_KM = 43;
    }
  }
  if (!rec.ARAH && rec.TERMINAL_AWAL && rec.TERMINAL_AKHIR) {
    rec.ARAH = rec.TERMINAL_AWAL + " - " + rec.TERMINAL_AKHIR;
  }

  // Hitung selisih jadwal (menit)
  var jadwalMin = timeToMinutes_(rec.JADWAL_BERANGKAT);
  var aktualMin = timeToMinutes_(rec.JAM_BERANGKAT_AKTUAL);
  if (jadwalMin !== null && aktualMin !== null) {
    rec.SELISIH_JADWAL_MENIT = aktualMin - jadwalMin;
  }

  // Hitung waktu tempuh armada: Jam Tiba Pramujasa dikurangi Jam Berangkat Aktual Timer (ID_PERJALANAN sama)
  var tibaPramujasaMin = timeToMinutes_(rec.JAM_TIBA_PRAMUJASA);
  if (aktualMin !== null && tibaPramujasaMin !== null && tibaPramujasaMin >= aktualMin) {
    rec.WAKTU_TEMPUH_TOTAL = tibaPramujasaMin - aktualMin;
  } else if (rec.WAKTU_TEMPUH_TIMER !== "" && rec.WAKTU_TEMPUH_TIMER !== null) {
    rec.WAKTU_TEMPUH_TOTAL = rec.WAKTU_TEMPUH_TIMER;
  } else {
    var tibaAkhirMin = timeToMinutes_(rec.JAM_TIBA_AKHIR);
    if ((rec.WAKTU_TEMPUH_TOTAL === "" || rec.WAKTU_TEMPUH_TOTAL === null) && aktualMin !== null && tibaAkhirMin !== null && tibaAkhirMin >= aktualMin) {
      rec.WAKTU_TEMPUH_TOTAL = tibaAkhirMin - aktualMin;
    }
  }

  // Hitung kecepatan rata-rata (km/jam)
  var efektifMenit = toNullableNum_(rec.WAKTU_TEMPUH_TOTAL);
  if (efektifMenit === null || efektifMenit <= 0) {
    efektifMenit = toNullableNum_(rec.WAKTU_TEMPUH_POS);
  }
  if (efektifMenit !== null && efektifMenit > 0 && rec.JARAK_KM > 0) {
    rec.KECEPATAN_RATA_RATA = Math.round((rec.JARAK_KM / (efektifMenit / 60)) * 10) / 10;
  }

  // Selisih penumpang Pramujasa vs Kasir
  rec.SELISIH_PNP_PRAMUJASA_KASIR = rec.PNP_KASIR - rec.PNP_PRAMUJASA;

  // Status kelengkapan operasional 4 modul
  var presentList = [];
  var missingList = [];
  if (rec.HAS_TIMER) presentList.push("TIMER"); else missingList.push("TIMER");
  if (rec.HAS_PPA) presentList.push("PPA"); else missingList.push("PPA");
  if (rec.HAS_PRAMUJASA) presentList.push("PRAMUJASA"); else missingList.push("PRAMUJASA");
  if (rec.HAS_KASIR) presentList.push("KASIR"); else missingList.push("KASIR");

  if (missingList.length === 0) {
    rec.STATUS_KELENGKAPAN = rec.SELISIH_PNP_PRAMUJASA_KASIR === 0
      ? "LENGKAP_SESUAI"
      : "LENGKAP_SELISIH_PNP(" + rec.SELISIH_PNP_PRAMUJASA_KASIR + ")";
  } else {
    rec.STATUS_KELENGKAPAN = "PARSIAL (KURANG: " + missingList.join(", ") + ")";
  }

  rec.LAST_SYNC_AT = nowIso;
}

function upsertAnalyticsSheet_(records) {
  var ssDash = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ssDash.getSheetByName(CONFIG.SHEETS.ANALYTICS);
  if (!sheet) {
    sheet = ssDash.insertSheet(CONFIG.SHEETS.ANALYTICS);
  }

  var existingLastRow = sheet.getLastRow();
  var existingRows = [];
  var existingHeaderMap = {};
  var existingIdToIndex = {};

  if (existingLastRow >= 1) {
    var lastCol = Math.max(sheet.getLastColumn(), ANALYTICS_HEADERS.length);
    var rawData = sheet.getRange(1, 1, existingLastRow, lastCol).getValues();
    var headers = rawData[0];

    for (var c = 0; c < headers.length; c++) {
      var hKey = normalizeHeader_(headers[c]);
      if (hKey) existingHeaderMap[hKey] = c;
    }

    // Jika header belum standar, rekonstruksi sesuai ANALYTICS_HEADERS
    if (existingHeaderMap["ID_PERJALANAN"] === undefined) {
      existingRows = [];
    } else {
      for (var r = 1; r < rawData.length; r++) {
        var rowArr = rawData[r];
        var idVal = trimStr_(rowArr[existingHeaderMap["ID_PERJALANAN"]]).toUpperCase();
        if (!idVal) continue;

        var aligned = [];
        for (var k = 0; k < ANALYTICS_HEADERS.length; k++) {
          var targetColName = ANALYTICS_HEADERS[k];
          var srcIdx = existingHeaderMap[targetColName];
          aligned.push(srcIdx !== undefined ? rowArr[srcIdx] : "");
        }
        existingIdToIndex[idVal] = existingRows.length;
        existingRows.push(aligned);
      }
    }
  }

  var inserted = 0;
  var updated = 0;

  for (var i = 0; i < records.length; i++) {
    var rec = records[i];
    var valuesRow = objectToAnalyticsArray_(rec);
    var idUpper = rec.ID_PERJALANAN.toUpperCase();

    if (existingIdToIndex[idUpper] !== undefined) {
      existingRows[existingIdToIndex[idUpper]] = valuesRow;
      updated++;
    } else {
      existingIdToIndex[idUpper] = existingRows.length;
      existingRows.push(valuesRow);
      inserted++;
    }
  }

  // Tulis header + seluruh isi secara atomik (cepat & bebas duplikat)
  sheet.clearContents();
  var outMatrix = [ANALYTICS_HEADERS];
  for (var j = 0; j < existingRows.length; j++) {
    outMatrix.push(existingRows[j]);
  }
  if (outMatrix.length > 1) {
    var timeCols = [
      "JADWAL_BERANGKAT",
      "JAM_BERANGKAT_AKTUAL",
      "JAM_TIBA_AKHIR",
      "JAM_TIBA_PRAMUJASA",
      "JAM_TIBA_POS"
    ];
    for (var tc = 0; tc < timeCols.length; tc++) {
      var colPos = ANALYTICS_HEADERS.indexOf(timeCols[tc]);
      if (colPos !== -1) {
        sheet.getRange(2, colPos + 1, outMatrix.length - 1, 1).setNumberFormat("@");
      }
    }
  }
  sheet.getRange(1, 1, outMatrix.length, ANALYTICS_HEADERS.length).setValues(outMatrix);
  sheet.setFrozenRows(1);

  return {
    inserted: inserted,
    updated: updated,
    total_sheet_rows: existingRows.length
  };
}

function objectToAnalyticsArray_(rec) {
  var arr = [];
  for (var i = 0; i < ANALYTICS_HEADERS.length; i++) {
    var col = ANALYTICS_HEADERS[i];
    var val = rec[col];
    if (val === undefined || val === null) {
      arr.push("");
    } else if (typeof val === "boolean") {
      arr.push(val ? "YA" : "TIDAK");
    } else {
      arr.push(val);
    }
  }
  return arr;
}

/**
 * ============================================================================
 * 6. PENYEDIA DATA DASHBOARD (doGet: getDashboardData & getDetailHalte)
 * ============================================================================
 */
function getDashboardDataPayload_(params) {
  var ssDash = SpreadsheetApp.getActiveSpreadsheet();
  var analyticsSheet = ssDash.getSheetByName(CONFIG.SHEETS.ANALYTICS);
  if (!analyticsSheet || analyticsSheet.getLastRow() < 2) {
    syncGabungan("");
  }

  var filterTanggal = normalizeDateStr_(params.tanggal || "");
  var startDate = normalizeDateStr_(params.startDate || "");
  var endDate = normalizeDateStr_(params.endDate || "");
  var filterShift = normalizeShift_(params.shift || "");

  var allAnalytics = readSheetObjects_(ssDash, [CONFIG.SHEETS.ANALYTICS], false);

  // Filter tanggal / rentang tanggal & shift
  var filteredRows = [];
  var uniqueDatesMap = {};
  for (var i = 0; i < allAnalytics.length; i++) {
    var row = allAnalytics[i];
    var tgl = normalizeDateStr_(row.TANGGAL);
    var shf = normalizeShift_(row.SHIFT);

    if (filterTanggal && tgl !== filterTanggal) continue;
    if (startDate && tgl && tgl < startDate) continue;
    if (endDate && tgl && tgl > endDate) continue;
    if (filterShift && shf !== filterShift) continue;

    filteredRows.push(row);
    if (tgl) uniqueDatesMap[tgl] = true;
  }

  // Ambil Master RIT (read-only dari MASTER_DB) & Lost Found (read-only dari DB_KASIR)
  var ssMaster = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.MASTER_DB);
  var rawMasterRit = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_RIT, false);
  var masterRitList = [];
  for (var m = 0; m < rawMasterRit.length; m++) {
    var mr = rawMasterRit[m];
    var mrTgl = normalizeDateStr_(getField_(mr, ["TANGGAL"]));
    if (filterTanggal && mrTgl && mrTgl !== filterTanggal) continue;
    masterRitList.push({
      tanggal: mrTgl,
      koridor: trimStr_(getField_(mr, ["KORIDOR"])).toUpperCase() || "KOR01",
      armada: trimStr_(getField_(mr, ["ARMADA", "NO_LAMBUNG", "LAMBUNG"])).toUpperCase(),
      rit: trimStr_(getField_(mr, ["RIT"])).toUpperCase(),
      pramudi: trimStr_(getField_(mr, ["PRAMUDI", "NAMA_PRAMUDI"])),
      pramujasa: trimStr_(getField_(mr, ["PRAMUJASA", "NAMA_PRAMUJASA"])),
      terminal_awal: trimStr_(getField_(mr, ["TERMINAL_AWAL"])).toUpperCase(),
      terminal_akhir: trimStr_(getField_(mr, ["TERMINAL_AKHIR"])).toUpperCase(),
      arah: trimStr_(getField_(mr, ["ARAH"])),
      jam_berangkat: normalizeTimeStr_(getField_(mr, ["JAM_BERANGKAT", "JADWAL_BERANGKAT"]))
    });
  }

  var rawMasterHalte = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_HALTE, false);
  var masterHalteIndex = buildMasterHalteIndex_(rawMasterHalte);

  var ssKasir = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_KASIR);
  var rawLostFound = readSheetObjects_(ssKasir, CONFIG.SHEETS.LOST_FOUND, false);
  var lostFoundItems = [];
  var lostFoundDiKantor = 0;
  for (var lf = 0; lf < rawLostFound.length; lf++) {
    var lfr = rawLostFound[lf];
    var lfTgl = normalizeDateStr_(getField_(lfr, ["TANGGAL", "CREATED_AT"]));
    if (filterTanggal && lfTgl && lfTgl !== filterTanggal) continue;
    var lfStatus = trimStr_(getField_(lfr, ["STATUS", "STATUS_BARANG"])) || "DITEMUKAN";
    if (lfStatus.toUpperCase().indexOf("KANTOR") !== -1) lostFoundDiKantor++;
    lostFoundItems.push({
      id_barang: trimStr_(getField_(lfr, ["ID_BARANG", "ID_LOST_FOUND", "ID"])),
      tanggal: lfTgl,
      jam: normalizeTimeStr_(getField_(lfr, ["JAM", "WAKTU"])),
      armada: trimStr_(getField_(lfr, ["ARMADA", "NO_LAMBUNG"])).toUpperCase(),
      rit: trimStr_(getField_(lfr, ["RIT"])).toUpperCase(),
      nama_barang: trimStr_(getField_(lfr, ["NAMA_BARANG", "BARANG", "DESKRIPSI"])),
      kategori: trimStr_(getField_(lfr, ["KATEGORI"])),
      ditemukan_oleh: trimStr_(getField_(lfr, ["DITEMUKAN_OLEH", "PELAPOR", "CREATED_BY"])),
      status: lfStatus
    });
  }

  // Ambil data Pos PPA (WAKTU_TEMPUH_POS & HEADWAY_POS) langsung dari DB_PPA (DATA_PPA)
  var ssPpa = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_PPA);
  var rawPpaDirect = readSheetObjects_(ssPpa, CONFIG.SHEETS.PPA, true);
  var ppaDirectByTripId = {};
  var ppaDirectByKey = {};
  for (var ppIdx = 0; ppIdx < rawPpaDirect.length; ppIdx++) {
    var ppRow = rawPpaDirect[ppIdx];
    var ppRawId = trimStr_(getField_(ppRow, ["ID_PERJALANAN"])).toUpperCase();
    var ppParsed = parseIdPerjalanan_(
      ppRawId,
      getField_(ppRow, ["TANGGAL", "TANGGAL_OPERASIONAL"])
    );
    var ppPosRaw = trimStr_(getField_(ppRow, ["POS", "LOKASI_POS_PPA", "POS_PPA", "ID_POS", "LOKASI"]));
    var ppJamTibaPos = extractValidTimeStr_(getField_(ppRow, ["JAM_TIBA", "JAM_TIBA_POS"]));
    var ppWaktuPos = parseDurationMinutes_(getField_(ppRow, [
      "WAKTU_TEMPUH",
      "WAKTU_TEMPUH_POS",
      "WAKTU_TEMPUH_POS_PPA",
      "TEMPUH_POS_PPA",
      "TEMPUH_POS",
      "DURASI_POS",
      "DURASI",
      "WAKTU_TEMPUH_MENIT",
      "WAKTU_TEMPUH_(MENIT)"
    ]));
    var ppHeadwayPos = parseDurationMinutes_(getField_(ppRow, [
      "HEADWAY_POS",
      "HEADWAY",
      "HEADWAY_LAMBUNG_DEPAN",
      "HEADWAY_POS_PPA",
      "HEADWAY_MENIT",
      "HEADWAY_(MENIT)"
    ]));
    var mergePpaEntry_ = function (targetObj) {
      if (!targetObj) {
        return {
          pos_ppa: ppPosRaw,
          jam_tiba_pos: ppJamTibaPos,
          waktu_tempuh_pos: ppWaktuPos,
          headway_pos: ppHeadwayPos
        };
      }
      if (ppPosRaw) targetObj.pos_ppa = ppPosRaw;
      if (ppJamTibaPos) targetObj.jam_tiba_pos = ppJamTibaPos;
      if (ppWaktuPos !== null) targetObj.waktu_tempuh_pos = ppWaktuPos;
      if (ppHeadwayPos !== null) targetObj.headway_pos = ppHeadwayPos;
      return targetObj;
    };
    if (ppRawId) {
      ppaDirectByTripId[ppRawId] = mergePpaEntry_(ppaDirectByTripId[ppRawId]);
      var ppMainId = ppRawId.split("-GANTI-")[0];
      if (ppMainId && ppMainId !== ppRawId) {
        ppaDirectByTripId[ppMainId] = mergePpaEntry_(ppaDirectByTripId[ppMainId]);
      }
    }
    if (ppParsed.tanggal && ppParsed.armada !== "-" && ppParsed.rit !== "-") {
      var ppKey = ppParsed.tanggal + "|" + ppParsed.armada + "|" + ppParsed.rit;
      ppaDirectByKey[ppKey] = mergePpaEntry_(ppaDirectByKey[ppKey]);
    }
  }

  // Ambil rincian halte & JAM_TIBA langsung dari DB_PRAMUJASA (DATA_PRAMUJASA & DETAIL_YYYYMMDD)
  var ssPramujasa = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_PRAMUJASA);
  var rawPramujasaDirect = readSheetObjects_(ssPramujasa, CONFIG.SHEETS.PRAMUJASA, true);
  var pjJamTibaByTripId = {};
  for (var pjIdx = 0; pjIdx < rawPramujasaDirect.length; pjIdx++) {
    var pjRow = rawPramujasaDirect[pjIdx];
    var pjRowId = trimStr_(getField_(pjRow, ["ID_PERJALANAN"])).toUpperCase();
    var pjRowJamTiba = extractValidTimeStr_(getField_(pjRow, ["JAM_TIBA"]));
    if (pjRowId && pjRowJamTiba) {
      pjJamTibaByTripId[pjRowId] = pjRowJamTiba;
    }
  }
  var detailByTripId = {};
  var halteTotals = {};
  var datesToCheck = [];
  if (filterTanggal) {
    datesToCheck.push(filterTanggal);
  } else {
    for (var dtKey in uniqueDatesMap) {
      if (uniqueDatesMap.hasOwnProperty(dtKey)) datesToCheck.push(dtKey);
    }
    datesToCheck.sort();
    // Batasi maksimal 14 hari terakhir saat filter=SEMUA agar eksekusi GAS tetap cepat
    if (datesToCheck.length > 14) {
      datesToCheck = datesToCheck.slice(datesToCheck.length - 14);
    }
  }

  for (var dIdx = 0; dIdx < datesToCheck.length; dIdx++) {
    var detailSheetRows = readDetailHalteSheetForDate_(
      ssPramujasa,
      datesToCheck[dIdx],
      masterHalteIndex
    );
    for (var rIdx = 0; rIdx < detailSheetRows.length; rIdx++) {
      var hObj = detailSheetRows[rIdx];
      var hTripId = hObj.id_perjalanan;
      if (hTripId) {
        if (!detailByTripId[hTripId]) detailByTripId[hTripId] = [];
        detailByTripId[hTripId].push(hObj.detail);
      }
      var hName = hObj.detail.nama_halte || hObj.detail.halte || "Halte";
      var hSum =
        hObj.detail.umum +
        hObj.detail.pelajar +
        hObj.detail.buruh +
        hObj.detail.lansia +
        hObj.detail.veteran +
        hObj.detail.disabilitas +
        hObj.detail.turun;
      if (hSum > 0) {
        halteTotals[hName] = (halteTotals[hName] || 0) + hSum;
      }
    }
  }

  // Bangun agregasi KPI, Perjalanan, PPA, Kendala, Rekap Shift/Koridor/Armada
  var totalPnpKasir = 0;
  var totalPnpPramujasa = 0;
  var totalPendapatan = 0;
  var sumWaktuPos = 0;
  var cntWaktuPos = 0;
  var sumKecepatan = 0;
  var cntKecepatan = 0;
  var sumHeadway = 0;
  var cntHeadway = 0;

  var metodeTotal = { TUNAI: 0, NONTUNAI: 0, MANUAL: 0, PPT: 0 };
  var katTotal = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };

  var rekapShift = {};
  var rekapKoridor = {};
  var rekapArmada = {};
  var statusKelengkapanSummary = { LENGKAP: 0, PARSIAL: 0, SELISIH_PNP: 0 };

  var perPerjalanan = [];
  var dataPpa = [];
  var kendalaItems = [];

  for (var idx = 0; idx < filteredRows.length; idx++) {
    var a = filteredRows[idx];
    var idPerjalanan = trimStr_(a.ID_PERJALANAN).toUpperCase();
    var tglRow = normalizeDateStr_(a.TANGGAL);
    var koridor = trimStr_(a.KORIDOR).toUpperCase() || "KOR01";
    var armada = trimStr_(a.ARMADA).toUpperCase() || "-";
    var rit = trimStr_(a.RIT).toUpperCase() || "-";
    var shift = normalizeShift_(a.SHIFT) || "SHIFT 1";

    var pnpKasir = toNum_(a.PNP_KASIR);
    var pnpPramujasa = toNum_(a.PNP_PRAMUJASA);
    var pnpTurun = toNum_(a.PNP_PRAMUJASA_TURUN) || toNum_(a.PNP_TIMER_TURUN) || toNum_(a.PNP_PPA_TURUN);
    var revKasir = toNum_(a.PENDAPATAN_KASIR);

    var kasirTunai = toNum_(a.KASIR_TUNAI);
    var kasirNonTunai = toNum_(a.KASIR_NONTUNAI);
    var kasirManual = toNum_(a.KASIR_MANUAL);
    var pjTunai = toNum_(a.PRAMUJASA_TUNAI);
    var pjNonTunai = toNum_(a.PRAMUJASA_NONTUNAI);
    var pjManual = toNum_(a.PRAMUJASA_MANUAL);

    var useTunai = pnpKasir > 0 ? kasirTunai : pjTunai;
    var useNonTunai = pnpKasir > 0 ? kasirNonTunai : pjNonTunai;
    var useManual = pnpKasir > 0 ? kasirManual : pjManual;

    var tUmum = toNum_(a.TUNAI_UMUM) + toNum_(a.MANUAL_UMUM);
    var tPelajar = toNum_(a.TUNAI_PELAJAR) + toNum_(a.MANUAL_PELAJAR);
    var tBuruh = toNum_(a.TUNAI_BURUH) + toNum_(a.MANUAL_BURUH);
    var tLansia = toNum_(a.TUNAI_LANSIA) + toNum_(a.MANUAL_LANSIA);
    var tVeteran = toNum_(a.TUNAI_VETERAN) + toNum_(a.MANUAL_VETERAN);
    var tDis = toNum_(a.TUNAI_DISABILITAS) + toNum_(a.MANUAL_DISABILITAS);

    var ntUmum = toNum_(a.NONTUNAI_UMUM);
    var ntPelajar = toNum_(a.NONTUNAI_PELAJAR);
    var ntBuruh = toNum_(a.NONTUNAI_BURUH);
    var ntLansia = toNum_(a.NONTUNAI_LANSIA);
    var ntVeteran = toNum_(a.NONTUNAI_VETERAN);
    var ntDis = toNum_(a.NONTUNAI_DISABILITAS);

    totalPnpKasir += pnpKasir;
    totalPnpPramujasa += pnpPramujasa;
    totalPendapatan += revKasir;

    metodeTotal.TUNAI += useTunai;
    metodeTotal.NONTUNAI += useNonTunai;
    metodeTotal.MANUAL += useManual;

    katTotal.UMUM += (tUmum + ntUmum);
    katTotal.PELAJAR += (tPelajar + ntPelajar);
    katTotal.BURUH += (tBuruh + ntBuruh);
    katTotal.LANSIA += (tLansia + ntLansia);
    katTotal.VETERAN += (tVeteran + ntVeteran);
    katTotal.DISABILITAS += (tDis + ntDis);

    var waktuPos = parseDurationMinutes_(a.WAKTU_TEMPUH_POS);
    var waktuTotal = toNullableNum_(a.WAKTU_TEMPUH_TOTAL);
    var headwayPos = parseDurationMinutes_(a.HEADWAY_POS);
    var kecepatan = toNullableNum_(a.KECEPATAN_RATA_RATA);
    var selisihJadwal = toNullableNum_(a.SELISIH_JADWAL_MENIT);

    var directPpa =
      ppaDirectByTripId[idPerjalanan] ||
      ppaDirectByTripId[idPerjalanan.split("-GANTI-")[0]] ||
      (tglRow && armada !== "-" && rit !== "-"
        ? ppaDirectByKey[tglRow + "|" + armada + "|" + rit]
        : null) ||
      null;

    if (waktuPos !== null && waktuPos > 0) {
      sumWaktuPos += waktuPos;
      cntWaktuPos++;
    }
    if (kecepatan !== null && kecepatan > 0) {
      sumKecepatan += kecepatan;
      cntKecepatan++;
    }
    if (headwayPos !== null && headwayPos >= 0) {
      sumHeadway += headwayPos;
      cntHeadway++;
    }

    var pnpUtama = pnpKasir > 0 ? pnpKasir : pnpPramujasa;
    var hasPpa = trimStr_(a.HAS_PPA).toUpperCase() === "YA";
    var hasTimer = trimStr_(a.HAS_TIMER).toUpperCase() === "YA";
    var hasPj = trimStr_(a.HAS_PRAMUJASA).toUpperCase() === "YA";
    var hasKs = trimStr_(a.HAS_KASIR).toUpperCase() === "YA";

    if (hasTimer && hasPpa && hasPj && hasKs) statusKelengkapanSummary.LENGKAP++;
    else statusKelengkapanSummary.PARSIAL++;
    if (toNum_(a.SELISIH_PNP_PRAMUJASA_KASIR) !== 0 && hasPj && hasKs) {
      statusKelengkapanSummary.SELISIH_PNP++;
    }

    accumulateGroup_(rekapShift, shift, pnpUtama, revKasir);
    accumulateGroup_(rekapKoridor, koridor, pnpUtama, revKasir);
    accumulateGroup_(rekapArmada, armada, pnpUtama, revKasir);

    var tripDetailHalte = detailByTripId[idPerjalanan] || [];
    var ketText = trimStr_(a.KETERANGAN);
    var ketList = ketText ? ketText.split(" | ") : [];

    var idKendalaRow = trimStr_(a.ID_KENDALA);
    if (idKendalaRow && idKendalaRow !== "-") {
      kendalaItems.push({
        id_perjalanan: idPerjalanan,
        tanggal: tglRow,
        armada: armada,
        jenis_kendala: idKendalaRow,
        kategori: "OPERASIONAL",
        prioritas: "SEDANG",
        keterangan: ketText || idKendalaRow
      });
    }

    var finalJamBerangkatAktual = extractValidTimeStr_(a.JAM_BERANGKAT_AKTUAL);
    var finalPosPpa = (directPpa && directPpa.pos_ppa) ? directPpa.pos_ppa : trimStr_(a.POS_PPA);
    var finalJamTibaPos =
      (directPpa && directPpa.jam_tiba_pos)
        ? directPpa.jam_tiba_pos
        : extractValidTimeStr_(a.JAM_TIBA_POS);
    var finalWaktuPos =
      (directPpa && directPpa.waktu_tempuh_pos !== null)
        ? directPpa.waktu_tempuh_pos
        : waktuPos;
    var finalHeadwayPos =
      (directPpa && directPpa.headway_pos !== null)
        ? directPpa.headway_pos
        : headwayPos;

    var bMin = timeToMinutes_(finalJamBerangkatAktual);
    if (finalWaktuPos === null) {
      var posMin = timeToMinutes_(finalJamTibaPos);
      if (bMin !== null && posMin !== null && posMin >= bMin) {
        finalWaktuPos = posMin - bMin;
      }
    }

    if (hasPpa) {
      dataPpa.push({
        id_perjalanan: idPerjalanan,
        tanggal: tglRow,
        koridor: koridor,
        armada: armada,
        rit: rit,
        pramudi: trimStr_(a.PRAMUDI) || "BELUM_TERDATA",
        arah: trimStr_(a.ARAH),
        pos_ppa: finalPosPpa || "-",
        jam_tiba_pos: finalJamTibaPos || "-",
        headway_pos: finalHeadwayPos,
        waktu_tempuh_pos: finalWaktuPos,
        keterangan: ketText
      });
    }

    var directPjJamTiba = pjJamTibaByTripId[idPerjalanan] || "";
    var analyticsPjJamTiba =
      extractValidTimeStr_(a.JAM_TIBA_PRAMUJASA) ||
      (hasPj ? extractValidTimeStr_(a.JAM_TIBA_AKHIR) : "");
    var finalJamTibaPramujasa = directPjJamTiba || analyticsPjJamTiba;
    var finalWaktuTotal = waktuTotal;
    var finalKecepatan = kecepatan;
    var tMin = timeToMinutes_(finalJamTibaPramujasa);
    if (bMin !== null && tMin !== null && tMin >= bMin) {
      finalWaktuTotal = tMin - bMin;
      var rowJarakKm = toNum_(a.JARAK_KM) || 43;
      if (finalWaktuTotal > 0 && rowJarakKm > 0) {
        finalKecepatan = Math.round((rowJarakKm / (finalWaktuTotal / 60)) * 10) / 10;
      }
    }

    perPerjalanan.push({
      id_perjalanan: idPerjalanan,
      tanggal: tglRow,
      koridor: koridor,
      armada: armada,
      armada_diganti: trimStr_(a.ARMADA_DIGANTI),
      rit: rit,
      terminal_awal: trimStr_(a.TERMINAL_AWAL),
      terminal_akhir: trimStr_(a.TERMINAL_AKHIR),
      arah: trimStr_(a.ARAH),
      jam_berangkat: finalJamBerangkatAktual || extractValidTimeStr_(a.JADWAL_BERANGKAT),
      jam_berangkat_aktual: finalJamBerangkatAktual,
      jam_tiba_akhir: finalJamTibaPramujasa,
      jam_tiba_pramujasa: finalJamTibaPramujasa,
      waktu_tempuh_total: finalWaktuTotal,
      pos_ppa: finalPosPpa,
      jam_tiba_pos: finalJamTibaPos,
      waktu_tempuh_pos: finalWaktuPos,
      headway_pos: finalHeadwayPos,
      shift: shift,
      pramujasa: trimStr_(a.PRAMUJASA) || "-",
      kasir: trimStr_(a.KASIR) || "-",
      pramudi: trimStr_(a.PRAMUDI) || "BELUM_TERDATA",
      penumpang_pramujasa: pnpPramujasa,
      penumpang_kasir: pnpKasir,
      penumpang_turun: pnpTurun,
      pendapatan: revKasir,
      pnp_tunai: useTunai,
      pnp_manual: useManual,
      pnp_ppt: 0,
      pnp_nontunai: useNonTunai,
      metode_rincian: {
        tunai: useTunai,
        manual: useManual,
        ppt: 0,
        nontunai: useNonTunai
      },
      kategori_rincian: {
        tunai: {
          UMUM: tUmum,
          PELAJAR: tPelajar,
          BURUH: tBuruh,
          LANSIA: tLansia,
          VETERAN: tVeteran,
          DISABILITAS: tDis
        },
        nontunai: {
          UMUM: ntUmum,
          PELAJAR: ntPelajar,
          BURUH: ntBuruh,
          LANSIA: ntLansia,
          VETERAN: ntVeteran,
          DISABILITAS: ntDis
        }
      },
      jarak_km: toNum_(a.JARAK_KM) || 43,
      kecepatan_rata_rata: finalKecepatan,
      selisih_jadwal_menit: selisihJadwal,
      detail_halte: tripDetailHalte,
      keterangan_list: ketList,
      keterangan: ketText,
      status_kelengkapan: trimStr_(a.STATUS_KELENGKAPAN)
    });
  }

  // Susun Top Halte terurut descending (menggunakan NAMA_HALTE)
  var topHalte = [];
  for (var hn in halteTotals) {
    if (halteTotals.hasOwnProperty(hn)) {
      topHalte.push({ halte: hn, nama_halte: hn, penumpang: halteTotals[hn] });
    }
  }
  topHalte.sort(function (a, b) { return b.penumpang - a.penumpang; });

  var avgWaktuPos = cntWaktuPos > 0 ? Math.round((sumWaktuPos / cntWaktuPos) * 10) / 10 : 0;
  var avgKecepatan = cntKecepatan > 0 ? Math.round((sumKecepatan / cntKecepatan) * 10) / 10 : 0;
  var avgHeadway = cntHeadway > 0 ? Math.round((sumHeadway / cntHeadway) * 10) / 10 : 0;

  return {
    meta: {
      perusahaan: "BRT TRANSJATENG",
      koridor: "PURWOKERTO-PURBALINGGA",
      filter_tanggal: filterTanggal || (startDate && endDate ? startDate + " s/d " + endDate : "SEMUA"),
      filter_shift: filterShift || "SEMUA"
    },
    target: {
      penumpang_harian: CONFIG.TARGET.PENUMPANG_HARIAN,
      pendapatan_harian: CONFIG.TARGET.PENDAPATAN_HARIAN,
      kapasitas_bus: CONFIG.TARGET.KAPASITAS_BUS
    },
    master_rit: masterRitList,
    master_halte: buildMasterHalteList_(rawMasterHalte),
    kpi: {
      total_perjalanan: perPerjalanan.length,
      total_penumpang_kasir: totalPnpKasir,
      total_penumpang_pramujasa: totalPnpPramujasa,
      total_pendapatan: totalPendapatan,
      rata_rata_waktu_tempuh_pos: avgWaktuPos,
      kecepatan_rata_rata_kmj: avgKecepatan,
      rata_rata_headway_pos: avgHeadway,
      total_kendala: kendalaItems.length,
      total_lost_found: lostFoundItems.length,
      lost_found_di_kantor: lostFoundDiKantor
    },
    penumpang_dan_pendapatan: {
      metode_pembayaran: metodeTotal,
      kategori_penumpang: katTotal,
      top_halte: topHalte
    },
    rekonsiliasi: {
      per_perjalanan: perPerjalanan
    },
    data_ppa: dataPpa,
    ketepatan_waktu: {
      ppa_records: dataPpa
    },
    kendala_armada: {
      items: kendalaItems
    },
    lost_found: {
      items: lostFoundItems
    },
    analytics: filteredRows,
    rekap_shift: groupMapToArray_(rekapShift, "shift"),
    rekap_koridor: groupMapToArray_(rekapKoridor, "koridor"),
    rekap_armada: groupMapToArray_(rekapArmada, "armada"),
    status_kelengkapan: statusKelengkapanSummary
  };
}

function getDetailHalteData_(tanggal, idPerjalananFilter, shiftFilter) {
  var ssMaster = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.MASTER_DB);
  var rawMasterHalte = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_HALTE, false);
  var masterHalteIndex = buildMasterHalteIndex_(rawMasterHalte);

  var ssPramujasa = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_PRAMUJASA);
  var rows = readDetailHalteSheetForDate_(ssPramujasa, tanggal, masterHalteIndex);

  var byHalte = {};
  var byTrip = {};
  var filteredItems = [];

  for (var i = 0; i < rows.length; i++) {
    var item = rows[i];
    if (idPerjalananFilter && item.id_perjalanan !== idPerjalananFilter) continue;
    if (shiftFilter && item.shift && normalizeShift_(item.shift) !== shiftFilter) continue;

    filteredItems.push(item);

    var hName = item.detail.nama_halte || item.detail.halte || "Halte";
    if (!byHalte[hName]) {
      byHalte[hName] = {
        halte: hName,
        nama_halte: hName,
        umum: 0, pelajar: 0, buruh: 0, lansia: 0, veteran: 0, disabilitas: 0,
        total_naik: 0, total_turun: 0
      };
    }
    var hs = byHalte[hName];
    hs.umum += item.detail.umum;
    hs.pelajar += item.detail.pelajar;
    hs.buruh += item.detail.buruh;
    hs.lansia += item.detail.lansia;
    hs.veteran += item.detail.veteran;
    hs.disabilitas += item.detail.disabilitas;
    var rowNaik = item.detail.umum + item.detail.pelajar + item.detail.buruh + item.detail.lansia + item.detail.veteran + item.detail.disabilitas;
    hs.total_naik += rowNaik;
    hs.total_turun += item.detail.turun;

    if (item.id_perjalanan) {
      if (!byTrip[item.id_perjalanan]) byTrip[item.id_perjalanan] = [];
      byTrip[item.id_perjalanan].push(item.detail);
    }
  }

  var rekapHalte = [];
  for (var k in byHalte) {
    if (byHalte.hasOwnProperty(k)) {
      var entry = byHalte[k];
      entry.load_factor_pct = Math.round((entry.total_naik / CONFIG.TARGET.KAPASITAS_BUS) * 1000) / 10;
      rekapHalte.push(entry);
    }
  }
  rekapHalte.sort(function (a, b) { return b.total_naik - a.total_naik; });

  return {
    tanggal: tanggal,
    sheet_name: "DETAIL_" + tanggal.replace(/-/g, ""),
    total_baris: filteredItems.length,
    rekap_halte: rekapHalte,
    per_perjalanan: byTrip,
    items: filteredItems
  };
}

function readDetailHalteSheetForDate_(ssPramujasa, tanggal, masterHalteIndex) {
  var compact = tanggal.replace(/-/g, "");
  var sheetCandidates = ["DETAIL_" + compact, "DETAIL_" + tanggal];
  var rows = readSheetObjects_(ssPramujasa, sheetCandidates, false);
  var out = [];

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idPerjalanan = trimStr_(getField_(r, ["ID_PERJALANAN"])).toUpperCase();
    var rawNamaHalte = getField_(r, ["NAMA_HALTE", "HALTE_NAMA", "NM_HALTE", "NAMA_LOKASI"]);
    var rawIdHalte = getField_(r, ["ID_HALTE", "KODE_HALTE", "HALTE", "ID_LOKASI", "LOKASI"]);
    var halteName = resolveHalteName_(rawNamaHalte, rawIdHalte, masterHalteIndex);

    var umum = toNum_(getField_(r, ["UMUM", "PNP_UMUM", "NAIK_UMUM", "UMUM_NAIK"]));
    if (umum === 0) {
      umum =
        toNum_(getField_(r, ["TUNAI_UMUM"])) +
        toNum_(getField_(r, ["NONTUNAI_UMUM", "NON_TUNAI_UMUM"])) +
        toNum_(getField_(r, ["MANUAL_UMUM"])) +
        toNum_(getField_(r, ["PPT_UMUM"]));
    }
    var pelajar = toNum_(getField_(r, ["PELAJAR", "PNP_PELAJAR", "NAIK_PELAJAR", "PELAJAR_NAIK"]));
    if (pelajar === 0) {
      pelajar =
        toNum_(getField_(r, ["TUNAI_PELAJAR"])) +
        toNum_(getField_(r, ["NONTUNAI_PELAJAR", "NON_TUNAI_PELAJAR"])) +
        toNum_(getField_(r, ["MANUAL_PELAJAR"])) +
        toNum_(getField_(r, ["PPT_PELAJAR"]));
    }
    var buruh = toNum_(getField_(r, ["BURUH", "PNP_BURUH", "NAIK_BURUH", "BURUH_NAIK"]));
    if (buruh === 0) {
      buruh =
        toNum_(getField_(r, ["TUNAI_BURUH"])) +
        toNum_(getField_(r, ["NONTUNAI_BURUH", "NON_TUNAI_BURUH"])) +
        toNum_(getField_(r, ["MANUAL_BURUH"])) +
        toNum_(getField_(r, ["PPT_BURUH"]));
    }
    var lansia = toNum_(getField_(r, ["LANSIA", "PNP_LANSIA", "NAIK_LANSIA", "LANSIA_NAIK"]));
    if (lansia === 0) {
      lansia =
        toNum_(getField_(r, ["TUNAI_LANSIA"])) +
        toNum_(getField_(r, ["NONTUNAI_LANSIA", "NONTUNAI__LANSIA", "NON_TUNAI_LANSIA"])) +
        toNum_(getField_(r, ["MANUAL_LANSIA"])) +
        toNum_(getField_(r, ["PPT_LANSIA"]));
    }
    var veteran = toNum_(getField_(r, ["VETERAN", "PNP_VETERAN", "NAIK_VETERAN", "VETERAN_NAIK"]));
    if (veteran === 0) {
      veteran =
        toNum_(getField_(r, ["TUNAI_VETERAN"])) +
        toNum_(getField_(r, ["NONTUNAI_VETERAN", "NONTUNAI__VETERAN", "NON_TUNAI_VETERAN"])) +
        toNum_(getField_(r, ["MANUAL_VETERAN"])) +
        toNum_(getField_(r, ["PPT_VETERAN"]));
    }
    var disabilitas = toNum_(getField_(r, ["DISABILITAS", "PNP_DISABILITAS", "NAIK_DISABILITAS", "DISABILITAS_NAIK"]));
    if (disabilitas === 0) {
      disabilitas =
        toNum_(getField_(r, ["TUNAI_DISABILITAS"])) +
        toNum_(getField_(r, ["NONTUNAI_DISABILITAS", "NONTUNAI__DISABILITAS", "NON_TUNAI_DISABILITAS"])) +
        toNum_(getField_(r, ["MANUAL_DISABILITAS"])) +
        toNum_(getField_(r, ["PPT_DISABILITAS"]));
    }
    var turun = toNum_(getField_(r, ["TURUN", "TOTAL_TURUN", "TURUN_PNP", "PNP_TURUN", "JUMLAH_TURUN", "PENUMPANG_TURUN", "JML_TURUN"]));

    // Jika tabel DETAIL memakai kolom TOTAL_NAIK tunggal atau TOTAL_PPT tanpa rincian kategori per halte
    var sumKat = umum + pelajar + buruh + lansia + veteran + disabilitas;
    if (sumKat === 0) {
      var fallbackNaik = toNum_(getField_(r, [
        "NAIK", "NAIK_PNP", "PNP_NAIK", "PENUMPANG_NAIK",
        "TOTAL_NAIK", "JUMLAH_NAIK", "JML_NAIK", "TOTAL_PNP_NAIK",
        "TOTAL_PENUMPANG", "PENUMPANG", "TOTAL_PNP", "JUMLAH_PENUMPANG", "JUMLAH", "TOTAL_PPT"
      ]));
      if (fallbackNaik > 0) umum = fallbackNaik;
    }

    out.push({
      id_perjalanan: idPerjalanan,
      shift: trimStr_(getField_(r, ["SHIFT"])),
      detail: {
        halte: halteName,
        nama_halte: halteName,
        umum: umum,
        pelajar: pelajar,
        buruh: buruh,
        lansia: lansia,
        veteran: veteran,
        disabilitas: disabilitas,
        turun: turun
      }
    });
  }

  return out;
}

/**
 * ============================================================================
 * 7. PARSING ID_PERJALANAN & HELPER UTILITY (100% ES5)
 * ============================================================================
 */
function parseIdPerjalanan_(rawId, fallbackDate) {
  var idStr = trimStr_(rawId).toUpperCase();
  if (!idStr) {
    return {
      id_perjalanan: "",
      tanggal: normalizeDateStr_(fallbackDate || ""),
      koridor: "KOR01",
      armada: "-",
      armada_diganti: "",
      is_cadangan: false,
      rit: "-",
      rit_num: 1,
      shift: "SHIFT 1"
    };
  }

  // Pisahkan bagian -GANTI- jika armada cadangan (misal KOR01-LBC01R0120261130-GANTI-LB05)
  var partsGanti = idStr.split("-GANTI-");
  var mainPart = partsGanti[0];
  var armadaDiganti = partsGanti.length > 1 ? trimStr_(partsGanti[1]) : "";

  var koridor = "KOR01";
  var armada = "-";
  var rit = "-";
  var ritNum = 1;
  var tanggal = normalizeDateStr_(fallbackDate || "");

  var mFull = mainPart.match(/^(KOR\d+)-([A-Z0-9]+?)(R\d+)(\d{8})$/);
  if (mFull) {
    koridor = mFull[1];
    armada = mFull[2];
    rit = mFull[3];
    ritNum = parseInt(rit.replace(/\D/g, ""), 10) || 1;
    tanggal = mFull[4].slice(0, 4) + "-" + mFull[4].slice(4, 6) + "-" + mFull[4].slice(6, 8);
  } else {
    var mKor = mainPart.match(/^(KOR\d+)/);
    if (mKor) koridor = mKor[1];
    var mRit = mainPart.match(/(R\d+)/);
    if (mRit) {
      rit = mRit[1];
      ritNum = parseInt(rit.replace(/\D/g, ""), 10) || 1;
    }
    var mDate = mainPart.match(/(\d{4})(\d{2})(\d{2})/);
    if (mDate) tanggal = mDate[1] + "-" + mDate[2] + "-" + mDate[3];
    var mArm = mainPart.match(/^KOR\d+-([A-Z0-9]+?)R\d+/);
    if (mArm) armada = mArm[1];
  }

  var shift = ritNum >= 5 ? "SHIFT 2" : "SHIFT 1";
  var isCadangan = Boolean(armadaDiganti || armada.indexOf("LBC") === 0);

  return {
    id_perjalanan: idStr,
    tanggal: tanggal,
    koridor: koridor,
    armada: armada,
    armada_diganti: armadaDiganti,
    is_cadangan: isCadangan,
    rit: rit,
    rit_num: ritNum,
    shift: shift
  };
}

function openReadOnlySpreadsheet_(id) {
  return SpreadsheetApp.openById(id);
}

function readSheetObjects_(ss, candidateNames, fallbackToFirstSheet) {
  if (!ss) return [];
  var sheet = null;
  for (var i = 0; i < candidateNames.length; i++) {
    sheet = ss.getSheetByName(candidateNames[i]);
    if (sheet) break;
  }
  if (!sheet) {
    var allSheetsMatch = ss.getSheets();
    for (var ci = 0; ci < candidateNames.length && !sheet; ci++) {
      var targetUpper = trimStr_(candidateNames[ci]).toUpperCase();
      for (var si = 0; si < allSheetsMatch.length; si++) {
        if (trimStr_(allSheetsMatch[si].getName()).toUpperCase() === targetUpper) {
          sheet = allSheetsMatch[si];
          break;
        }
      }
    }
  }
  if (!sheet && fallbackToFirstSheet) {
    var allSheets = ss.getSheets();
    if (allSheets.length > 0) sheet = allSheets[0];
  }
  if (!sheet || sheet.getLastRow() < 2 || sheet.getLastColumn() < 1) {
    return [];
  }

  var range = sheet.getDataRange();
  var values = range.getValues();
  var displayValues = range.getDisplayValues();
  var rawHeaders = values[0];
  var headers = [];
  var collapsedHeaders = [];

  for (var c = 0; c < rawHeaders.length; c++) {
    var h = normalizeHeader_(rawHeaders[c]);
    headers.push(h);
    collapsedHeaders.push(h.replace(/_+/g, "_"));
  }

  var result = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var dispRow = displayValues[r] || [];
    var hasAnyValue = false;
    var obj = {};
    for (var col = 0; col < headers.length; col++) {
      var hKey = headers[col];
      if (!hKey) continue;
      var cellVal = formatCellValue_(row[col], dispRow[col]);
      if (cellVal !== "" && cellVal !== null && cellVal !== undefined) {
        hasAnyValue = true;
      }
      obj[hKey] = cellVal;
      var cKey = collapsedHeaders[col];
      if (cKey && obj[cKey] === undefined) {
        obj[cKey] = cellVal;
      }
    }
    if (hasAnyValue) result.push(obj);
  }
  return result;
}

function formatCellValue_(val, displayVal) {
  if (val instanceof Date || Object.prototype.toString.call(val) === "[object Date]") {
    if (val.getFullYear() <= 1900) {
      var dispStr = trimStr_(displayVal);
      if (dispStr) return dispStr;
      return Utilities.formatDate(val, CONFIG.TIMEZONE, "HH:mm");
    }
    return Utilities.formatDate(val, CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm:ss");
  }
  return val;
}

function normalizeHeader_(val) {
  return trimStr_(val).toUpperCase().replace(/\s+/g, "_");
}

function getField_(obj, aliases) {
  if (!obj) return "";
  for (var i = 0; i < aliases.length; i++) {
    var k = aliases[i];
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") {
      return obj[k];
    }
  }
  return "";
}

function buildMasterRitIndex_(rows) {
  var idx = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var tgl = normalizeDateStr_(getField_(r, ["TANGGAL"]));
    var arm = trimStr_(getField_(r, ["ARMADA", "NO_LAMBUNG", "LAMBUNG"])).toUpperCase();
    var rit = trimStr_(getField_(r, ["RIT"])).toUpperCase();
    if (!arm || !rit) continue;
    if (tgl) idx[tgl + "|" + arm + "|" + rit] = r;
    if (!idx[arm + "|" + rit]) idx[arm + "|" + rit] = r;
  }
  return idx;
}

function buildMasterJadwalIndex_(rows) {
  var idx = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var arm = trimStr_(getField_(r, ["ARMADA", "NO_LAMBUNG", "LAMBUNG"])).toUpperCase();
    var rit = trimStr_(getField_(r, ["RIT"])).toUpperCase();
    if (!arm || !rit) continue;
    idx[arm + "|" + rit] = r;
  }
  return idx;
}

function buildMasterPosIndex_(rows) {
  var idx = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idPos = trimStr_(getField_(r, ["ID_POS", "KODE_POS", "POS"])).toUpperCase();
    var namaPos = trimStr_(getField_(r, ["NAMA_POS", "POS", "LOKASI_POS"]));
    if (idPos && namaPos) idx[idPos] = namaPos;
  }
  return idx;
}

function buildMasterPramudiIndex_(rows) {
  var idx = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idPr = trimStr_(getField_(r, ["ID_PRAMUDI", "KODE_PRAMUDI", "NIP"])).toUpperCase();
    var namaPr = trimStr_(getField_(r, ["NAMA_PRAMUDI", "NAMA", "PRAMUDI"]));
    if (idPr && namaPr) idx[idPr] = namaPr;
  }
  return idx;
}

function buildMasterJarakIndex_(rows) {
  var idx = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var kor = trimStr_(getField_(r, ["ID_KORIDOR", "KORIDOR"])).toUpperCase() || "KOR01";
    var arm = trimStr_(getField_(r, ["ID_ARMADA", "ARMADA", "NO_LAMBUNG", "LAMBUNG"])).toUpperCase();
    var rit = trimStr_(getField_(r, ["ID_RIT", "RIT"])).toUpperCase();
    if (!arm || !rit) continue;
    idx[kor + "|" + arm + "|" + rit] = r;
    if (!idx[arm + "|" + rit]) idx[arm + "|" + rit] = r;
  }
  return idx;
}

function expandTerminalCode_(val) {
  var s = trimStr_(val).toUpperCase();
  if (s === "BK") return "BUKATEJA";
  if (s === "BP") return "BULUPITU";
  return s;
}

function buildMasterHalteIndex_(rows) {
  var idx = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idHl = trimStr_(getField_(r, ["ID_HALTE", "KODE_HALTE", "ID_LOKASI", "KODE_LOKASI", "ID", "KODE"])).toUpperCase();
    var namaHl = trimStr_(getField_(r, ["NAMA_HALTE", "HALTE_NAMA", "NM_HALTE", "HALTE", "NAMA_LOKASI", "NAMA"]));
    if (idHl && namaHl) idx[idHl] = namaHl;
  }
  return idx;
}

function buildMasterHalteList_(rows) {
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idHl = trimStr_(getField_(r, ["ID_HALTE", "KODE_HALTE", "ID_LOKASI", "KODE_LOKASI", "ID", "KODE"])).toUpperCase();
    var namaHl = trimStr_(getField_(r, ["NAMA_HALTE", "HALTE_NAMA", "NM_HALTE", "HALTE", "NAMA_LOKASI", "NAMA"]));
    if (idHl && namaHl) {
      list.push({
        id_halte: idHl,
        nama_halte: namaHl,
        arah: trimStr_(getField_(r, ["ARAH"])).toUpperCase(),
        status: trimStr_(getField_(r, ["STATUS"])).toUpperCase()
      });
    }
  }
  return list;
}

function resolveHalteName_(rawName, rawId, masterHalteIndex) {
  var nameTrim = trimStr_(rawName);
  var idTrim = trimStr_(rawId);
  if (nameTrim && masterHalteIndex) {
    var mappedFromName = masterHalteIndex[nameTrim.toUpperCase()];
    if (mappedFromName) return mappedFromName;
  }
  if (nameTrim) return nameTrim;
  if (idTrim && masterHalteIndex) {
    var mappedFromId = masterHalteIndex[idTrim.toUpperCase()];
    if (mappedFromId) return mappedFromId;
  }
  return idTrim || "Halte";
}

function accumulateGroup_(map, key, pnp, rev) {
  if (!map[key]) {
    map[key] = { trips: 0, penumpang: 0, pendapatan: 0 };
  }
  map[key].trips += 1;
  map[key].penumpang += pnp;
  map[key].pendapatan += rev;
}

function groupMapToArray_(map, labelField) {
  var arr = [];
  for (var key in map) {
    if (map.hasOwnProperty(key)) {
      var item = {};
      item[labelField] = key;
      item.trips = map[key].trips;
      item.penumpang = map[key].penumpang;
      item.pendapatan = map[key].pendapatan;
      arr.push(item);
    }
  }
  arr.sort(function (a, b) { return b.penumpang - a.penumpang; });
  return arr;
}

function trimStr_(val) {
  if (val === undefined || val === null) return "";
  return String(val).replace(/^\s+|\s+$/g, "");
}

function toNum_(val) {
  if (val === undefined || val === null || val === "") return 0;
  var n = Number(val);
  return isNaN(n) ? 0 : n;
}

function toNullableNum_(val) {
  if (val === undefined || val === null || val === "") return null;
  var n = Number(val);
  return isNaN(n) ? null : n;
}

function parseDurationMinutes_(val) {
  if (val === undefined || val === null || val === "") return null;
  if (typeof val === "number") return isNaN(val) ? null : val;
  var s = trimStr_(val);
  if (!s || s === "-" || s.toUpperCase() === "NULL") return null;

  var mJamMenit = s.match(/^(\d+(?:[.,]\d+)?)\s*jam(?:\s*(\d+(?:[.,]\d+)?)\s*(?:menit|mnt|min|m)?)?$/i);
  if (mJamMenit) {
    var jVal = parseFloat(mJamMenit[1].replace(",", "."));
    var mVal = mJamMenit[2] ? parseFloat(mJamMenit[2].replace(",", ".")) : 0;
    if (!isNaN(jVal) && !isNaN(mVal)) {
      return Math.round((jVal * 60 + mVal) * 10) / 10;
    }
  }

  var mDur = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (mDur) {
    var hh = parseInt(mDur[1], 10);
    var mm = parseInt(mDur[2], 10);
    var ss = mDur[3] ? parseInt(mDur[3], 10) : 0;
    if (!isNaN(hh) && !isNaN(mm) && !isNaN(ss) && mm < 60 && ss < 60) {
      return Math.round((hh * 60 + mm + ss / 60) * 10) / 10;
    }
  }

  var sNorm = s.replace(/,/g, ".");
  var mNum = sNorm.match(/^([+-]?\d+(?:\.\d+)?)(?:\s*(?:menit|mnt|min|m))?$/i);
  if (mNum) {
    var n = parseFloat(mNum[1]);
    return isNaN(n) ? null : n;
  }

  return null;
}

function isRealName_(val) {
  var s = trimStr_(val).toUpperCase();
  return Boolean(s && s !== "-" && s !== "BELUM_TERDATA" && s !== "NULL");
}

function normalizeShift_(val) {
  var s = trimStr_(val).toUpperCase().replace(/_/g, " ");
  if (s === "1" || s === "SHIFT1") return "SHIFT 1";
  if (s === "2" || s === "SHIFT2") return "SHIFT 2";
  return s;
}

function normalizeDateStr_(val) {
  var s = trimStr_(val);
  if (!s) return "";
  var iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[1] + "-" + iso[2] + "-" + iso[3];
  var compact = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) return compact[1] + "-" + compact[2] + "-" + compact[3];
  var slash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slash) {
    var dd = ("0" + slash[1]).slice(-2);
    var mm = ("0" + slash[2]).slice(-2);
    return slash[3] + "-" + mm + "-" + dd;
  }
  return "";
}

function normalizeTimeStr_(val) {
  var s = trimStr_(val);
  if (!s) return "";
  var m = s.match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return s;
  return ("0" + m[1]).slice(-2) + ":" + m[2];
}

function extractValidTimeStr_(val) {
  var s = trimStr_(val);
  if (!s) return "";
  var m = s.match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return "";
  var hh = parseInt(m[1], 10);
  var mm = parseInt(m[2], 10);
  if (isNaN(hh) || isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return "";
  }
  return ("0" + hh).slice(-2) + ":" + m[2];
}

function timeToMinutes_(hhmm) {
  var s = extractValidTimeStr_(hhmm);
  var m = s.match(/^(\d{2}):(\d{2})$/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function appendUniqueText_(existing, addition) {
  if (!addition) return existing;
  if (!existing) return addition;
  if (existing.indexOf(addition) !== -1) return existing;
  return existing + " | " + addition;
}
