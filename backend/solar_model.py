"""
solar_model.py
==============

PVGIS entegrasyonu + güneş paneli optimizasyon hesapları.

Bu modül, AB Ortak Araştırma Merkezi'nin (JRC) PVGIS servisine canlı çağrı
yaparak verilen koordinat/kapasite/kayıp için OPTIMAL eğim (tilt) ve yön
(azimuth) değerlerini ve yıllık/aylık enerji üretimini alır.

Optimizasyon PVGIS'in `optimalangles=1` özelliğiyle yapılır; biz ayrıca
gelir (revenue) ve CO2 tasarrufunu hesaplar, aylık üretimi mevsimsel
profillere gruplarız.

PVGIS response yapısı CANLI çağrı ile doğrulanmıştır:
    - best_tilt        -> inputs.mounting_system.fixed.slope.value
    - best_azimuth     -> inputs.mounting_system.fixed.azimuth.value
    - annual_energy    -> outputs.totals.fixed.E_y
    - monthly energy   -> outputs.monthly.fixed[] : { "month": 1-12, "E_m": kWh }

Parser defensive yazılmıştır: beklenen bir alan yoksa ham response'taki
mevcut key'ler loglanır ve anlaşılır bir hata fırlatılır (frontend'e asla
boş/yanlış veri gitmez).
"""

from __future__ import annotations

import logging
import os
from typing import Any

import httpx

logger = logging.getLogger("solar_model")

# ---------------------------------------------------------------------------
# Yapılandırılabilir sabitler
# ---------------------------------------------------------------------------
# Resmi, versiyonsuz PVGIS endpoint'i. PVGIS, production sürümünü (5.3 vb.)
# kendisi seçer; biz "v5_2" gibi bir sürümü hard-code ETMEYİZ.
PVGIS_BASE_URL = "https://re.jrc.ec.europa.eu/api/PVcalc"

# Gelir ve CO2 katsayıları (kolayca değiştirilebilir iş sabitleri).
# Önce ortam değişkeni (.env.example'daki isimler) okunur; yoksa buradaki
# varsayılan değer kullanılır. Yani isterseniz bu satırları doğrudan
# düzenleyebilir, ister ortam değişkeniyle override edebilirsiniz.
ELECTRICITY_PRICE_TRY_PER_KWH = float(
    os.environ.get("ELECTRICITY_PRICE_TL_PER_KWH", "2.5")
)  # TL / kWh
CO2_KG_PER_KWH = float(
    os.environ.get("CO2_FACTOR_KG_PER_KWH", "0.45")
)  # kg CO2 / kWh (şebeke ortalama emisyon faktörü)

PVGIS_TIMEOUT_SECONDS = float(os.environ.get("PVGIS_TIMEOUT_SECONDS", "30"))

# Ay numarası -> mevsim eşlemesi
SEASON_OF_MONTH = {
    3: "spring", 4: "spring", 5: "spring",
    6: "summer", 7: "summer", 8: "summer",
    9: "autumn", 10: "autumn", 11: "autumn",
    12: "winter", 1: "winter", 2: "winter",
}

MONTH_NAMES = {
    1: "Jan", 2: "Feb", 3: "Mar", 4: "Apr", 5: "May", 6: "Jun",
    7: "Jul", 8: "Aug", 9: "Sep", 10: "Oct", 11: "Nov", 12: "Dec",
}


# ---------------------------------------------------------------------------
# Hata türleri — validation hatasından (422) net biçimde ayrışsın diye
# ---------------------------------------------------------------------------
class PVGISUnavailableError(RuntimeError):
    """PVGIS'e ulaşılamadı / ağ-HTTP seviyesinde hata (-> 502)."""


class PVGISParseError(RuntimeError):
    """PVGIS yanıtı beklenen yapıda değil (-> 502)."""


# ---------------------------------------------------------------------------
# PVGIS çağrısı
# ---------------------------------------------------------------------------
def fetch_pvgis(
    lat: float,
    lon: float,
    capacity_kw: float,
    loss_percentage: float,
) -> dict[str, Any]:
    """PVGIS PVcalc endpoint'ine canlı çağrı yapar ve ham JSON döndürür.

    Hata olursa PVGISUnavailableError fırlatır (validation hatası DEĞİLDİR).
    """
    params = {
        "lat": lat,
        "lon": lon,
        "peakpower": capacity_kw,     # kWp
        "loss": loss_percentage,      # %
        "optimalangles": 1,           # tilt + azimuth optimizasyonu PVGIS'te
        "outputformat": "json",
        "pvtechchoice": "crystSi",
        "mountingplace": "free",
        # optimalangles=1 iken angle/aspect göndermeye gerek yok (PVGIS yok sayar).
    }

    logger.info("PVGIS data fetching started | lat=%s lon=%s peakpower=%s loss=%s",
                lat, lon, capacity_kw, loss_percentage)

    try:
        resp = httpx.get(PVGIS_BASE_URL, params=params, timeout=PVGIS_TIMEOUT_SECONDS)
    except httpx.RequestError as exc:
        logger.error("PVGIS network error: %s", exc)
        raise PVGISUnavailableError(f"PVGIS servisine ulaşılamadı: {exc}") from exc

    if resp.status_code != 200:
        # PVGIS hata gövdesini logla (genelde okunur bir mesaj döner)
        body_preview = resp.text[:500]
        logger.error("PVGIS HTTP %s: %s", resp.status_code, body_preview)
        raise PVGISUnavailableError(
            f"PVGIS HTTP {resp.status_code}: {body_preview}"
        )

    try:
        data = resp.json()
    except ValueError as exc:
        logger.error("PVGIS yanıtı JSON değil: %s", resp.text[:500])
        raise PVGISParseError("PVGIS yanıtı JSON olarak çözümlenemedi") from exc

    logger.info("PVGIS data fetching completed (%d bytes)", len(resp.content))
    return data


# ---------------------------------------------------------------------------
# Defensive parsing
# ---------------------------------------------------------------------------
def _require(obj: dict[str, Any], key: str, path: str) -> Any:
    """obj[key] döndürür; yoksa mevcut key'leri loglayıp PVGISParseError atar."""
    if not isinstance(obj, dict) or key not in obj:
        available = list(obj.keys()) if isinstance(obj, dict) else type(obj).__name__
        logger.error(
            "PVGIS parse hatası: '%s' bulunamadı (path=%s). Mevcut key'ler: %s",
            key, path, available,
        )
        raise PVGISParseError(
            f"PVGIS yanıtında beklenen alan yok: {path}.{key} "
            f"(mevcut: {available})"
        )
    return obj[key]


def parse_pvgis(raw: dict[str, Any]) -> dict[str, Any]:
    """Ham PVGIS JSON'undan ihtiyacımız olan alanları defensive biçimde çıkarır.

    Döndürür:
        {
          "best_tilt": float,
          "best_azimuth": float,
          "annual_energy_kwh": float,
          "monthly": [ {"month": int, "energy_kwh": float}, ... 12 ]
        }
    """
    inputs = _require(raw, "inputs", "root")
    outputs = _require(raw, "outputs", "root")

    mounting = _require(inputs, "mounting_system", "inputs")
    fixed_in = _require(mounting, "fixed", "inputs.mounting_system")

    slope = _require(fixed_in, "slope", "inputs.mounting_system.fixed")
    azimuth = _require(fixed_in, "azimuth", "inputs.mounting_system.fixed")

    best_tilt = float(_require(slope, "value", "...fixed.slope"))
    best_azimuth = float(_require(azimuth, "value", "...fixed.azimuth"))

    totals = _require(outputs, "totals", "outputs")
    totals_fixed = _require(totals, "fixed", "outputs.totals")
    annual_energy_kwh = float(_require(totals_fixed, "E_y", "outputs.totals.fixed"))

    monthly_section = _require(outputs, "monthly", "outputs")
    monthly_fixed = _require(monthly_section, "fixed", "outputs.monthly")

    if not isinstance(monthly_fixed, list) or not monthly_fixed:
        logger.error("PVGIS aylık veri listesi boş/yanlış tip: %r", type(monthly_fixed))
        raise PVGISParseError("PVGIS aylık üretim verisi (outputs.monthly.fixed) boş")

    monthly: list[dict[str, float]] = []
    for idx, entry in enumerate(monthly_fixed):
        month = int(_require(entry, "month", f"outputs.monthly.fixed[{idx}]"))
        energy = float(_require(entry, "E_m", f"outputs.monthly.fixed[{idx}]"))
        monthly.append({"month": month, "energy_kwh": energy})

    return {
        "best_tilt": best_tilt,
        "best_azimuth": best_azimuth,
        "annual_energy_kwh": annual_energy_kwh,
        "monthly": monthly,
    }


def build_seasonal_profiles(
    monthly: list[dict[str, float]],
) -> dict[str, list[dict[str, Any]]]:
    """Aylık üretimi mevsimsel profillere gruplar.

    spring=3,4,5 / summer=6,7,8 / autumn=9,10,11 / winter=12,1,2
    Her mevsim: [{"month": "Mar", "energy_kwh": 123.4}, ...]
    """
    profiles: dict[str, list[dict[str, Any]]] = {
        "spring": [], "summer": [], "autumn": [], "winter": [],
    }
    for item in sorted(monthly, key=lambda m: m["month"]):
        season = SEASON_OF_MONTH.get(item["month"])
        if season is None:
            continue
        profiles[season].append({
            "month": MONTH_NAMES.get(item["month"], str(item["month"])),
            "energy_kwh": round(item["energy_kwh"], 2),
        })
    return profiles


def build_monthly_profile(
    monthly: list[dict[str, float]],
) -> list[dict[str, Any]]:
    """12 ayı Ocak'tan Aralık'a sıralı düz liste olarak döndürür.

    [{"month": "Jan", "energy_kwh": 323.27}, ... Dec]
    """
    return [
        {
            "month": MONTH_NAMES.get(item["month"], str(item["month"])),
            "energy_kwh": round(item["energy_kwh"], 2),
        }
        for item in sorted(monthly, key=lambda m: m["month"])
    ]


def compute_financials(
    annual_revenue: float,
    installation_cost: float | None,
    system_lifetime_years: float | None,
) -> dict[str, float | None]:
    """Finansal analiz metriklerini bölme hatalarına karşı güvenli hesaplar.

    installation_cost girilmemiş/0/negatif ise tüm metrikler None döner.
    """
    none_result: dict[str, float | None] = {
        "payback_years": None,
        "lifetime_revenue": None,
        "net_profit": None,
        "roi_percentage": None,
    }

    if installation_cost is None or installation_cost <= 0:
        return none_result

    lifetime = system_lifetime_years if system_lifetime_years and system_lifetime_years > 0 else 25.0

    lifetime_revenue = annual_revenue * lifetime
    net_profit = lifetime_revenue - installation_cost

    # annual_revenue 0 ise geri ödeme tanımsız -> None
    payback_years = (
        installation_cost / annual_revenue if annual_revenue > 0 else None
    )
    roi_percentage = (net_profit / installation_cost) * 100  # installation_cost > 0 garanti

    return {
        "payback_years": round(payback_years, 2) if payback_years is not None else None,
        "lifetime_revenue": round(lifetime_revenue, 2),
        "net_profit": round(net_profit, 2),
        "roi_percentage": round(roi_percentage, 2),
    }


# ---------------------------------------------------------------------------
# Yüksek seviye orkestrasyon
# ---------------------------------------------------------------------------
def optimize(
    lat: float,
    lon: float,
    capacity_kw: float,
    loss_percentage: float,
    installation_cost: float | None = None,
    system_lifetime_years: float | None = 25,
) -> dict[str, Any]:
    """Tam optimizasyon sonucunu (API kontratı şeklinde) döndürür.

    `installation_cost` ve `system_lifetime_years` opsiyoneldir (geriye uyumlu).
    Maliyet verilmezse finansal analiz alanları None döner.
    """
    logger.info("Optimization started")

    raw = fetch_pvgis(lat, lon, capacity_kw, loss_percentage)
    parsed = parse_pvgis(raw)

    annual_energy = parsed["annual_energy_kwh"]
    annual_revenue = round(annual_energy * ELECTRICITY_PRICE_TRY_PER_KWH, 2)
    co2_saved = round(annual_energy * CO2_KG_PER_KWH, 2)

    financials = compute_financials(
        annual_revenue=annual_revenue,
        installation_cost=installation_cost,
        system_lifetime_years=system_lifetime_years,
    )

    result = {
        "best_tilt": round(parsed["best_tilt"], 2),
        "best_azimuth": round(parsed["best_azimuth"], 2),
        "annual_energy_kwh": round(annual_energy, 2),
        "annual_revenue": annual_revenue,
        "co2_saved_kg": co2_saved,
        # Finansal analiz (maliyet yoksa None)
        "payback_years": financials["payback_years"],
        "lifetime_revenue": financials["lifetime_revenue"],
        "net_profit": financials["net_profit"],
        "roi_percentage": financials["roi_percentage"],
        # Üretim profilleri
        "seasonal_profiles": build_seasonal_profiles(parsed["monthly"]),
        "monthly_profile": build_monthly_profile(parsed["monthly"]),
    }

    logger.info(
        "Optimization completed | tilt=%s azimuth=%s annual_kwh=%s payback=%s",
        result["best_tilt"], result["best_azimuth"], result["annual_energy_kwh"],
        result["payback_years"],
    )
    return result
