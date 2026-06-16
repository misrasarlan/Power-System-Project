"""
api_server.py
=============

FastAPI uygulaması: CORS, /api/optimize endpoint'i, okunabilir validation
hata loglama ve PVGIS hatalarının kontrollü 502 olarak dönüşü.

Çalıştırma:
    python api_server.py
    # veya
    uvicorn api_server:app --reload --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from api_handler import CoordinateRequest, OptimizeResponse, run_optimization
from solar_model import PVGISParseError, PVGISUnavailableError

# ---------------------------------------------------------------------------
# Loglama — aşama logları net okunsun
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
)
logger = logging.getLogger("api_server")

app = FastAPI(title="Güneş Paneli Optimizasyon Motoru", version="1.0.0")

# ---------------------------------------------------------------------------
# CORS — frontend localhost:3000 ve 3001'den çalışabilsin
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Okunabilir validation hata loglaması (422)
# ---------------------------------------------------------------------------
@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """422'leri net logla: hangi alan, neden patladı + gelen ham body."""
    try:
        body = (await request.body()).decode("utf-8", errors="replace")
    except Exception:  # noqa: BLE001 - body okunamasa bile akış sürsün
        body = "<body okunamadı>"

    logger.warning(
        "VALIDATION FAILED (422) | path=%s\n  errors=%s\n  raw_body=%s",
        request.url.path, exc.errors(), body,
    )
    return JSONResponse(
        status_code=422,
        content={
            "detail": exc.errors(),
            "message": "Request body doğrulanamadı. Alan isimleri/tipleri kontratla uyuşmuyor.",
            "received_body": body,
        },
    )


# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------
@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/optimize", response_model=OptimizeResponse)
async def optimize_endpoint(payload: CoordinateRequest):
    # Bu noktaya gelindiyse validation geçmiş demektir.
    logger.info(
        "Request received | lat=%s lon=%s capacity_kw=%s loss_percentage=%s",
        payload.lat, payload.lon, payload.capacity_kw, payload.loss_percentage,
    )

    try:
        response = run_optimization(payload)
    except PVGISUnavailableError as exc:
        # Request body doğruydu; sorun dış serviste -> kontrollü 502.
        logger.error("PVGIS unavailable: %s", exc)
        return JSONResponse(
            status_code=502,
            content={"message": "PVGIS servisine ulaşılamadı veya hata döndü.",
                     "detail": str(exc)},
        )
    except PVGISParseError as exc:
        logger.error("PVGIS parse error: %s", exc)
        return JSONResponse(
            status_code=502,
            content={"message": "PVGIS yanıtı beklenen formatta değil.",
                     "detail": str(exc)},
        )
    except Exception as exc:  # noqa: BLE001 - beklenmeyen her şey kontrollü 500
        logger.exception("Beklenmeyen hata")
        return JSONResponse(
            status_code=500,
            content={"message": "Beklenmeyen sunucu hatası.", "detail": str(exc)},
        )

    logger.info("Response ready | annual_kwh=%s revenue=%s co2=%s",
                response.annual_energy_kwh, response.annual_revenue, response.co2_saved_kg)
    return response


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("api_server:app", host="0.0.0.0", port=8000, reload=False)
