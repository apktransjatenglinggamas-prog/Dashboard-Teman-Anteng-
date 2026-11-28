import { useMemo, useState } from "react";
import type { DashboardData } from "../types/dashboard";

interface KendalaPageProps {
  data: DashboardData;
}

export function KendalaPage({ data }: KendalaPageProps) {
  const items = data.kendala_armada?.items || [];
  const [query, setQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((k) => {
      if (
        priorityFilter &&
        String(k.prioritas || "").toUpperCase() !== priorityFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(k.armada || "").toLowerCase().includes(q) ||
        String(k.jenis_kendala || "").toLowerCase().includes(q) ||
        String(k.kategori || "").toLowerCase().includes(q) ||
        String(k.keterangan || "").toLowerCase().includes(q)
      );
    });
  }, [items, query, priorityFilter]);

  return (
    <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Rekap Kendala &amp; Kerusakan Armada
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Menampilkan {filtered.length} dari {items.length} catatan kendala.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari armada / jenis kendala..."
            className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          />
          <select
            aria-label="Filter Prioritas"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer"
          >
            <option value="">Semua Prioritas</option>
            <option value="TINGGI">TINGGI</option>
            <option value="SEDANG">SEDANG</option>
            <option value="RENDAH">RENDAH</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 dark:bg-[#0b1120] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Tanggal</th>
              <th className="py-2.5 px-4 font-semibold">Armada</th>
              <th className="py-2.5 px-4 font-semibold">Jenis Kendala</th>
              <th className="py-2.5 px-4 font-semibold">Kategori</th>
              <th className="py-2.5 px-4 font-semibold">Prioritas</th>
              <th className="py-2.5 px-4 font-semibold">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
            {filtered.length > 0 ? (
              filtered.map((k, idx) => (
                <tr key={`${k.armada}-${k.tanggal}-${idx}`}>
                  <td className="py-2.5 px-4 font-mono tabular-nums">
                    {k.tanggal || "-"}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                    {k.armada || "-"}
                  </td>
                  <td className="py-2.5 px-4">{k.jenis_kendala || "-"}</td>
                  <td className="py-2.5 px-4">{k.kategori || "-"}</td>
                  <td className="py-2.5 px-4">
                    <span className="inline-block px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                      {k.prioritas || "-"}
                    </span>
                  </td>
                  <td className="py-2.5 px-4">{k.keterangan || "-"}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="py-6 text-center text-slate-500">
                  Tidak ada catatan kendala armada
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
