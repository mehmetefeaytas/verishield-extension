// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Gizlilik/güvenlik denetimi (statik). Kabul kriterlerini makine ile doğrular:
//  - manifest izinleri ASGARİ (geniş tabs/<all_urls>/host_permissions YOK),
//  - background sayfa içeriği OKUMAZ (executeScript/tabs.query/scripting yok),
//  - kaynaklarda gizli/sabit dış uç nokta yok (sadece beklenen placeholder'lar),
//  - background HİÇ fetch çağrısı yapmaz.
// Hata varsa exit code 1.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const fails = [];
const oks = [];
const check = (cond, msg) => (cond ? oks.push(msg) : fails.push(msg));

// 1) Manifest izinleri
const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
const perms = manifest.permissions ?? [];
const allowed = new Set(['contextMenus', 'activeTab', 'storage']);
check(perms.every((p) => allowed.has(p)), `İzinler asgari: ${JSON.stringify(perms)}`);
check(!perms.includes('tabs'), 'Geniş "tabs" izni YOK');
check(!('host_permissions' in manifest), 'host_permissions tanımlı DEĞİL');
check(
  !perms.includes('<all_urls>') && !perms.some((p) => String(p).includes('://')),
  'Geniş host eşleşmesi (<all_urls> / *://*) YOK'
);
check(manifest.manifest_version === 3, 'Manifest V3');
check(!!manifest.background?.service_worker, 'background service_worker tanımlı');

// 2) background sayfa içeriği okumamalı
const bg = await readFile(join(root, 'src/background.ts'), 'utf8');
const forbiddenInBg = ['executeScript', 'tabs.query', 'scripting', 'webNavigation', 'fetch(', '.captureVisibleTab'];
for (const f of forbiddenInBg) {
  check(!bg.includes(f), `background "${f}" KULLANMIYOR (arka plan tarama/okuma yok)`);
}
check(!/onUpdated|onActivated|webRequest/.test(bg), 'background otomatik sekme/istek dinleyicisi YOK');

// 3) Tüm src'de beklenmeyen sabit dış URL yok
const fs = await import('node:fs/promises');
const srcDir = join(root, 'src');
const files = (await fs.readdir(srcDir)).filter((f) => f.endsWith('.ts'));
const urlRe = /https?:\/\/[^\s'"`)]+/g;
const allowedUrlSubstrings = [
  'cdn.example.org', // settings CDN placeholder
  'spdx.org',
];
for (const f of files) {
  const txt = await readFile(join(srcDir, f), 'utf8');
  const found = txt.match(urlRe) ?? [];
  for (const u of found) {
    const ok = allowedUrlSubstrings.some((s) => u.includes(s));
    check(ok, `${f}: beklenmeyen sabit URL yok -> ${u}`);
  }
}

// 4) AI-gen sadece onaylı + endpoint dolu iken çalışmalı (analyze.ts)
const analyze = await readFile(join(srcDir, 'analyze.ts'), 'utf8');
check(
  /opts\.aiGenEndpoint\s*&&\s*opts\.aiGenConfirmed/.test(analyze),
  'AI-gen yalnız (endpoint dolu && onaylı) ise çağrılır'
);

// 5) settings varsayılanları gizlilik-öncelikli
const settings = await readFile(join(srcDir, 'settings.ts'), 'utf8');
check(/aiGenEndpoint:\s*''/.test(settings), 'Varsayılan AI-gen endpoint BOŞ (kapalı)');
check(/telemetry:\s*false/.test(settings), 'Varsayılan telemetri KAPALI');

// Rapor
console.log('\n=== VeriShield Gizlilik Denetimi ===');
for (const o of oks) console.log('  ✔ ' + o);
if (fails.length) {
  console.log('\nBAŞARISIZ:');
  for (const f of fails) console.log('  x ' + f);
  console.error(`\n${fails.length} kontrol BAŞARISIZ.`);
  process.exit(1);
}
console.log(`\nTüm ${oks.length} kontrol BAŞARILI. Gizli ağ çağrısı / arka plan tarama / geniş izin yok.`);
