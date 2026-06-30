# VeriShield Doğrula (tarayıcı eklentisi)

<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (c) 2026 Mehmet Efe Aytaş -->

Halka açık, ücretsiz, **istemci-öncelikli** bir dezenformasyon doğrulama
yardımcısı (Manifest V3, Chrome + Firefox). Şüpheli bir görsel veya metni "bu
gerçek mi?" diye sorgularsınız; **açıklanabilir bir skor + gerekçe** alırsınız.
Sürekli açık bir backend gerektirmez.

## Değişmez ilke

Bu bir doğrulama aracıdır; kendisi gizli izleme yaparsa savaştığı şeye dönüşür.

- Varsayılan olarak **hiçbir içerik sunucuya gitmez**; temel kontroller
  **cihazda** yapılır.
- Yalnız **sizin açıkça seçtiğiniz** içerik işlenir. Sayfa içeriği/gezinme
  okunmaz. Arka plan tarama yoktur.
- Sonuç **skor + gerekçe**dir, "SAHTE/GERÇEK" damgası değildir. Resmî kaynakları
  (AFAD vb.) esas alın.
- Gizli ağ çağrısı / üçüncü-parti izleyici / gizli telemetri yoktur.
- İzinler asgaridir.

## Sinyaller

1. **pHash geri-dönüşüm tespiti** — Görselin algısal hash'i **cihazda**
   hesaplanır, `archive/known_hashes.json` (statik, CDN'den güncellenebilir)
   ile Hamming karşılaştırılır. Eşik altıysa "bu görsel daha önce başka bağlamda
   görülmüş görünüyor" gerekçesi üretilir. **Görsel cihazdan çıkmaz.**
2. **EXIF tutarlılığı** — JPEG EXIF'ten tarih/konum/yazılım okunur (cihazda).
3. **Metin/iddia sezgiseli** — Basit anahtar-kelime sezgiseli (cihazda, opsiyonel).
4. **Yapay zeka üretimi** — **OPSİYONEL, varsayılan KAPALI.** Yalnız Ayarlar'da
   bir endpoint girip her sorguda onaylarsanız görsel o adımda o adrese gider.

## Akış

Görsele/metne **sağ tık → "VeriShield ile doğrula"** → popup açılır →
pHash + EXIF (+metin) **cihazda** hesaplanır → anında **0–100 skor + Türkçe
gerekçeler** + her kontrolün cihazda mı sunucuda mı yapıldığı notu.

## Kurulum (geliştirici)

```bash
cd plugin
npm install      # esbuild, typescript, tip tanımları
npm run build    # -> dist/ üretir
```

Sonra tarayıcıda:

- **Chrome:** `chrome://extensions` → "Geliştirici modu" → "Paketlenmemiş yükle"
  → `plugin/dist` klasörünü seç.
- **Firefox:** `about:debugging` → "This Firefox" → "Load Temporary Add-on" →
  `plugin/dist/manifest.json` seç.

İlk kurulumda gizlilik bilgi ekranı (`privacy.html`) otomatik açılır.

## Geliştirme komutları

```bash
npm run build           # esbuild ile dist/ üret
npm run package         # build + mağaza .zip'i (dist-package/) üret
npm run typecheck       # tsc --noEmit
npm test                # pHash / EXIF / score birim testleri (node:test)
npm run verify:privacy  # gizlilik/izin statik denetimi
```

Mağaza yayını (Chrome Web Store + Firefox AMO) için bkz. [`STORE.md`](STORE.md).
Arşiv hash listesinin barındırılması/güncellenmesi için bkz.
[`archive/README.md`](archive/README.md).

## Dizin yapısı

```
plugin/
├── manifest.json            # MV3, asgari izinler
├── build.mjs                # esbuild + statik kopyalama
├── package.json, tsconfig.json
├── src/
│   ├── background.ts        # context menu + sağ-tık tetik (sayfa OKUMAZ)
│   ├── phash.ts             # saf TS DCT pHash + Hamming
│   ├── exif.ts              # saf TS JPEG EXIF parser
│   ├── archive.ts           # statik hash listesi fetch + eşleştirme
│   ├── score.ts             # sinyalleri 0-100 + gerekçe
│   ├── analyze.ts           # cihaz-içi analiz hattı
│   ├── settings.ts          # gizlilik-öncelikli varsayılanlar
│   ├── popup.ts             # popup mantığı (textContent, innerHTML yok)
│   └── options.ts           # ayarlar mantığı
├── public/                  # popup.html, options.html, privacy.html
├── archive/known_hashes.json
├── test/                    # birim testler + privacy_audit.mjs
├── PRIVACY.md
└── README.md
```

## Lisans

AGPL-3.0-only. © 2026 Mehmet Efe Aytaş.
