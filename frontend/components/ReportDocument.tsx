"use client";

import { forwardRef } from "react";
import type { OptimizeInputs, OptimizeResult, LocationInfo } from "@/lib/types";
import { monthTr } from "./MonthlyTable";

/**
 * ReportDocument
 * --------------
 * PDF için KURUMSAL BEYAZ rapor şablonu. Ekranda gizli tutulur, dışa aktarımda
 * html2canvas ile görüntülenir. Inline stiller kullanılır (html2canvas güvenliği
 * + dark temadan bağımsız temiz görünüm). Türkçe karakterler tarayıcı fontuyla
 * render edildiği için sorunsuzdur.
 */

const NF = (n: number | null | undefined, suffix = "") =>
  n === null || n === undefined
    ? "—"
    : `${n.toLocaleString("tr-TR")}${suffix}`;

const C = {
  ink: "#0f172a",
  sub: "#475569",
  line: "#e2e8f0",
  brand: "#d97706",
  soft: "#f8fafc",
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        padding: "7px 0",
        borderBottom: `1px solid ${C.line}`,
        fontSize: 13,
      }}
    >
      <span style={{ color: C.sub }}>{label}</span>
      <span style={{ color: C.ink, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: 1,
        textTransform: "uppercase",
        color: C.brand,
        margin: "22px 0 8px",
      }}
    >
      {children}
    </div>
  );
}

type Props = {
  inputs: OptimizeInputs;
  result: OptimizeResult;
  location: LocationInfo;
  generatedAt: string;
};

const ReportDocument = forwardRef<HTMLDivElement, Props>(function ReportDocument(
  { inputs, result, location, generatedAt },
  ref
) {
  return (
    <div
      ref={ref}
      style={{
        width: 794, // ~A4 @96dpi
        background: "#ffffff",
        color: C.ink,
        padding: "40px 44px",
        fontFamily:
          "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        boxSizing: "border-box",
      }}
    >
      {/* Başlık */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          borderBottom: `3px solid ${C.brand}`,
          paddingBottom: 14,
        }}
      >
        <div>
          <div style={{ fontSize: 22, fontWeight: 800 }}>
            ☀️ Güneş Paneli Optimizasyon Raporu
          </div>
          <div style={{ fontSize: 13, color: C.sub, marginTop: 4 }}>
            PVGIS tabanlı eğim/yön optimizasyonu ve finansal analiz
          </div>
        </div>
        <div style={{ fontSize: 12, color: C.sub, textAlign: "right" }}>
          Oluşturulma<br />
          <strong style={{ color: C.ink }}>{generatedAt}</strong>
        </div>
      </div>

      {/* Konum */}
      <SectionTitle>Konum Bilgisi</SectionTitle>
      <Row label="Konum Adı" value={location.name ?? "—"} />
      <Row
        label="Şehir / Ülke"
        value={[location.city, location.country].filter(Boolean).join(" / ") || "—"}
      />
      <Row label="Enlem (lat)" value={String(inputs.lat)} />
      <Row label="Boylam (lon)" value={String(inputs.lon)} />

      {/* Parametreler */}
      <SectionTitle>Sistem Parametreleri</SectionTitle>
      <Row label="Kurulu Güç" value={NF(inputs.capacity_kw, " kWp")} />
      <Row label="Sistem Kaybı" value={NF(inputs.loss_percentage, " %")} />
      <Row label="Kurulum Maliyeti" value={NF(inputs.installation_cost, " ₺")} />
      <Row label="Sistem Ömrü" value={NF(inputs.system_lifetime_years, " yıl")} />

      {/* Teknik sonuçlar */}
      <SectionTitle>Teknik Sonuçlar</SectionTitle>
      <Row label="Optimal Eğim (Tilt)" value={NF(result.best_tilt, "°")} />
      <Row label="Optimal Yön (Azimuth)" value={NF(result.best_azimuth, "°")} />
      <Row label="Yıllık Üretim" value={NF(result.annual_energy_kwh, " kWh")} />
      <Row label="Yıllık Gelir" value={NF(result.annual_revenue, " ₺")} />
      <Row label="CO₂ Tasarrufu" value={NF(result.co2_saved_kg, " kg")} />

      {/* Finansal analiz */}
      <SectionTitle>Finansal Analiz</SectionTitle>
      <Row label="Geri Ödeme Süresi" value={NF(result.payback_years, " yıl")} />
      <Row label="Ömür Boyu Gelir" value={NF(result.lifetime_revenue, " ₺")} />
      <Row label="Net Kâr" value={NF(result.net_profit, " ₺")} />
      <Row label="Yatırım Getirisi (ROI)" value={NF(result.roi_percentage, " %")} />

      {/* Mevsimsel özet */}
      <SectionTitle>Mevsimsel Üretim Özeti</SectionTitle>
      <div style={{ display: "flex", gap: 10 }}>
        {(
          [
            ["İlkbahar", result.seasonal_profiles.spring],
            ["Yaz", result.seasonal_profiles.summer],
            ["Sonbahar", result.seasonal_profiles.autumn],
            ["Kış", result.seasonal_profiles.winter],
          ] as const
        ).map(([label, pts]) => {
          const sum = pts.reduce((s, p) => s + p.energy_kwh, 0);
          return (
            <div
              key={label}
              style={{
                flex: 1,
                background: C.soft,
                border: `1px solid ${C.line}`,
                borderRadius: 8,
                padding: "10px 12px",
              }}
            >
              <div style={{ fontSize: 12, color: C.sub }}>{label}</div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>
                {sum.toLocaleString("tr-TR", { maximumFractionDigits: 0 })} kWh
              </div>
            </div>
          );
        })}
      </div>

      {/* Aylık tablo */}
      <SectionTitle>Aylık Üretim Profili</SectionTitle>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
        <thead>
          <tr style={{ background: C.soft }}>
            <th style={{ textAlign: "left", padding: "8px 10px", color: C.sub }}>Ay</th>
            <th style={{ textAlign: "right", padding: "8px 10px", color: C.sub }}>
              Üretim (kWh)
            </th>
          </tr>
        </thead>
        <tbody>
          {result.monthly_profile.map((p) => (
            <tr key={String(p.month)} style={{ borderBottom: `1px solid ${C.line}` }}>
              <td style={{ padding: "7px 10px" }}>{monthTr(p.month)}</td>
              <td style={{ padding: "7px 10px", textAlign: "right", fontWeight: 600 }}>
                {p.energy_kwh.toLocaleString("tr-TR")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Footer */}
      <div
        style={{
          marginTop: 26,
          paddingTop: 12,
          borderTop: `1px solid ${C.line}`,
          fontSize: 11,
          color: C.sub,
          textAlign: "center",
        }}
      >
        Veri kaynağı: PVGIS (AB JRC) · Güneş Paneli Optimizasyon Motoru ·
        Bu rapor tahmini değerler içerir.
      </div>
    </div>
  );
});

export default ReportDocument;
