export type ThemeMode = "night" | "light";

export type PageKey =
  | "penumpang"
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
