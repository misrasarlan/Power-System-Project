"use client";

import type { SeasonalPoint } from "@/lib/types";

/** Aylık üretim tablosu — grafik altında temiz, okunaklı liste. */

const MONTH_TR: Record<string, string> = {
  Jan: "Ocak", Feb: "Şubat", Mar: "Mart", Apr: "Nisan", May: "Mayıs",
  Jun: "Haziran", Jul: "Temmuz", Aug: "Ağustos", Sep: "Eylül",
  Oct: "Ekim", Nov: "Kasım", Dec: "Aralık",
};

export function monthTr(m: string | number): string {
  return MONTH_TR[String(m)] ?? String(m);
}

export default function MonthlyTable({ data }: { data: SeasonalPoint[] }) {
  const total = data.reduce((s, p) => s + p.energy_kwh, 0);
  const max = Math.max(...data.map((p) => p.energy_kwh), 1);

  return (
    <div className="overflow-hidden rounded-xl border border-white/10">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-white/5 text-left text-xs uppercase tracking-wider text-slate-400">
            <th className="px-4 py-2.5 font-medium">Ay</th>
            <th className="px-4 py-2.5 text-right font-medium">Üretim (kWh)</th>
            <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Dağılım</th>
          </tr>
        </thead>
        <tbody>
          {data.map((p) => (
            <tr
              key={String(p.month)}
              className="border-t border-white/5 text-slate-200"
            >
              <td className="px-4 py-2.5">{monthTr(p.month)}</td>
              <td className="px-4 py-2.5 text-right font-mono">
                {p.energy_kwh.toLocaleString("tr-TR")}
              </td>
              <td className="hidden px-4 py-2.5 sm:table-cell">
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                    style={{ width: `${(p.energy_kwh / max) * 100}%` }}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-white/10 bg-white/5 font-semibold text-slate-100">
            <td className="px-4 py-2.5">Toplam</td>
            <td className="px-4 py-2.5 text-right font-mono">
              {total.toLocaleString("tr-TR", { maximumFractionDigits: 0 })}
            </td>
            <td className="hidden sm:table-cell" />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
