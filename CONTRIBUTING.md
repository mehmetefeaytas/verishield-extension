# Katkı Rehberi (Contributing)

VeriShield'a katkıda bulunduğunuz için teşekkürler. Bu proje **open-core**
modelinde çalışır: çekirdek AGPL-3.0, kurumsal kullanım için ayrı ticari lisans
(bkz. [`COMMERCIAL.md`](COMMERCIAL.md)).

## CLA zorunluluğu (önemli)

Dual-license (AGPL + ticari) modelinin çalışabilmesi için **tüm katkıların tek
elde toplanan net telif/lisans haklarına** sahip olması gerekir. Bu nedenle:

> **Herhangi bir katkı (PR) birleştirilebilmesi için [`CLA.md`](CLA.md)
> belgesini kabul etmeniz zorunludur.**

CLA, kodunuzu hem AGPL hem de ticari lisans altında dağıtma hakkını telif
sahibine verir; **siz katkınızın telif sahibi olarak anılmaya devam edersiniz**.
İlk PR'ınızda CLA'yı okuduğunuzu ve kabul ettiğinizi belirtin (commit trailer
`Signed-off-by:` ya da PR açıklamasında onay).

## Geliştirme akışı

### Backend (Python / FastAPI)

```bash
cd app/backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
PYTHONPATH=. BGE_ENABLED=false python -m pytest tests/ -q   # testler GEÇMELİ
```

### Frontend (React / TypeScript)

```bash
cd app/frontend
npm install
npx tsc --noEmit        # tip-kontrol TEMİZ olmalı
```

## Kurallar

1. **Testler geçmeli.** Yeni davranış → yeni test. Mevcut testleri bozmayın.
2. **SPDX başlığı zorunlu.** Tüm `.py` / `.ts` / `.tsx` dosyaları SPDX
   başlığı taşımalı:
   ```
   # SPDX-License-Identifier: AGPL-3.0-only
   # Copyright (c) 2026 Mehmet Efe Aytaş
   ```
   Eklemek için: `python scripts/add_spdx.py`. Kontrol: `python scripts/check_spdx.py`.
3. **Bu bir kriz aracıdır.** Gizli ağ çağrısı, telemetri, canary ya da tripwire
   **kesinlikle eklenmez**. Provenance pasiftir (bkz. [`PROVENANCE.md`](PROVENANCE.md)).
4. **Sorumlu tasarım.** Otomatik silme yok; insan-döngü, denetim kaydı ve itiraz
   yolu korunur.
5. Sır/anahtar gömmeyin; gizli yapılandırma `.env` üzerinden.

## Pre-commit (SPDX hook)

İki seçenekten biri:

```bash
# Seçenek A — pre-commit framework
pip install pre-commit && pre-commit install

# Seçenek B — basit git hook
git config core.hooksPath .githooks
```

## Lisans

Katkınız, projenin lisansları (AGPL-3.0 + ticari, CLA aracılığıyla) altında
dağıtılacaktır.
