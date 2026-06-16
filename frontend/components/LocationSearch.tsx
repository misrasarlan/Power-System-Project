"use client";

import { useEffect, useRef, useState } from "react";
import { Search, Loader2, MapPin } from "lucide-react";
import { searchPlaces, type GeoResult } from "@/lib/geocode";

/**
 * LocationSearch
 * --------------
 * Şehir/ilçe/adres arama kutusu (Nominatim). Debounce'lu, hata-toleranslı.
 * Seçim yapılınca `onPick` ile konum yukarı bildirilir.
 */
export default function LocationSearch({
  onPick,
}: {
  onPick: (r: GeoResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeoResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // Debounce'lu arama
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setError(null);
      return;
    }
    setLoading(true);
    const handle = setTimeout(async () => {
      try {
        const found = await searchPlaces(q);
        setResults(found);
        setOpen(true);
        setError(found.length === 0 ? "Sonuç bulunamadı." : null);
      } catch {
        setError("Arama servisine ulaşılamadı. Lütfen tekrar deneyin.");
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 500); // Nominatim politikası için debounce

    return () => clearTimeout(handle);
  }, [query]);

  // Dışarı tıklayınca kapan
  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function pick(r: GeoResult) {
    onPick(r);
    setQuery(r.displayName.split(",").slice(0, 2).join(", "));
    setOpen(false);
  }

  return (
    <div ref={boxRef} className="relative">
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 focus-within:border-amber-400/50 transition">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          placeholder="Şehir, ilçe veya adres ara… (örn. İstanbul Kadıköy)"
          className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-400" />}
      </div>

      {open && (results.length > 0 || error) && (
        <div className="absolute z-[1000] mt-2 w-full overflow-hidden rounded-xl border border-white/10 bg-[#0f172a]/95 shadow-xl backdrop-blur">
          {error ? (
            <div className="px-3 py-2.5 text-sm text-slate-400">{error}</div>
          ) : (
            results.map((r, i) => (
              <button
                key={`${r.lat}-${r.lon}-${i}`}
                onClick={() => pick(r)}
                className="flex w-full items-start gap-2 border-b border-white/5 px-3 py-2.5 text-left transition last:border-0 hover:bg-white/5"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span className="text-sm text-slate-200">{r.displayName}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
