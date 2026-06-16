/** Paylaşılan tipler — backend API kontratıyla birebir. */

export type SeasonalPoint = { month: string | number; energy_kwh: number };

export type SeasonalProfiles = {
  spring: SeasonalPoint[];
  summer: SeasonalPoint[];
  autumn: SeasonalPoint[];
  winter: SeasonalPoint[];
};

export type OptimizeResult = {
  best_tilt: number;
  best_azimuth: number;
  annual_energy_kwh: number;
  annual_revenue: number;
  co2_saved_kg: number;

  // Finansal analiz (installation_cost yoksa null)
  payback_years: number | null;
  lifetime_revenue: number | null;
  net_profit: number | null;
  roi_percentage: number | null;

  seasonal_profiles: SeasonalProfiles;
  monthly_profile: SeasonalPoint[];
};

/** Seçilen konumun meta bilgisi (geocoding'den). */
export type LocationInfo = {
  name: string | null;
  city: string | null;
  country: string | null;
};

/** Optimizasyon isteği için kullanıcı girdileri (PDF'te de gösterilir). */
export type OptimizeInputs = {
  lat: number;
  lon: number;
  capacity_kw: number;
  loss_percentage: number;
  installation_cost: number | null;
  system_lifetime_years: number;
};
