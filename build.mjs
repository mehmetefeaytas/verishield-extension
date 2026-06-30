// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Basit build: TS giriş noktalarını esbuild ile dist/'e derler, statik dosyaları
// (manifest, html, archive, icons) kopyalar. Ağ erişimi yoksa esbuild bulunamazsa
// anlamlı hata verir.

import { build } from 'esbuild';
import { cp, mkdir, rm, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');

// `--package` (veya `npm run package`) verilirse build sonrası mağaza .zip'i üretilir.
const wantPackage = process.argv.includes('--package');

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

// background bir service worker, popup/options birer modül. Hepsi tek dosyaya bundle.
await build({
  entryPoints: {
    background: join(root, 'src/background.ts'),
    popup: join(root, 'src/popup.ts'),
    options: join(root, 'src/options.ts'),
  },
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outdir: dist,
  legalComments: 'inline',
  logLevel: 'info',
});

// Statik dosyaları kopyala
await cp(join(root, 'manifest.json'), join(dist, 'manifest.json'));
await cp(join(root, 'public'), dist, { recursive: true });
// archive/'i kopyala ama geliştirici dokümanını (README.md) pakete dahil etme.
await cp(join(root, 'archive'), join(dist, 'archive'), {
  recursive: true,
  filter: (src) => !src.endsWith('archive/README.md'),
});
if (existsSync(join(root, 'icons'))) {
  await cp(join(root, 'icons'), join(dist, 'icons'), { recursive: true });
}
// PRIVACY.md'yi privacy.html linkinin çalışması için kopyala
if (existsSync(join(root, 'PRIVACY.md'))) {
  await cp(join(root, 'PRIVACY.md'), join(dist, 'PRIVACY.md'));
}

console.log('Build tamam -> dist/. Tarayıcıda "Paketlenmemiş yükle" ile dist/ klasörünü seçin.');

// ---------------------------------------------------------------------------
// Mağaza paketleme (#14): dist/'i mağazaya yüklenebilir tek bir .zip'e sıkıştır.
// Çıktı: dist-package/verishield-eklenti-v<sürüm>.zip
// Önce sistemdeki `zip` komutu denenir (deterministik, mağaza-dostu); yoksa
// node'un stdlib zlib'iyle saf-JS bir ZIP yazıcısına düşülür. Yeni ağır
// bağımlılık eklenmez.
// ---------------------------------------------------------------------------
if (wantPackage) {
  await packageZip();
}

async function packageZip() {
  // Sürümü manifest.json'dan al (tek doğruluk kaynağı; mağaza sürümüyle eşleşir).
  const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
  const version = manifest.version;
  const outDir = join(root, 'dist-package');
  const zipName = `verishield-eklenti-v${version}.zip`;
  const zipPath = join(outDir, zipName);

  await mkdir(outDir, { recursive: true });
  await rm(zipPath, { force: true });

  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileP = promisify(execFile);

  // 1) Tercih edilen yol: sistem `zip`. dist/ içeriği arşiv KÖKÜNE konur
  //    (mağaza, manifest.json'u zip kökünde bekler; üst klasör İSTEMEZ).
  try {
    await execFileP('zip', ['-r', '-X', '-q', zipPath, '.'], { cwd: dist });
    console.log(`Paket tamam -> dist-package/${zipName} (sistem zip ile).`);
    return;
  } catch (e) {
    if (e.code !== 'ENOENT') throw e; // gerçek zip hatası → yukarı fırlat
    console.warn('Sistem `zip` bulunamadı; saf-JS zlib yazıcısına düşülüyor.');
  }

  // 2) Yedek yol: node stdlib (zlib) ile minimal ZIP yazıcısı.
  await writeZipWithZlib(dist, zipPath);
  console.log(`Paket tamam -> dist-package/${zipName} (stdlib zlib ile).`);
}

// dist/ ağacını dolaşıp her dosyayı DEFLATE ile sıkıştıran, harici bağımlılık
// içermeyen minimal bir ZIP yazıcısı. Dosyalar arşiv köküne (dist/ kökü) göre
// göreli yollarla yazılır.
async function writeZipWithZlib(srcDir, zipPath) {
  const { readdir, stat, writeFile } = await import('node:fs/promises');
  const { deflateRawSync, crc32 } = await import('node:zlib');

  async function walk(dir, base = '') {
    const out = [];
    for (const name of (await readdir(dir)).sort()) {
      const full = join(dir, name);
      const rel = base ? `${base}/${name}` : name;
      const s = await stat(full);
      if (s.isDirectory()) out.push(...(await walk(full, rel)));
      else out.push({ rel, data: await readFile(full) });
    }
    return out;
  }

  const entries = await walk(srcDir);
  const localParts = [];
  const central = [];
  let offset = 0;

  for (const { rel, data } of entries) {
    const nameBuf = Buffer.from(rel, 'utf8');
    const comp = deflateRawSync(data);
    const crc = crc32(data) >>> 0;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);     // local file header imzası
    local.writeUInt16LE(20, 4);             // gerekli sürüm
    local.writeUInt16LE(0x0800, 6);         // bayrak: UTF-8 dosya adı
    local.writeUInt16LE(8, 8);              // sıkıştırma yöntemi: DEFLATE
    local.writeUInt16LE(0, 10);             // saat (0 → deterministik)
    local.writeUInt16LE(0x21, 12);          // tarih (sabit → deterministik)
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);   // sıkıştırılmış boyut
    local.writeUInt32LE(data.length, 22);   // sıkıştırılmamış boyut
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);             // ekstra alan boyu
    localParts.push(local, nameBuf, comp);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);       // central directory imzası
    cen.writeUInt16LE(20, 4);               // oluşturan sürüm
    cen.writeUInt16LE(20, 6);               // gerekli sürüm
    cen.writeUInt16LE(0x0800, 8);           // bayrak: UTF-8
    cen.writeUInt16LE(8, 10);               // DEFLATE
    cen.writeUInt16LE(0, 12);
    cen.writeUInt16LE(0x21, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(comp.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);          // local header'a göreli ofset
    central.push(cen, nameBuf);

    offset += local.length + nameBuf.length + comp.length;
  }

  const centralBuf = Buffer.concat(central);
  const localBuf = Buffer.concat(localParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);         // end of central directory imzası
  end.writeUInt16LE(entries.length, 8);     // bu diskteki kayıt sayısı
  end.writeUInt16LE(entries.length, 10);    // toplam kayıt sayısı
  end.writeUInt32LE(centralBuf.length, 12); // central directory boyu
  end.writeUInt32LE(localBuf.length, 16);   // central directory ofseti

  await writeFile(zipPath, Buffer.concat([localBuf, centralBuf, end]));
}
