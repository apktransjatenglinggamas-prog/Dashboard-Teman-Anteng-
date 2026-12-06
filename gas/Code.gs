/**
 * ============================================================================
 * DASHBOARD TEMAN ANTENG - GOOGLE APPS SCRIPT (ES5)
 * BRT TransJateng KOR01 Purwokerto - Purbalingga
 * ============================================================================
 * Cara Deploy / Update:
 * 1. Paste seluruh isi file ini ke Code.gs di project Apps Script Dashboard
 * 2. Jalankan fungsi setupTriggers() 1x agar syncGabungan berjalan otomatis tiap 5 menit
 * 3. Deploy > Manage deployments > Edit (ikon pensil) > Version: New version > Deploy
 * ============================================================================
 */

var CONFIG = {
  SPREADSHEET_IDS: {
    MASTER_DB: "1YV4mBF9uswh2YC5ZLM5aMR_xHS1CzFhFaryTZ-xP8zA",
    DB_TIMER: "10OF6KcJimz2_4YuaK5_HfeUNVi7FbhQ_3yaQapUWv6k",
    DB_PPA: "1ltq9AaMp07cJxP9a5narcMZ0-pjor28sL2EWIiPJd5U",
    DB_PRAMUJASA: "1nDL-bJAXMTIwDfk1Uzed79J1Y0QlU14QBRUKGOGCdcg",
    DB_KASIR: "1csU-WshTDGXqjXjcQru-U2j5dwR9JtNbBKHLEqnBuzU",
    DB_OPERASIONAL: "1HjjitWcluc4A4_c_GJIk5UixdfVskB6cGK640RWSgPE"
  },
  FOLDER_IDS: {
    TIMER: "1wuNbQQTeAFdWP5qxva7-8pJ8bRdnY_Ft",
    PRAMUJASA: "1CJaFx8jYijN9S3hGkuVFqRJibW09Q_RP",
    PPT: "1JB6YRYp_kiy3z5Sqwhp7IVPLvJf97bdC",
    PPA: "12Lf1tvm4KwZXRc3JjPFWAFK3FMjY820-",
    KASIR: "1Ko3ak2y0Z37QjODRT-0jFGP9KbhQcZX8",
    LOST_FOUND: "1oMeBzywFwU0K-C-fAPlW4TNr2M6k2_oz",
    DB_OPERASIONAL: "1BFjIHX4Y3V9F-BqjpDrRZIFHNSJ21b-K",
    DB_ABSENSI: "1KbBfIfthyR4BzIK00ncigm_yAtg5LNxq"
  },
  PRAMUJASA_ROOT_FOLDER_ID: "1CJaFx8jYijN9S3hGkuVFqRJibW09Q_RP",
  SHEETS: {
    ANALYTICS: "DATA_ANALYTICS",
    SYNC_LOG: "SYNC_LOG",
    MASTER_ARMADA: ["MASTER_ARMADA"],
    MASTER_RIT: ["MASTER_RIT"],
    MASTER_JADWAL: ["MASTER_JADWAL"],
    MASTER_POS: ["MASTER_POS"],
    MASTER_HALTE: ["MASTER_HALTE"],
    MASTER_PRAMUDI: ["MASTER_PRAMUDI"],
    MASTER_PRAMUJASA: ["MASTER_PRAMUJASA"],
    MASTER_PETUGAS_TIMER: ["MASTER_PETUGAS_TIMER"],
    MASTER_PETUGAS_PPA: ["MASTER_PETUGAS_PPA"],
    MASTER_KASIR: ["MASTER_KASIR"],
    MASTER_PETUGAS_PPT: ["MASTER_PETUGAS_PPT", "MASTER_PPT"],
    MASTER_ADMIN_KANTOR: ["MASTER_ADMIN_KANTOR"],
    MASTER_KOORLAY: ["MASTER_KOORLAY"],
    MASTER_LOKASI_OPERASIONAL: ["MASTER_LOKASI_OPERASIONAL"],
    USER_LOGIN: ["USER_LOGIN"],
    DATA_MANIFEST: ["DATA_MANIFEST"],
    DATA_OPERASIONAL: ["DATA_OPERASIONAL"],
    TIMER: ["DATA_TIMER", "DB_TIMER", "TIMER"],
    PPA: ["DATA_PPA", "DB_PPA", "PPA"],
    PRAMUJASA: ["DATA_PRAMUJASA", "DB_PRAMUJASA", "PRAMUJASA"],
    KASIR: ["DATA_KASIR", "DB_KASIR", "KASIR"],
    PPT: ["DATA_PPT", "DB_PPT", "PPT"],
    DETAIL_PPT: ["DETAIL_PPT"],
    LOST_FOUND: ["DB_LOSTFOUND", "DATA_LOST_FOUND", "DB_LOST_FOUND", "LOST_FOUND", "LOSTFOUND"],
    ABSENSI: ["DAFTAR_HADIR", "DB_ABSENSI", "ABSENSI"],
    DATA_TUKER_ROLE: ["DATA_TUKER_ROLE", "TUKER_ROLE", "TUKAR_ROLE"]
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
  "LAST_SYNC_AT",
  "TIMER",
  "PPA",
  "PPT",
  "PNP_PPT",
  "PENDAPATAN_PPT",
  "HAS_PPT",
  "POLA_OPERASIONAL",
  "STATUS_PERJALANAN",
  "ID_MANIFEST"
];

var MANIFEST_HEADERS = [
  "ID_MANIFEST",
  "TANGGAL_OPERASIONAL",
  "ID_KORIDOR",
  "ID_ARMADA",
  "POLA_OPERASIONAL",
  "ID_PRAMUDI",
  "ID_TIMER_SHIFT1",
  "ID_TIMER_SHIFT2",
  "ID_PRAMUJASA_SHIFT1",
  "ID_PRAMUJASA_SHIFT2",
  "ID_KASIR_SHIFT1",
  "ID_KASIR_SHIFT2",
  "ID_PPA_SHIFT1",
  "ID_PPA_SHIFT2",
  "ID_PPT_BULUPITU",
  "ID_PPT_BUKATEJA",
  "STATUS_GENERATE",
  "STATUS_OPERASIONAL",
  "CREATED_AT",
  "UPDATE_AT",
  "CREATED_BY",
  "UPDATE_BY",
  "KETERANGAN"
];

var OPERASIONAL_HEADERS = [
  "ID_PERJALANAN",
  "ID_MANIFEST",
  "TANGGAL_OPERASIONAL",
  "ID_KORIDOR",
  "ID_JADWAL",
  "ID_ARMADA",
  "ID_RIT",
  "ID_RIT_HARIAN",
  "POLA_OPERASIONAL",
  "JAM_BERANGKAT",
  "ID_PRAMUDI",
  "ID_PRAMUJASA",
  "ID_TIMER",
  "ID_KASIR",
  "ID_PPA",
  "ID_PPT_BULUPITU",
  "ID_PPT_BUKATEJA",
  "STATUS_PERJALANAN",
  "KETERANGAN",
  "CREATED_AT",
  "CREATED_BY",
  "UPDATED_AT",
  "UPDATED_BY",
  "STATUS_AI"
];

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

function scheduledSyncGabungan() {
  return syncGabungan("");
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = trimStr_(params.action || "getDashboardData");

    if (action === "ping") {
      return jsonResponse_({ status: "success", message: "DASHBOARD_TEMAN_ANTENG API Ready" });
    }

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

    if (action === "manifest.get") {
      return jsonResponse_({
        status: "success",
        data: getManifestBundle_(params)
      });
    }

    if (action === "operasional.get") {
      return jsonResponse_({
        status: "success",
        data: getOperasionalForApps_(params)
      });
    }

    if (action === "tukerRole.get") {
      return jsonResponse_({
        status: "success",
        data: getTukerRoleData_()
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

function doPost(e) {
  try {
    var rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var payload = JSON.parse(rawBody);
    var action = trimStr_(payload.action || (e && e.parameter ? e.parameter.action : "") || "");

    if (action === "ping") {
      return jsonResponse_({ status: "success", message: "DASHBOARD_TEMAN_ANTENG API (GET & POST) Ready" });
    }

    if (action === "manifest.save") {
      return jsonResponse_(handleManifestSave_(payload));
    }

    if (action === "manifest.updateRitStatus") {
      return jsonResponse_(handleUpdateRitStatus_(payload));
    }

    if (action === "tukerRole.save") {
      return jsonResponse_(handleTukerRoleSave_(payload));
    }

    if (action === "auth.login") {
      return jsonResponse_(handleAuthLogin_(payload));
    }

    return jsonResponse_({
      status: "error",
      message: "Action POST tidak dikenal: " + action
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

function isAllowedDashboardRole_(roleStr) {
  var norm = trimStr_(roleStr).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return norm === "KOORLAY" || norm === "KORLAY" || norm === "ADMINKANTOR" || norm === "ADMIN";
}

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
        var role = trimStr_(getField_(u, ["ROLE", "PERAN", "HAK_AKSES", "LEVEL"])) || "";
        if (!isAllowedDashboardRole_(role)) {
          return {
            status: "error",
            message: "Akses ditolak. Hanya akun KOORLAY atau ADMIN_KANTOR yang berhak mengakses Dashboard Teman Anteng."
          };
        }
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

function syncGabungan(tanggalOpsional) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var filterDate = normalizeDateStr_(tanggalOpsional || "");
    var nowIso = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm:ss");

    var ssMaster = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.MASTER_DB);
    var ssOperasional = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_OPERASIONAL);

    var masterRit = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_RIT, false);
    var masterJadwal = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_JADWAL, false);
    var masterPos = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_POS, false);
    var masterPramudi = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PRAMUDI, false);
    var masterPramujasa = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PRAMUJASA, false);
    var masterTimer = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PETUGAS_TIMER, false);
    var masterPpa = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PETUGAS_PPA, false);
    var masterKasir = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_KASIR, false);
    var pptMasterData = collectPptMasterData_(ssMaster);
    var masterHalte = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_HALTE, false);

    var masterRitIndex = buildMasterRitIndex_(masterRit);
    var masterJadwalIndex = buildMasterJadwalIndex_(masterJadwal);
    var masterPosIndex = buildMasterPosIndex_(masterPos);
    var masterPramudiIndex = buildMasterPramudiIndex_(masterPramudi);
    var masterPramujasaIndex = buildSimpleIdNameIndex_(masterPramujasa, ["ID_PRAMUJASA"], ["NAMA_PRAMUJASA"]);
    var masterTimerIndex = buildSimpleIdNameIndex_(masterTimer, ["ID_TIMER"], ["NAMA_TIMER"]);
    var masterPpaIndex = buildSimpleIdNameIndex_(masterPpa, ["ID_PPA"], ["NAMA_PPA"]);
    var masterKasirIndex = buildSimpleIdNameIndex_(masterKasir, ["ID_KASIR"], ["NAMA_KASIR"]);
    var masterPptIndex = pptMasterData.idx;
    var masterHalteIndex = buildMasterHalteIndex_(masterHalte);

    var operasionalRows = readSheetObjectsFromFolder_(CONFIG.FOLDER_IDS.DB_OPERASIONAL, CONFIG.SPREADSHEET_IDS.DB_OPERASIONAL, CONFIG.SHEETS.DATA_OPERASIONAL, false, filterDate);
    var timerRows = readSheetObjectsFromFolder_(CONFIG.FOLDER_IDS.TIMER, CONFIG.SPREADSHEET_IDS.DB_TIMER, CONFIG.SHEETS.TIMER, true, filterDate);
    var ppaRows = readSheetObjectsFromFolder_(CONFIG.FOLDER_IDS.PPA, CONFIG.SPREADSHEET_IDS.DB_PPA, CONFIG.SHEETS.PPA, true, filterDate);
    var pramujasaRows = readSheetObjectsFromFolder_(CONFIG.FOLDER_IDS.PRAMUJASA, CONFIG.SPREADSHEET_IDS.DB_PRAMUJASA, CONFIG.SHEETS.PRAMUJASA, true, filterDate);
    var kasirRows = readSheetObjectsFromFolder_(CONFIG.FOLDER_IDS.KASIR, CONFIG.SPREADSHEET_IDS.DB_KASIR, CONFIG.SHEETS.KASIR, true, filterDate);
    var pptRows = readSheetObjectsFromFolder_(CONFIG.FOLDER_IDS.PPT, null, CONFIG.SHEETS.PPT, false, filterDate);
    var detailPptRows = readSheetObjectsFromFolder_(CONFIG.FOLDER_IDS.PPT, null, CONFIG.SHEETS.DETAIL_PPT, false, filterDate);

    var tripMap = {};
    var tripKeys = [];
    var seenDates = {};

    function ensureTrip(rawId, fallbackDate) {
      var parsed = parseIdPerjalanan_(rawId, fallbackDate);
      if (!parsed.id_perjalanan) return null;
      if (filterDate && parsed.tanggal && parsed.tanggal !== filterDate) {
        return null;
      }
      if (parsed.tanggal) seenDates[parsed.tanggal] = true;

      var key = parsed.id_perjalanan;
      if (!tripMap[key]) {
        tripKeys.push(key);
        tripMap[key] = createEmptyAnalyticsRow_(parsed);
      }
      return tripMap[key];
    }

    var opByIdSync = {};
    var opByDateArmRitSync = {};
    var opByArmRitSync = {};

    for (var op = 0; op < operasionalRows.length; op++) {
      var opRow = operasionalRows[op];
      var opId = trimStr_(getField_(opRow, ["ID_PERJALANAN"])).toUpperCase();
      if (!opId || opId === "ID_PERJALANAN") continue;
      var opDate = normalizeDateStr_(getField_(opRow, ["TANGGAL_OPERASIONAL", "TANGGAL"]));
      var parsedOp = parseIdPerjalanan_(opId, opDate);
      var opArm = trimStr_(getField_(opRow, ["ID_ARMADA", "NO_LAMBUNG", "ARMADA"])).toUpperCase() || parsedOp.armada;
      var opRit = trimStr_(getField_(opRow, ["ID_RIT", "RIT"])).toUpperCase() || parsedOp.rit;
      var opTglEff = opDate || parsedOp.tanggal;

      var rawPr = trimStr_(getField_(opRow, ["ID_PRAMUDI", "PRAMUDI"]));
      var rawPj = trimStr_(getField_(opRow, ["ID_PRAMUJASA", "PRAMUJASA"]));
      var rawTm = trimStr_(getField_(opRow, ["ID_TIMER", "TIMER"]));
      var rawKs = trimStr_(getField_(opRow, ["ID_KASIR", "KASIR"]));
      var rawPp = trimStr_(getField_(opRow, ["ID_PPA", "PPA"]));
      var rawPptBp = trimStr_(getField_(opRow, ["ID_PPT_BULUPITU"]));
      var rawPptBk = trimStr_(getField_(opRow, ["ID_PPT_BUKATEJA"]));
      var rawPpt = trimStr_(getField_(opRow, ["ID_PPT", "PPT"])) || ((rawPptBp || rawPptBk) ? ("BP=" + rawPptBp + "|BK=" + rawPptBk) : "");

      var resolvedOpObj = {
        pramudi: isRealName_(rawPr) ? (masterPramudiIndex[rawPr.toUpperCase()] || rawPr) : "",
        pramujasa: isRealName_(rawPj) ? (masterPramujasaIndex[rawPj.toUpperCase()] || rawPj) : "",
        timer: isRealName_(rawTm) ? (masterTimerIndex[rawTm.toUpperCase()] || rawTm) : "",
        kasir: isRealName_(rawKs) ? (masterKasirIndex[rawKs.toUpperCase()] || rawKs) : "",
        ppa: isRealName_(rawPp) ? resolvePpaNames_(rawPp, masterPpaIndex) : "",
        ppt: isRealName_(rawPpt) ? resolvePptNames_(rawPpt, masterPptIndex) : ""
      };
      opByIdSync[opId] = resolvedOpObj;
      if (opTglEff && opArm && opArm !== "-" && opRit && opRit !== "-") {
        opByDateArmRitSync[opTglEff + "|" + opArm + "|" + opRit] = resolvedOpObj;
      }
      if (opArm && opArm !== "-" && opRit && opRit !== "-") {
        opByArmRitSync[opArm + "|" + opRit] = resolvedOpObj;
      }

      var recOp = ensureTrip(opId, opDate);
      if (!recOp) continue;

      if (opDate && !recOp.TANGGAL) recOp.TANGGAL = opDate;
      var opManifestId = trimStr_(getField_(opRow, ["ID_MANIFEST"]));
      var opPola = trimStr_(getField_(opRow, ["POLA_OPERASIONAL"])).toUpperCase();
      var opJam = extractValidTimeStr_(getField_(opRow, ["JAM_BERANGKAT"]));
      var opStatus = trimStr_(getField_(opRow, ["STATUS_PERJALANAN"])).toUpperCase();
      var opKet = trimStr_(getField_(opRow, ["KETERANGAN"]));

      if (opManifestId) recOp.ID_MANIFEST = opManifestId;
      if (opPola) recOp.POLA_OPERASIONAL = opPola;
      if (opStatus) recOp.STATUS_PERJALANAN = opStatus;
      if (opJam && !recOp.JADWAL_BERANGKAT) recOp.JADWAL_BERANGKAT = opJam;
      if (resolvedOpObj.pramudi) recOp.PRAMUDI = resolvedOpObj.pramudi;
      if (resolvedOpObj.pramujasa) recOp.PRAMUJASA = resolvedOpObj.pramujasa;
      if (resolvedOpObj.timer) recOp.TIMER = resolvedOpObj.timer;
      if (resolvedOpObj.kasir) recOp.KASIR = resolvedOpObj.kasir;
      if (resolvedOpObj.ppa) recOp.PPA = resolvedOpObj.ppa;
      if (resolvedOpObj.ppt) recOp.PPT = resolvedOpObj.ppt;
      if (opKet && opKet !== "-") {
        recOp.KETERANGAN = appendUniqueText_(recOp.KETERANGAN, "[MANIFEST] " + opKet);
      }
    }

    for (var i = 0; i < timerRows.length; i++) {
      var tr = timerRows[i];
      var tId = trimStr_(getField_(tr, ["ID_PERJALANAN"]));
      if (!tId || tId.toUpperCase() === "ID_PERJALANAN") continue;
      var tDate = normalizeDateStr_(getField_(tr, ["TANGGAL_OPERASIONAL", "TANGGAL"]));
      var recT = ensureTrip(tId, tDate);
      if (!recT) continue;

      recT.HAS_TIMER = true;
      if (tDate && !recT.TANGGAL) recT.TANGGAL = tDate;

      var jamTibaAktual = extractValidTimeStr_(getField_(tr, ["JAM_TIBA_AKTUAL"]));
      var jadwalBerangkat = extractValidTimeStr_(getField_(tr, ["JADWAL_BERANGKAT", "JAM_JADWAL"]));
      var jamBerangkatAktual = extractValidTimeStr_(getField_(tr, ["JAM_BERANGKAT_AKTUAL", "JAM_AKTUAL"]));
      var totalPnpTimer = toNum_(getField_(tr, ["TOTAL_PENUMPANG", "PNP_NAIK"]));
      var transitTimer = toNum_(getField_(tr, ["PENUMPAMG_TRANSIT", "PENUMPANG_TRANSIT", "PNP_TRANSIT"]));
      var turunTimer = toNum_(getField_(tr, ["PENUMPANG_TURUN", "PNP_TURUN"]));
      var waktuTempuhTimer = parseDurationMinutes_(getField_(tr, ["WAKTU_TEMPUH"]), 300);
      var idKendala = trimStr_(getField_(tr, ["ID_KENDALA", "KENDALA"]));
      var ketTimer = trimStr_(getField_(tr, ["KETERANGAN", "CATATAN"]));
      var statusTimer = trimStr_(getField_(tr, ["STATUS_VALIDASI"]));
      var petugasTimer = trimStr_(getField_(tr, ["ID_TIMER", "PETUGAS_TIMER"]));
      var lokasiTimer = trimStr_(getField_(tr, ["ID_LOKASI_TIMER", "LOKASI_TIMER", "TERMINAL_AWAL"])).toUpperCase();

      if (jadwalBerangkat && !recT.JADWAL_BERANGKAT) recT.JADWAL_BERANGKAT = jadwalBerangkat;
      if (jamBerangkatAktual && !recT.JAM_BERANGKAT_AKTUAL) recT.JAM_BERANGKAT_AKTUAL = jamBerangkatAktual;
      if (jamTibaAktual && !recT.JAM_TIBA_AKHIR) recT.JAM_TIBA_AKHIR = jamTibaAktual;
      if ((!recT.TIMER || recT.TIMER === "-") && isRealName_(petugasTimer)) {
        recT.TIMER = masterTimerIndex[petugasTimer.toUpperCase()] || petugasTimer;
      }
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

    for (var j = 0; j < ppaRows.length; j++) {
      var pr = ppaRows[j];
      var pId = trimStr_(getField_(pr, ["ID_PERJALANAN"]));
      if (!pId || pId.toUpperCase() === "ID_PERJALANAN") continue;
      var ketPpa = trimStr_(getField_(pr, ["KETERANGAN"]));
      if (ketPpa.toUpperCase().indexOf("BARIS CONTOH FORMAT") !== -1 || pId.toUpperCase().indexOf("CONTOH") !== -1) continue;
      var pDate = normalizeDateStr_(getField_(pr, ["TANGGAL", "TANGGAL_OPERASIONAL"]));
      var recP = ensureTrip(pId, pDate);
      if (!recP) continue;

      recP.HAS_PPA = true;
      var posName = trimStr_(getField_(pr, ["POS", "LOKASI_POS_PPA", "POS_PPA", "ID_POS", "LOKASI"]));
      var arahPpa = trimStr_(getField_(pr, ["ARAH"])).toUpperCase();
      var jamTibaPos = extractValidTimeStr_(getField_(pr, ["JAM_TIBA_POS", "JAM_TIBA"]));
      var waktuPos = parseDurationMinutes_(
        getField_(pr, ["WAKTU_TEMPUH_MENIT", "WAKTU_TEMPUH_KE_POS", "WAKTU_TEMPUH", "WAKTU_TEMPUH_POS", "TEMPUH_POS", "WAKTU_TEMPUH_TEKS"]),
        300
      );
      var headwayPos = parseDurationMinutes_(getField_(pr, ["HEADWAY_MENIT", "HEADWAY_POS", "HEADWAY"]), 240);
      var allPnp = toNum_(getField_(pr, ["ALL_PNP", "ALL", "TOTAL_PENUMPANG"]));
      var naikPnp = toNum_(getField_(pr, ["NAIK_PNP", "NAIK", "PNP_NAIK"]));
      var turunPnp = toNum_(getField_(pr, ["TURUN_PNP", "TURUN", "PNP_TURUN"]));
      var pramudiPpa = trimStr_(getField_(pr, ["PRAMUDI", "NAMA_PRAMUDI", "ID_PRAMUDI"]));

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
      if (!isRealName_(recP.PRAMUDI) && isRealName_(pramudiPpa)) {
        recP.PRAMUDI = masterPramudiIndex[pramudiPpa.toUpperCase()] || pramudiPpa;
      }
      if (ketPpa && ketPpa !== "-") {
        recP.KETERANGAN = appendUniqueText_(recP.KETERANGAN, "[PPA] " + ketPpa);
      }
    }

    for (var k = 0; k < pramujasaRows.length; k++) {
      var pj = pramujasaRows[k];
      var pjId = trimStr_(getField_(pj, ["ID_PERJALANAN"]));
      if (!pjId || pjId.toUpperCase() === "ID_PERJALANAN") continue;
      var pjCreatedDate = normalizeDateStr_(getField_(pj, ["TANGGAL", "TANGGAL_OPERASIONAL", "CREATED_AT"]));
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
      var pptPj = toNum_(getField_(pj, ["TOTAL_PNP_PPT", "TOTAL_PPT"]));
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
      if (pptPj > 0) recPj.PNP_PPT += pptPj;

      if (statusPj) recPj.STATUS_VALIDASI_PRAMUJASA = statusPj;
      if (ketPj && ketPj !== "-") {
        recPj.KETERANGAN = appendUniqueText_(recPj.KETERANGAN, "[PRAMUJASA] " + ketPj);
      }
    }

    for (var m = 0; m < kasirRows.length; m++) {
      var ks = kasirRows[m];
      var ksId = trimStr_(getField_(ks, ["ID_PERJALANAN"]));
      if (!ksId || ksId.toUpperCase() === "ID_PERJALANAN") continue;
      var ksCreatedDate = normalizeDateStr_(getField_(ks, ["TANGGAL", "TANGGAL_OPERASIONAL", "CREATED_AT"]));
      var recKs = ensureTrip(ksId, ksCreatedDate);
      if (!recKs) continue;

      recKs.HAS_KASIR = true;
      var namaKasir = trimStr_(getField_(ks, ["PETUGAS_KASIR", "CREATED_BY", "KASIR", "ID_KASIR", "UPDATED_BY"]));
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

      function sumNtCat_(catName, extraNtAliases) {
        var legacy = getField_(ks, extraNtAliases);
        if (legacy !== "" && legacy !== null && legacy !== undefined) {
          return toNum_(legacy);
        }
        return (
          toNum_(getField_(ks, ["QRIS_" + catName])) +
          toNum_(getField_(ks, ["TAP_" + catName, "TAPPING_" + catName])) +
          toNum_(getField_(ks, ["SI_ANTENG_" + catName]))
        );
      }

      var ntUmum = sumNtCat_("UMUM", ["NONTUNAI_UMUM", "NON_TUNAI_UMUM"]);
      var ntPelajar = sumNtCat_("PELAJAR", ["NONTUNAI_PELAJAR", "NON_TUNAI_PELAJAR"]);
      var ntBuruh = sumNtCat_("BURUH", ["NONTUNAI_BURUH", "NON_TUNAI_BURUH"]);
      var ntLansia = sumNtCat_("LANSIA", ["NONTUNAI__LANSIA", "NONTUNAI_LANSIA", "NON_TUNAI_LANSIA"]);
      var ntVeteran = sumNtCat_("VETERAN", ["NONTUNAI__VETERAN", "NONTUNAI_VETERAN", "NON_TUNAI_VETERAN"]);
      var ntDis = sumNtCat_("DISABILITAS", ["NONTUNAI__DISABILITAS", "NONTUNAI_DISABILITAS", "NON_TUNAI_DISABILITAS"]);

      var mnUmum = toNum_(getField_(ks, ["MANUAL_UMUM"]));
      var mnPelajar = toNum_(getField_(ks, ["MANUAL_PELAJAR"]));
      var mnBuruh = toNum_(getField_(ks, ["MANUAL_BURUH"]));
      var mnLansia = toNum_(getField_(ks, ["MANUAL_LANSIA"]));
      var mnVeteran = toNum_(getField_(ks, ["MANUAL_VETERAN"]));
      var mnDis = toNum_(getField_(ks, ["MANUAL_DISABILITAS"]));

      var ksPptSum = toNum_(getField_(ks, ["TOTAL_PPT_PNP"]));
      if (ksPptSum === 0) {
        ksPptSum =
          toNum_(getField_(ks, ["PPT_UMUM"])) +
          toNum_(getField_(ks, ["PPT_PELAJAR"])) +
          toNum_(getField_(ks, ["PPT_BURUH"])) +
          toNum_(getField_(ks, ["PPT_LANSIA"])) +
          toNum_(getField_(ks, ["PPT_VETERAN"])) +
          toNum_(getField_(ks, ["PPT_DISABILITAS"]));
      }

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
      if (ksPptSum > 0) recKs.PNP_PPT = ksPptSum;

      var totPnpKs = toNum_(getField_(ks, ["TOTAL_PENUMPANG"]));
      if (totPnpKs === 0) {
        totPnpKs =
          tUmum + tPelajar + tBuruh + tLansia + tVeteran + tDis +
          ntUmum + ntPelajar + ntBuruh + ntLansia + ntVeteran + ntDis +
          mnUmum + mnPelajar + mnBuruh + mnLansia + mnVeteran + mnDis;
      }
      recKs.PNP_KASIR += totPnpKs;
      recKs.PENDAPATAN_KASIR += toMoneyNum_(getField_(ks, ["TOTAL_PENDAPATAN_RP", "TOTAL_PENDAPATAN"]));
    }

    for (var ptIdx = 0; ptIdx < pptRows.length; ptIdx++) {
      var pt = pptRows[ptIdx];
      var ptId = trimStr_(getField_(pt, ["ID_PERJALANAN"]));
      if (!ptId || ptId.toUpperCase() === "ID_PERJALANAN") continue;
      var ptDate = normalizeDateStr_(getField_(pt, ["TANGGAL", "TANGGAL_OPERASIONAL", "CREATED_AT"]));
      var recPt = ensureTrip(ptId, ptDate);
      if (!recPt) continue;
      recPt.HAS_PPT = true;
      var namaPt = trimStr_(getField_(pt, ["PETUGAS_PPT", "NAMA_PPT", "ID_PPT", "CREATED_BY"]));
      if (isRealName_(namaPt)) recPt.PPT = masterPptIndex[namaPt.toUpperCase()] || namaPt;
      recPt.PNP_PPT += toNum_(getField_(pt, ["TOTAL_PENUMPANG", "TOTAL_PNP_PPT", "TOTAL_PNP"]));
      recPt.PENDAPATAN_PPT += toMoneyNum_(getField_(pt, ["TOTAL_PENDAPATAN_RP", "TOTAL_PENDAPATAN"]));
    }
    for (var dptIdx = 0; dptIdx < detailPptRows.length; dptIdx++) {
      var dpt = detailPptRows[dptIdx];
      var dptId = trimStr_(getField_(dpt, ["ID_PERJALANAN"]));
      if (!dptId || dptId.toUpperCase() === "ID_PERJALANAN") continue;
      var dptDate = normalizeDateStr_(getField_(dpt, ["TANGGAL", "TANGGAL_OPERASIONAL", "CREATED_AT"]));
      var recDpt = ensureTrip(dptId, dptDate);
      if (!recDpt) continue;
      recDpt.HAS_PPT = true;
      var namaDpt = trimStr_(getField_(dpt, ["PETUGAS_PPT", "NAMA_PPT", "ID_PPT", "CREATED_BY"]));
      if ((!recDpt.PPT || recDpt.PPT === "-") && isRealName_(namaDpt)) {
        recDpt.PPT = masterPptIndex[namaDpt.toUpperCase()] || namaDpt;
      }
      if (recDpt.PNP_PPT === 0) {
        recDpt.PNP_PPT += toNum_(getField_(dpt, ["TOTAL_PENUMPANG", "TOTAL_PNP"]));
      }
    }

    // Lengkapi kategori dari DETAIL_YYYYMMDD (sumber utama kategori per halte & per trip)
    var syncDates = [];
    for (var dtKey in seenDates) {
      if (seenDates.hasOwnProperty(dtKey)) syncDates.push(dtKey);
    }
    syncDates.sort();
    var detailByTripSync = {};
    for (var sd = 0; sd < syncDates.length; sd++) {
      var dtStr = syncDates[sd];
      var ssPramDate = openPramujasaSpreadsheetForDate_(dtStr, null);
      if (!ssPramDate) ssPramDate = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_PRAMUJASA);
      var dRows = readDetailHalteSheetForDate_(ssPramDate, dtStr, masterHalteIndex);
      for (var dr = 0; dr < dRows.length; dr++) {
        var dItem = dRows[dr];
        if (!dItem.id_perjalanan) continue;
        if (!detailByTripSync[dItem.id_perjalanan]) detailByTripSync[dItem.id_perjalanan] = [];
        detailByTripSync[dItem.id_perjalanan].push(dItem.detail);
      }
    }
    var katFromDetailSync = buildKategoriFromDetail_(detailByTripSync);
    for (var tripIdDet in katFromDetailSync) {
      if (!katFromDetailSync.hasOwnProperty(tripIdDet)) continue;
      var targetRec = tripMap[tripIdDet];
      if (!targetRec) continue;
      var kDet = katFromDetailSync[tripIdDet];
      if (kDet.totalSum > 0) {
        targetRec.TUNAI_UMUM = kDet.tunaiPure.UMUM;
        targetRec.TUNAI_PELAJAR = kDet.tunaiPure.PELAJAR;
        targetRec.TUNAI_BURUH = kDet.tunaiPure.BURUH;
        targetRec.TUNAI_LANSIA = kDet.tunaiPure.LANSIA;
        targetRec.TUNAI_VETERAN = kDet.tunaiPure.VETERAN;
        targetRec.TUNAI_DISABILITAS = kDet.tunaiPure.DISABILITAS;

        targetRec.NONTUNAI_UMUM = kDet.nontunai.UMUM;
        targetRec.NONTUNAI_PELAJAR = kDet.nontunai.PELAJAR;
        targetRec.NONTUNAI_BURUH = kDet.nontunai.BURUH;
        targetRec.NONTUNAI_LANSIA = kDet.nontunai.LANSIA;
        targetRec.NONTUNAI_VETERAN = kDet.nontunai.VETERAN;
        targetRec.NONTUNAI_DISABILITAS = kDet.nontunai.DISABILITAS;

        targetRec.MANUAL_UMUM = kDet.manualPure.UMUM;
        targetRec.MANUAL_PELAJAR = kDet.manualPure.PELAJAR;
        targetRec.MANUAL_BURUH = kDet.manualPure.BURUH;
        targetRec.MANUAL_LANSIA = kDet.manualPure.LANSIA;
        targetRec.MANUAL_VETERAN = kDet.manualPure.VETERAN;
        targetRec.MANUAL_DISABILITAS = kDet.manualPure.DISABILITAS;
      }
    }

    var mergedRows = [];
    for (var n = 0; n < tripKeys.length; n++) {
      var rec = tripMap[tripKeys[n]];
      var opFallback =
        opByIdSync[rec.ID_PERJALANAN] ||
        (rec.TANGGAL ? opByDateArmRitSync[rec.TANGGAL + "|" + rec.ARMADA + "|" + rec.RIT] : null) ||
        opByArmRitSync[rec.ARMADA + "|" + rec.RIT] ||
        null;
      if (opFallback) {
        if (opFallback.pramudi) rec.PRAMUDI = opFallback.pramudi;
        if ((!rec.PRAMUJASA || rec.PRAMUJASA === "-") && opFallback.pramujasa) rec.PRAMUJASA = opFallback.pramujasa;
        if ((!rec.TIMER || rec.TIMER === "-") && opFallback.timer) rec.TIMER = opFallback.timer;
        if ((!rec.KASIR || rec.KASIR === "-") && opFallback.kasir) rec.KASIR = opFallback.kasir;
        if ((!rec.PPA || rec.PPA === "-") && opFallback.ppa) rec.PPA = opFallback.ppa;
        if ((!rec.PPT || rec.PPT === "-") && opFallback.ppt) rec.PPT = opFallback.ppt;
      }
      enrichAnalyticsRow_(
        rec,
        masterRitIndex,
        masterJadwalIndex,
        masterPramudiIndex,
        nowIso
      );
      mergedRows.push(rec);
    }

    mergedRows.sort(function (a, b) {
      if (a.TANGGAL < b.TANGGAL) return -1;
      if (a.TANGGAL > b.TANGGAL) return 1;
      if (a.ID_PERJALANAN < b.ID_PERJALANAN) return -1;
      if (a.ID_PERJALANAN > b.ID_PERJALANAN) return 1;
      return 0;
    });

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
    LAST_SYNC_AT: "",
    TIMER: "-",
    PPA: "-",
    PPT: "-",
    PNP_PPT: 0,
    PENDAPATAN_PPT: 0,
    HAS_PPT: false,
    POLA_OPERASIONAL: "",
    STATUS_PERJALANAN: "TERJADWAL",
    ID_MANIFEST: ""
  };
}

function enrichAnalyticsRow_(rec, masterRitIndex, masterJadwalIndex, masterPramudiIndex, nowIso) {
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
    var mAwal = trimStr_(getField_(mRit, ["TERMINAL_AWAL"])).toUpperCase();
    var mAkhir = trimStr_(getField_(mRit, ["TERMINAL_AKHIR"])).toUpperCase();
    var mArah = normalizeArahCode_(trimStr_(getField_(mRit, ["ARAH"])).toUpperCase());
    var mJam = extractValidTimeStr_(getField_(mRit, ["JAM_BERANGKAT", "JADWAL_BERANGKAT"]));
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
    var jJam = extractValidTimeStr_(getField_(mJadwal, ["JAM_BERANGKAT", "JADWAL_BERANGKAT", "JAM"]));
    var jAwal = trimStr_(getField_(mJadwal, ["TERMINAL_AWAL"])).toUpperCase();
    var jAkhir = trimStr_(getField_(mJadwal, ["TERMINAL_AKHIR"])).toUpperCase();
    var jJarak = toNullableNum_(getField_(mJadwal, ["JARAK_KM", "JARAK"]));
    if (jJam && !rec.JADWAL_BERANGKAT) rec.JADWAL_BERANGKAT = jJam;
    if (jAwal) rec.TERMINAL_AWAL = jAwal;
    if (jAkhir) rec.TERMINAL_AKHIR = jAkhir;
    if (jJarak !== null && jJarak > 0) rec.JARAK_KM = jJarak;
  }

  if (rec.TERMINAL_AWAL === "BULUPITU") {
    rec.JARAK_KM = 29;
  } else if (rec.TERMINAL_AWAL === "BUKATEJA") {
    rec.JARAK_KM = 43;
  }
  if ((!rec.ARAH || rec.ARAH === "BK-BP" || rec.ARAH === "BP-BK") && rec.TERMINAL_AWAL && rec.TERMINAL_AKHIR) {
    rec.ARAH = rec.TERMINAL_AWAL + " - " + rec.TERMINAL_AKHIR;
  }

  var jadwalMin = timeToMinutes_(rec.JADWAL_BERANGKAT);
  var aktualMin = timeToMinutes_(rec.JAM_BERANGKAT_AKTUAL);
  if (jadwalMin !== null && aktualMin !== null) {
    rec.SELISIH_JADWAL_MENIT = aktualMin - jadwalMin;
  }

  var tibaPramujasaMin = timeToMinutes_(rec.JAM_TIBA_PRAMUJASA);
  if (aktualMin !== null && tibaPramujasaMin !== null && tibaPramujasaMin >= aktualMin) {
    rec.WAKTU_TEMPUH_TOTAL = tibaPramujasaMin - aktualMin;
  } else {
    rec.WAKTU_TEMPUH_TOTAL = "";
  }

  // Kecepatan rata-rata prioritas dari WAKTU_TEMPUH_TOTAL (awal -> akhir), fallback WAKTU_TEMPUH_POS
  var efektifMenit = toNullableNum_(rec.WAKTU_TEMPUH_TOTAL);
  if (efektifMenit === null || efektifMenit <= 0) {
    efektifMenit = toNullableNum_(rec.WAKTU_TEMPUH_POS);
  }
  if (efektifMenit !== null && efektifMenit > 0 && rec.JARAK_KM > 0) {
    rec.KECEPATAN_RATA_RATA = Math.round((rec.JARAK_KM / (efektifMenit / 60)) * 10) / 10;
  }

  rec.SELISIH_PNP_PRAMUJASA_KASIR = rec.PNP_KASIR - rec.PNP_PRAMUJASA;

  var missingList = [];
  if (!rec.HAS_TIMER) missingList.push("TIMER");
  if (!rec.HAS_PPA) missingList.push("PPA");
  if (!rec.HAS_PRAMUJASA) missingList.push("PRAMUJASA");
  if (!rec.HAS_KASIR) missingList.push("KASIR");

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

    if (existingHeaderMap["ID_PERJALANAN"] !== undefined) {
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

  sheet.clearContents();
  var outMatrix = [ANALYTICS_HEADERS];
  for (var j = 0; j < existingRows.length; j++) {
    outMatrix.push(existingRows[j]);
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

  var ssMaster = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.MASTER_DB);
  var rawMasterRit = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_RIT, false);
  var rawMasterJadwal = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_JADWAL, false);
  var rawMasterHalte = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_HALTE, false);
  var rawMasterPramudiPayload = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PRAMUDI, false);
  var masterPramudiIndexPayload = buildMasterPramudiIndex_(rawMasterPramudiPayload);
  var masterJadwalIndex = buildMasterJadwalIndex_(rawMasterJadwal);
  var masterHalteIndex = buildMasterHalteIndex_(rawMasterHalte);

  var ssOpPayload = CONFIG.SPREADSHEET_IDS.DB_OPERASIONAL ? openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_OPERASIONAL) : null;
  var rawOperasionalPayload = ssOpPayload ? readSheetObjects_(ssOpPayload, CONFIG.SHEETS.DATA_OPERASIONAL, false) : [];
  var dataOperasionalList = [];
  var opByIdPayload = {};
  var opByDateArmRitPayload = {};
  var opByArmRitPayload = {};
  for (var opIdx = 0; opIdx < rawOperasionalPayload.length; opIdx++) {
    var opR = rawOperasionalPayload[opIdx];
    var opIdP = trimStr_(getField_(opR, ["ID_PERJALANAN"])).toUpperCase();
    if (!opIdP || opIdP === "ID_PERJALANAN") continue;
    var parsedOpP = parseIdPerjalanan_(opIdP, getField_(opR, ["TANGGAL_OPERASIONAL", "TANGGAL"]));
    var opTglP = parsedOpP.tanggal;
    if (filterTanggal && opTglP && opTglP !== filterTanggal) continue;
    if (startDate && opTglP && opTglP < startDate) continue;
    if (endDate && opTglP && opTglP > endDate) continue;
    var opArmP = trimStr_(getField_(opR, ["ID_ARMADA", "NO_LAMBUNG", "ARMADA"])).toUpperCase() || parsedOpP.armada;
    var opRitP = trimStr_(getField_(opR, ["ID_RIT", "RIT"])).toUpperCase() || parsedOpP.rit;
    var rawPrOp = trimStr_(getField_(opR, ["ID_PRAMUDI", "PRAMUDI"]));
    var namaPrOp = isRealName_(rawPrOp) ? (masterPramudiIndexPayload[rawPrOp.toUpperCase()] || rawPrOp) : "";
    var opItemPayload = {
      id_perjalanan: opIdP,
      id_manifest: trimStr_(getField_(opR, ["ID_MANIFEST"])),
      tanggal_operasional: opTglP,
      id_koridor: trimStr_(getField_(opR, ["ID_KORIDOR"])).toUpperCase() || parsedOpP.koridor,
      id_jadwal: trimStr_(getField_(opR, ["ID_JADWAL"])).toUpperCase(),
      id_armada: opArmP,
      id_rit: opRitP,
      id_rit_harian: trimStr_(getField_(opR, ["ID_RIT_HARIAN"])),
      pola_operasional: trimStr_(getField_(opR, ["POLA_OPERASIONAL"])).toUpperCase(),
      jam_berangkat: extractValidTimeStr_(getField_(opR, ["JAM_BERANGKAT"])),
      id_pramudi: rawPrOp,
      nama_pramudi: namaPrOp,
      id_pramujasa: trimStr_(getField_(opR, ["ID_PRAMUJASA", "PRAMUJASA"])),
      nama_pramujasa: "",
      id_timer: trimStr_(getField_(opR, ["ID_TIMER", "TIMER"])),
      nama_timer: "",
      id_kasir: trimStr_(getField_(opR, ["ID_KASIR", "KASIR"])),
      nama_kasir: "",
      id_ppa: trimStr_(getField_(opR, ["ID_PPA", "PPA"])),
      nama_ppa: "",
      id_ppt: trimStr_(getField_(opR, ["ID_PPT", "PPT"])),
      nama_ppt: "",
      status_perjalanan: trimStr_(getField_(opR, ["STATUS_PERJALANAN"])).toUpperCase() || "TERJADWAL",
      keterangan: trimStr_(getField_(opR, ["KETERANGAN"]))
    };
    dataOperasionalList.push(opItemPayload);
    opByIdPayload[opIdP] = opItemPayload;
    var baseOpP = opIdP.split("-GANTI-")[0] || opIdP;
    if (!opByIdPayload[baseOpP]) opByIdPayload[baseOpP] = opItemPayload;
    if (opTglP && opArmP && opArmP !== "-" && opRitP && opRitP !== "-") {
      opByDateArmRitPayload[opTglP + "|" + opArmP + "|" + opRitP] = opItemPayload;
    }
    if (opArmP && opArmP !== "-" && opRitP && opRitP !== "-") {
      opByArmRitPayload[opArmP + "|" + opRitP] = opItemPayload;
    }
  }

  var masterHalteList = [];
  for (var mh = 0; mh < rawMasterHalte.length; mh++) {
    var mhr = rawMasterHalte[mh];
    var idHl = trimStr_(getField_(mhr, ["ID_HALTE", "KODE_HALTE", "HALTE"])).toUpperCase();
    var nmHl = trimStr_(getField_(mhr, ["NAMA_HALTE", "HALTE_NAMA", "NM_HALTE"]));
    if (idHl && nmHl) {
      masterHalteList.push({ id_halte: idHl, nama_halte: nmHl });
    }
  }

  var masterRitList = [];
  for (var m = 0; m < rawMasterRit.length; m++) {
    var mr = rawMasterRit[m];
    var mrTgl = normalizeDateStr_(getField_(mr, ["TANGGAL"]));
    if (filterTanggal && mrTgl && mrTgl !== filterTanggal) continue;
    var mrArm = trimStr_(getField_(mr, ["ARMADA", "KODE_BUS", "NO_LAMBUNG", "LAMBUNG"])).toUpperCase();
    var mrRit = trimStr_(getField_(mr, ["RIT"])).toUpperCase();
    var mJad = masterJadwalIndex[mrArm + "|" + mrRit] || null;
    var mrJam = extractValidTimeStr_(getField_(mr, ["JAM_BERANGKAT", "JADWAL_BERANGKAT"])) ||
      (mJad ? extractValidTimeStr_(getField_(mJad, ["JAM_BERANGKAT", "JADWAL_BERANGKAT"])) : "");
    var mrAwal = trimStr_(getField_(mr, ["TERMINAL_AWAL"])).toUpperCase();
    var mrAkhir = trimStr_(getField_(mr, ["TERMINAL_AKHIR"])).toUpperCase();
    var mrArah = normalizeArahCode_(trimStr_(getField_(mr, ["ARAH"])).toUpperCase()) ||
      (mrAwal && mrAkhir ? mrAwal + " - " + mrAkhir : "");

    masterRitList.push({
      tanggal: mrTgl,
      koridor: trimStr_(getField_(mr, ["KORIDOR", "ID_KORIDOR"])).toUpperCase() || "KOR01",
      armada: mrArm,
      rit: mrRit,
      pramudi: trimStr_(getField_(mr, ["PRAMUDI", "NAMA_PRAMUDI"])),
      pramujasa: trimStr_(getField_(mr, ["PRAMUJASA", "NAMA_PRAMUJASA"])),
      terminal_awal: mrAwal,
      terminal_akhir: mrAkhir,
      arah: mrArah,
      jam_berangkat: mrJam
    });
  }

  var rawLostFound = readSheetObjectsFromFolder_(
    CONFIG.FOLDER_IDS.LOST_FOUND,
    null,
    CONFIG.SHEETS.LOST_FOUND,
    true,
    filterTanggal
  );
  if (rawLostFound.length === 0 && CONFIG.SPREADSHEET_IDS.DB_KASIR) {
    var ssKasirFallback = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_KASIR);
    rawLostFound = readSheetObjects_(ssKasirFallback, CONFIG.SHEETS.LOST_FOUND, false);
  }
  var lostFoundItems = [];
  var lostFoundDiKantor = 0;
  for (var lf = 0; lf < rawLostFound.length; lf++) {
    var lfr = rawLostFound[lf];
    var lfIdBarang = trimStr_(getField_(lfr, ["ID_BARANG", "ID_LOST_FOUND", "ID"]));
    if (!lfIdBarang || lfIdBarang.toUpperCase() === "ID_BARANG") continue;
    var lfTgl = normalizeDateStr_(getField_(lfr, ["TANGGAL", "CREATED_AT"]));
    if (filterTanggal && lfTgl && lfTgl !== filterTanggal) continue;
    if (startDate && lfTgl && lfTgl < startDate) continue;
    if (endDate && lfTgl && lfTgl > endDate) continue;
    var lfStatus = trimStr_(getField_(lfr, ["STATUS", "STATUS_BARANG"])) || "DITEMUKAN";
    if (lfStatus.toUpperCase().indexOf("KANTOR") !== -1) lostFoundDiKantor++;
    lostFoundItems.push({
      id_barang: lfIdBarang,
      tanggal: lfTgl,
      jam: extractValidTimeStr_(getField_(lfr, ["JAM", "WAKTU"])),
      armada: trimStr_(getField_(lfr, ["ID_ARMADA", "ARMADA", "NO_LAMBUNG"])).toUpperCase(),
      rit: trimStr_(getField_(lfr, ["RIT"])).toUpperCase(),
      nama_barang: trimStr_(getField_(lfr, ["NAMA_BARANG", "NMA_BARANG", "BARANG", "DESKRIPSI"])),
      kategori: trimStr_(getField_(lfr, ["KATEGORI"])),
      ditemukan_oleh: trimStr_(getField_(lfr, ["DITEMUKAN_OLEH", "PELAPOR", "PENERIMA", "CREATED_BY"])),
      status: lfStatus
    });
  }

  var ssPramujasaFallback = null;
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
    if (datesToCheck.length > 31) {
      datesToCheck = datesToCheck.slice(datesToCheck.length - 31);
    }
  }

  for (var dIdx = 0; dIdx < datesToCheck.length; dIdx++) {
    var dtCheck = datesToCheck[dIdx];
    var ssPramForDate = openPramujasaSpreadsheetForDate_(dtCheck, null);
    if (!ssPramForDate) {
      if (!ssPramujasaFallback) {
        ssPramujasaFallback = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_PRAMUJASA);
      }
      ssPramForDate = ssPramujasaFallback;
    }
    var detailSheetRows = readDetailHalteSheetForDate_(ssPramForDate, dtCheck, masterHalteIndex);
    for (var rIdx = 0; rIdx < detailSheetRows.length; rIdx++) {
      var hObj = detailSheetRows[rIdx];
      var hTripId = hObj.id_perjalanan;
      if (hTripId) {
        if (!detailByTripId[hTripId]) detailByTripId[hTripId] = [];
        detailByTripId[hTripId].push(hObj.detail);
      }
      var hName = hObj.detail.halte || "Halte";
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

  var katPerTrip = buildKategoriFromDetail_(detailByTripId);

  // Live fallback map dari folder DATA_PPA agar semua pos PPA langsung tampil real-time
  var rawPpaLive = readSheetObjectsFromFolder_(
    CONFIG.FOLDER_IDS.PPA,
    CONFIG.SPREADSHEET_IDS.DB_PPA,
    CONFIG.SHEETS.PPA,
    true,
    filterTanggal
  );
  var masterPos = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_POS, false);
  var masterPosIndex = buildMasterPosIndex_(masterPos);
  var dataPpa = [];
  var ppaLatestByTrip = {};
  for (var pp = 0; pp < rawPpaLive.length; pp++) {
    var pr = rawPpaLive[pp];
    var pId = trimStr_(getField_(pr, ["ID_PERJALANAN"])).toUpperCase();
    if (!pId || pId === "ID_PERJALANAN") continue;
    var ketPpaLive = trimStr_(getField_(pr, ["KETERANGAN"]));
    if (ketPpaLive.toUpperCase().indexOf("BARIS CONTOH FORMAT") !== -1 || pId.indexOf("CONTOH") !== -1) continue;
    var parsedP = parseIdPerjalanan_(pId, getField_(pr, ["TANGGAL", "TANGGAL_OPERASIONAL"]));
    var pTgl = parsedP.tanggal;
    if (filterTanggal && pTgl && pTgl !== filterTanggal) continue;
    if (startDate && pTgl && pTgl < startDate) continue;
    if (endDate && pTgl && pTgl > endDate) continue;
    var posRaw = trimStr_(getField_(pr, ["POS", "LOKASI_POS_PPA", "POS_PPA", "ID_POS", "LOKASI"]));
    var posResolved = masterPosIndex[posRaw.toUpperCase()] || posRaw || "-";
    var jamPos = extractValidTimeStr_(getField_(pr, ["JAM_TIBA_POS", "JAM_TIBA"])) || "-";
    var waktuPosPpa = parseDurationMinutes_(
      getField_(pr, ["WAKTU_TEMPUH_MENIT", "WAKTU_TEMPUH_KE_POS", "WAKTU_TEMPUH", "WAKTU_TEMPUH_POS", "TEMPUH_POS", "WAKTU_TEMPUH_TEKS"]),
      300
    );
    var headwayPpa = parseDurationMinutes_(getField_(pr, ["HEADWAY_MENIT", "HEADWAY_POS", "HEADWAY"]), 240);
    var arahPpa = normalizeArahCode_(trimStr_(getField_(pr, ["ARAH"])).toUpperCase());
    if (!arahPpa && posRaw) {
      if (posRaw.toUpperCase().indexOf("BP_BK") !== -1) arahPpa = "BULUPITU - BUKATEJA";
      else if (posRaw.toUpperCase().indexOf("BK_BP") !== -1) arahPpa = "BUKATEJA - BULUPITU";
    }
    var opMatchPpa =
      opByIdPayload[pId] ||
      opByIdPayload[pId.split("-GANTI-")[0] || pId] ||
      (pTgl ? opByDateArmRitPayload[pTgl + "|" + parsedP.armada + "|" + parsedP.rit] : null) ||
      opByArmRitPayload[parsedP.armada + "|" + parsedP.rit] ||
      null;
    var rawPrPpaField = trimStr_(getField_(pr, ["PRAMUDI", "NAMA_PRAMUDI"]));
    var resolvedPramudiPpa = (opMatchPpa && opMatchPpa.nama_pramudi)
      ? opMatchPpa.nama_pramudi
      : (isRealName_(rawPrPpaField) ? (masterPramudiIndexPayload[rawPrPpaField.toUpperCase()] || rawPrPpaField) : "-");
    var ppaRec = {
      id_perjalanan: pId,
      tanggal: pTgl,
      koridor: parsedP.koridor,
      armada: parsedP.armada,
      rit: parsedP.rit,
      pramudi: resolvedPramudiPpa,
      arah: arahPpa,
      pos_ppa: posResolved,
      jam_tiba_pos: jamPos,
      headway_pos: headwayPpa,
      waktu_tempuh_pos: waktuPosPpa,
      keterangan: trimStr_(getField_(pr, ["KETERANGAN"]))
    };
    dataPpa.push(ppaRec);
    ppaLatestByTrip[pId] = ppaRec;
  }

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

    var usePjMetode = (pjTunai + pjNonTunai + pjManual > 0) &&
      (pnpKasir === 0 || (kasirNonTunai === 0 && kasirManual === 0 && (pjNonTunai > 0 || pjManual > 0)));
    var useTunai = usePjMetode ? pjTunai : (pnpKasir > 0 ? kasirTunai : pjTunai);
    var useNonTunai = usePjMetode ? pjNonTunai : (pnpKasir > 0 ? kasirNonTunai : pjNonTunai);
    var useManual = usePjMetode ? pjManual : (pnpKasir > 0 ? kasirManual : pjManual);

    var katTrip = katPerTrip[idPerjalanan];
    var tUmum, tPelajar, tBuruh, tLansia, tVeteran, tDis;
    var ntUmum, ntPelajar, ntBuruh, ntLansia, ntVeteran, ntDis;

    if (katTrip && katTrip.totalSum > 0) {
      tUmum = katTrip.tunai.UMUM;
      tPelajar = katTrip.tunai.PELAJAR;
      tBuruh = katTrip.tunai.BURUH;
      tLansia = katTrip.tunai.LANSIA;
      tVeteran = katTrip.tunai.VETERAN;
      tDis = katTrip.tunai.DISABILITAS;

      ntUmum = katTrip.nontunai.UMUM;
      ntPelajar = katTrip.nontunai.PELAJAR;
      ntBuruh = katTrip.nontunai.BURUH;
      ntLansia = katTrip.nontunai.LANSIA;
      ntVeteran = katTrip.nontunai.VETERAN;
      ntDis = katTrip.nontunai.DISABILITAS;
    } else {
      tUmum = toNum_(a.TUNAI_UMUM) + toNum_(a.MANUAL_UMUM);
      tPelajar = toNum_(a.TUNAI_PELAJAR) + toNum_(a.MANUAL_PELAJAR);
      tBuruh = toNum_(a.TUNAI_BURUH) + toNum_(a.MANUAL_BURUH);
      tLansia = toNum_(a.TUNAI_LANSIA) + toNum_(a.MANUAL_LANSIA);
      tVeteran = toNum_(a.TUNAI_VETERAN) + toNum_(a.MANUAL_VETERAN);
      tDis = toNum_(a.TUNAI_DISABILITAS) + toNum_(a.MANUAL_DISABILITAS);

      ntUmum = toNum_(a.NONTUNAI_UMUM);
      ntPelajar = toNum_(a.NONTUNAI_PELAJAR);
      ntBuruh = toNum_(a.NONTUNAI_BURUH);
      ntLansia = toNum_(a.NONTUNAI_LANSIA);
      ntVeteran = toNum_(a.NONTUNAI_VETERAN);
      ntDis = toNum_(a.NONTUNAI_DISABILITAS);
    }

    var pnpPptRow = toNum_(a.PNP_PPT);

    totalPnpKasir += pnpKasir;
    totalPnpPramujasa += pnpPramujasa;
    totalPendapatan += revKasir;

    metodeTotal.TUNAI += useTunai;
    metodeTotal.NONTUNAI += useNonTunai;
    metodeTotal.MANUAL += useManual;
    metodeTotal.PPT += pnpPptRow;

    katTotal.UMUM += (tUmum + ntUmum);
    katTotal.PELAJAR += (tPelajar + ntPelajar);
    katTotal.BURUH += (tBuruh + ntBuruh);
    katTotal.LANSIA += (tLansia + ntLansia);
    katTotal.VETERAN += (tVeteran + ntVeteran);
    katTotal.DISABILITAS += (tDis + ntDis);

    var livePpa = ppaLatestByTrip[idPerjalanan] || null;
    var waktuPos = parseDurationMinutes_(a.WAKTU_TEMPUH_POS, 300);
    if ((waktuPos === null || waktuPos <= 0) && livePpa && livePpa.waktu_tempuh_pos !== null) {
      waktuPos = livePpa.waktu_tempuh_pos;
    }
    var waktuTotal = toNullableNum_(a.WAKTU_TEMPUH_TOTAL);
    var headwayPos = parseDurationMinutes_(a.HEADWAY_POS, 240);
    if (headwayPos === null && livePpa && livePpa.headway_pos !== null) {
      headwayPos = livePpa.headway_pos;
    }
    var jarakKm = toNum_(a.JARAK_KM) || (trimStr_(a.TERMINAL_AWAL).toUpperCase() === "BULUPITU" ? 29 : 43);
    var effMin = (waktuTotal !== null && waktuTotal > 0) ? waktuTotal : waktuPos;
    var kecepatan = effMin && effMin > 0 ? Math.round((jarakKm / (effMin / 60)) * 10) / 10 : toNullableNum_(a.KECEPATAN_RATA_RATA);
    var selisihJadwal = toNullableNum_(a.SELISIH_JADWAL_MENIT);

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
    var hasPpa = trimStr_(a.HAS_PPA).toUpperCase() === "YA" || Boolean(livePpa);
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

    var jamBerangkatTimerStr = extractValidTimeStr_(a.JAM_BERANGKAT_AKTUAL);
    var jamTibaAkhirStr = extractValidTimeStr_(a.JAM_TIBA_AKHIR);
    var jamTibaPjStr = extractValidTimeStr_(a.JAM_TIBA_PRAMUJASA) || (hasPj ? jamTibaAkhirStr : "");
    var brgTimerMinP = timeToMinutes_(jamBerangkatTimerStr);
    var tibaPjMinP = timeToMinutes_(jamTibaPjStr);
    if (brgTimerMinP !== null && tibaPjMinP !== null && tibaPjMinP >= brgTimerMinP) {
      waktuTotal = tibaPjMinP - brgTimerMinP;
    }

    var opMatchTrip =
      opByIdPayload[idPerjalanan] ||
      opByIdPayload[idPerjalanan.split("-GANTI-")[0] || idPerjalanan] ||
      (tglRow ? opByDateArmRitPayload[tglRow + "|" + armada + "|" + rit] : null) ||
      opByArmRitPayload[armada + "|" + rit] ||
      null;
    var pramudiTripFinal = (opMatchTrip && opMatchTrip.nama_pramudi)
      ? opMatchTrip.nama_pramudi
      : (trimStr_(a.PRAMUDI) || "BELUM_TERDATA");

    perPerjalanan.push({
      id_perjalanan: idPerjalanan,
      tanggal: tglRow,
      koridor: koridor,
      armada: armada,
      armada_diganti: trimStr_(a.ARMADA_DIGANTI),
      rit: rit,
      terminal_awal: trimStr_(a.TERMINAL_AWAL),
      terminal_akhir: trimStr_(a.TERMINAL_AKHIR),
      arah: normalizeArahCode_(trimStr_(a.ARAH)) || trimStr_(a.ARAH),
      jam_berangkat: jamBerangkatTimerStr || extractValidTimeStr_(a.JADWAL_BERANGKAT),
      jam_berangkat_timer: jamBerangkatTimerStr,
      jam_berangkat_aktual: jamBerangkatTimerStr,
      jam_tiba_akhir: jamTibaAkhirStr,
      jam_tiba_pramujasa: jamTibaPjStr,
      waktu_tempuh_total: waktuTotal,
      pos_ppa: trimStr_(a.POS_PPA) || (livePpa ? livePpa.pos_ppa : ""),
      jam_tiba_pos: extractValidTimeStr_(a.JAM_TIBA_POS) || (livePpa ? livePpa.jam_tiba_pos : ""),
      waktu_tempuh_pos: waktuPos,
      headway_pos: headwayPos,
      shift: shift,
      pramujasa: trimStr_(a.PRAMUJASA) || "-",
      kasir: trimStr_(a.KASIR) || "-",
      pramudi: pramudiTripFinal,
      timer: trimStr_(a.TIMER) || "-",
      ppa: trimStr_(a.PPA) || "-",
      ppt: trimStr_(a.PPT) || "-",
      pola_operasional: trimStr_(a.POLA_OPERASIONAL) || "",
      status_perjalanan: trimStr_(a.STATUS_PERJALANAN) || "TERJADWAL",
      id_manifest: trimStr_(a.ID_MANIFEST) || "",
      penumpang_pramujasa: pnpPramujasa,
      penumpang_kasir: pnpKasir,
      penumpang_turun: pnpTurun,
      pendapatan: revKasir,
      pnp_tunai: useTunai,
      pnp_manual: useManual,
      pnp_ppt: pnpPptRow,
      pnp_nontunai: useNonTunai,
      metode_rincian: {
        tunai: useTunai,
        manual: useManual,
        ppt: pnpPptRow,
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
      jarak_km: jarakKm,
      kecepatan_rata_rata: kecepatan,
      selisih_jadwal_menit: selisihJadwal,
      detail_halte: tripDetailHalte,
      keterangan_list: ketList,
      keterangan: ketText,
      status_kelengkapan: trimStr_(a.STATUS_KELENGKAPAN)
    });
  }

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
    master_halte: masterHalteList,
    master_rit: masterRitList,
    data_operasional: dataOperasionalList,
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

  var ssDefault = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_PRAMUJASA);
  var ssPramujasa = openPramujasaSpreadsheetForDate_(tanggal, ssDefault);
  var rows = readDetailHalteSheetForDate_(ssPramujasa, tanggal, masterHalteIndex);

  var byHalte = {};
  var byTrip = {};
  var filteredItems = [];

  for (var i = 0; i < rows.length; i++) {
    var item = rows[i];
    if (idPerjalananFilter && item.id_perjalanan !== idPerjalananFilter) continue;
    if (shiftFilter && item.shift && normalizeShift_(item.shift) !== shiftFilter) continue;

    filteredItems.push(item);

    var hName = item.detail.halte || "Halte";
    if (!byHalte[hName]) {
      byHalte[hName] = {
        halte: hName,
        nama_halte: hName,
        umum: 0, pelajar: 0, buruh: 0, lansia: 0, veteran: 0, disabilitas: 0,
        total_naik: 0, total_turun: 0, penumpang: 0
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
    hs.penumpang += (rowNaik + item.detail.turun);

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
  rekapHalte.sort(function (a, b) { return b.penumpang - a.penumpang; });

  return {
    tanggal: tanggal,
    sheet_name: "DETAIL_" + tanggal.replace(/-/g, ""),
    total_baris: filteredItems.length,
    rekap_halte: rekapHalte,
    per_perjalanan: byTrip,
    items: filteredItems
  };
}

function openPramujasaSpreadsheetForDate_(tanggal, defaultSs) {
  var compact = String(tanggal || "").replace(/-/g, "");
  var sheetName = "DETAIL_" + compact;
  try {
    var folderId = (CONFIG.FOLDER_IDS && CONFIG.FOLDER_IDS.PRAMUJASA) ? CONFIG.FOLDER_IDS.PRAMUJASA : CONFIG.PRAMUJASA_ROOT_FOLDER_ID;
    if (compact.length >= 6 && folderId && typeof DriveApp !== "undefined") {
      var ym = compact.slice(0, 6);
      var allFiles = collectSpreadsheetsInFolder_(folderId, 2);
      // Prioritaskan file yang namanya mengandung YYYYMM (mis. DB_PRAMUJASA_202612)
      var prioritized = [];
      var others = [];
      for (var i = 0; i < allFiles.length; i++) {
        if (String(allFiles[i].name || "").indexOf(ym) !== -1) {
          prioritized.push(allFiles[i]);
        } else {
          others.push(allFiles[i]);
        }
      }
      var ordered = prioritized.concat(others);
      for (var j = 0; j < ordered.length; j++) {
        try {
          var candSs = SpreadsheetApp.openById(ordered[j].id);
          if (candSs && candSs.getSheetByName(sheetName)) {
            return candSs;
          }
        } catch (errOpen) {
          // Lewati file yang gagal dibuka
        }
      }
    }
  } catch (e) {
    // Abaikan jika DriveApp belum diizinkan; pakai spreadsheet default
  }
  if (defaultSs && defaultSs.getSheetByName(sheetName)) {
    return defaultSs;
  }
  return defaultSs;
}

function readDetailHalteSheetForDate_(ssPramujasa, tanggal, masterHalteIndex) {
  var compact = String(tanggal || "").replace(/-/g, "");
  var sheetCandidates = ["DETAIL_" + compact, "DETAIL_" + tanggal];
  var rows = readSheetObjects_(ssPramujasa, sheetCandidates, false);
  var out = [];
  var seenIdDetail = {};
  var cats = ["UMUM", "PELAJAR", "BURUH", "LANSIA", "VETERAN", "DISABILITAS"];

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];

    var idDetailRaw = trimStr_(getField_(r, ["ID_DETAIL"]));
    if (!idDetailRaw || idDetailRaw.toUpperCase() === "ID_DETAIL") continue;
    if (seenIdDetail[idDetailRaw]) continue;
    seenIdDetail[idDetailRaw] = true;

    var idPerjalanan = trimStr_(getField_(r, ["ID_PERJALANAN"])).toUpperCase();
    if (!idPerjalanan) continue;

    var rawNamaHalte = getField_(r, ["NAMA_HALTE", "HALTE_NAMA", "NM_HALTE", "NAMA_LOKASI"]);
    var rawIdHalte = getField_(r, ["ID_HALTE", "KODE_HALTE", "HALTE", "ID_LOKASI", "LOKASI"]);
    var halteName = resolveHalteName_(rawNamaHalte, rawIdHalte, masterHalteIndex);

    var katTotal = {};
    var tunaiKat = {};
    var nontunaiKat = {};
    var tunaiPure = {};
    var manualPure = {};

    for (var c = 0; c < cats.length; c++) {
      var cat = cats[c];
      var ntAliases = ["NONTUNAI_" + cat, "NON_TUNAI_" + cat, "NONTUNAI__" + cat];
      var tVal = toNum_(getField_(r, ["TUNAI_" + cat]));
      var mVal = toNum_(getField_(r, ["MANUAL_" + cat]));
      var ntVal = toNum_(getField_(r, ntAliases));

      tunaiPure[cat] = tVal;
      manualPure[cat] = mVal;
      tunaiKat[cat] = tVal + mVal;
      nontunaiKat[cat] = ntVal;
      // PPT tidak dijumlahkan lagi karena sudah termasuk dalam TUNAI/NONTUNAI/MANUAL
      katTotal[cat] = tVal + mVal + ntVal;
    }

    var turun = toNum_(getField_(r, ["TOTAL_TURUN", "TURUN", "TURUN_PNP", "PNP_TURUN", "JUMLAH_TURUN", "PENUMPANG_TURUN", "JML_TURUN"]));

    out.push({
      id_perjalanan: idPerjalanan,
      shift: trimStr_(getField_(r, ["SHIFT"])),
      detail: {
        id_halte: trimStr_(rawIdHalte).toUpperCase(),
        halte: halteName,
        nama_halte: halteName,
        umum: katTotal["UMUM"],
        pelajar: katTotal["PELAJAR"],
        buruh: katTotal["BURUH"],
        lansia: katTotal["LANSIA"],
        veteran: katTotal["VETERAN"],
        disabilitas: katTotal["DISABILITAS"],
        turun: turun,
        tunai_kat: tunaiKat,
        nontunai_kat: nontunaiKat,
        tunai_pure: tunaiPure,
        manual_pure: manualPure
      }
    });
  }

  return out;
}

function buildKategoriFromDetail_(detailByTripId) {
  var out = {};
  var keys = ["UMUM", "PELAJAR", "BURUH", "LANSIA", "VETERAN", "DISABILITAS"];
  for (var tripId in detailByTripId) {
    if (!detailByTripId.hasOwnProperty(tripId)) continue;
    var list = detailByTripId[tripId];
    var tunai = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
    var nontunai = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
    var tunaiPure = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
    var manualPure = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
    var total = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
    var totalSum = 0;

    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      for (var k = 0; k < keys.length; k++) {
        var key = keys[k];
        var low = key.toLowerCase();
        var tKatVal = d.tunai_kat ? toNum_(d.tunai_kat[key]) : toNum_(d[low]);
        var ntKatVal = d.nontunai_kat ? toNum_(d.nontunai_kat[key]) : 0;
        var tPureVal = d.tunai_pure ? toNum_(d.tunai_pure[key]) : tKatVal;
        var mPureVal = d.manual_pure ? toNum_(d.manual_pure[key]) : 0;

        tunai[key] += tKatVal;
        nontunai[key] += ntKatVal;
        tunaiPure[key] += tPureVal;
        manualPure[key] += mPureVal;
        total[key] += (tKatVal + ntKatVal);
        totalSum += (tKatVal + ntKatVal);
      }
    }
    out[tripId] = {
      tunai: tunai,
      nontunai: nontunai,
      tunaiPure: tunaiPure,
      manualPure: manualPure,
      total: total,
      totalSum: totalSum
    };
  }
  return out;
}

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
  if (!id) return null;
  return SpreadsheetApp.openById(id);
}

function collectSpreadsheetsInFolder_(folderId, maxDepth) {
  var out = [];
  if (!folderId || typeof DriveApp === "undefined") return out;
  var limitDepth = typeof maxDepth === "number" ? maxDepth : 3;
  var seenIds = {};

  function walk(fid, depth) {
    var folder = DriveApp.getFolderById(fid);
    var files = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
    while (files.hasNext()) {
      var f = files.next();
      var id = f.getId();
      if (!seenIds[id]) {
        seenIds[id] = true;
        out.push({ id: id, name: f.getName() });
      }
    }
    if (depth < limitDepth) {
      var subFolders = folder.getFolders();
      while (subFolders.hasNext()) {
        var sf = subFolders.next();
        walk(sf.getId(), depth + 1);
      }
    }
  }

  try {
    walk(folderId, 0);
  } catch (e) {
    // Kembalikan hasil yang terkumpul atau kosong jika akses folder gagal
  }

  out.sort(function (a, b) {
    if (a.name < b.name) return -1;
    if (a.name > b.name) return 1;
    return 0;
  });
  return out;
}

function matchMonthFileName_(nameStr, yyyy, mm, ym) {
  var upper = String(nameStr || "").toUpperCase();
  if (upper.indexOf(ym) !== -1 || upper.indexOf(yyyy + "-" + mm) !== -1) return true;
  var monthsId = [
    "", "JANUARI", "FEBRUARI", "MARET", "APRIL", "MEI", "JUNI",
    "JULI", "AGUSTUS", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DESEMBER"
  ];
  var mIdx = parseInt(mm, 10) || 0;
  if (mIdx >= 1 && mIdx <= 12 && upper.indexOf(monthsId[mIdx]) !== -1 && upper.indexOf(yyyy) !== -1) {
    return true;
  }
  return false;
}

function spreadsheetHasMonthData_(ss, yyyyMm) {
  try {
    var sh = ss.getSheetByName("DATA_OPERASIONAL") || ss.getSheetByName("DATA_MANIFEST");
    if (!sh || sh.getLastRow() < 2) return false;
    var lastRow = Math.min(sh.getLastRow(), 500);
    var headers = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
    var tglCol = -1;
    for (var c = 0; c < headers.length; c++) {
      var h = normalizeHeader_(headers[c]);
      if (h === "TANGGAL_OPERASIONAL" || h === "TANGGAL") {
        tglCol = c + 1;
        break;
      }
    }
    if (tglCol < 1) return false;
    var vals = sh.getRange(2, tglCol, lastRow - 1, 1).getValues();
    for (var r = 0; r < vals.length; r++) {
      var dStr = normalizeDateStr_(formatCellValue_(vals[r][0]));
      if (dStr && dStr.slice(0, 7) === yyyyMm) return true;
    }
  } catch (err) {}
  return false;
}

function getOperasionalSpreadsheetForDate_(targetDate, createIfMissing) {
  var cleanDate = normalizeDateStr_(targetDate || "");
  if (!cleanDate) {
    cleanDate = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd");
  }
  var yyyy = cleanDate.slice(0, 4);
  var mm = cleanDate.slice(5, 7);
  var ym = yyyy + mm;
  var yyyyMm = yyyy + "-" + mm;

  var files = collectSpreadsheetsInFolder_(CONFIG.FOLDER_IDS.DB_OPERASIONAL, 3);
  for (var i = 0; i < files.length; i++) {
    if (matchMonthFileName_(files[i].name, yyyy, mm, ym)) {
      return SpreadsheetApp.openById(files[i].id);
    }
  }

  var fallback = null;
  try {
    fallback = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_OPERASIONAL);
    var fbName = String(fallback.getName() || "");
    var fbMatch = fbName.match(/(20\d{4})/);
    if (matchMonthFileName_(fbName, yyyy, mm, ym)) {
      return fallback;
    }
    if (!createIfMissing && (!fbMatch || fbMatch[1] === ym)) {
      return fallback;
    }
    if (!fbMatch && spreadsheetHasMonthData_(fallback, yyyyMm)) {
      return fallback;
    }
  } catch (errFb) {}

  if (createIfMissing && CONFIG.FOLDER_IDS.DB_OPERASIONAL && typeof DriveApp !== "undefined") {
    try {
      var root = DriveApp.getFolderById(CONFIG.FOLDER_IDS.DB_OPERASIONAL);
      var yearFolder = null;
      var yearFolders = root.getFolders();
      while (yearFolders.hasNext()) {
        var yf = yearFolders.next();
        if (trimStr_(yf.getName()).indexOf(yyyy) !== -1) {
          yearFolder = yf;
          break;
        }
      }
      if (!yearFolder) {
        yearFolder = root.createFolder(yyyy);
      }
      var newSs = SpreadsheetApp.create("DB_OPERASIONAL_" + ym);
      var newFile = DriveApp.getFileById(newSs.getId());
      yearFolder.addFile(newFile);
      try {
        DriveApp.getRootFolder().removeFile(newFile);
      } catch (errMove) {}
      ensureSheetWithHeaders_(newSs, "DATA_MANIFEST", MANIFEST_HEADERS);
      ensureSheetWithHeaders_(newSs, "DATA_OPERASIONAL", OPERASIONAL_HEADERS);
      var defaultSh = newSs.getSheetByName("Sheet1");
      if (defaultSh && newSs.getSheets().length > 1) {
        try {
          newSs.deleteSheet(defaultSh);
        } catch (errDel) {}
      }
      return newSs;
    } catch (errCreate) {}
  }

  return fallback || openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_OPERASIONAL);
}

function filterFolderFilesByDate_(files, targetDate) {
  if (!targetDate) return files;
  var compact = String(targetDate || "").replace(/-/g, "");
  if (compact.length < 6) return files;
  var ym = compact.slice(0, 6);
  var filtered = [];
  for (var i = 0; i < files.length; i++) {
    var f = files[i];
    var m = String(f.name || "").match(/(20\d{4})/);
    if (!m || m[1] === ym) {
      filtered.push(f);
    }
  }
  return filtered.length > 0 ? filtered : files;
}

function readSheetObjectsFromFolder_(folderId, fallbackSsId, candidateNames, fallbackToFirstSheet, targetDate) {
  var rows = [];
  var files = collectSpreadsheetsInFolder_(folderId, 3);
  files = filterFolderFilesByDate_(files, targetDate);

  for (var i = 0; i < files.length; i++) {
    try {
      var ss = openReadOnlySpreadsheet_(files[i].id);
      var part = readSheetObjects_(ss, candidateNames, fallbackToFirstSheet);
      for (var r = 0; r < part.length; r++) {
        rows.push(part[r]);
      }
    } catch (e) {
      // Abaikan file yang gagal dibaca agar file lain tetap terproses
    }
  }

  if (rows.length === 0 && fallbackSsId) {
    try {
      var fbSs = openReadOnlySpreadsheet_(fallbackSsId);
      return readSheetObjects_(fbSs, candidateNames, fallbackToFirstSheet);
    } catch (e2) {
      return [];
    }
  }
  return rows;
}

function readSheetObjects_(ss, candidateNames, fallbackToFirstSheet) {
  if (!ss) return [];
  var sheet = null;
  for (var i = 0; i < candidateNames.length; i++) {
    sheet = ss.getSheetByName(candidateNames[i]);
    if (sheet) break;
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
    var dispRow = displayValues[r];
    var hasAnyValue = false;
    var obj = {};
    for (var col = 0; col < headers.length; col++) {
      var hKey = headers[col];
      if (!hKey) continue;
      var cellVal = formatCellValue_(row[col], dispRow ? dispRow[col] : "");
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
  if (val instanceof Date) {
    if (val.getFullYear() <= 1900) {
      var dispTime = extractValidTimeStr_(displayVal);
      if (dispTime) return dispTime;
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
    var arm = trimStr_(getField_(r, ["ARMADA", "KODE_BUS", "NO_LAMBUNG", "LAMBUNG"])).toUpperCase();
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
    var arm = trimStr_(getField_(r, ["ID_ARMADA", "ARMADA", "NO_LAMBUNG", "LAMBUNG"])).toUpperCase();
    var rit = trimStr_(getField_(r, ["ID_RIT", "RIT"])).toUpperCase();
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
    var namaPos = trimStr_(getField_(r, ["NAMA_POS", "LOKASI_POS_PPA", "POS", "LOKASI_POS"]));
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

function buildMasterHalteIndex_(rows) {
  var idx = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idHl = trimStr_(getField_(r, ["ID_HALTE", "KODE_HALTE", "HALTE", "ID_LOKASI"])).toUpperCase();
    var nmHl = trimStr_(getField_(r, ["NAMA_HALTE", "HALTE_NAMA", "NM_HALTE", "NAMA_LOKASI"]));
    if (idHl && nmHl) idx[idHl] = nmHl;
  }
  return idx;
}

function resolveHalteName_(rawNama, rawId, masterHalteIndex) {
  var nama = trimStr_(rawNama);
  if (nama) {
    return (masterHalteIndex && masterHalteIndex[nama.toUpperCase()]) || nama;
  }
  var idStr = trimStr_(rawId);
  if (idStr) {
    return (masterHalteIndex && masterHalteIndex[idStr.toUpperCase()]) || idStr;
  }
  return "Halte";
}

function normalizeArahCode_(val) {
  var s = trimStr_(val).toUpperCase();
  if (s === "BK-BP" || s === "BK_BP") return "BUKATEJA - BULUPITU";
  if (s === "BP-BK" || s === "BP_BK") return "BULUPITU - BUKATEJA";
  return s;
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

function toMoneyNum_(val) {
  if (val === undefined || val === null || val === "") return 0;
  if (typeof val === "number") return isNaN(val) ? 0 : val;
  var cleaned = trimStr_(val).replace(/rp/gi, "").replace(/\s+/g, "");
  if (/^-?\d{1,3}(?:[.,]\d{3})+$/.test(cleaned)) {
    var n = Number(cleaned.replace(/[.,]/g, ""));
    return isNaN(n) ? 0 : n;
  }
  var digits = cleaned.replace(/[^\d-]/g, "");
  var parsed = Number(digits);
  return isNaN(parsed) ? 0 : parsed;
}

function toNullableNum_(val) {
  if (val === undefined || val === null || val === "") return null;
  var n = Number(val);
  return isNaN(n) ? null : n;
}

function parseDurationMinutes_(val, maxReasonable) {
  if (val === undefined || val === null || val === "") return null;
  if (typeof val === "number") {
    if (isNaN(val) || (maxReasonable && val > maxReasonable)) return null;
    return val;
  }
  var s = trimStr_(val);
  if (!s || s === "-" || s.toUpperCase() === "NULL") return null;

  var mJam = s.match(/^(\d+(?:[.,]\d+)?)\s*jam(?:\s*(\d+(?:[.,]\d+)?)\s*(?:menit|mnt|min|m)?)?$/i);
  if (mJam) {
    var jv = parseFloat(mJam[1].replace(",", "."));
    var mv = mJam[2] ? parseFloat(mJam[2].replace(",", ".")) : 0;
    if (!isNaN(jv) && !isNaN(mv)) {
      var tot = Math.round((jv * 60 + mv) * 10) / 10;
      return maxReasonable && tot > maxReasonable ? null : tot;
    }
  }

  var mLead = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:menit|mnt|min|m)\b/i);
  if (mLead) {
    var nl = parseFloat(mLead[1].replace(",", "."));
    return isNaN(nl) || (maxReasonable && nl > maxReasonable) ? null : nl;
  }

  var mPure = s.match(/^([+-]?\d+(?:[.,]\d+)?)$/);
  if (mPure) {
    var np = parseFloat(mPure[1].replace(",", "."));
    return isNaN(np) || (maxReasonable && np > maxReasonable) ? null : np;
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

function normPool_(val) {
  var s = trimStr_(val).toUpperCase();
  if (!s) return "";
  if (s === "BK" || s.indexOf("BUKATEJA") !== -1) return "BK";
  if (s === "BP" || s.indexOf("BULUPITU") !== -1) return "BP";
  return s;
}

function extractDateFromId_(idStr) {
  var main = String(idStr || "").split("-GANTI-")[0] || "";
  var m = main.match(/(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
  return m ? (m[1] + "-" + m[2] + "-" + m[3]) : "";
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
    var a = parseInt(slash[1], 10);
    var b = parseInt(slash[2], 10);
    if (a > 12) {
      return slash[3] + "-" + ("0" + b).slice(-2) + "-" + ("0" + a).slice(-2);
    }
    return slash[3] + "-" + ("0" + a).slice(-2) + "-" + ("0" + b).slice(-2);
  }
  return "";
}

function extractValidTimeStr_(val) {
  var s = trimStr_(val);
  if (!s) return "";
  var m = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i);
  if (!m) return "";
  var hh = parseInt(m[1], 10);
  var mm = parseInt(m[2], 10);
  var ap = m[3] ? String(m[3]).toUpperCase() : "";
  if (ap === "PM" && hh < 12) hh += 12;
  if (ap === "AM" && hh === 12) hh = 0;
  if (isNaN(hh) || isNaN(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) return "";
  return ("0" + hh).slice(-2) + ":" + ("0" + mm).slice(-2);
}

function normalizeTimeStr_(val) {
  var valid = extractValidTimeStr_(val);
  return valid || trimStr_(val);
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

function buildSimpleIdNameIndex_(rows, idAliases, nameAliases) {
  var idx = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idVal = trimStr_(getField_(r, idAliases)).toUpperCase();
    var nmVal = trimStr_(getField_(r, nameAliases));
    if (idVal && nmVal) idx[idVal] = nmVal;
  }
  return idx;
}

function formatMasterList_(rows, idAliases, nameAliases, extraStatusAliases) {
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idVal = trimStr_(getField_(r, idAliases));
    var nmVal = trimStr_(getField_(r, nameAliases));
    var stVal = extraStatusAliases ? trimStr_(getField_(r, extraStatusAliases)).toUpperCase() : "AKTIF";
    var poolVal = normPool_(getField_(r, ["AWAL_OPERASIONAL", "AWAL_OPERSIONAL"]));
    if (!idVal && !nmVal) continue;
    var obj = {
      id: idVal || nmVal,
      nama: nmVal || idVal,
      status: stVal || "AKTIF"
    };
    if (poolVal) obj.awal_operasional = poolVal;
    out.push(obj);
  }
  return out;
}

function verifyManifestCaller_(authObj) {
  var username = trimStr_(authObj && authObj.username ? authObj.username : "");
  var role = trimStr_(authObj && authObj.role ? authObj.role : "");
  if (username) {
    var ssMaster = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.MASTER_DB);
    var users = readSheetObjects_(ssMaster, CONFIG.SHEETS.USER_LOGIN, false);
    for (var i = 0; i < users.length; i++) {
      var rowUser = trimStr_(getField_(users[i], ["USERNAME", "USER_NAME", "USER", "ID_USER"]));
      if (rowUser.toLowerCase() === username.toLowerCase()) {
        var rowRole = trimStr_(getField_(users[i], ["ROLE", "PERAN", "HAK_AKSES", "LEVEL"]));
        if (!isAllowedDashboardRole_(rowRole)) {
          return { ok: false, message: "Akses ditolak. Akun " + username + " bukan KOORLAY atau ADMIN_KANTOR." };
        }
        return { ok: true, actor: rowUser, role: rowRole.toUpperCase() };
      }
    }
  }
  if (!isAllowedDashboardRole_(role)) {
    return { ok: false, message: "Akses ditolak. Hanya KOORLAY atau ADMIN_KANTOR yang berhak mengubah DATA_MANIFEST." };
  }
  return { ok: true, actor: username || role, role: role.toUpperCase() };
}

function encodeLocPair_(k1, v1, k2, v2) {
  var a = trimStr_(v1);
  var b = trimStr_(v2);
  if (!a && !b) return "";
  return k1 + "=" + a + "|" + k2 + "=" + b;
}

function decodeLocPair_(raw, k1, k2) {
  var s = trimStr_(raw);
  var out = {};
  out[k1] = "";
  out[k2] = "";
  if (!s) return out;
  if (s.indexOf("=") !== -1) {
    var parts = s.split("|");
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split("=");
      if (kv.length >= 2) {
        var key = trimStr_(kv[0]).toUpperCase();
        var val = trimStr_(kv.slice(1).join("="));
        if (key === k1 || key === k2) out[key] = val;
      }
    }
    return out;
  }
  out[k1] = s;
  out[k2] = s;
  return out;
}

function extractPpaSplit_(rawIdPpa, ppaIdx) {
  var s = trimStr_(rawIdPpa);
  if (!s || s === "-") {
    return { id_jompo: "", nama_jompo: "", id_pbg: "", nama_pbg: "" };
  }
  if (s.indexOf("JOMPO=") !== -1 || s.indexOf("PBG=") !== -1) {
    var pair = decodeLocPair_(s, "JOMPO", "PBG");
    return {
      id_jompo: pair.JOMPO,
      nama_jompo: pair.JOMPO ? (ppaIdx[pair.JOMPO.toUpperCase()] || pair.JOMPO) : "",
      id_pbg: pair.PBG,
      nama_pbg: pair.PBG ? (ppaIdx[pair.PBG.toUpperCase()] || pair.PBG) : ""
    };
  }
  var singleName = ppaIdx[s.toUpperCase()] || s;
  return {
    id_jompo: s,
    nama_jompo: singleName,
    id_pbg: s,
    nama_pbg: singleName
  };
}

function resolvePpaNames_(rawIdPpa, ppaIdx) {
  var s = trimStr_(rawIdPpa);
  if (!s || s === "-") return s;
  if (s.indexOf("JOMPO=") !== -1 || s.indexOf("PBG=") !== -1) {
    var sp = extractPpaSplit_(s, ppaIdx);
    var parts = [];
    if (sp.nama_jompo) parts.push(sp.nama_jompo + " (Jompo)");
    if (sp.nama_pbg) parts.push(sp.nama_pbg + " (Term. Pbg)");
    return parts.length > 0 ? parts.join(" · ") : s;
  }
  return ppaIdx[s.toUpperCase()] || s;
}

function resolveRitTerminals_(idArmada, idRit, masterRitIndex) {
  var arm = trimStr_(idArmada).toUpperCase();
  var rit = trimStr_(idRit).toUpperCase();
  var mr = (masterRitIndex && masterRitIndex[arm + "|" + rit]) ? masterRitIndex[arm + "|" + rit] : null;
  var termAwal = mr ? trimStr_(getField_(mr, ["TERMINAL_AWAL"])).toUpperCase() : "";
  var termAkhir = mr ? trimStr_(getField_(mr, ["TERMINAL_AKHIR"])).toUpperCase() : "";
  var arah = mr ? trimStr_(getField_(mr, ["ARAH"])).toUpperCase() : "";

  if (!termAwal && arah) {
    if (arah === "BP-BK" || arah === "BP_BK") termAwal = "BULUPITU";
    else if (arah === "BK-BP" || arah === "BK_BP") termAwal = "BUKATEJA";
  }
  if (!termAwal) {
    var armNum = parseInt(arm.replace(/\D/g, ""), 10) || 1;
    var ritNum = parseInt(rit.replace(/\D/g, ""), 10) || 1;
    var isOddRit = (ritNum % 2 === 1);
    if (armNum >= 8 && armNum <= 14) {
      termAwal = isOddRit ? "BULUPITU" : "BUKATEJA";
    } else {
      termAwal = isOddRit ? "BUKATEJA" : "BULUPITU";
    }
  }
  if (!termAkhir) {
    termAkhir = (termAwal === "BULUPITU") ? "BUKATEJA" : "BULUPITU";
  }
  return {
    terminal_awal: termAwal,
    terminal_akhir: termAkhir
  };
}

function extractPptSplit_(rawIdPpt, pptIdx) {
  var s = trimStr_(rawIdPpt);
  if (!s || s === "-") {
    return { id_bp: "", nama_bp: "", id_bk: "", nama_bk: "" };
  }
  if (s.indexOf("BP=") !== -1 || s.indexOf("BK=") !== -1) {
    var pair = decodeLocPair_(s, "BP", "BK");
    return {
      id_bp: pair.BP,
      nama_bp: pair.BP ? (pptIdx[pair.BP.toUpperCase()] || pair.BP) : "",
      id_bk: pair.BK,
      nama_bk: pair.BK ? (pptIdx[pair.BK.toUpperCase()] || pair.BK) : ""
    };
  }
  var singleName = pptIdx[s.toUpperCase()] || s;
  return {
    id_bp: s,
    nama_bp: singleName,
    id_bk: s,
    nama_bk: singleName
  };
}

function resolvePptNames_(rawIdPpt, pptIdx) {
  var s = trimStr_(rawIdPpt);
  if (!s || s === "-") return s;
  if (s.indexOf("BP=") !== -1 || s.indexOf("BK=") !== -1) {
    var sp = extractPptSplit_(s, pptIdx);
    var parts = [];
    if (sp.nama_bp) parts.push(sp.nama_bp + " (Bulupitu)");
    if (sp.nama_bk) parts.push(sp.nama_bk + " (Bukateja)");
    return parts.length > 0 ? parts.join(" · ") : s;
  }
  return pptIdx[s.toUpperCase()] || s;
}

function collectPptMasterData_(ssMaster, rawPramujasaArg, rawPpaArg, rawTimerArg) {
  var mapById = {};
  var list = [];
  var idx = {};
  function addOpt(idVal, namaVal, stVal, awalOpVal, roleLbl) {
    var id = trimStr_(idVal);
    var nama = trimStr_(namaVal) || id;
    if (!id) return;
    var key = id.toUpperCase();
    if (!mapById[key]) {
      mapById[key] = true;
      var obj = { id: id, nama: nama, status: trimStr_(stVal).toUpperCase() || "AKTIF" };
      var pool = normPool_(awalOpVal || "");
      if (pool) obj.awal_operasional = pool;
      if (roleLbl) obj.role_label = roleLbl;
      list.push(obj);
    }
    if (!idx[key]) idx[key] = nama;
  }

  var rawPramujasa = rawPramujasaArg || readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PRAMUJASA, false);
  var rawPpa = rawPpaArg || readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PETUGAS_PPA, false);
  var rawTimer = rawTimerArg || readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PETUGAS_TIMER, false);
  var rawPpt = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PETUGAS_PPT, false);
  var rawUsers = readSheetObjects_(ssMaster, CONFIG.SHEETS.USER_LOGIN, false);

  for (var pji = 0; pji < rawPramujasa.length; pji++) {
    addOpt(
      getField_(rawPramujasa[pji], ["ID_PRAMUJASA"]),
      getField_(rawPramujasa[pji], ["NAMA_PRAMUJASA"]),
      getField_(rawPramujasa[pji], ["STATUS"]),
      getField_(rawPramujasa[pji], ["AWAL_OPERASIONAL", "AWAL_OPERSIONAL"]),
      "Pramujasa"
    );
  }
  for (var pai = 0; pai < rawPpa.length; pai++) {
    addOpt(
      getField_(rawPpa[pai], ["ID_PPA"]),
      getField_(rawPpa[pai], ["NAMA_PPA"]),
      getField_(rawPpa[pai], ["STATUS"]),
      getField_(rawPpa[pai], ["AWAL_OPERASIONAL", "AWAL_OPERSIONAL"]),
      "PPA"
    );
  }
  for (var tmi = 0; tmi < rawTimer.length; tmi++) {
    addOpt(
      getField_(rawTimer[tmi], ["ID_TIMER"]),
      getField_(rawTimer[tmi], ["NAMA_TIMER"]),
      getField_(rawTimer[tmi], ["STATUS"]),
      getField_(rawTimer[tmi], ["AWAL_OPERASIONAL", "AWAL_OPERSIONAL"]),
      "Timer"
    );
  }
  for (var i = 0; i < rawPpt.length; i++) {
    addOpt(
      getField_(rawPpt[i], ["ID_PPT", "USERNAME", "ID"]),
      getField_(rawPpt[i], ["NAMA_PPT", "NAMA", "PETUGAS_PPT"]),
      getField_(rawPpt[i], ["STATUS"]),
      getField_(rawPpt[i], ["AWAL_OPERASIONAL", "AWAL_OPERSIONAL"]),
      "PPT"
    );
  }
  for (var u = 0; u < rawUsers.length; u++) {
    var role = trimStr_(getField_(rawUsers[u], ["ROLE", "PERAN", "HAK_AKSES", "LEVEL"])).toUpperCase();
    if (role.indexOf("PPT") !== -1) {
      addOpt(
        getField_(rawUsers[u], ["USERNAME", "ID_USER", "USER"]),
        getField_(rawUsers[u], ["NAMA", "NAMA_LENGKAP", "NAME"]),
        getField_(rawUsers[u], ["STATUS"]),
        "",
        "PPT"
      );
    }
  }
  return { list: list, idx: idx, seen: mapById };
}

function parseStationOfficersFromManifestRows_(manifestRows) {
  var out = {
    timer_bp_s1: "",
    timer_bp_s2: "",
    timer_bk_s1: "",
    timer_bk_s2: "",
    kasir_bp_s1: "",
    kasir_bp_s2: "",
    kasir_bk_s1: "",
    kasir_bk_s2: "",
    ppa_jompo_s1: "",
    ppa_jompo_s2: "",
    ppa_pbg_s1: "",
    ppa_pbg_s2: "",
    ppt_bp_s1: "",
    ppt_bp_s2: "",
    ppt_bk_s1: "",
    ppt_bk_s2: ""
  };
  for (var i = 0; i < manifestRows.length; i++) {
    var r = manifestRows[i];
    if (!out.timer_bp_s1 && !out.timer_bk_s1 && r.id_timer_shift1) {
      var tp1 = decodeLocPair_(r.id_timer_shift1, "BP", "BK");
      out.timer_bp_s1 = tp1.BP;
      out.timer_bk_s1 = tp1.BK;
    }
    if (!out.timer_bp_s2 && !out.timer_bk_s2 && r.id_timer_shift2) {
      var tp2 = decodeLocPair_(r.id_timer_shift2, "BP", "BK");
      out.timer_bp_s2 = tp2.BP;
      out.timer_bk_s2 = tp2.BK;
    }
    if (!out.kasir_bp_s1 && !out.kasir_bk_s1 && r.id_kasir_shift1) {
      var kp1 = decodeLocPair_(r.id_kasir_shift1, "BP", "BK");
      out.kasir_bp_s1 = kp1.BP;
      out.kasir_bk_s1 = kp1.BK;
    }
    if (!out.kasir_bp_s2 && !out.kasir_bk_s2 && r.id_kasir_shift2) {
      var kp2 = decodeLocPair_(r.id_kasir_shift2, "BP", "BK");
      out.kasir_bp_s2 = kp2.BP;
      out.kasir_bk_s2 = kp2.BK;
    }
    if (!out.ppa_jompo_s1 && !out.ppa_pbg_s1 && r.id_ppa_shift1) {
      var pp1 = decodeLocPair_(r.id_ppa_shift1, "JOMPO", "PBG");
      out.ppa_jompo_s1 = pp1.JOMPO;
      out.ppa_pbg_s1 = pp1.PBG;
    }
    if (!out.ppa_jompo_s2 && !out.ppa_pbg_s2 && r.id_ppa_shift2) {
      var pp2 = decodeLocPair_(r.id_ppa_shift2, "JOMPO", "PBG");
      out.ppa_jompo_s2 = pp2.JOMPO;
      out.ppa_pbg_s2 = pp2.PBG;
    }
    if (!out.ppt_bp_s1 && !out.ppt_bp_s2 && r.id_ppt_bulupitu) {
      var bpPair = decodeLocPair_(r.id_ppt_bulupitu, "S1", "S2");
      out.ppt_bp_s1 = bpPair.S1;
      out.ppt_bp_s2 = bpPair.S2;
    }
    if (!out.ppt_bk_s1 && !out.ppt_bk_s2 && r.id_ppt_bukateja) {
      var bkPair = decodeLocPair_(r.id_ppt_bukateja, "S1", "S2");
      out.ppt_bk_s1 = bkPair.S1;
      out.ppt_bk_s2 = bkPair.S2;
    }
    if (!out.ppt_bp_s1 && !out.ppt_bk_s1 && r.id_ppt_shift1) {
      var ppt1 = decodeLocPair_(r.id_ppt_shift1, "BP", "BK");
      out.ppt_bp_s1 = ppt1.BP;
      out.ppt_bk_s1 = ppt1.BK;
    }
    if (!out.ppt_bp_s2 && !out.ppt_bk_s2 && r.id_ppt_shift2) {
      var ppt2 = decodeLocPair_(r.id_ppt_shift2, "BP", "BK");
      out.ppt_bp_s2 = ppt2.BP;
      out.ppt_bk_s2 = ppt2.BK;
    }
  }
  return out;
}

function getManifestBundle_(params) {
  var filterTanggal = normalizeDateStr_(params.tanggal || "");
  var ssMaster = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.MASTER_DB);
  var ssOp = getOperasionalSpreadsheetForDate_(filterTanggal, false);

  var rawArmada = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_ARMADA, true);
  var rawJadwal = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_JADWAL, false);
  var rawRit = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_RIT, false);
  var rawPramudi = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PRAMUDI, false);
  var rawPramujasa = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PRAMUJASA, false);
  var rawTimer = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PETUGAS_TIMER, false);
  var rawPpa = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_PETUGAS_PPA, false);
  var rawKasir = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_KASIR, false);
  var pptData = collectPptMasterData_(ssMaster, rawPramujasa, rawPpa, rawTimer);
  var rawAdminKantor = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_ADMIN_KANTOR, false);
  var rawKoorlay = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_KOORLAY, false);

  var masterRitIndex = buildMasterRitIndex_(rawRit);

  var armadaList = [];
  for (var a = 0; a < rawArmada.length; a++) {
    var ar = rawArmada[a];
    var idArm = trimStr_(getField_(ar, ["ID_ARMADA", "ARMADA"])).toUpperCase();
    if (!idArm) continue;
    armadaList.push({
      id_armada: idArm,
      nopol: trimStr_(getField_(ar, ["NOPOL"])),
      awal_operasional: normPool_(getField_(ar, ["AWAL_OPERASIONAL"])),
      status_armada: trimStr_(getField_(ar, ["STATUS_ARMADA"])).toUpperCase(),
      status_operasi: trimStr_(getField_(ar, ["STATUS_OPERASI"])).toUpperCase()
    });
  }

  var jadwalList = [];
  for (var j = 0; j < rawJadwal.length; j++) {
    var jr = rawJadwal[j];
    var idJad = trimStr_(getField_(jr, ["ID_JADWAL"])).toUpperCase();
    if (!idJad) continue;
    jadwalList.push({
      id_jadwal: idJad,
      id_koridor: trimStr_(getField_(jr, ["ID_KORIDOR"])).toUpperCase() || "KOR01",
      id_armada: trimStr_(getField_(jr, ["ID_ARMADA", "ARMADA"])).toUpperCase(),
      id_rit: trimStr_(getField_(jr, ["ID_RIT", "RIT"])).toUpperCase(),
      pola_operasional: trimStr_(getField_(jr, ["POLA_OPERASIONAL"])).toUpperCase() || "REGULER",
      jam_berangkat: extractValidTimeStr_(getField_(jr, ["JAM_BERANGKAT"])) || trimStr_(getField_(jr, ["JAM_BERANGKAT"])),
      shift: trimStr_(getField_(jr, ["SHIFT"])).toUpperCase() || "SHIFT_1",
      status: trimStr_(getField_(jr, ["STATUS"])).toUpperCase() || "AKTIF",
      no_rit_harian: trimStr_(getField_(jr, ["NO_RIT_HARIAN"]))
    });
  }

  var manifestRowsRaw = readSheetObjects_(ssOp, CONFIG.SHEETS.DATA_MANIFEST, false);
  var operasionalRowsRaw = readSheetObjects_(ssOp, CONFIG.SHEETS.DATA_OPERASIONAL, false);

  var manifestRows = [];
  for (var m = 0; m < manifestRowsRaw.length; m++) {
    var mr = manifestRowsRaw[m];
    var idM = trimStr_(getField_(mr, ["ID_MANIFEST"]));
    var tglM = extractDateFromId_(idM) || normalizeDateStr_(getField_(mr, ["TANGGAL_OPERASIONAL", "TANGGAL"]));
    if (filterTanggal && tglM !== filterTanggal) continue;
    manifestRows.push({
      id_manifest: idM,
      tanggal_operasional: tglM,
      id_koridor: trimStr_(getField_(mr, ["ID_KORIDOR"])).toUpperCase() || "KOR01",
      id_armada: trimStr_(getField_(mr, ["ID_ARMADA"])).toUpperCase(),
      pola_operasional: trimStr_(getField_(mr, ["POLA_OPERASIONAL"])).toUpperCase() || "REGULER",
      id_pramudi: trimStr_(getField_(mr, ["ID_PRAMUDI"])),
      id_timer_shift1: trimStr_(getField_(mr, ["ID_TIMER_SHIFT1"])),
      id_timer_shift2: trimStr_(getField_(mr, ["ID_TIMER_SHIFT2"])),
      id_pramujasa_shift1: trimStr_(getField_(mr, ["ID_PRAMUJASA_SHIFT1"])),
      id_pramujasa_shift2: trimStr_(getField_(mr, ["ID_PRAMUJASA_SHIFT2"])),
      id_kasir_shift1: trimStr_(getField_(mr, ["ID_KASIR_SHIFT1"])),
      id_kasir_shift2: trimStr_(getField_(mr, ["ID_KASIR_SHIFT2"])),
      id_ppa_shift1: trimStr_(getField_(mr, ["ID_PPA_SHIFT1"])),
      id_ppa_shift2: trimStr_(getField_(mr, ["ID_PPA_SHIFT2"])),
      id_ppt_bulupitu: trimStr_(getField_(mr, ["ID_PPT_BULUPITU"])),
      id_ppt_bukateja: trimStr_(getField_(mr, ["ID_PPT_BUKATEJA"])),
      id_ppt_shift1: trimStr_(getField_(mr, ["ID_PPT_SHIFT1"])),
      id_ppt_shift2: trimStr_(getField_(mr, ["ID_PPT_SHIFT2"])),
      status_generate: trimStr_(getField_(mr, ["STATUS_GENERATE"])),
      status_operasional: trimStr_(getField_(mr, ["STATUS_OPERASIONAL"])),
      created_at: trimStr_(getField_(mr, ["CREATED_AT"])),
      update_at: trimStr_(getField_(mr, ["UPDATE_AT"])),
      created_by: trimStr_(getField_(mr, ["CREATED_BY"])),
      update_by: trimStr_(getField_(mr, ["UPDATE_BY"])),
      keterangan: trimStr_(getField_(mr, ["KETERANGAN"]))
    });
  }

  var pramudiIdx = buildMasterPramudiIndex_(rawPramudi);
  var pramujasaIdx = buildSimpleIdNameIndex_(rawPramujasa, ["ID_PRAMUJASA"], ["NAMA_PRAMUJASA"]);
  var timerIdx = buildSimpleIdNameIndex_(rawTimer, ["ID_TIMER"], ["NAMA_TIMER"]);
  var ppaIdx = buildSimpleIdNameIndex_(rawPpa, ["ID_PPA"], ["NAMA_PPA"]);
  var kasirIdx = buildSimpleIdNameIndex_(rawKasir, ["ID_KASIR"], ["NAMA_KASIR"]);
  var pptIdx = pptData.idx;

  for (var pm = 0; pm < manifestRows.length; pm++) {
    var bpPairM = decodeLocPair_(manifestRows[pm].id_ppt_bulupitu, "S1", "S2");
    var bkPairM = decodeLocPair_(manifestRows[pm].id_ppt_bukateja, "S1", "S2");
    var ps1 = decodeLocPair_(manifestRows[pm].id_ppt_shift1, "BP", "BK");
    var ps2 = decodeLocPair_(manifestRows[pm].id_ppt_shift2, "BP", "BK");
    var candidatesPpt = [bpPairM.S1, bpPairM.S2, bkPairM.S1, bkPairM.S2, ps1.BP, ps1.BK, ps2.BP, ps2.BK];
    for (var cp = 0; cp < candidatesPpt.length; cp++) {
      var cand = trimStr_(candidatesPpt[cp]);
      if (cand && !pptData.seen[cand.toUpperCase()]) {
        pptData.seen[cand.toUpperCase()] = true;
        pptData.list.push({ id: cand, nama: pptIdx[cand.toUpperCase()] || cand, status: "AKTIF", role_label: "PPT" });
      }
    }
  }

  var operasionalRows = [];
  for (var o = 0; o < operasionalRowsRaw.length; o++) {
    var orw = operasionalRowsRaw[o];
    var idP = trimStr_(getField_(orw, ["ID_PERJALANAN"])).toUpperCase();
    var tglO = extractDateFromId_(idP) || normalizeDateStr_(getField_(orw, ["TANGGAL_OPERASIONAL", "TANGGAL"]));
    if (filterTanggal && tglO !== filterTanggal) continue;
    var opArm = trimStr_(getField_(orw, ["ID_ARMADA"])).toUpperCase();
    var opRit = trimStr_(getField_(orw, ["ID_RIT"])).toUpperCase();
    var termInfo = resolveRitTerminals_(opArm, opRit, masterRitIndex);
    var idPr = trimStr_(getField_(orw, ["ID_PRAMUDI"]));
    var idPj = trimStr_(getField_(orw, ["ID_PRAMUJASA"]));
    var idTm = trimStr_(getField_(orw, ["ID_TIMER"]));
    var idKs = trimStr_(getField_(orw, ["ID_KASIR"]));
    var idPp = trimStr_(getField_(orw, ["ID_PPA"]));
    var idPptBp = trimStr_(getField_(orw, ["ID_PPT_BULUPITU"]));
    var idPptBk = trimStr_(getField_(orw, ["ID_PPT_BUKATEJA"]));
    var idPpt = trimStr_(getField_(orw, ["ID_PPT", "PPT"])) || ((idPptBp || idPptBk) ? ("BP=" + idPptBp + "|BK=" + idPptBk) : "");
    var ppaSplit = extractPpaSplit_(idPp, ppaIdx);
    var pptSplit = (idPptBp || idPptBk)
      ? {
          id_bp: idPptBp,
          nama_bp: idPptBp ? (pptIdx[idPptBp.toUpperCase()] || idPptBp) : "",
          id_bk: idPptBk,
          nama_bk: idPptBk ? (pptIdx[idPptBk.toUpperCase()] || idPptBk) : ""
        }
      : extractPptSplit_(idPpt, pptIdx);
    operasionalRows.push({
      id_perjalanan: idP,
      id_manifest: trimStr_(getField_(orw, ["ID_MANIFEST"])),
      tanggal_operasional: tglO,
      id_koridor: trimStr_(getField_(orw, ["ID_KORIDOR"])).toUpperCase() || "KOR01",
      id_jadwal: trimStr_(getField_(orw, ["ID_JADWAL"])).toUpperCase(),
      id_armada: opArm,
      id_rit: opRit,
      id_rit_harian: trimStr_(getField_(orw, ["ID_RIT_HARIAN"])),
      pola_operasional: trimStr_(getField_(orw, ["POLA_OPERASIONAL"])).toUpperCase(),
      terminal_awal: termInfo.terminal_awal,
      terminal_akhir: termInfo.terminal_akhir,
      jam_berangkat: extractValidTimeStr_(getField_(orw, ["JAM_BERANGKAT"])) || trimStr_(getField_(orw, ["JAM_BERANGKAT"])),
      id_pramudi: idPr,
      nama_pramudi: pramudiIdx[idPr.toUpperCase()] || idPr,
      id_pramujasa: idPj,
      nama_pramujasa: pramujasaIdx[idPj.toUpperCase()] || idPj,
      id_timer: idTm,
      nama_timer: timerIdx[idTm.toUpperCase()] || idTm,
      id_kasir: idKs,
      nama_kasir: kasirIdx[idKs.toUpperCase()] || idKs,
      id_ppa: idPp,
      nama_ppa: resolvePpaNames_(idPp, ppaIdx),
      id_ppa_jompo: ppaSplit.id_jompo,
      nama_ppa_jompo: ppaSplit.nama_jompo,
      id_ppa_purbalingga: ppaSplit.id_pbg,
      nama_ppa_purbalingga: ppaSplit.nama_pbg,
      id_ppt: idPpt,
      nama_ppt: resolvePptNames_(idPpt, pptIdx),
      id_ppt_bulupitu: pptSplit.id_bp,
      id_ppt_bukateja: pptSplit.id_bk,
      id_ppt_bp: pptSplit.id_bp,
      nama_ppt_bp: pptSplit.nama_bp,
      id_ppt_bk: pptSplit.id_bk,
      nama_ppt_bk: pptSplit.nama_bk,
      status_perjalanan: trimStr_(getField_(orw, ["STATUS_PERJALANAN"])).toUpperCase() || "TERJADWAL",
      keterangan: trimStr_(getField_(orw, ["KETERANGAN"])),
      created_at: trimStr_(getField_(orw, ["CREATED_AT"])),
      created_by: trimStr_(getField_(orw, ["CREATED_BY"])),
      updated_at: trimStr_(getField_(orw, ["UPDATED_AT"])),
      updated_by: trimStr_(getField_(orw, ["UPDATED_BY"])),
      status_ai: trimStr_(getField_(orw, ["STATUS_AI"]))
    });
  }

  return {
    tanggal: filterTanggal,
    station_officers: parseStationOfficersFromManifestRows_(manifestRows),
    masters: {
      armada: armadaList,
      jadwal: jadwalList,
      rit: rawRit,
      pramudi: formatMasterList_(rawPramudi, ["ID_PRAMUDI"], ["NAMA_PRAMUDI"], ["STATUS"]),
      pramujasa: formatMasterList_(rawPramujasa, ["ID_PRAMUJASA"], ["NAMA_PRAMUJASA"], ["STATUS"]),
      timer: formatMasterList_(rawTimer, ["ID_TIMER"], ["NAMA_TIMER"], ["STATUS"]),
      ppa: formatMasterList_(rawPpa, ["ID_PPA"], ["NAMA_PPA"], ["STATUS"]),
      kasir: formatMasterList_(rawKasir, ["ID_KASIR"], ["NAMA_KASIR"], ["STATUS"]),
      ppt: pptData.list,
      admin_kantor: formatMasterList_(rawAdminKantor, ["ID_ADMIN_KANTOR"], ["NAMA_ADMIN_KANTOR"], ["STATUS"]),
      koorlay: formatMasterList_(rawKoorlay, ["ID_KOORLAY"], ["NAMA_KOORLAY"], ["STATUS"])
    },
    manifest_rows: manifestRows,
    operasional_rows: operasionalRows
  };
}

function getOperasionalForApps_(params) {
  var tanggal = normalizeDateStr_(params.tanggal || "");
  if (!tanggal) {
    tanggal = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd");
  }
  var shiftFilter = normalizeShift_(params.shift || "");
  var armadaFilter = trimStr_(params.id_armada || params.armada || "").toUpperCase();
  var includeBatal = trimStr_(params.include_batal || "") === "1";

  var bundle = getManifestBundle_({ tanggal: tanggal });
  var jadwalShiftMap = {};
  for (var j = 0; j < bundle.masters.jadwal.length; j++) {
    var jd = bundle.masters.jadwal[j];
    jadwalShiftMap[jd.pola_operasional + "|" + jd.id_armada + "|" + jd.id_rit] = jd.shift;
  }

  var items = [];
  for (var i = 0; i < bundle.operasional_rows.length; i++) {
    var r = bundle.operasional_rows[i];
    if (!includeBatal && r.status_perjalanan === "BATAL") continue;
    if (armadaFilter && r.id_armada !== armadaFilter) continue;
    var rowShiftRaw = jadwalShiftMap[r.pola_operasional + "|" + r.id_armada + "|" + r.id_rit] ||
      (parseInt(String(r.id_rit).replace(/\D/g, ""), 10) >= 5 ? "SHIFT_2" : "SHIFT_1");
    if (shiftFilter && normalizeShift_(rowShiftRaw) !== shiftFilter) continue;
    items.push({
      id_perjalanan: r.id_perjalanan,
      id_manifest: r.id_manifest,
      tanggal_operasional: r.tanggal_operasional,
      id_koridor: r.id_koridor,
      id_jadwal: r.id_jadwal,
      id_armada: r.id_armada,
      id_rit: r.id_rit,
      id_rit_harian: r.id_rit_harian,
      pola_operasional: r.pola_operasional,
      terminal_awal: r.terminal_awal,
      terminal_akhir: r.terminal_akhir,
      shift: normalizeShift_(rowShiftRaw),
      jam_berangkat: r.jam_berangkat,
      id_pramudi: r.id_pramudi,
      nama_pramudi: r.nama_pramudi,
      id_pramujasa: r.id_pramujasa,
      nama_pramujasa: r.nama_pramujasa,
      id_timer: r.id_timer,
      nama_timer: r.nama_timer,
      id_kasir: r.id_kasir,
      nama_kasir: r.nama_kasir,
      id_ppa: r.id_ppa,
      nama_ppa: r.nama_ppa,
      id_ppa_jompo: r.id_ppa_jompo,
      nama_ppa_jompo: r.nama_ppa_jompo,
      id_ppa_purbalingga: r.id_ppa_purbalingga,
      nama_ppa_purbalingga: r.nama_ppa_purbalingga,
      id_ppt: r.id_ppt,
      nama_ppt: r.nama_ppt,
      id_ppt_bulupitu: r.id_ppt_bulupitu,
      id_ppt_bukateja: r.id_ppt_bukateja,
      id_ppt_bp: r.id_ppt_bp,
      nama_ppt_bp: r.nama_ppt_bp,
      id_ppt_bk: r.id_ppt_bk,
      nama_ppt_bk: r.nama_ppt_bk,
      status_perjalanan: r.status_perjalanan,
      keterangan: r.keterangan
    });
  }

  return {
    tanggal: tanggal,
    total: items.length,
    items: items
  };
}

function handleManifestSave_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var authCheck = verifyManifestCaller_(payload.auth);
    if (!authCheck.ok) {
      return { status: "error", message: authCheck.message };
    }

    var tanggal = normalizeDateStr_(payload.tanggal || "");
    if (!tanggal) {
      return { status: "error", message: "TANGGAL_OPERASIONAL wajib diisi (format YYYY-MM-DD)." };
    }
    var compactDate = tanggal.replace(/-/g, "");
    var pola = trimStr_(payload.pola_operasional || "REGULER").toUpperCase();
    var koridor = trimStr_(payload.id_koridor || "KOR01").toUpperCase();
    var entries = payload.entries || [];
    if (!entries || entries.length === 0) {
      return { status: "error", message: "Minimal 1 armada manifest wajib diisi." };
    }

    var so = payload.station_officers || {};
    var soTimerS1 = (so.timer_bp_s1 || so.timer_bk_s1) ? encodeLocPair_("BP", so.timer_bp_s1, "BK", so.timer_bk_s1) : "";
    var soTimerS2 = (so.timer_bp_s2 || so.timer_bk_s2) ? encodeLocPair_("BP", so.timer_bp_s2, "BK", so.timer_bk_s2) : "";
    var soKasirS1 = (so.kasir_bp_s1 || so.kasir_bk_s1) ? encodeLocPair_("BP", so.kasir_bp_s1, "BK", so.kasir_bk_s1) : "";
    var soKasirS2 = (so.kasir_bp_s2 || so.kasir_bk_s2) ? encodeLocPair_("BP", so.kasir_bp_s2, "BK", so.kasir_bk_s2) : "";
    var soPpaS1 = (so.ppa_jompo_s1 || so.ppa_pbg_s1) ? encodeLocPair_("JOMPO", so.ppa_jompo_s1, "PBG", so.ppa_pbg_s1) : "";
    var soPpaS2 = (so.ppa_jompo_s2 || so.ppa_pbg_s2) ? encodeLocPair_("JOMPO", so.ppa_jompo_s2, "PBG", so.ppa_pbg_s2) : "";
    var soPptBp = (so.ppt_bp_s1 || so.ppt_bp_s2) ? encodeLocPair_("S1", so.ppt_bp_s1, "S2", so.ppt_bp_s2) : "";
    var soPptBk = (so.ppt_bk_s1 || so.ppt_bk_s2) ? encodeLocPair_("S1", so.ppt_bk_s1, "S2", so.ppt_bk_s2) : "";

    var nowIso = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm:ss");
    var actor = trimStr_(payload.created_by || authCheck.actor || "ADMIN_KANTOR");

    var ssMaster = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.MASTER_DB);
    var rawJadwal = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_JADWAL, false);
    var rawRit = readSheetObjects_(ssMaster, CONFIG.SHEETS.MASTER_RIT, false);
    var masterRitIndex = buildMasterRitIndex_(rawRit);

    // Filter MASTER_JADWAL by POLA_OPERASIONAL + STATUS AKTIF
    var jadwalByArmada = {};
    for (var j = 0; j < rawJadwal.length; j++) {
      var jr = rawJadwal[j];
      var jPola = trimStr_(getField_(jr, ["POLA_OPERASIONAL"])).toUpperCase();
      var jStatus = trimStr_(getField_(jr, ["STATUS"])).toUpperCase();
      if (jPola !== pola) continue;
      if (jStatus && jStatus !== "AKTIF") continue;
      var jArm = trimStr_(getField_(jr, ["ID_ARMADA", "ARMADA"])).toUpperCase();
      if (!jArm) continue;
      if (!jadwalByArmada[jArm]) jadwalByArmada[jArm] = [];
      jadwalByArmada[jArm].push(jr);
    }

    var ssOp = getOperasionalSpreadsheetForDate_(tanggal, true);
    var shManifest = ensureSheetWithHeaders_(ssOp, "DATA_MANIFEST", MANIFEST_HEADERS);
    var shOperasional = ensureSheetWithHeaders_(ssOp, "DATA_OPERASIONAL", OPERASIONAL_HEADERS);

    // Preserve existing STATUS_PERJALANAN if rit already BATAL/DIALIHKAN
    var existingOpRows = readSheetObjects_(ssOp, ["DATA_OPERASIONAL"], false);
    var existingStatusByTrip = {};
    for (var eo = 0; eo < existingOpRows.length; eo++) {
      var eid = trimStr_(getField_(existingOpRows[eo], ["ID_PERJALANAN"])).toUpperCase();
      if (eid) {
        existingStatusByTrip[eid] = {
          status: trimStr_(getField_(existingOpRows[eo], ["STATUS_PERJALANAN"])).toUpperCase(),
          ket: trimStr_(getField_(existingOpRows[eo], ["KETERANGAN"])),
          created_at: trimStr_(getField_(existingOpRows[eo], ["CREATED_AT"])),
          created_by: trimStr_(getField_(existingOpRows[eo], ["CREATED_BY"]))
        };
      }
    }

    var manifestRecordsToUpsert = [];
    var operasionalRecordsToUpsert = [];

    for (var i = 0; i < entries.length; i++) {
      var en = entries[i];
      var idArm = trimStr_(en.id_armada || en.ID_ARMADA).toUpperCase();
      if (!idArm) continue;
      var idManifest = trimStr_(en.id_manifest || en.ID_MANIFEST) || ("MNF-" + compactDate + "-" + idArm);
      var idPramudi = trimStr_(en.id_pramudi || en.ID_PRAMUDI);
      var tS1 = soTimerS1 || trimStr_(en.id_timer_shift1 || en.ID_TIMER_SHIFT1);
      var tS2 = soTimerS2 || trimStr_(en.id_timer_shift2 || en.ID_TIMER_SHIFT2);
      var pjS1 = trimStr_(en.id_pramujasa_shift1 || en.ID_PRAMUJASA_SHIFT1);
      var pjS2 = trimStr_(en.id_pramujasa_shift2 || en.ID_PRAMUJASA_SHIFT2);
      var ksS1 = soKasirS1 || trimStr_(en.id_kasir_shift1 || en.ID_KASIR_SHIFT1);
      var ksS2 = soKasirS2 || trimStr_(en.id_kasir_shift2 || en.ID_KASIR_SHIFT2);
      var ppS1 = soPpaS1 || trimStr_(en.id_ppa_shift1 || en.ID_PPA_SHIFT1);
      var ppS2 = soPpaS2 || trimStr_(en.id_ppa_shift2 || en.ID_PPA_SHIFT2);
      var pptBpVal = soPptBp || trimStr_(en.id_ppt_bulupitu || en.ID_PPT_BULUPITU);
      var pptBkVal = soPptBk || trimStr_(en.id_ppt_bukateja || en.ID_PPT_BUKATEJA);
      var pptBpDecoded = decodeLocPair_(pptBpVal, "S1", "S2");
      var pptBkDecoded = decodeLocPair_(pptBkVal, "S1", "S2");
      var statusOp = trimStr_(en.status_operasional || en.STATUS_OPERASIONAL).toUpperCase() || "AKTIF";
      var ketM = trimStr_(en.keterangan || en.KETERANGAN);

      var jadList = jadwalByArmada[idArm] || [];
      var generatedCountForArmada = 0;

      for (var k = 0; k < jadList.length; k++) {
        var jRow = jadList[k];
        var idJadwal = trimStr_(getField_(jRow, ["ID_JADWAL"])).toUpperCase();
        var idRit = trimStr_(getField_(jRow, ["ID_RIT", "RIT"])).toUpperCase();
        var ritHarian = trimStr_(getField_(jRow, ["NO_RIT_HARIAN"]));
        var jamBerangkat = extractValidTimeStr_(getField_(jRow, ["JAM_BERANGKAT"])) || trimStr_(getField_(jRow, ["JAM_BERANGKAT"]));
        var jShift = trimStr_(getField_(jRow, ["SHIFT"])).toUpperCase();
        var isShift2 = (jShift === "SHIFT_2" || jShift === "SHIFT 2" || jShift === "2");

        var termInfo = resolveRitTerminals_(idArm, idRit, masterRitIndex);
        var tPair = decodeLocPair_(isShift2 ? (tS2 || tS1) : tS1, "BP", "BK");
        var tripTimer = (termInfo.terminal_awal === "BULUPITU") ? (tPair.BP || tPair.BK) : (tPair.BK || tPair.BP);
        var kPair = decodeLocPair_(isShift2 ? (ksS2 || ksS1) : ksS1, "BP", "BK");
        var tripKasir = (termInfo.terminal_akhir === "BULUPITU") ? (kPair.BP || kPair.BK) : (kPair.BK || kPair.BP);
        var tripPpa = isShift2 ? (ppS2 || ppS1) : ppS1;
        var tripPptBp = isShift2 ? (pptBpDecoded.S2 || pptBpDecoded.S1) : pptBpDecoded.S1;
        var tripPptBk = isShift2 ? (pptBkDecoded.S2 || pptBkDecoded.S1) : pptBkDecoded.S1;

        var idPerjalanan = (koridor + "-" + idArm + idRit + compactDate).toUpperCase();
        var prevInfo = existingStatusByTrip[idPerjalanan];
        var nextStatusTrip = (prevInfo && (prevInfo.status === "BATAL" || prevInfo.status === "DIALIHKAN"))
          ? prevInfo.status
          : "TERJADWAL";
        var nextKetTrip = (prevInfo && prevInfo.ket) ? prevInfo.ket : ketM;

        operasionalRecordsToUpsert.push({
          ID_PERJALANAN: idPerjalanan,
          ID_MANIFEST: idManifest,
          TANGGAL_OPERASIONAL: tanggal,
          ID_KORIDOR: koridor,
          ID_JADWAL: idJadwal,
          ID_ARMADA: idArm,
          ID_RIT: idRit,
          ID_RIT_HARIAN: ritHarian,
          POLA_OPERASIONAL: pola,
          JAM_BERANGKAT: jamBerangkat,
          ID_PRAMUDI: idPramudi,
          ID_PRAMUJASA: isShift2 ? (pjS2 || pjS1) : pjS1,
          ID_TIMER: tripTimer,
          ID_KASIR: tripKasir,
          ID_PPA: tripPpa,
          ID_PPT_BULUPITU: tripPptBp,
          ID_PPT_BUKATEJA: tripPptBk,
          STATUS_PERJALANAN: nextStatusTrip,
          KETERANGAN: nextKetTrip,
          CREATED_AT: (prevInfo && prevInfo.created_at) ? prevInfo.created_at : nowIso,
          CREATED_BY: (prevInfo && prevInfo.created_by) ? prevInfo.created_by : actor,
          UPDATED_AT: nowIso,
          UPDATED_BY: actor,
          STATUS_AI: nextStatusTrip === "BATAL" ? "BATAL" : "NORMAL"
        });
        generatedCountForArmada++;
      }

      manifestRecordsToUpsert.push({
        ID_MANIFEST: idManifest,
        TANGGAL_OPERASIONAL: tanggal,
        ID_KORIDOR: koridor,
        ID_ARMADA: idArm,
        POLA_OPERASIONAL: pola,
        ID_PRAMUDI: idPramudi,
        ID_TIMER_SHIFT1: tS1,
        ID_TIMER_SHIFT2: tS2,
        ID_PRAMUJASA_SHIFT1: pjS1,
        ID_PRAMUJASA_SHIFT2: pjS2,
        ID_KASIR_SHIFT1: ksS1,
        ID_KASIR_SHIFT2: ksS2,
        ID_PPA_SHIFT1: ppS1,
        ID_PPA_SHIFT2: ppS2,
        ID_PPT_BULUPITU: pptBpVal,
        ID_PPT_BUKATEJA: pptBkVal,
        STATUS_GENERATE: generatedCountForArmada > 0 ? "TERGENERATE" : "BELUM",
        STATUS_OPERASIONAL: statusOp,
        CREATED_AT: nowIso,
        UPDATE_AT: nowIso,
        CREATED_BY: actor,
        UPDATE_BY: actor,
        KETERANGAN: ketM
      });
    }

    var mStats = upsertByKeyColumn_(shManifest, MANIFEST_HEADERS, "ID_MANIFEST", manifestRecordsToUpsert, true);
    var oStats = upsertByKeyColumn_(shOperasional, OPERASIONAL_HEADERS, "ID_PERJALANAN", operasionalRecordsToUpsert, false);

    return {
      status: "success",
      message: "Manifest tersimpan (" + manifestRecordsToUpsert.length + " armada) & " + operasionalRecordsToUpsert.length + " ID_PERJALANAN tergenerate di DATA_OPERASIONAL.",
      data: {
        tanggal: tanggal,
        pola_operasional: pola,
        manifest_count: manifestRecordsToUpsert.length,
        operasional_count: operasionalRecordsToUpsert.length,
        manifest_stats: mStats,
        operasional_stats: oStats
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateRitStatus_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var authCheck = verifyManifestCaller_(payload.auth);
    if (!authCheck.ok) {
      return { status: "error", message: authCheck.message };
    }

    var tanggal = normalizeDateStr_(payload.tanggal || "");
    var idArmada = trimStr_(payload.id_armada || "").toUpperCase();
    var mode = trimStr_(payload.mode || "SINGLE").toUpperCase();
    var targetIdPerjalanan = trimStr_(payload.id_perjalanan || "").toUpperCase();
    var fromRit = trimStr_(payload.id_rit || "").toUpperCase();
    var fromRitNum = parseInt(fromRit.replace(/\D/g, ""), 10) || 1;
    var nextStatus = trimStr_(payload.status_perjalanan || "BATAL").toUpperCase();
    var armadaPengganti = trimStr_(payload.armada_pengganti || "").toUpperCase();
    var ket = trimStr_(payload.keterangan || "");
    var actor = trimStr_(payload.updated_by || authCheck.actor || "KOORLAY");
    var nowIso = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm:ss");

    var ssOp = getOperasionalSpreadsheetForDate_(tanggal || extractDateFromId_(targetIdPerjalanan), false);
    var shOp = ssOp.getSheetByName("DATA_OPERASIONAL");
    if (!shOp || shOp.getLastRow() < 2) {
      return { status: "error", message: "DATA_OPERASIONAL belum memiliki data." };
    }

    var values = shOp.getDataRange().getValues();
    var headers = [];
    for (var c = 0; c < values[0].length; c++) {
      headers.push(normalizeHeader_(values[0][c]));
    }
    var idxIdP = headers.indexOf("ID_PERJALANAN");
    var idxTgl = headers.indexOf("TANGGAL_OPERASIONAL");
    var idxArm = headers.indexOf("ID_ARMADA");
    var idxRit = headers.indexOf("ID_RIT");
    var idxStatus = headers.indexOf("STATUS_PERJALANAN");
    var idxKet = headers.indexOf("KETERANGAN");
    var idxUpdAt = headers.indexOf("UPDATED_AT");
    var idxUpdBy = headers.indexOf("UPDATED_BY");
    var idxAi = headers.indexOf("STATUS_AI");

    var updatedCount = 0;
    var totalArmadaRows = 0;
    var batalCount = 0;
    var dialihkanCount = 0;

    for (var r = 1; r < values.length; r++) {
      var row = values[r];
      var rowIdP = trimStr_(row[idxIdP]).toUpperCase();
      var rowTgl = idxTgl >= 0 ? normalizeDateStr_(formatCellValue_(row[idxTgl], "")) : "";
      var rowArm = idxArm >= 0 ? trimStr_(row[idxArm]).toUpperCase() : "";
      var rowRit = idxRit >= 0 ? trimStr_(row[idxRit]).toUpperCase() : "";
      var rowRitNum = parseInt(rowRit.replace(/\D/g, ""), 10) || 1;

      var matched = false;
      if (mode === "SINGLE") {
        matched = (targetIdPerjalanan && rowIdP === targetIdPerjalanan);
      } else if (mode === "FROM_RIT") {
        matched = (tanggal && rowTgl === tanggal && idArmada && rowArm === idArmada && rowRitNum >= fromRitNum);
      }

      if (matched) {
        if (idxStatus >= 0) values[r][idxStatus] = nextStatus;
        var finalKet = ket;
        if (armadaPengganti && nextStatus === "DIALIHKAN") {
          finalKet = (ket ? ket + " | " : "") + "DIALIHKAN KE " + armadaPengganti;
        }
        if (idxKet >= 0 && finalKet) values[r][idxKet] = finalKet;
        if (idxUpdAt >= 0) values[r][idxUpdAt] = nowIso;
        if (idxUpdBy >= 0) values[r][idxUpdBy] = actor;
        if (idxAi >= 0) values[r][idxAi] = nextStatus === "BATAL" ? "BATAL" : (nextStatus === "DIALIHKAN" ? "KENDALA" : "NORMAL");
        updatedCount++;
      }

      if (tanggal && rowTgl === tanggal && idArmada && rowArm === idArmada) {
        totalArmadaRows++;
        var stNow = trimStr_(values[r][idxStatus]).toUpperCase();
        if (stNow === "BATAL") batalCount++;
        else if (stNow === "DIALIHKAN") dialihkanCount++;
      }
    }

    if (updatedCount > 0) {
      shOp.getRange(1, 1, values.length, headers.length).setValues(values);
    }

    // Update STATUS_OPERASIONAL in DATA_MANIFEST for that tanggal + armada
    if (tanggal && idArmada) {
      var shMn = ssOp.getSheetByName("DATA_MANIFEST");
      if (shMn && shMn.getLastRow() >= 2) {
        var mnVals = shMn.getDataRange().getValues();
        var mnHdr = [];
        for (var mc = 0; mc < mnVals[0].length; mc++) {
          mnHdr.push(normalizeHeader_(mnVals[0][mc]));
        }
        var mTglIdx = mnHdr.indexOf("TANGGAL_OPERASIONAL");
        var mArmIdx = mnHdr.indexOf("ID_ARMADA");
        var mStIdx = mnHdr.indexOf("STATUS_OPERASIONAL");
        var mUpAtIdx = mnHdr.indexOf("UPDATE_AT");
        var mUpByIdx = mnHdr.indexOf("UPDATE_BY");
        var mKetIdx = mnHdr.indexOf("KETERANGAN");

        var nextManifestStatus = "AKTIF";
        if (totalArmadaRows > 0 && batalCount === totalArmadaRows) nextManifestStatus = "BATAL_SEMUA";
        else if (batalCount > 0) nextManifestStatus = "BATAL_SEBAGIAN";
        else if (dialihkanCount > 0) nextManifestStatus = "DIALIHKAN";

        for (var mr = 1; mr < mnVals.length; mr++) {
          var mt = mTglIdx >= 0 ? normalizeDateStr_(formatCellValue_(mnVals[mr][mTglIdx], "")) : "";
          var ma = mArmIdx >= 0 ? trimStr_(mnVals[mr][mArmIdx]).toUpperCase() : "";
          if (mt === tanggal && ma === idArmada) {
            if (mStIdx >= 0) mnVals[mr][mStIdx] = nextManifestStatus;
            if (mUpAtIdx >= 0) mnVals[mr][mUpAtIdx] = nowIso;
            if (mUpByIdx >= 0) mnVals[mr][mUpByIdx] = actor;
            if (mKetIdx >= 0 && ket) mnVals[mr][mKetIdx] = ket;
          }
        }
        shMn.getRange(1, 1, mnVals.length, mnHdr.length).setValues(mnVals);
      }
    }

    return {
      status: "success",
      message: updatedCount + " rit pada DATA_OPERASIONAL diperbarui menjadi " + nextStatus + ".",
      data: { updated_count: updatedCount, status_perjalanan: nextStatus }
    };
  } finally {
    lock.releaseLock();
  }
}

function ensureSheetWithHeaders_(ss, sheetName, defaultHeaders) {
  var sh = ss.getSheetByName(sheetName);
  if (!sh) {
    sh = ss.insertSheet(sheetName);
    sh.getRange(1, 1, 1, defaultHeaders.length).setValues([defaultHeaders]);
    sh.setFrozenRows(1);
    return sh;
  }
  if (sh.getLastRow() === 0 || sh.getLastColumn() === 0) {
    sh.getRange(1, 1, 1, defaultHeaders.length).setValues([defaultHeaders]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function upsertByKeyColumn_(sheet, defaultHeaders, keyColName, records, preserveCreatedMeta) {
  var lastRow = sheet.getLastRow();
  var lastCol = Math.max(sheet.getLastColumn(), defaultHeaders.length);
  var rawData = lastRow >= 1 ? sheet.getRange(1, 1, lastRow, lastCol).getValues() : [defaultHeaders];
  var headers = [];
  var srcColIdxByName = {};
  for (var c = 0; c < rawData[0].length; c++) {
    var h = normalizeHeader_(rawData[0][c]);
    if (h && srcColIdxByName[h] === undefined) {
      headers.push(h);
      srcColIdxByName[h] = c;
    }
  }
  if (headers.length === 0) {
    headers = defaultHeaders.slice();
    for (var dc = 0; dc < headers.length; dc++) {
      srcColIdxByName[headers[dc]] = dc;
    }
  } else {
    for (var d = 0; d < defaultHeaders.length; d++) {
      var dh = normalizeHeader_(defaultHeaders[d]);
      if (dh && srcColIdxByName[dh] === undefined) {
        headers.push(dh);
        srcColIdxByName[dh] = -1;
      }
    }
  }

  var keyNorm = normalizeHeader_(keyColName);
  var keyIdx = headers.indexOf(keyNorm);
  if (keyIdx < 0) {
    headers = defaultHeaders.slice();
    keyIdx = headers.indexOf(keyNorm);
  }
  var srcKeyIdx = srcColIdxByName[keyNorm] !== undefined && srcColIdxByName[keyNorm] >= 0 ? srcColIdxByName[keyNorm] : keyIdx;

  var existingRows = [];
  var keyToRowIndex = {};
  for (var r = 1; r < rawData.length; r++) {
    var rowArr = rawData[r];
    var kv = trimStr_(rowArr[srcKeyIdx]).toUpperCase();
    if (!kv) continue;
    var aligned = [];
    for (var k = 0; k < headers.length; k++) {
      var sIdx = srcColIdxByName[headers[k]];
      aligned.push(sIdx !== undefined && sIdx >= 0 && rowArr[sIdx] !== undefined ? rowArr[sIdx] : "");
    }
    keyToRowIndex[kv] = existingRows.length;
    existingRows.push(aligned);
  }

  var idxCreatedAt = headers.indexOf("CREATED_AT");
  var idxCreatedBy = headers.indexOf("CREATED_BY");

  var inserted = 0;
  var updated = 0;

  for (var i = 0; i < records.length; i++) {
    var rec = records[i];
    var keyVal = trimStr_(rec[keyColName]).toUpperCase();
    if (!keyVal) continue;
    var rowOut = [];
    for (var col = 0; col < headers.length; col++) {
      var colName = headers[col];
      var val = rec[colName];
      rowOut.push(val === undefined || val === null ? "" : val);
    }

    if (keyToRowIndex[keyVal] !== undefined) {
      var prevRow = existingRows[keyToRowIndex[keyVal]];
      if (preserveCreatedMeta) {
        if (idxCreatedAt >= 0 && prevRow[idxCreatedAt]) rowOut[idxCreatedAt] = prevRow[idxCreatedAt];
        if (idxCreatedBy >= 0 && prevRow[idxCreatedBy]) rowOut[idxCreatedBy] = prevRow[idxCreatedBy];
      }
      existingRows[keyToRowIndex[keyVal]] = rowOut;
      updated++;
    } else {
      keyToRowIndex[keyVal] = existingRows.length;
      existingRows.push(rowOut);
      inserted++;
    }
  }

  var outMatrix = [headers];
  for (var e = 0; e < existingRows.length; e++) {
    outMatrix.push(existingRows[e]);
  }
  sheet.clearContents();
  sheet.getRange(1, 1, outMatrix.length, headers.length).setValues(outMatrix);
  sheet.setFrozenRows(1);

  return { inserted: inserted, updated: updated, total: existingRows.length };
}

var TUKER_ROLE_HEADERS = [
  "NO_TRANSAKSI",
  "TANGGAL_PENGAJUAN",
  "PIHAK1_NAMA",
  "PIHAK1_JABATAN",
  "PIHAK2_NAMA",
  "PIHAK2_JABATAN",
  "JENIS_PENUKARAN",
  "TGL_ASAL",
  "WAKTU_ASAL",
  "LAMBUNG_ASAL",
  "TGL_PENGGANTI",
  "WAKTU_PENGGANTI",
  "LAMBUNG_PENGGANTI",
  "ALASAN",
  "STATUS_PERSETUJUAN",
  "CREATED_AT",
  "CREATED_BY"
];

function getTukerRoleData_() {
  var ss = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_OPERASIONAL);
  if (!ss) ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(CONFIG.SHEETS.DATA_TUKER_ROLE[0]);
  if (!sheet) return [];
  return readSheetObjects_(ss, CONFIG.SHEETS.DATA_TUKER_ROLE, false);
}

function handleTukerRoleSave_(payload) {
  var noTransaksi = trimStr_(payload.no_transaksi || payload.NO_TRANSAKSI || "").toUpperCase();
  if (!noTransaksi) {
    return { status: "error", message: "no_transaksi wajib diisi." };
  }

  var ss = openReadOnlySpreadsheet_(CONFIG.SPREADSHEET_IDS.DB_OPERASIONAL);
  if (!ss) ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheetName = CONFIG.SHEETS.DATA_TUKER_ROLE[0];
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(TUKER_ROLE_HEADERS);
  }

  var record = {
    NO_TRANSAKSI: noTransaksi,
    TANGGAL_PENGAJUAN: normalizeDateStr_(payload.tanggal_pengajuan || payload.TANGGAL_PENGAJUAN || ""),
    PIHAK1_NAMA: trimStr_(payload.pihak1_nama || payload.PIHAK1_NAMA || ""),
    PIHAK1_JABATAN: trimStr_(payload.pihak1_jabatan || payload.PIHAK1_JABATAN || ""),
    PIHAK2_NAMA: trimStr_(payload.pihak2_nama || payload.PIHAK2_NAMA || ""),
    PIHAK2_JABATAN: trimStr_(payload.pihak2_jabatan || payload.PIHAK2_JABATAN || ""),
    JENIS_PENUKARAN: trimStr_(payload.jenis_penukaran || payload.JENIS_PENUKARAN || "TUKAR SHIFT").toUpperCase(),
    TGL_ASAL: normalizeDateStr_(payload.tgl_asal || payload.TGL_ASAL || ""),
    WAKTU_ASAL: trimStr_(payload.waktu_asal || payload.WAKTU_ASAL || ""),
    LAMBUNG_ASAL: trimStr_(payload.lambung_asal || payload.LAMBUNG_ASAL || "").toUpperCase(),
    TGL_PENGGANTI: normalizeDateStr_(payload.tgl_pengganti || payload.TGL_PENGGANTI || ""),
    WAKTU_PENGGANTI: trimStr_(payload.waktu_pengganti || payload.WAKTU_PENGGANTI || ""),
    LAMBUNG_PENGGANTI: trimStr_(payload.lambung_pengganti || payload.LAMBUNG_PENGGANTI || "").toUpperCase(),
    ALASAN: trimStr_(payload.alasan || payload.ALASAN || ""),
    STATUS_PERSETUJUAN: trimStr_(payload.status_persetujuan || payload.STATUS_PERSETUJUAN || "DIAJUKAN").toUpperCase(),
    CREATED_AT: Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm:ss"),
    CREATED_BY: trimStr_(payload.created_by || payload.CREATED_BY || "USER")
  };

  var res = upsertRecordsToSheet_(sheet, [record], "NO_TRANSAKSI", TUKER_ROLE_HEADERS, true);
  return {
    status: "success",
    message: "Data tuker role berhasil disimpan (" + (res.inserted > 0 ? "Baru" : "Diperbarui") + ")",
    data: record
  };
}


