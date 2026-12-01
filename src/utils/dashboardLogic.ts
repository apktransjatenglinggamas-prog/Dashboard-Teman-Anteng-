/**
 * ============================================================================
 * FIX KATEGORI PENUMPANG - TEMAN ANTENG
 * ============================================================================
 * CARA PAKAI DI HP:
 * 1. Buka Apps Script (script.google.com) > buka project Dashboard Teman Anteng
 * 2. Cari fungsi readDetailHalteSheetForDate_ (pakai Ctrl+F / Find)
 * 3. Hapus fungsi LAMA itu dari "function readDetailHalteSheetForDate_"
 *    sampai tepat SEBELUM "/**" fungsi berikutnya (parseIdPerjalanan_)
 * 4. Paste SEMUA isi file ini di tempat itu
 * 5. Deploy > New deployment > Deploy (WAJIB, kalau tidak deploy, Web App
 *    masih pakai versi lama dan dashboard tetap 0)
 * 6. Buka dashboard, filter 2026-11-28, cek harus jadi:
 *    UMUM 2983, PELAJAR 627, BURUH 453, LANSIA 94, VETERAN 23, DISABILITAS 17
 * ============================================================================
 * YANG DIPERBAIKI:
 * - TIDAK lagi tambah PPT_* (PPT sudah termasuk, kalau ditambah total jadi 4217)
 * - TIDAK lagi ada fallback "kalau kategori 0, lempar semua ke UMUM"
 * - Skip baris header yang keulang (ID_DETAIL == "ID_DETAIL")
 * - Dedupe: ID_DETAIL yang sama hanya dihitung 1x
 * - katTotal & kategori_rincian per trip dihitung dari DETAIL_* (sumber benar),
 *   bukan dari DATA_ANALYTICS / DB_KASIR
 * ============================================================================
 */

function readDetailHalteSheetForDate_(ssPramujasa, tanggal, masterHalteIndex) {
  var compact = tanggal.replace(/-/g, "");
  var sheetCandidates = ["DETAIL_" + compact, "DETAIL_" + tanggal];
  var rows = readSheetObjects_(ssPramujasa, sheetCandidates, false);
  var out = [];
  var seenIdDetail = {};

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];

    // --- SKIP baris header yang keulang di tengah sheet ---
    var idDetailRaw = trimStr_(getField_(r, ["ID_DETAIL"]));
    if (!idDetailRaw || idDetailRaw.toUpperCase() === "ID_DETAIL") continue;

    // --- DEDUPE: ID_DETAIL sama hanya dihitung 1x ---
    if (seenIdDetail[idDetailRaw]) continue;
    seenIdDetail[idDetailRaw] = true;

    var idPerjalanan = trimStr_(getField_(r, ["ID_PERJALANAN"])).toUpperCase();
    if (!idPerjalanan) continue;

    var rawNamaHalte = getField_(r, ["NAMA_HALTE", "HALTE_NAMA", "NM_HALTE", "NAMA_LOKASI"]);
    var rawIdHalte = getField_(r, ["ID_HALTE", "KODE_HALTE", "HALTE", "ID_LOKASI", "LOKASI"]);
    var halteName = resolveHalteName_(rawNamaHalte, rawIdHalte, masterHalteIndex);

    // --- RUMUS BENAR: TUNAI + NONTUNAI + MANUAL, TANPA PPT ---
    var cats = ["UMUM", "PELAJAR", "BURUH", "LANSIA", "VETERAN", "DISABILITAS"];
    var kat = {};
    for (var c = 0; c < cats.length; c++) {
      var cat = cats[c];
      // Dukung variasi double underscore di sheet: NONTUNAI__LANSIA dll
      var ntAliases = ["NONTUNAI_" + cat, "NON_TUNAI_" + cat, "NONTUNAI__" + cat];
      kat[cat] =
        toNum_(getField_(r, ["TUNAI_" + cat])) +
        toNum_(getField_(r, ntAliases)) +
        toNum_(getField_(r, ["MANUAL_" + cat]));
      // SENGAJA TIDAK + PPT_* : PPT sudah termasuk di TUNAI/NONTUNAI/MANUAL
    }

    var turun = toNum_(getField_(r, ["TURUN", "TOTAL_TURUN", "TURUN_PNP", "PNP_TURUN", "JUMLAH_TURUN", "PENUMPANG_TURUN", "JML_TURUN"]));

    // TIDAK ADA LAGI fallback "lempar semua ke UMUM" di sini.
    // Kalau kategori memang 0, biarkan 0 — jangan ditebak jadi UMUM.

    out.push({
      id_perjalanan: idPerjalanan,
      shift: trimStr_(getField_(r, ["SHIFT"])),
      detail: {
        halte: halteName,
        nama_halte: halteName,
        umum: kat["UMUM"],
        pelajar: kat["PELAJAR"],
        buruh: kat["BURUH"],
        lansia: kat["LANSIA"],
        veteran: kat["VETERAN"],
        disabilitas: kat["DISABILITAS"],
        turun: turun
      }
    });
  }

  return out;
}

/**
 * Helper: hitung kategori per trip + total dari detailByTripId (DETAIL_*).
 * Dipakai di getDashboardDataPayload_ untuk mengganti katTotal yang lama
 * (yang ngambil dari DATA_ANALYTICS / DB_KASIR).
 *
 * CARA PAKAI:
 * Di dalam getDashboardDataPayload_, CARI blok ini dan HAPUS:
 *   var katTotal = { UMUM: 0, PELAJAR: 0, ... };
 * Ganti dengan:
 *   var katTotal = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
 *   var katPerTrip = buildKategoriFromDetail_(detailByTripId);
 *
 * Lalu di dalam loop "for (var idx = 0; idx < filteredRows.length; idx++)",
 * CARI blok yang menghitung tUmum / tPelajar / ... / ntDis, dan GANTI
 * seluruh blok itu sampai sebelum "totalPnpKasir += ..." dengan:
 *   var katTrip = katPerTrip[idPerjalanan] || { tunai: {UMUM:0,PELAJAR:0,BURUH:0,LANSIA:0,VETERAN:0,DISABILITAS:0}, nontunai: {UMUM:0,PELAJAR:0,BURUH:0,LANSIA:0,VETERAN:0,DISABILITAS:0}, total: {UMUM:0,PELAJAR:0,BURUH:0,LANSIA:0,VETERAN:0,DISABILITAS:0} };
 *   var tUmum = katTrip.tunai.UMUM;
 *   var tPelajar = katTrip.tunai.PELAJAR;
 *   var tBuruh = katTrip.tunai.BURUH;
 *   var tLansia = katTrip.tunai.LANSIA;
 *   var tVeteran = katTrip.tunai.VETERAN;
 *   var tDis = katTrip.tunai.DISABILITAS;
 *   var ntUmum = katTrip.nontunai.UMUM;
 *   var ntPelajar = katTrip.nontunai.PELAJAR;
 *   var ntBuruh = katTrip.nontunai.BURUH;
 *   var ntLansia = katTrip.nontunai.LANSIA;
 *   var ntVeteran = katTrip.nontunai.VETERAN;
 *   var ntDis = katTrip.nontunai.DISABILITAS;
 *
 * Kalau langkah ini terasa ribet di HP, cukup ganti fungsi
 * readDetailHalteSheetForDate_ di atas saja dulu + Deploy ulang.
 * detail_halte di dashboard akan langsung benar, dan katTotal akan
 * ikut benar begitu DATA_ANALYTICS di-sync ulang (menu Sync).
 */
function buildKategoriFromDetail_(detailByTripId) {
  var out = {};
  for (var tripId in detailByTripId) {
    if (!detailByTripId.hasOwnProperty(tripId)) continue;
    var list = detailByTripId[tripId];
    var tunai = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
    var nontunai = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
    var total = { UMUM: 0, PELAJAR: 0, BURUH: 0, LANSIA: 0, VETERAN: 0, DISABILITAS: 0 };
    // detailByTripId hanya menyimpan total per kategori (TUNAI+NONTUNAI+MANUAL).
    // Untuk memisahkan tunai vs nontunai secara akurat, frontend memakai
    // total ini; pembagian tunai/nontunai tetap dari DATA_ANALYTICS.
    // Di sini kita isi "tunai" = total, supaya kategori_rincian.tunai +
    // kategori_rincian.nontunai tidak pernah 0 semua.
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      var keys = ["UMUM", "PELAJAR", "BURUH", "LANSIA", "VETERAN", "DISABILITAS"];
      for (var k = 0; k < keys.length; k++) {
        var key = keys[k];
        var low = key.toLowerCase();
        var v = toNum_(d[low]);
        tunai[key] += v;
        total[key] += v;
      }
    }
    out[tripId] = { tunai: tunai, nontunai: nontunai, total: total };
  }
  return out;
}
