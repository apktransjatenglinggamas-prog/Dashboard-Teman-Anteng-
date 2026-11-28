interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`${
          compact ? "w-9 h-9" : "w-[72px] h-9"
        } rounded-lg overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700 bg-white flex items-center justify-center`}
      >
        <img
          src="https://i.ibb.co.com/6JwsY0yN/Whats-App-Image-2026-11-28-at-23-02-04.jpg"
          alt="Logo Teman Anteng"
          referrerPolicy="no-referrer"
          className={`w-full h-full ${compact ? "object-contain" : "object-cover"}`}
        />
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
            Teman Anteng
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            BRT TransJateng · KOR01
          </div>
        </div>
      )}
    </div>
  );
}
