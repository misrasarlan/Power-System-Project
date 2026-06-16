"""
api_handler.py
==============

API kontratı: Pydantic request/response modelleri + orkestrasyon.

Frontend ile backend arasındaki KESİN kontrat burada tanımlıdır:

Request (POST /api/optimize):
    { "lat": number, "lon": number, "capacity_kw": number, "loss_percentage": number }

Response:
    {
      "best_tilt": number,
      "best_azimuth": number,
      "annual_energy_kwh": number,
      "annual_revenue": number,
      "co2_saved_kg": number,
      "seasonal_profiles": {
        "spring": [{"month": str|int, "energy_kwh": number}],
        "summer": [...], "autumn": [...], "winter": [...]
      }
    }
"""

from __future__ import annotations

import logging
from typing import Optional, Union

from pydantic import BaseModel, Field

from solar_model import optimize

logger = logging.getLogger("api_handler")


# ---------------------------------------------------------------------------
# Request modeli — aralık validasyonlu
# ---------------------------------------------------------------------------
class CoordinateRequest(BaseModel):
    """Frontend'in gönderdiği body. Alan isimleri kontratla birebir aynıdır.

    `installation_cost` ve `system_lifetime_years` opsiyoneldir; eski istemciler
    bunları göndermese de istek geçerli kalır (geriye uyumluluk).
    """

    lat: float = Field(..., ge=-90, le=90, description="Enlem (-90..90)")
    lon: float = Field(..., ge=-180, le=180, description="Boylam (-180..180)")
    capacity_kw: float = Field(..., gt=0, description="Kurulu güç kWp (>0)")
    loss_percentage: float = Field(..., ge=0, le=100, description="Sistem kaybı % (0..100)")

    # Finansal analiz için opsiyonel girdiler
    installation_cost: Optional[float] = Field(
        None, ge=0, description="Kurulum maliyeti TL (opsiyonel)"
    )
    system_lifetime_years: Optional[float] = Field(
        25, gt=0, le=100, description="Sistem ömrü yıl (opsiyonel, default 25)"
    )


# ---------------------------------------------------------------------------
# Response modelleri
# ---------------------------------------------------------------------------
class SeasonalPoint(BaseModel):
    month: Union[str, int]
    energy_kwh: float


class SeasonalProfiles(BaseModel):
    spring: list[SeasonalPoint]
    summer: list[SeasonalPoint]
    autumn: list[SeasonalPoint]
    winter: list[SeasonalPoint]


class OptimizeResponse(BaseModel):
    best_tilt: float
    best_azimuth: float
    annual_energy_kwh: float
    annual_revenue: float
    co2_saved_kg: float

    # Finansal analiz (installation_cost yoksa None)
    payback_years: Optional[float] = None
    lifetime_revenue: Optional[float] = None
    net_profit: Optional[float] = None
    roi_percentage: Optional[float] = None

    # Üretim profilleri
    seasonal_profiles: SeasonalProfiles
    monthly_profile: list[SeasonalPoint]


# ---------------------------------------------------------------------------
# Orkestrasyon
# ---------------------------------------------------------------------------
def run_optimization(req: CoordinateRequest) -> OptimizeResponse:
    """Doğrulanmış request'i alır, solar_model.optimize'ı çağırır, kontrata uydurur."""
    result = optimize(
        lat=req.lat,
        lon=req.lon,
        capacity_kw=req.capacity_kw,
        loss_percentage=req.loss_percentage,
        installation_cost=req.installation_cost,
        system_lifetime_years=req.system_lifetime_years,
    )
    # Pydantic, kontrata uymayan bir şey olursa burada da yakalar.
    return OptimizeResponse(**result)
