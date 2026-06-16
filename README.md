# ☀️ Güneş Paneli Optimizasyon Motoru

PVGIS tabanlı bir güneş paneli optimizasyon ve **finansal analiz** dashboard'u.
Kullanıcı haritadan veya **arama kutusundan** konum seçer; kurulu güç (kWp),
sistem kaybı (%), sistem ömrü (yıl) ve opsiyonel kurulum maliyetini (₺) girer.
Sistem AB JRC **PVGIS** servisini kullanarak **optimal eğim (tilt)** ve
**yön (azimuth)** açılarını, yıllık/aylık enerji üretimini, geliri, CO₂ tasarrufunu
ve **geri ödeme / net kâr / ROI** değerlerini hesaplar; sonuçları dark/glassmorphism
bir dashboard'da gösterir ve **PDF rapor** olarak indirilebilir kılar.

---

## ✨ Özellikler

- 🗺️ Açık (light) temalı interaktif harita + tıklayarak konum seçimi
- 🔎 Lokasyon arama kutusu (OpenStreetMap **Nominatim**, debounce'lu)
- 📐 PVGIS ile optimal tilt/azimuth + yıllık/aylık üretim
- 💰 Finansal analiz: geri ödeme süresi, ömür boyu gelir, net kâr, ROI
- 📊 Mevsimsel grafik (beyaz tooltip yazıları) + aylık üretim tablosu
- 🧾 Tek tıkla **kurumsal PDF rapor** (Türkçe karakter sorunsuz)
- 📍 “Yerleşim Özeti” kartı: konum adı, şehir/ülke, tilt/azimut açıklamaları,
  güneş potansiyeli notu

---

## 🧱 Kullanılan Teknolojiler

**Backend:** Python 3.11, FastAPI, Pydantic v2, Uvicorn, httpx
**Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS,
React-Leaflet + Leaflet, Recharts, Lucide React, jsPDF + html2canvas (PDF)
**Veri kaynağı:** [PVGIS PVcalc](https://re.jrc.ec.europa.eu/) (AB JRC) — canlı API.
**Geocoding:** [Nominatim](https://nominatim.openstreetmap.org/) (OpenStreetMap).

---

## 🚀 Hızlı Başlangıç (en kolay yol)

Proje kökündeki `.bat` dosyalarını çift tıklayın:

| Script | Ne yapar |
|--------|----------|
| `run_backend.bat`  | Gerekirse venv kurar + bağımlılıkları yükler, backend'i 8000'de başlatır |
| `run_frontend.bat` | Gerekirse `npm install` yapar, frontend'i 3000'de başlatır |
| `run_all.bat`      | İkisini de ayrı pencerelerde başlatır |

Sonra tarayıcıda **http://localhost:3000** adresini açın.

> İlk çalıştırmada kurulum adımları otomatik yapıldığı için biraz bekleyebilir;
> sonraki çalıştırmalar hızlıdır.

---

## 🔧 Manuel Kurulum & Çalıştırma

### Backend
```powershell
cd "backend"
py -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
& .\.venv\Scripts\python.exe api_server.py        # http://localhost:8000
```
> Not: Bu makinede düz `python` komutu bozuk (Store alias). `py` launcher veya
> venv içindeki `python.exe` kullanılır.

### Frontend
```powershell
cd "frontend"
npm install
npm run dev                                         # http://localhost:3000
```

---

## 🔌 API — `POST /api/optimize`

**Request body** (yeni alanlar opsiyonel, geriye uyumlu):

| Alan | Tip | Zorunlu | Aralık |
|------|-----|---------|--------|
| `lat` | number | ✓ | -90 … 90 |
| `lon` | number | ✓ | -180 … 180 |
| `capacity_kw` | number | ✓ | > 0 |
| `loss_percentage` | number | ✓ | 0 … 100 |
| `installation_cost` | number | ✗ | ≥ 0 (boş = finansal analiz yapılmaz) |
| `system_lifetime_years` | number | ✗ | > 0 (default 25) |

**Response (200)** — finansal alanlar `installation_cost` yoksa `null` döner:

```json
{
  "best_tilt": 33.0,
  "best_azimuth": 8.0,
  "annual_energy_kwh": 6859.66,
  "annual_revenue": 17149.15,
  "co2_saved_kg": 3086.85,
  "payback_years": 8.75,
  "lifetime_revenue": 428728.75,
  "net_profit": 278728.75,
  "roi_percentage": 185.82,
  "seasonal_profiles": { "spring": [{ "month": "Mar", "energy_kwh": 532.31 }], "summer": [], "autumn": [], "winter": [] },
  "monthly_profile": [{ "month": "Jan", "energy_kwh": 323.27 }]
}
```

**Hata davranışı:** `422` (geçersiz body), `502` (PVGIS erişilemez/format hatası), `500` (beklenmeyen).

### Finansal hesap mantığı
```
payback_years   = installation_cost / annual_revenue
lifetime_revenue = annual_revenue * system_lifetime_years
net_profit      = lifetime_revenue - installation_cost
roi_percentage  = (net_profit / installation_cost) * 100
```
Bölme hatalarına karşı güvenlidir (maliyet yoksa/0 ise alanlar `null`).

### Hızlı test (PowerShell)
```powershell
Invoke-RestMethod -Uri "http://localhost:8000/api/optimize" -Method POST -ContentType "application/json" `
  -Body '{"lat":41.0082,"lon":28.9784,"capacity_kw":5,"loss_percentage":14,"installation_cost":150000}'
```

---

## 🛰️ PVGIS Bağımlılığı

- Endpoint (versiyonsuz, resmi): `https://re.jrc.ec.europa.eu/api/PVcalc`
- Parametreler: `optimalangles=1`, `outputformat=json`, `pvtechchoice=crystSi`,
  `mountingplace=free`. Optimal tilt/azimuth PVGIS tarafından hesaplanır.
- Canlı servistir; internet/timeout durumunda backend **kontrollü 502** döner.

---

## ⚙️ Elektrik Fiyatı ve CO₂ Katsayısı Nereden Değişir?

`backend/solar_model.py` başındaki sabitler **veya** ortam değişkenleri
(`backend/.env.example`):

| Değişken (.env) | Kod sabiti | Varsayılan |
|-----------------|-----------|------------|
| `ELECTRICITY_PRICE_TL_PER_KWH` | `ELECTRICITY_PRICE_TRY_PER_KWH` | 2.5 ₺/kWh |
| `CO2_FACTOR_KG_PER_KWH` | `CO2_KG_PER_KWH` | 0.45 kg/kWh |
| `PVGIS_TIMEOUT_SECONDS` | `PVGIS_TIMEOUT_SECONDS` | 30 sn |

---

## ❗ Sık Görülen Hatalar

- **`python` boş/çalışmıyor:** `py` launcher veya `.venv\Scripts\python.exe` kullanın.
- **Frontend 404 / sayfa hidrate olmuyor / harita "yükleniyor"da takılı:**
  Büyük olasılıkla **dev sunucusu açıkken `npm run build` çalıştırıldı** — bu,
  çalışan dev sunucusunun `.next/` klasörünü bozar. Çözüm: dev'i durdurun,
  `frontend\.next` klasörünü silin, `npm run dev` ile yeniden başlatın.
  ⚠️ **Dev açıkken `npm run build` çalıştırmayın.**
- **400/422 dönüyor:** Gönderilen JSON alan isimleri/tipleri kontratla aynı mı?
  Sayılar `number` olmalı (frontend `Number(...)` ile gönderir).
- **Lokasyon araması sonuç vermiyor:** Nominatim rate-limit uygular; biraz bekleyip
  tekrar deneyin (arama zaten debounce'ludur).
- **CORS hatası:** Backend, `localhost:3000` ve `3001`'e açıktır; portları kontrol edin.
