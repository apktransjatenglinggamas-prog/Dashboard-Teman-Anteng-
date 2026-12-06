import { useState, useRef, useEffect } from "react";
import { Globe, Lock, Unlock, Check } from "lucide-react";

interface EndpointFooterWidgetProps {
  apiUrl: string;
  onApiUrlChange: (url: string) => void;
}

export function EndpointFooterWidget({
  apiUrl,
  onApiUrlChange,
}: EndpointFooterWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [passInput, setPassInput] = useState("");
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setErr("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  function handleUnlock() {
    if (passInput.trim() === "123456789") {
      setUnlocked(true);
      setErr("");
      setPassInput("");
    } else {
      setErr("Password salah (Gunakan 123456789)");
    }
  }

  function handleLock() {
    setUnlocked(false);
    setPassInput("");
    setErr("");
  }

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-2 py-1 bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 shadow-sm transition-colors cursor-pointer"
        title="Pengaturan Endpoint"
      >
        <div className="w-5 h-5 rounded bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center text-sky-600 dark:text-sky-400">
          <Globe className="w-3.5 h-3.5" />
        </div>
        {unlocked ? (
          <Unlock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Lock className="w-3 h-3 text-slate-400" />
        )}
      </button>

      {isOpen && (
        <div className="absolute bottom-full right-0 mb-2 w-72 sm:w-80 p-3.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 space-y-3 text-left">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Endpoint GAS</span>
            </div>
            {unlocked ? (
              <button
                type="button"
                onClick={handleLock}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                <Lock className="w-2.5 h-2.5" />
                <span>Kunci</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                <Lock className="w-2.5 h-2.5" />
                <span>Terkunci (Pass: 123456789)</span>
              </span>
            )}
          </div>

          {!unlocked ? (
            <div className="space-y-2">
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Masukkan password untuk membuka dan mengubah Endpoint.
              </p>
              <div className="flex items-center gap-1.5">
                <input
                  type="password"
                  value={passInput}
                  onChange={(e) => {
                    setPassInput(e.target.value);
                    if (err) setErr("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleUnlock();
                    }
                  }}
                  placeholder="Password (123456789)"
                  className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="button"
                  onClick={handleUnlock}
                  className="px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Buka
                </button>
              </div>
              {err && <p className="text-[11px] text-rose-600 dark:text-rose-400">{err}</p>}
            </div>
          ) : (
            <div className="space-y-2">
              <label
                htmlFor="widgetApiUrl"
                className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
              >
                URL Web App Google Apps Script
              </label>
              <input
                id="widgetApiUrl"
                type="url"
                value={apiUrl}
                onChange={(e) => onApiUrlChange(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0b1120] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                  ✓ Endpoint Terbuka &amp; Dapat Diedit
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(apiUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    } catch {}
                  }}
                  className="px-2 py-1 text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"
                >
                  {copied ? "Tersalin" : "Salin URL"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
