import { useMemo, useState } from "react";
import type { DashboardData } from "../types/dashboard";

interface LostFoundPageProps {
  data: DashboardData;
}

export function LostFoundPage({ data }: LostFoundPageProps) {
  const items = data.lost_found?.items || [];
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (lf) =>
        String(lf.id_barang || "").toLowerCase().includes(q) ||
        String(lf.armada || "").toLowerCase().includes(q) ||
        String(lf.nama_barang || "").toLowerCase().includes(q) ||
        String(lf.ditemukan_oleh || "").toLowerCase().includes(q) ||
        String(lf.status || "").toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Rekap Barang Tertinggal (Lost &amp; Found)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Menampilkan {filtered.length} dari {items.length} catatan barang temuan.
          </p>
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari barang / armada / penemu..."
          className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-4 font-semibold">ID Barang</th>
              <th className="py-2.5 px-4 font-semibold">Tanggal &amp; Jam</th>
              <th className="py-2.5 px-4 font-semibold">Armada / Rit</th>
              <th className="py-2.5 px-4 font-semibold">Barang &amp; Kategori</th>
              <th className="py-2.5 px-4 font-semibold">Ditemukan Oleh</th>
              <th className="py-2.5 px-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
            {filtered.length > 0 ? (
              filtered.map((lf, idx) => (
                <tr key={`${lf.id_barang}-${idx}`}>
                  <td className="py-2.5 px-4 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {lf.id_barang || "-"}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums">
                    {lf.tanggal || "-"} {lf.jam || ""}
                  </td>
                  <td className="py-2.5 px-4">
                    {lf.armada || "-"} / {lf.rit || "-"}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                    {lf.nama_barang || "-"}{" "}
                    <span className="text-slate-500 dark:text-slate-400">
                      ({lf.kategori || "-"})
                    </span>
                  </td>
                  <td className="py-2.5 px-4">{lf.ditemukan_oleh || "-"}</td>
                  <td className="py-2.5 px-4">
                    <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30">
                      {lf.status || "-"}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-6 text-center text-slate-500">
                  Tidak ada data barang tertinggal
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
