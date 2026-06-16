"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";
import type { SeasonalProfiles } from "@/lib/types";

/**
 * SeasonalChart
 * -------------
 * `seasonal_profiles` verisini mevsim renkleriyle bar chart olarak gösterir.
 * Tooltip yazıları okunabilirlik için BEYAZ.
 */

const SEASON_COLORS: Record<string, string> = {
  spring: "#34d399", // yeşil
  summer: "#f59e0b", // amber
  autumn: "#fb923c", // turuncu
  winter: "#60a5fa", // mavi
};

const SEASON_LABELS: Record<string, string> = {
  spring: "İlkbahar",
  summer: "Yaz",
  autumn: "Sonbahar",
  winter: "Kış",
};

const SEASON_ORDER: (keyof SeasonalProfiles)[] = [
  "spring",
  "summer",
  "autumn",
  "winter",
];

export default function SeasonalChart({ data }: { data: SeasonalProfiles }) {
  const rows = SEASON_ORDER.flatMap((season) =>
    (data[season] ?? []).map((p) => ({
      label: String(p.month),
      season,
      energy_kwh: p.energy_kwh,
    }))
  );

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
          <XAxis
            dataKey="label"
            stroke="#94a3b8"
            tick={{ fontSize: 12, fill: "#94a3b8" }}
            tickLine={false}
          />
          <YAxis
            stroke="#94a3b8"
            tick={{ fontSize: 12, fill: "#94a3b8" }}
            tickLine={false}
            width={48}
          />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.05)" }}
            contentStyle={{
              background: "rgba(15,23,42,0.96)",
              border: "1px solid rgba(255,255,255,0.18)",
              borderRadius: "0.6rem",
              boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
              color: "#ffffff",
            }}
            // Tooltip içindeki yazılar BEYAZ:
            labelStyle={{ color: "#ffffff", fontWeight: 600 }}
            itemStyle={{ color: "#ffffff" }}
            formatter={(value: number, _name, item) => [
              `${value.toLocaleString("tr-TR")} kWh`,
              SEASON_LABELS[(item?.payload as { season: string })?.season] ?? "Üretim",
            ]}
          />
          <Bar dataKey="energy_kwh" radius={[4, 4, 0, 0]}>
            {rows.map((row, i) => (
              <Cell key={i} fill={SEASON_COLORS[row.season] ?? "#f59e0b"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Mevsim renk açıklaması */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
        {SEASON_ORDER.map((s) => (
          <div key={s} className="flex items-center gap-1.5 text-xs text-slate-400">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ background: SEASON_COLORS[s] }}
            />
            {SEASON_LABELS[s]}
          </div>
        ))}
      </div>
    </div>
  );
}
