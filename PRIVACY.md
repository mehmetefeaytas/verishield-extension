# VeriShield Doğrula — Gizlilik Politikası

<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (c) 2026 Mehmet Efe Aytaş -->

Bu eklenti bir **doğrulama aracıdır**. Bir doğrulama aracı kendisi gizli izleme
yaparsa, savaştığı şeye dönüşür. Bu yüzden veri minimizasyonu pazarlık konusu
değildir.

## Özet

- **Varsayılan olarak hiçbir içerik sunucuya gitmez.** Görsel hash (pHash), EXIF
  ve metin kontrolü tamamen **cihazınızda** yapılır.
- **Yalnız sizin açıkça seçtiğiniz içerik** (sağ tıkladığınız görsel veya seçili
  metin) işlenir. Sayfa içeriğiniz veya gezinmeniz **okunmaz**. Otomatik/arka
  plan tarama **yoktur**.
- Sonuç bir **skor + gerekçe**dir; **"SAHTE/GERÇEK" damgası değildir** ve kesin
  hüküm vermez.

## Hangi veri nerede işlenir?

| İşlem | Nerede | Veri çıkışı |
|---|---|---|
| pHash (algısal hash) hesaplama | Cihazda | Yok — görsel cihazdan çıkmaz |
| EXIF (tarih/konum) okuma | Cihazda | Yok |
| Metin sezgisel kontrolü | Cihazda | Yok |
| Bilinen hash listesiyle karşılaştırma | Cihazda | Yalnız **statik liste indirilir**; görsel/metin gönderilmez |
| Yapay zeka üretimi kontrolü (opsiyonel) | Sunucuda | **Yalnız** siz endpoint girip her sorguda onaylarsanız; görsel o adımda sizin belirlediğiniz adrese gider |

## İzinler (asgari)

- `contextMenus` — sağ-tık menüsünü eklemek için.
- `activeTab` — yalnız menüye tıkladığınızda, o anki sekmedeki seçtiğiniz
  içeriğe geçici erişim. Kalıcı/geniş sekme erişimi **yoktur**.
- `storage` — ayarlarınızı yerelde saklamak için.

Geniş `tabs` veya `<all_urls>` / host izni **istenmez**.

## Telemetri

Varsayılan **KAPALI**. Açarsanız yalnız **anonim** sürüm/hata/özellik sayacı
gönderilir. **Asla** içerik, görsel, metin, URL, gezinme verisi veya pHash
gönderilmez.

## KVKK / GDPR

- **Veri minimizasyonu:** İşlenen veri, sorduğunuz tek içerikle sınırlıdır ve
  varsayılan olarak cihazınızdan çıkmaz.
- **Açık rıza:** Görselin bir sunucuya gönderilmesi (yapay zeka kontrolü) yalnız
  açık, sorgu-başına onayınızla gerçekleşir.
- **Saklama:** Eklenti içerikleri kalıcı olarak saklamaz; analiz bellekte yapılır.
  Yalnız ayarlarınız yerel depoda tutulur.
- **Üçüncü taraf:** Analitik SDK veya üçüncü-parti izleyici **yoktur**.
