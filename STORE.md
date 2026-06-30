<!-- SPDX-License-Identifier: AGPL-3.0-only -->
<!-- Copyright (c) 2026 Mehmet Efe Aytaş -->

# VeriShield Doğrula — Mağaza Yayın Rehberi

Bu belge, eklentiyi **Chrome Web Store** ve **Firefox AMO**'da yayınlama
adımlarını anlatır. Paketleme komutu ve gerekli alanlar burada; **gerçek hesap
açma, ücret ödeme, inceleme süreci ve "Yayınla" tuşuna basma KULLANICIYA
bırakılmıştır.** Bu belge yalnız hazırlığı standartlaştırır.

> Bu eklentinin değişmez ilkesi: **hiçbir kullanıcı içeriği sunucuya gitmez**
> (varsayılan). Mağaza beyanları bu ilkeyle birebir tutarlı yazılmalıdır;
> aksi bir beyan üründe yanlış olur.

## 1. Paketi üret

```bash
cd plugin
npm install
npm run package    # build + dist-package/verishield-eklenti-v<sürüm>.zip
```

- Çıktı: `plugin/dist-package/verishield-eklenti-v<sürüm>.zip`
- Sürüm `manifest.json`'daki `version` alanından gelir (tek doğruluk kaynağı).
- Arşivde `manifest.json` **kökte**dir (üst klasör yoktur) — her iki mağaza da
  bunu bekler.
- Paketleme önce sistem `zip`'ini, yoksa node stdlib (zlib) yedeğini kullanır;
  ek bağımlılık yoktur. `.zip` deterministik üretilir (sabit zaman damgası).

Yüklemeden önce yerel doğrulama:

```bash
unzip -l dist-package/verishield-eklenti-v*.zip   # manifest.json kökte mi?
unzip -t dist-package/verishield-eklenti-v*.zip   # bütünlük
npm run typecheck && npm test && npm run verify:privacy
```

## 2. Sürümleme

- [SemVer](https://semver.org) izlenir; `manifest.json` `version` tek kaynaktır.
- Her mağaza gönderiminde **yeni ve daha büyük** bir sürüm gerekir; aynı sürüm
  iki kez yüklenemez.
- Chrome `version` formatı: 1–4 nokta-ayrımlı tamsayı (ör. `0.1.0`, `1.2.3`).
- Firefox de noktalı sürümü kabul eder; gerekiyorsa AMO için ayrı bir
  `applications.gecko` bloğu eklenmesi gerekebilir (bkz. §4 not).
- Yayın etiketi (öneri): `plugin-v<sürüm>` git tag'i.

## 3. Chrome Web Store

Hesap: <https://chrome.google.com/webstore/devconsole> (tek seferlik geliştirici
kayıt ücreti kullanıcı tarafından ödenir — bu belge ödeme yapmaz).

Adımlar:

1. Developer Dashboard → **New item** → `verishield-eklenti-v<sürüm>.zip` yükle.
2. **Store listing** alanlarını doldur (aşağıdaki §5).
3. **Privacy practices** sekmesi (kritik):
   - Her izin için gerekçe yaz (aşağıdaki izin tablosu).
   - **Data usage**: "Bu eklenti kullanıcı verisi toplamaz/iletmez" seç.
     Varsayılan akışta görsel/metin **cihazdan çıkmaz**. (Opsiyonel YZ
     endpoint'i kullanıcı kendi girer ve her seferinde onaylar → bunu beyanda
     "kullanıcının açıkça yapılandırdığı, varsayılan kapalı opsiyonel özellik"
     olarak açıkla.)
   - Gizlilik politikası URL'si gerekir → `PRIVACY.md`'yi herkese açık bir URL
     olarak yayınla (repo raw linki veya proje sitesi) ve buraya gir.
4. **Single purpose** açıklaması: "Kullanıcının seçtiği görsel/metni cihaz-içi
   açıklanabilir bir güvenilirlik skoruyla doğrulamak."
5. Görselleri yükle (§6).
6. **Submit for review.** İnceleme süresi ve sonuç Google'a bağlıdır
   (kullanıcı takip eder).

## 4. Firefox AMO (addons.mozilla.org)

Hesap: <https://addons.mozilla.org/developers/> (Firefox hesabı kullanıcıya ait).

Adımlar:

1. **Submit a New Add-on** → **On this site** (listelenecek) → aynı `.zip`'i
   yükle.
2. AMO doğrulayıcı paketi tarar; uyarı/hataları gider.
3. **Listing** alanlarını doldur (§5) — Chrome ile aynı metinler kullanılabilir.
4. Gizlilik politikası alanına `PRIVACY.md` içeriği/URL'si girilir.
5. İncelemeye gönder. AMO kaynak kodu isteyebilir; bu eklenti **bundle**
   edildiğinden (esbuild), istenirse `src/` + `build.mjs` ile yeniden üretim
   talimatı verilir (kaynak zaten AGPL-3.0, herkese açık).

> **Not (Firefox manifest):** Bazı AMO sürümleri MV3 arka planı için
> `background.scripts` veya `applications.gecko.id` ister. Mevcut
> `manifest.json` Chrome-öncelikli MV3'tür; AMO doğrulayıcı bir uyumsuzluk
> bildirirse Firefox'a özel bir manifest varyantı gerekebilir. Bu, yayın
> anında kullanıcı tarafından değerlendirilir.

## 5. Gerekli liste alanları (her iki mağaza)

| Alan | İçerik |
| --- | --- |
| **Ad** | VeriShield Doğrula |
| **Kısa açıklama** | İstemci-öncelikli, açıklanabilir görsel/metin doğrulama. Görseliniz hiçbir sunucuya gitmez. |
| **Uzun açıklama** | `README.md`'deki "Değişmez ilke" + "Sinyaller" + "Akış" bölümlerinden türetilir. Gizlilik vurgusu öne çıkarılır. |
| **Kategori** | Üretkenlik / Araçlar |
| **Dil** | Türkçe (`tr`) — `default_locale` ile uyumlu |
| **Gizlilik politikası URL'si** | `PRIVACY.md`'nin herkese açık URL'si (zorunlu) |
| **Destek/anasayfa URL'si** | Proje deposu URL'si |

### İzin gerekçeleri (mağaza inceleme formu)

| İzin | Neden gerekli |
| --- | --- |
| `contextMenus` | Sağ-tık menüsüne "VeriShield ile doğrula" eklemek için. |
| `activeTab` | Yalnız kullanıcının sağ-tıkladığı sekmedeki seçili medya/metne, o an, erişmek için. Kalıcı sayfa erişimi YOK. |
| `storage` | Kullanıcının yerel ayarlarını (ör. opsiyonel YZ endpoint'i, varsayılan kapalı) cihazda saklamak için. Sunucuya gitmez. |

> `host_permissions` istenmez; bu kasıtlıdır ve gizlilik beyanında
> vurgulanmalıdır.

## 6. Ekran görüntüsü / görsel gereksinimleri

Gerçek görseller kullanıcı tarafından üretilir (eklentiyi yükleyip ekran
görüntüsü alarak). Tipik gereksinimler:

- **Chrome Web Store:**
  - En az 1 ekran görüntüsü: **1280×800** veya **640×400** PNG/JPEG.
  - Mağaza ikonu **128×128** (zaten `icons/icon128.png` mevcut).
  - İsteğe bağlı küçük/büyük tanıtım kutusu (440×280 / 1400×560).
- **Firefox AMO:**
  - En az 1 ekran görüntüsü (PNG/JPEG; en boy serbest, 2400px'e kadar).
  - İkon (mevcut `icon128.png` yeterli).

Öneri: popup'ta **cihaz-içi skor + Türkçe gerekçe** ekranını gösteren 2–3 kare;
her karede "bu kontrol cihazda yapıldı" notunun görünmesi gizlilik mesajını
güçlendirir.

## 7. Yayın sonrası

- Yeni sürüm = `manifest.json` `version`'ı artır → `npm run package` → yeni
  `.zip`'i her iki mağazaya yükle.
- Arşiv hash listesi güncellemesi eklenti sürümünden **bağımsızdır**; bkz.
  [`archive/README.md`](archive/README.md). Listeyi güncellemek için yeni mağaza
  sürümü gerekmez (varsayılan akış çevrimdışı/yereldir).

## Lisans

AGPL-3.0-only. © 2026 Mehmet Efe Aytaş.
