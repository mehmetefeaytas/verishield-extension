# VeriShield Telemetri (Şeffaf, Opt-Out)

VeriShield bir kriz aracıdır ve **güven her şeydir**. Telemetri tamamen şeffaftır,
belgelidir ve opt-out'tur (varsayılan açık, ancak tek bir komutla kapatılır). Bu
belge, telemetrinin topladığı **her alanı**, **asla toplamadıklarını** ve **nasıl
kapatılacağını** tek tek listeler.

> **EN ÖNEMLİ KURAL — ENDPOINT BOŞSA AĞA ÇIKILMAZ.**
> Telemetri varsayılan olarak "açık"tır, ancak gidecek bir adres (endpoint)
> yapılandırılmadıkça **hiçbir HTTP isteği yapılmaz** — yalnız yerel (in-memory)
> sayaç tutulur. Hiçbir gizli ağ çağrısı, canary veya tripwire yoktur.

## Telemetri ne zaman ağa çıkar?

Aşağıdaki koşulların **hepsi** sağlanmadıkça hiçbir ağ çağrısı yapılmaz
(`app/backend/app/telemetry.py` → `aktif()`):

1. `telemetry_enabled = True` (varsayılan) **ve**
2. `telemetry_on_prem = False` (varsayılan) **ve**
3. `VERISHIELD_TELEMETRY` ortam değişkeni `"off"` **değil** **ve**
4. `telemetry_endpoint` **boş değil** (varsayılan BOŞ).

Varsayılan kurulumda 4. koşul sağlanmadığı için **ağa çıkılmaz**.

## Toplanan alanlar (gönderilen payload'ın TAMAMI)

Payload sabit bir **allow-list** anahtar kümesinden oluşur; bu liste dışındaki hiçbir
şey gönderilemez (kod düzeyinde yapısal olarak engellenir):

| Alan | Tür | Açıklama |
|------|-----|----------|
| `version` | string | Uygulama sürümü (`app/backend/app/version.py` → `VERSION`). |
| `install_uuid` | string | İlk çalıştırmada üretilen **rastgele** UUID (`uuid.uuid4()`), yerel `data/.telemetry_id` dosyasında saklanır. Kişiye/cihaza bağlanamaz; yalnız aynı kurulumun gönderimlerini gruplamak içindir. |
| `counters` | nesne | Özellik kullanım sayaçları — yalnız sabit etiket → adet. Ör. `{"ingest": 12, "login": 3, "rescore": 1, "tenant_create": 1}`. **Sayaç adları sabittir; hiçbir ihbar/kullanıcı verisi taşınmaz.** |
| `errors` | dizi | Scrub edilmiş hata kayıtları. Her kayıt yalnız `{"tip": <exception sınıf adı>, "mesaj": <temizlenmiş kısa mesaj>}`. Dosya yolu, IP, URL, e-posta, koordinat gibi izler çıkarılır (`[scrubbed]` ile değiştirilir), mesaj 120 karaktere kısaltılır. |
| `perf` | nesne | Performans ölçümleri (ör. ortalama işleme süresi) — yalnız sayısal değerler. |
| `user_count` | tamsayı | Kayıtlı kullanıcı **sayısı** (yalnız bir tamsayı; kullanıcı adı/kimlik/rol TAŞIMAZ). |

Gönderilen JSON'da yukarıdaki 6 anahtardan başka **hiçbir** anahtar bulunmaz.

## ASLA toplanmayanlar (kesin yasak liste)

Aşağıdakiler payload'a **asla** girmez ve kod bunları taşıyamayacak şekilde yapılandırılmıştır
(sabit allow-list anahtarlar + scrub):

- İhbar/haber metni, içeriği veya özeti
- Konum / koordinat (lat, lng), adres, bölge-içi konum
- Görseller, görsel URL'leri veya görsel meta verisi
- `kaynak_id` veya herhangi bir kaynak/hesap kimliği, handle, kullanıcı adı
- İtibar (reputation) verisi
- IP adresi (kimlik olarak veya başka türlü)
- URL, sosyal medya içeriği/bağlantısı
- E-posta, parola, token
- Herhangi bir kişisel / mağdur / kullanıcı verisi

Hata mesajları bile scrub edilir: yalnız exception **tipi** + olası hassas izleri
çıkarılmış, kısaltılmış bir mesaj taşınır.

## Nasıl kapatılır?

Aşağıdaki yöntemlerden **herhangi biri** telemetriyi tamamen kapatır:

- **Ortam değişkeni (önerilen):** `TELEMETRY_ENABLED=false`
- **Ek anahtar:** `VERISHIELD_TELEMETRY=off`
- **On-prem modu:** `TELEMETRY_ON_PREM=true`
- **Endpoint vermeyin:** `telemetry_endpoint` boş kaldıkça (varsayılan) zaten ağa çıkılmaz.

Bunlar `.env` dosyasından veya ortam değişkeni olarak verilebilir
(`app/backend/app/config.py` → `Settings`).

## Endpoint yapılandırması

Telemetri yalnız `telemetry_endpoint` açıkça yapılandırıldığında bir adrese POST eder
(`httpx`, kısa timeout, hatalar yutulur — uygulama asla etkilenmez). Adres boşsa
(varsayılan) **hiçbir HTTP isteği yapılmaz**.

```env
# Örnek (yalnız kendi topladığınız bir adresi verirseniz):
TELEMETRY_ENDPOINT=https://telemetri.kurumunuz.example/collect
```

## Başlangıç bildirimi

Uygulama başlangıçta log'a şeffaflık bildirimi yazar (varsayılan açık olduğu için
kullanıcı her zaman bilgilendirilir), endpoint var/yok durumunu da gösterir:

```
TELEMETRİ: Telemetri AÇIK (opt-out); kapatmak için TELEMETRY_ENABLED=false.
Toplanan alanlar: TELEMETRY.md. Endpoint: yok (ağa çıkılmaz)
```

Gizlilik/uyum dayanağı için bkz. `PRIVACY.md`.
