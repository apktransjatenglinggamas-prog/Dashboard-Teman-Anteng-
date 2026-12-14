export type ThemeMode = "night" | "light";

export type PortalMode = "operasional" | "administrasi";

export type AdminPageKey =
  | "penjualan-pramujasa"
  | "ringkasan-perjalanan"
  | "setoran-kasir"
  | "data-pramujasa"
  | "data-ppa"
  | "data-ppt"
  | "data-lostfound"
  | "data-absensi"
  | "perubahan-tugas-form"
  | "perubahan-tugas-riwayat"
  | "lhkt";

export interface AbsensiRecord {
  id_absen?: string;
  tanggal?: string;
  jam?: string;
  id_petugas?: string;
  nama_petugas?: string;
  role?: string;
  status_kehadiran?: string;
  keterangan?: string;
}

export interface TukerRoleRecord {
  no_transaksi: string;
  tanggal_pengajuan: string;
  pihak1_nama: string;
  pihak1_jabatan: string;
  pihak2_nama: string;
  pihak2_jabatan: string;
  jenis_penukaran: string;
  tgl_asal: string;
  waktu_asal: string;
  lambung_asal: string;
  tgl_pengganti: string;
  waktu_pengganti: string;
  lambung_pengganti: string;
  alasan: string;
  status_persetujuan: string;
  created_at?: string;
  created_by?: string;
}

export type PageKey =
  | "penumpang"
  | "manifest"
  | "pencarian"
  | "rekapitulasi"
  | "perolehan-pramujasa"
  | "perolehan-pramudi"
  | "perolehan-armada"
  | "waktu"
  | "kecepatan"
  | "headway"
  | "kendala"
  | "lostfound"
  | "ai";

export type CategoryKey =
  | "UMUM"
  | "PELAJAR"
  | "BURUH"
  | "LANSIA"
  | "VETERAN"
  | "DISABILITAS";

export interface UserSession {
  username: string;
  nama: string;
  role: string;
}

export interface MasterRitRecord {
  tanggal: string;
  koridor: string;
  armada: string;
  rit: string;
  pramudi: string;
  pramujasa: string;
  terminal_awal: string;
  terminal_akhir: string;
  arah: string;
  jam_berangkat: string;
}

export interface HalteDetail {
  halte: string;
  nama_halte?: string;
  halte_nama?: string;
  id_halte?: string;
  nama?: string;
  umum: number;
  pelajar: number;
  buruh: number;
  lansia: number;
  veteran: number;
  disabilitas: number;
  turun: number;
  total_naik?: number;
  naik?: number;
  penumpang?: number;
  total_penumpang?: number;
  tunai_kat?: Partial<Record<CategoryKey, number>>;
  nontunai_kat?: Partial<Record<CategoryKey, number>>;
  is_synthetic?: boolean;
}

export interface MetodeRincian {
  tunai?: number;
  manual?: number;
  ppt?: number;
  nontunai?: number;
  rev_tunai?: number;
  rev_nontunai?: number;
}

export interface TripRecord {
  id_perjalanan: string;
  tanggal?: string;
  koridor?: string;
  armada: string;
  rit: string;
  terminal_awal?: string;
  terminal_akhir?: string;
  arah?: string;
  jam_berangkat?: string;
  jam_berangkat_timer?: string;
  jam_berangkat_aktual?: string;
  jam_tiba_akhir?: string;
  jam_tiba_pramujasa?: string;
  waktu_tempuh_total?: number | null;
  pos_ppa?: string;
  jam_tiba_pos?: string;
  waktu_tempuh_pos?: number | null;
  headway_pos?: number | null;
  shift: string;
  pramujasa: string;
  kasir: string;
  pramudi: string;
  timer?: string;
  ppa?: string;
  ppt?: string;
  pola_operasional?: string;
  status_perjalanan?: string;
  id_manifest?: string;
  penumpang_pramujasa: number;
  penumpang_kasir: number;
  penumpang_turun: number;
  pendapatan: number;
  pnp_tunai?: number;
  pnp_manual?: number;
  pnp_ppt?: number;
  pnp_nontunai?: number;
  metode_rincian?: MetodeRincian;
  kategori_rincian?: {
    tunai?: Partial<Record<CategoryKey, number>>;
    nontunai?: Partial<Record<CategoryKey, number>>;
    manual_kat?: Partial<Record<CategoryKey, number>>;
    tunai_kat?: Partial<Record<CategoryKey, number>>;
    qris_kat?: Partial<Record<CategoryKey, number>>;
    tap_kat?: Partial<Record<CategoryKey, number>>;
    si_anteng_kat?: Partial<Record<CategoryKey, number>>;
  };
  jarak_km?: number;
  kecepatan_rata_rata?: number | null;
  selisih_jadwal_menit?: number | null;
  detail_halte?: HalteDetail[];
  keterangan_list?: string[];
  keterangan?: string;
}

export interface DataPpaRecord {
  id_perjalanan: string;
  tanggal: string;
  koridor: string;
  armada: string;
  rit: string;
  pramudi: string;
  arah: string;
  pos_ppa: string;
  jam_tiba_pos: string;
  headway_pos: number | null;
  waktu_tempuh_pos?: number | null;
  keterangan: string;
}

export interface TopHalteItem {
  halte?: string;
  nama_halte?: string;
  halte_nama?: string;
  id_halte?: string;
  nama?: string;
  penumpang?: number;
  total_penumpang?: number;
  total_naik?: number;
  naik?: number;
  jumlah?: number;
  total?: number;
}

export interface KendalaItem {
  id_perjalanan?: string;
  tanggal?: string;
  armada?: string;
  jenis_kendala?: string;
  kategori?: string;
  prioritas?: string;
  keterangan?: string;
}

export interface LostFoundItem {
  id_barang?: string;
  tanggal?: string;
  jam?: string;
  armada?: string;
  rit?: string;
  nama_barang?: string;
  kategori?: string;
  ditemukan_oleh?: string;
  status?: string;
}

export interface DashboardData {
  meta: {
    perusahaan: string;
    koridor: string;
    filter_tanggal: string;
    filter_shift?: string;
  };
  target: {
    penumpang_harian: number;
    pendapatan_harian: number;
    kapasitas_bus: number;
  };
  master_rit: MasterRitRecord[];
  data_operasional?: DataOperasionalRow[];
  data_tuker_role?: TukerRoleRecord[];
  timer_by_trip?: Record<
    string,
    {
      jadwal_berangkat?: string;
      jam_berangkat_aktual?: string;
      jam_tiba_aktual?: string;
    }
  >;
  pramujasa_by_trip?: Record<
    string,
    {
      pramujasa?: string;
      jam_tiba?: string;
    }
  >;
  ppt_by_trip?: Record<
    string,
    {
      ppt?: string;
      pnp_ppt?: number;
      tunai?: number;
      nontunai?: number;
      pendapatan?: number;
    }
  >;
  data_ppt?: Array<{
    id_ppt_transaksi: string;
    tanggal: string;
    shift: string;
    id_ppt: string;
    nama_ppt?: string;
    id_lokasi: string;
    nama_halte: string;
    total_tunai: number;
    total_qris?: number;
    total_tapping?: number;
    total_si_anteng?: number;
    total_non_tunai: number;
    total_penumpang: number;
    total_pendapatan_rp: number;
    tunai_kat?: Partial<Record<CategoryKey, number>>;
    qris_kat?: Partial<Record<CategoryKey, number>>;
    tap_kat?: Partial<Record<CategoryKey, number>>;
    si_anteng_kat?: Partial<Record<CategoryKey, number>>;
  }>;
  master_petugas?: {
    pramujasa: MasterOption[];
    timer: MasterOption[];
    ppa: MasterOption[];
  };
  kpi: {
    total_perjalanan?: number;
    total_penumpang_kasir: number;
    total_penumpang_pramujasa: number;
    total_pendapatan: number;
    rata_rata_waktu_tempuh_pos: number;
    kecepatan_rata_rata_kmj?: number;
    rata_rata_headway_pos: number;
    total_kendala: number;
    total_lost_found: number;
    lost_found_di_kantor: number;
  };
  penumpang_dan_pendapatan: {
    metode_pembayaran: {
      TUNAI: number;
      NONTUNAI: number;
      MANUAL: number;
      PPT?: number;
    };
    kategori_penumpang: Record<CategoryKey, number>;
    top_halte: TopHalteItem[];
  };
  rekonsiliasi: {
    per_perjalanan: TripRecord[];
  };
  data_ppa: DataPpaRecord[];
  ketepatan_waktu: {
    ppa_records: DataPpaRecord[];
  };
  kendala_armada: {
    items: KendalaItem[];
  };
  lost_found: {
    items: LostFoundItem[];
  };
  absensi?: {
    items: AbsensiRecord[];
  };
}

export interface EnrichedTripMetrics extends TripRecord {
  pramudi: string;
  arah: string;
  jamBerangkat: string;
  waktuPos: number;
  waktuTotal: number;
  jarakKm: number;
  kecepatanKmh: number;
  matchedMaster: boolean;
}

export interface TripBreakdown {
  tanggal: string;
  pnpTunaiMurni: number;
  pnpManual: number;
  pnpPpt: number;
  pnpTunaiGabungan: number;
  pnpNonTunai: number;
  revTunaiGabungan: number;
  revNonTunai: number;
  katTunai: Record<CategoryKey, number>;
  katNonTunai: Record<CategoryKey, number>;
}

export type PolaOperasional = "REGULER" | "WEEKEND" | "LIBUR1" | "LIBUR2";

export interface MasterOption {
  id: string;
  nama: string;
  status?: string;
  awal_operasional?: string;
  role_label?: string;
}

export interface MasterArmadaItem {
  id_armada: string;
  nopol: string;
  awal_operasional: string;
  status_armada: string;
  status_operasi: string;
}

export interface MasterJadwalItem {
  id_jadwal: string;
  id_koridor: string;
  id_armada: string;
  id_rit: string;
  pola_operasional: string;
  jam_berangkat: string;
  shift: string;
  status: string;
  no_rit_harian: string;
}

export interface DataManifestRow {
  id_manifest: string;
  tanggal_operasional: string;
  id_koridor: string;
  id_armada: string;
  pola_operasional: string;
  id_pramudi: string;
  id_timer_shift1: string;
  id_timer_shift2: string;
  id_pramujasa_shift1: string;
  id_pramujasa_shift2: string;
  id_kasir_shift1: string;
  id_kasir_shift2: string;
  id_ppa_shift1: string;
  id_ppa_shift2: string;
  id_ppt_bulupitu?: string;
  id_ppt_bukateja?: string;
  id_ppt_shift1?: string;
  id_ppt_shift2?: string;
  status_generate: string;
  status_operasional: string;
  created_at?: string;
  update_at?: string;
  created_by?: string;
  update_by?: string;
  keterangan?: string;
}

export interface StationOfficersConfig {
  timer_bp_s1: string;
  timer_bp_s2: string;
  timer_bk_s1: string;
  timer_bk_s2: string;
  kasir_bp_s1: string;
  kasir_bp_s2: string;
  kasir_bk_s1: string;
  kasir_bk_s2: string;
  ppa_jompo_s1: string;
  ppa_jompo_s2: string;
  ppa_pbg_s1: string;
  ppa_pbg_s2: string;
  ppt_bp_s1: string;
  ppt_bp_s2: string;
  ppt_bk_s1: string;
  ppt_bk_s2: string;
}

export interface DataOperasionalRow {
  id_perjalanan: string;
  id_manifest: string;
  tanggal_operasional: string;
  id_koridor: string;
  id_jadwal: string;
  id_armada: string;
  id_rit: string;
  id_rit_harian: string;
  pola_operasional: string;
  terminal_awal?: string;
  terminal_akhir?: string;
  jam_berangkat: string;
  id_pramudi: string;
  nama_pramudi: string;
  id_pramujasa: string;
  nama_pramujasa: string;
  id_timer: string;
  nama_timer: string;
  id_kasir: string;
  nama_kasir: string;
  id_ppa: string;
  nama_ppa: string;
  id_ppa_jompo?: string;
  nama_ppa_jompo?: string;
  id_ppa_purbalingga?: string;
  nama_ppa_purbalingga?: string;
  id_ppt?: string;
  nama_ppt?: string;
  id_ppt_bulupitu?: string;
  id_ppt_bukateja?: string;
  id_ppt_bp?: string;
  nama_ppt_bp?: string;
  id_ppt_bk?: string;
  nama_ppt_bk?: string;
  status_perjalanan: string;
  keterangan: string;
  created_at?: string;
  created_by?: string;
  updated_at?: string;
  updated_by?: string;
  status_ai?: string;
}

export interface ManifestBundle {
  tanggal: string;
  station_officers?: StationOfficersConfig;
  masters: {
    armada: MasterArmadaItem[];
    jadwal: MasterJadwalItem[];
    rit: Record<string, string>[];
    pramudi: MasterOption[];
    pramujasa: MasterOption[];
    timer: MasterOption[];
    ppa: MasterOption[];
    ppt: MasterOption[];
    kasir: MasterOption[];
    admin_kantor: MasterOption[];
    koorlay: MasterOption[];
  };
  manifest_rows: DataManifestRow[];
  operasional_rows: DataOperasionalRow[];
}


