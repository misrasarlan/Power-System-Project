"use client";

import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Sun, MapPin, Gauge, Percent, Compass, Mountain, Zap, Wallet, Leaf,
  Loader2, AlertTriangle, FileDown, Banknote, TrendingUp, PiggyBank,
  CalendarClock, Info, Globe2,
} from "lucide-react";
import SeasonalChart from "@/components/SeasonalChart";
import LocationSearch from "@/components/LocationSearch";
import MonthlyTable from "@/components/MonthlyTable";
import ReportDocument from "@/components/ReportDocument";
import { reverseGeocode, type GeoResult } from "@/lib/geocode";
import { exportElementToPdf } from "@/lib/exportPdf";
import type { OptimizeResult, LocationInfo, OptimizeInputs } from "@/lib/types";

// Leaflet yalnızca tarayıcıda çalışır -> SSR kapalı dinamik import.
const MapPicker = dynamic(() => import("@/components/MapPicker"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-slate-500">
      Harita yükleniyor…
    </div>
  ),
});

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

export default function Home() {
  // Girdiler — başlangıç İstanbul
  const [lat, setLat] = useState(41.0082);
  const [lon, setLon] = useState(28.9784);
  const [capacityKw, setCapacityKw] = useState(5);
  const [lossPercentage, setLossPercentage] = useState(14);
  const [installationCost, setInstallationCost] = useState<string>(""); // boş = opsiyonel
  const [lifetimeYears, setLifetimeYears] = useState(25);

  const [location, setLocation] = useState<LocationInfo>({
    name: "İstanbul, Türkiye", city: "İstanbul", country: "Türkiye",
  });

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [usedInputs, setUsedInputs] = useState<OptimizeInputs | null>(null);

  const resultsRef = useRef<HTMLDivElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  // --- Konum seçimi ---
  function applyPickedLocation(la: number, lo: number, info?: Partial<LocationInfo>) {
    setLat(Number(la.toFixed(4)));
    setLon(Number(lo.toFixed(4)));
    if (info) setLocation({ name: info.name ?? null, city: info.city ?? null, country: info.country ?? null });
  }

  function handleSearchPick(r: GeoResult) {
    applyPickedLocation(r.lat, r.lon, { name: r.displayName, city: r.city, country: r.country });
  }

  async function handleMapClick(la: number, lo: number) {
    applyPickedLocation(la, lo, { name: "Yükleniyor…" });
    const info = await reverseGeocode(Number(la.toFixed(4)), Number(lo.toFixed(4)));
    setLocation(
      info
        ? { name: info.displayName, city: info.city, country: info.country }
        : { name: null, city: null, country: null }
    );
  }

  // --- Optimizasyon ---
  async function handleSubmit() {
    setLoading(true);
    setError(null);

    const costNum = installationCost.trim() === "" ? null : Number(installationCost);
    const snapshot: OptimizeInputs = {
      lat: Number(lat), lon: Number(lon),
      capacity_kw: Number(capacityKw), loss_percentage: Number(lossPercentage),
      installation_cost: costNum, system_lifetime_years: Number(lifetimeYears),
    };

    // Basit form doğrulaması
    if (costNum !== null && (Number.isNaN(costNum) || costNum < 0)) {
      setError("Kurulum maliyeti geçerli, pozitif bir sayı olmalı (veya boş bırakın).");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(snapshot),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Backend error:", response.status, errorText);
        let friendly = `İstek başarısız oldu (HTTP ${response.status}).`;
        try {
          const parsed = JSON.parse(errorText);
          if (parsed?.message) friendly = parsed.message;
          if (parsed?.detail && typeof parsed.detail === "string") friendly += ` ${parsed.detail}`;
        } catch {
          if (errorText) friendly += ` ${errorText.slice(0, 200)}`;
        }
        setError(friendly);
        return;
      }

      const data: OptimizeResult = await response.json();
      setResult(data);
      setUsedInputs(snapshot);
      // Sonuç bölümüne yumuşak kaydır
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch (err) {
      console.error("Network/fetch error:", err);
      setError("Sunucuya bağlanılamadı. Backend'in http://localhost:8000 adresinde çalıştığından emin olun.");
    } finally {
      setLoading(false);
    }
  }

  // --- PDF ---
  async function handleDownloadPdf() {
    if (!reportRef.current || !result) return;
    setExporting(true);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      await exportElementToPdf(reportRef.current, `gunes-paneli-raporu-${stamp}.pdf`);
    } catch (err) {
      console.error("PDF export error:", err);
      setError("PDF oluşturulamadı. Lütfen tekrar deneyin.");
    } finally {
      setExporting(false);
    }
  }

  // --- Türetilmiş gösterim verileri ---
  const techMetrics = useMemo(() => {
    if (!result) return [];
    return [
      { icon: Mountain, label: "Optimal Eğim", value: `${result.best_tilt.toLocaleString("tr-TR")}°`, accent: "text-emerald-400" },
      { icon: Compass, label: "Optimal Yön", value: `${result.best_azimuth.toLocaleString("tr-TR")}°`, accent: "text-sky-400" },
      { icon: Zap, label: "Yıllık Üretim", value: `${result.annual_energy_kwh.toLocaleString("tr-TR")} kWh`, accent: "text-amber-400" },
      { icon: Wallet, label: "Yıllık Gelir", value: `${result.annual_revenue.toLocaleString("tr-TR")} ₺`, accent: "text-yellow-300" },
      { icon: Leaf, label: "CO₂ Tasarrufu", value: `${result.co2_saved_kg.toLocaleString("tr-TR")} kg`, accent: "text-green-400" },
    ];
  }, [result]);

  const financials = useMemo(() => {
    if (!result || result.payback_years === null) return null;
    return [
      { icon: CalendarClock, label: "Geri Ödeme", value: `${result.payback_years?.toLocaleString("tr-TR")} yıl`, accent: "text-amber-300" },
      { icon: Banknote, label: "Ömür Boyu Gelir", value: `${result.lifetime_revenue?.toLocaleString("tr-TR")} ₺`, accent: "text-emerald-300" },
      { icon: PiggyBank, label: "Net Kâr", value: `${result.net_profit?.toLocaleString("tr-TR")} ₺`, accent: "text-green-400" },
      { icon: TrendingUp, label: "ROI", value: `${result.roi_percentage?.toLocaleString("tr-TR")} %`, accent: "text-sky-300" },
    ];
  }, [result]);

  const solarNote = useMemo(() => {
    if (!result) return null;
    const yld = result.annual_energy_kwh / Math.max(capacityKw, 0.001); // kWh/kWp
    let level = "orta";
    if (yld >= 1500) level = "çok yüksek";
    else if (yld >= 1300) level = "yüksek";
    else if (yld >= 1100) level = "iyi";
    return { yld: Math.round(yld), level };
  }, [result, capacityKw]);

  return (
    <main className="min-h-screen bg-grid-glow bg-[#0b1120] px-4 py-6 sm:px-8 sm:py-10">
      {/* Header */}
      <header className="mx-auto mb-8 flex max-w-7xl items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-glass">
          <Sun className="h-6 w-6 text-[#0b1120]" />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">
            Güneş Paneli Optimizasyon Motoru
          </h1>
          <p className="text-sm text-slate-400">
            PVGIS tabanlı eğim/yön optimizasyonu, finansal analiz &amp; raporlama
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 lg:grid-cols-12">
        {/* SOL PANEL: Girdiler */}
        <section className="glass h-fit rounded-2xl p-5 lg:col-span-4 lg:sticky lg:top-6">
          <h2 className="mb-4 flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-slate-300">
            <MapPin className="h-4 w-4 text-amber-400" /> Konum &amp; Parametreler
          </h2>

          {/* Arama */}
          <div className="mb-3">
            <LocationSearch onPick={handleSearchPick} />
          </div>

          {/* Harita */}
          <div className="mb-4 h-56 overflow-hidden rounded-xl border border-white/10">
            <MapPicker lat={lat} lon={lon} onSelect={({ lat: la, lon: lo }) => handleMapClick(la, lo)} />
          </div>

          {/* Koordinat */}
          <div className="mb-5 grid grid-cols-2 gap-3">
            <Field label="Enlem (lat)"><span className="font-mono">{lat}</span></Field>
            <Field label="Boylam (lon)"><span className="font-mono">{lon}</span></Field>
          </div>

          {/* Capacity */}
          <SliderRow icon={Gauge} label="Kurulu Güç" value={`${capacityKw} kWp`}>
            <input type="range" min={1} max={100} step={1} value={capacityKw}
              onChange={(e) => setCapacityKw(Number(e.target.value))} className="w-full" />
          </SliderRow>

          {/* Loss */}
          <SliderRow icon={Percent} label="Sistem Kaybı" value={`${lossPercentage}%`}>
            <input type="range" min={0} max={40} step={1} value={lossPercentage}
              onChange={(e) => setLossPercentage(Number(e.target.value))} className="w-full" />
          </SliderRow>

          {/* Sistem ömrü */}
          <SliderRow icon={CalendarClock} label="Sistem Ömrü" value={`${lifetimeYears} yıl`}>
            <input type="range" min={1} max={40} step={1} value={lifetimeYears}
              onChange={(e) => setLifetimeYears(Number(e.target.value))} className="w-full" />
          </SliderRow>

          {/* Kurulum maliyeti (opsiyonel) */}
          <div className="mb-6">
            <label className="mb-2 flex items-center gap-2 text-sm text-slate-300">
              <Banknote className="h-4 w-4 text-amber-400" /> Kurulum Maliyeti
              <span className="text-xs text-slate-500">(opsiyonel)</span>
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 focus-within:border-amber-400/50">
              <input
                type="number" min={0} inputMode="numeric" value={installationCost}
                onChange={(e) => setInstallationCost(e.target.value)}
                placeholder="Örn. 150000"
                className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <span className="text-sm text-slate-400">₺</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Girilirse geri ödeme süresi, net kâr ve ROI hesaplanır.
            </p>
          </div>

          {/* Buton */}
          <button
            onClick={handleSubmit} disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-3 font-semibold text-[#0b1120] shadow-lg shadow-amber-500/20 transition hover:from-amber-300 hover:to-orange-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <><Loader2 className="h-5 w-5 animate-spin" /> PVGIS verileri alınıyor…</>
            ) : (
              <><Sun className="h-5 w-5" /> Optimizasyonu Başlat</>
            )}
          </button>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}
        </section>

        {/* SAĞ PANEL: Sonuçlar */}
        <section ref={resultsRef} className="space-y-6 lg:col-span-8">
          {/* Aksiyon çubuğu */}
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium uppercase tracking-wider text-slate-300">
              Sonuçlar
            </h2>
            <button
              onClick={handleDownloadPdf} disabled={!result || exporting}
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              PDF Rapor İndir
            </button>
          </div>

          {/* Teknik metrikler */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {techMetrics.length === 0
              ? Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)
              : techMetrics.map((m) => <MetricCard key={m.label} {...m} />)}
          </div>

          {/* Finansal analiz */}
          {result && (
            <div className="glass rounded-2xl p-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-slate-300">
                <TrendingUp className="h-4 w-4 text-amber-400" /> Finansal Analiz
              </h3>
              {financials ? (
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {financials.map((f) => <MetricCard key={f.label} {...f} compact />)}
                </div>
              ) : (
                <p className="text-sm text-slate-400">
                  Finansal analiz için sol panelden <strong className="text-slate-200">Kurulum Maliyeti</strong> girip tekrar hesaplayın.
                </p>
              )}
            </div>
          )}

          {/* Konum / Yerleşim özeti */}
          {result && (
            <div className="glass rounded-2xl p-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-slate-300">
                <Globe2 className="h-4 w-4 text-amber-400" /> Yerleşim Özeti
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 text-sm">
                  <InfoLine k="Konum" v={location.name ?? "—"} />
                  <InfoLine k="Şehir / Ülke" v={[location.city, location.country].filter(Boolean).join(" / ") || "—"} />
                  <InfoLine k="Koordinat" v={`${lat}, ${lon}`} mono />
                  {solarNote && (
                    <InfoLine k="Güneş Potansiyeli"
                      v={`${solarNote.level} (${solarNote.yld.toLocaleString("tr-TR")} kWh/kWp)`} />
                  )}
                </div>
                <div className="space-y-2.5">
                  <Hint icon={Mountain} title="Optimum Eğim (Tilt) nedir?">
                    Panellerin yatayla yaptığı açı. Bu açıda yıllık güneşlenme ve üretim
                    maksimize olur. Bu konum için PVGIS {result.best_tilt}° öneriyor.
                  </Hint>
                  <Hint icon={Compass} title="Azimut nedir?">
                    Panellerin baktığı yatay yön. 0° tam güneyi gösterir; küçük pozitif
                    değer hafif batıya dönüştür. Burada optimum {result.best_azimuth}°.
                  </Hint>
                </div>
              </div>
            </div>
          )}

          {/* Mevsimsel grafik */}
          <div className="glass rounded-2xl p-5">
            <h3 className="mb-4 text-sm font-medium uppercase tracking-wider text-slate-300">
              Mevsimsel Üretim Profili
            </h3>
            {result ? (
              <SeasonalChart data={result.seasonal_profiles} />
            ) : (
              <div className="flex h-72 items-center justify-center text-center text-slate-500">
                Konum seçip “Optimizasyonu Başlat”a basın.
              </div>
            )}
          </div>

          {/* Aylık tablo */}
          {result && (
            <div className="glass rounded-2xl p-5">
              <h3 className="mb-4 text-sm font-medium uppercase tracking-wider text-slate-300">
                Aylık Üretim Tablosu
              </h3>
              <MonthlyTable data={result.monthly_profile} />
            </div>
          )}
        </section>
      </div>

      {/* Gizli PDF şablonu (ekranda görünmez, dışa aktarımda kullanılır) */}
      {result && usedInputs && (
        <div aria-hidden className="pointer-events-none fixed -left-[10000px] top-0">
          <ReportDocument
            ref={reportRef}
            inputs={usedInputs}
            result={result}
            location={location}
            generatedAt={new Date().toLocaleString("tr-TR")}
          />
        </div>
      )}
    </main>
  );
}

/* ---------------- küçük sunum bileşenleri ---------------- */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
      <div className="text-[11px] uppercase text-slate-400">{label}</div>
      <div className="text-sm text-slate-100">{children}</div>
    </div>
  );
}

function SliderRow({
  icon: Icon, label, value, children,
}: { icon: React.ElementType; label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="flex items-center gap-2 text-slate-300">
          <Icon className="h-4 w-4 text-amber-400" /> {label}
        </span>
        <span className="font-mono text-amber-300">{value}</span>
      </div>
      {children}
    </div>
  );
}

function MetricCard({
  icon: Icon, label, value, accent, compact,
}: { icon: React.ElementType; label: string; value: string; accent: string; compact?: boolean }) {
  return (
    <div className={`glass flex flex-col justify-between rounded-2xl p-4 ${compact ? "h-24" : "h-28"}`}>
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Icon className={`h-4 w-4 ${accent}`} /> {label}
      </div>
      <div className={`${compact ? "text-xl" : "text-2xl"} font-bold ${accent}`}>{value}</div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="glass flex h-28 flex-col justify-between rounded-2xl p-4 opacity-50">
      <div className="h-4 w-20 rounded bg-white/10" />
      <div className="h-6 w-16 rounded bg-white/10" />
    </div>
  );
}

function InfoLine({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/5 pb-2">
      <span className="text-slate-400">{k}</span>
      <span className={`text-right text-slate-100 ${mono ? "font-mono" : ""}`}>{v}</span>
    </div>
  );
}

function Hint({
  icon: Icon, title, children,
}: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3">
      <div className="mb-1 flex items-center gap-1.5 text-sm font-medium text-slate-200">
        <Icon className="h-3.5 w-3.5 text-amber-400" /> {title}
      </div>
      <p className="flex items-start gap-1.5 text-xs leading-relaxed text-slate-400">
        <Info className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />
        <span>{children}</span>
      </p>
    </div>
  );
}
