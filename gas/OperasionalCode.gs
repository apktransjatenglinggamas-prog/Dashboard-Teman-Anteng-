/**
 * ============================================================================
 * APPS SCRIPT KHUSUS SPREADSHEET DB_OPERASIONAL (ES5)
 * BRT TransJateng KOR01 Purwokerto - Purbalingga
 * ============================================================================
 * Cara Memasang di Google Sheets DB_OPERASIONAL:
 * 1. Buka spreadsheet DB_OPERASIONAL (ID: 1HjjitWcluc4A4_c_GJIk5UixdfVskB6cGK640RWSgPE)
 * 2. Klik menu Extensions > Apps Script
 * 3. Hapus kode lama lalu paste seluruh isi file ini ke Code.gs, lalu Save
 * 4. Jalankan fungsi testSetup() 1x dan berikan izin akses Google Sheets
 * 5. Klik Deploy > New deployment > Type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone (Siapa saja)
 * 6. Salin Web App URL (/exec) hasil deploy ke kolom "Endpoint GAS DB_OPERASIONAL"
 *    di halaman Dashboard Teman Anteng > Menu DATA_MANIFEST.
 * ============================================================================
 */

var OP_CONFIG = {
  MASTER_DB_ID: "1YV4mBF9uswh2YC5ZLM5aMR_xHS1CzFhFaryTZ-xP8zA",
  DB_OPERASIONAL_ID: "1HjjitWcluc4A4_c_GJIk5UixdfVskB6cGK640RWSgPE",
  DB_OPERASIONAL_FOLDER_ID: "1BFjIHX4Y3V9F-BqjpDrRZIFHNSJ21b-K",
  TIMEZONE: "Asia/Jakarta"
};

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

function findOperasionalFilesInFolder_() {
  var out = [];
  if (!OP_CONFIG.DB_OPERASIONAL_FOLDER_ID || typeof DriveApp === "undefined") return out;
  var seen = {};
  function walk(fid, depth) {
    var folder = DriveApp.getFolderById(fid);
    var files = folder.getFilesByType(MimeType.GOOGLE_SHEETS);
    while (files.hasNext()) {
      var f = files.next();
      var id = f.getId();
      if (!seen[id]) {
        seen[id] = true;
        out.push({ id: id, name: f.getName() });
      }
    }
    if (depth < 3) {
      var subs = folder.getFolders();
      while (subs.hasNext()) {
        walk(subs.next().getId(), depth + 1);
      }
    }
  }
  try {
    walk(OP_CONFIG.DB_OPERASIONAL_FOLDER_ID, 0);
  } catch (err) {}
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

function getOperasionalSpreadsheet_(targetDate, createIfMissing) {
  var cleanDate = normalizeDateStr_(targetDate || "");
  if (!cleanDate) {
    cleanDate = Utilities.formatDate(new Date(), OP_CONFIG.TIMEZONE, "yyyy-MM-dd");
  }
  var yyyy = cleanDate.slice(0, 4);
  var mm = cleanDate.slice(5, 7);
  var ym = yyyy + mm;
  var yyyyMm = yyyy + "-" + mm;

  var files = findOperasionalFilesInFolder_();
  for (var i = 0; i < files.length; i++) {
    if (matchMonthFileName_(files[i].name, yyyy, mm, ym)) {
      return SpreadsheetApp.openById(files[i].id);
    }
  }

  var fallback = null;
  try {
    fallback = SpreadsheetApp.openById(OP_CONFIG.DB_OPERASIONAL_ID);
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

  if (createIfMissing && OP_CONFIG.DB_OPERASIONAL_FOLDER_ID && typeof DriveApp !== "undefined") {
    try {
      var root = DriveApp.getFolderById(OP_CONFIG.DB_OPERASIONAL_FOLDER_ID);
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

  if (fallback) return fallback;
  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) return active;
  } catch (errAct) {}
  return SpreadsheetApp.openById(OP_CONFIG.DB_OPERASIONAL_ID);
}

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("Teman Anteng Operasional")
      .addItem("Cek & Siapkan Header Sheet", "testSetup")
      .addToUi();
  } catch (err) {}
}

function testSetup() {
  var ssOp = getOperasionalSpreadsheet_();
  var shM = ensureSheetWithHeaders_(ssOp, "DATA_MANIFEST", MANIFEST_HEADERS);
  var shO = ensureSheetWithHeaders_(ssOp, "DATA_OPERASIONAL", OPERASIONAL_HEADERS);
  var ssMaster = SpreadsheetApp.openById(OP_CONFIG.MASTER_DB_ID);
  Logger.log(
    "DB_OPERASIONAL siap! Manifest rows=" + Math.max(0, shM.getLastRow() - 1) +
    " | Operasional rows=" + Math.max(0, shO.getLastRow() - 1) +
    " | Master=" + ssMaster.getName()
  );
  return {
    status: "success",
    message: "DB_OPERASIONAL siap digunakan.",
    spreadsheet: ssOp.getName()
  };
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = trimStr_(params.action || "operasional.get");

    if (action === "ping") {
      return jsonResponse_({ status: "success", message: "DB_OPERASIONAL API Ready" });
    }
    if (action === "auth.login") {
      return jsonResponse_(handleAuthLogin_(params));
    }
    if (action === "manifest.get") {
      return jsonResponse_({ status: "success", data: getManifestBundle_(params) });
    }
    if (action === "operasional.get") {
      return jsonResponse_({ status: "success", data: getOperasionalForApps_(params) });
    }

    return jsonResponse_({
      status: "error",
      message: "Action GET tidak dikenal di DB_OPERASIONAL: " + action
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
      return jsonResponse_({ status: "success", message: "DB_OPERASIONAL API (GET & POST) Ready" });
    }
    if (action === "manifest.save") {
      return jsonResponse_(handleManifestSave_(payload));
    }
    if (action === "manifest.updateRitStatus") {
      return jsonResponse_(handleUpdateRitStatus_(payload));
    }
    if (action === "auth.login") {
      return jsonResponse_(handleAuthLogin_(payload));
    }

    return jsonResponse_({
      status: "error",
      message: "Action POST tidak dikenal di DB_OPERASIONAL: " + action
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

  var ssMaster = SpreadsheetApp.openById(OP_CONFIG.MASTER_DB_ID);
  var users = readSheetObjects_(ssMaster, "USER_LOGIN");
  for (var i = 0; i < users.length; i++) {
    var rowUser = trimStr_(getField_(users[i], ["USERNAME", "USER_NAME", "USER", "ID_USER"]));
    var rowPass = trimStr_(getField_(users[i], ["PASSWORD", "PASS", "PIN"]));
    var rowRole = trimStr_(getField_(users[i], ["ROLE", "PERAN", "HAK_AKSES", "LEVEL"]));
    var rowNama = trimStr_(getField_(users[i], ["NAMA", "NAMA_LENGKAP", "FULLNAME", "NAME"])) || rowUser;
    var rowStatus = trimStr_(getField_(users[i], ["STATUS", "AKTIF"])).toUpperCase();

    if (rowUser.toLowerCase() === username.toLowerCase()) {
      if (rowStatus === "NONAKTIF" || rowStatus === "INACTIVE" || rowStatus === "0" || rowStatus === "FALSE") {
        return { status: "error", message: "Akun tidak aktif. Hubungi admin." };
      }
      if (rowPass !== password) {
        return { status: "error", message: "Password salah." };
      }
      if (!isAllowedDashboardRole_(rowRole)) {
        return {
          status: "error",
          message: "Akses ditolak. Hanya akun KOORLAY atau ADMIN_KANTOR yang berhak mengakses Dashboard Teman Anteng."
        };
      }
      return {
        status: "success",
        user: { username: rowUser, nama: rowNama, role: rowRole.toUpperCase() }
      };
    }
  }
  return { status: "error", message: "Username tidak ditemukan di USER_LOGIN." };
}

function verifyManifestCaller_(authObj) {
  var username = trimStr_(authObj && authObj.username ? authObj.username : "");
  var role = trimStr_(authObj && authObj.role ? authObj.role : "");
  if (username) {
    var ssMaster = SpreadsheetApp.openById(OP_CONFIG.MASTER_DB_ID);
    var users = readSheetObjects_(ssMaster, "USER_LOGIN");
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
  return { id_jompo: s, nama_jompo: singleName, id_pbg: s, nama_pbg: singleName };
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
  return { terminal_awal: termAwal, terminal_akhir: termAkhir };
}

function extractPptSplit_(rawIdPpt, pptIdx) {
  var s = trimStr_(rawIdPpt);
  if (!s || s === "-") {
    return { id_bp: "", nama_bp: "", id_pbg: "", nama_pbg: "", id_bk: "", nama_bk: "" };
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
  return { id_bp: s, nama_bp: singleName, id_bk: s, nama_bk: singleName };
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
      var item = {
        id: id,
        nama: nama,
        status: trimStr_(stVal).toUpperCase() || "AKTIF"
      };
      var pool = normPool_(awalOpVal || "");
      if (pool) item.awal_operasional = pool;
      if (roleLbl) item.role_label = roleLbl;
      list.push(item);
    }
    if (!idx[key]) idx[key] = nama;
  }

  var rawPramujasa = rawPramujasaArg || readSheetObjects_(ssMaster, "MASTER_PRAMUJASA");
  var rawPpa = rawPpaArg || readSheetObjects_(ssMaster, "MASTER_PETUGAS_PPA");
  var rawTimer = rawTimerArg || readSheetObjects_(ssMaster, "MASTER_PETUGAS_TIMER");
  var rawPpt = readSheetObjects_(ssMaster, "MASTER_PETUGAS_PPT");
  var rawPptAlt = readSheetObjects_(ssMaster, "MASTER_PPT");
  var rawUsers = readSheetObjects_(ssMaster, "USER_LOGIN");

  // PPT = gabungan seluruh Pramujasa, PPA, Timer + Master PPT eksplisit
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
  for (var j = 0; j < rawPptAlt.length; j++) {
    addOpt(
      getField_(rawPptAlt[j], ["ID_PPT", "USERNAME", "ID"]),
      getField_(rawPptAlt[j], ["NAMA_PPT", "NAMA", "PETUGAS_PPT"]),
      getField_(rawPptAlt[j], ["STATUS"]),
      getField_(rawPptAlt[j], ["AWAL_OPERASIONAL", "AWAL_OPERSIONAL"]),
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
  var ssMaster = SpreadsheetApp.openById(OP_CONFIG.MASTER_DB_ID);
  var ssOp = getOperasionalSpreadsheet_(filterTanggal, false);

  var rawArmada = readSheetObjects_(ssMaster, "MASTER_ARMADA");
  var rawJadwal = readSheetObjects_(ssMaster, "MASTER_JADWAL");
  var rawRit = readSheetObjects_(ssMaster, "MASTER_RIT");
  var rawPramudi = readSheetObjects_(ssMaster, "MASTER_PRAMUDI");
  var rawPramujasa = readSheetObjects_(ssMaster, "MASTER_PRAMUJASA");
  var rawTimer = readSheetObjects_(ssMaster, "MASTER_PETUGAS_TIMER");
  var rawPpa = readSheetObjects_(ssMaster, "MASTER_PETUGAS_PPA");
  var rawKasir = readSheetObjects_(ssMaster, "MASTER_KASIR");
  var pptData = collectPptMasterData_(ssMaster, rawPramujasa, rawPpa, rawTimer);
  var rawAdminKantor = readSheetObjects_(ssMaster, "MASTER_ADMIN_KANTOR");
  var rawKoorlay = readSheetObjects_(ssMaster, "MASTER_KOORLAY");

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

  var manifestRowsRaw = readSheetObjects_(ssOp, "DATA_MANIFEST");
  var operasionalRowsRaw = readSheetObjects_(ssOp, "DATA_OPERASIONAL");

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

  var pramudiIdx = buildSimpleIdNameIndex_(rawPramudi, ["ID_PRAMUDI"], ["NAMA_PRAMUDI"]);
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
    tanggal = Utilities.formatDate(new Date(), OP_CONFIG.TIMEZONE, "yyyy-MM-dd");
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

  return { tanggal: tanggal, total: items.length, items: items };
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

    var nowIso = Utilities.formatDate(new Date(), OP_CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm:ss");
    var actor = trimStr_(payload.created_by || authCheck.actor || "ADMIN_KANTOR");

    var ssMaster = SpreadsheetApp.openById(OP_CONFIG.MASTER_DB_ID);
    var rawJadwal = readSheetObjects_(ssMaster, "MASTER_JADWAL");
    var rawRit = readSheetObjects_(ssMaster, "MASTER_RIT");
    var masterRitIndex = buildMasterRitIndex_(rawRit);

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

    var ssOp = getOperasionalSpreadsheet_(tanggal, true);
    var shManifest = ensureSheetWithHeaders_(ssOp, "DATA_MANIFEST", MANIFEST_HEADERS);
    var shOperasional = ensureSheetWithHeaders_(ssOp, "DATA_OPERASIONAL", OPERASIONAL_HEADERS);

    var existingOpRows = readSheetObjects_(ssOp, "DATA_OPERASIONAL");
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
    var nowIso = Utilities.formatDate(new Date(), OP_CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm:ss");

    var ssOp = getOperasionalSpreadsheet_(tanggal || extractDateFromId_(targetIdPerjalanan), false);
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

// === HELPERS ===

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

function readSheetObjects_(ss, sheetName) {
  var sh = ss.getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 2 || sh.getLastColumn() < 1) return [];
  var lastRow = sh.getLastRow();
  var lastCol = sh.getLastColumn();
  var range = sh.getRange(1, 1, lastRow, lastCol);
  var values = range.getValues();
  var displayValues = range.getDisplayValues();
  var headers = [];
  for (var c = 0; c < values[0].length; c++) {
    headers.push(normalizeHeader_(values[0][c]));
  }
  var out = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var disp = displayValues[r];
    var hasAny = false;
    var obj = {};
    for (var col = 0; col < headers.length; col++) {
      var hk = headers[col];
      if (!hk) continue;
      var val = formatCellValue_(row[col], disp ? disp[col] : "");
      if (val !== "" && val !== null && val !== undefined) hasAny = true;
      obj[hk] = val;
    }
    if (hasAny) out.push(obj);
  }
  return out;
}

function formatCellValue_(val, displayVal) {
  if (val instanceof Date) {
    if (val.getFullYear() <= 1900) {
      var dispTime = extractValidTimeStr_(displayVal);
      if (dispTime) return dispTime;
      return Utilities.formatDate(val, OP_CONFIG.TIMEZONE, "HH:mm");
    }
    return Utilities.formatDate(val, OP_CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm:ss");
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
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
  }
  return "";
}

function buildMasterRitIndex_(rows) {
  var idx = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var arm = trimStr_(getField_(r, ["ARMADA", "KODE_BUS", "NO_LAMBUNG", "ID_ARMADA"])).toUpperCase();
    var rit = trimStr_(getField_(r, ["RIT", "ID_RIT"])).toUpperCase();
    if (arm && rit && !idx[arm + "|" + rit]) idx[arm + "|" + rit] = r;
  }
  return idx;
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

function formatMasterList_(rows, idAliases, nameAliases, statusAliases) {
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idVal = trimStr_(getField_(r, idAliases));
    var nmVal = trimStr_(getField_(r, nameAliases));
    var stVal = statusAliases ? trimStr_(getField_(r, statusAliases)).toUpperCase() : "AKTIF";
    var poolVal = normPool_(getField_(r, ["AWAL_OPERASIONAL", "AWAL_OPERSIONAL"]));
    if (!idVal && !nmVal) continue;
    var obj = { id: idVal || nmVal, nama: nmVal || idVal, status: stVal || "AKTIF" };
    if (poolVal) obj.awal_operasional = poolVal;
    out.push(obj);
  }
  return out;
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

function trimStr_(val) {
  if (val === undefined || val === null) return "";
  return String(val).replace(/^\s+|\s+$/g, "");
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
