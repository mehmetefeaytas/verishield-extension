// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Arşiv hash listesi: statik known_hashes.json'u getirir, verilen pHash ile
// Hamming karşılaştırması yapar. Eşleşme = "görsel daha önce başka bağlamda
// görülmüş görünüyor" sinyali (geri-dönüşüm / recontextualization tespiti).
//
// ÖNEMLİ: Buraya GÖRSEL gönderilmez. Yalnız listeyi (statik veri) İNDİRİR;
// görselin pHash'i cihazda hesaplanır ve cihazda karşılaştırılır.

import { hammingDistance } from './phash.js';

export interface KnownHashEntry {
  phash: string;
  context: string; // örn. "2011 sel görüntüsü"
  date: string; // "YYYY-MM-DD"
  source?: string;
}

export interface ArchiveMatch {
  entry: KnownHashEntry;
  distance: number;
}

// Eşik: 64 bit üzerinden <=10 fark "yüksek benzerlik" sayılır (ayarlanabilir).
export const DEFAULT_THRESHOLD = 10;

/**
 * Verilen URL'den (varsayılan: paket içi statik dosya) hash listesini getirir.
 * HTTPS veya paket-içi (chrome-extension://) dışına çıkmaz.
 */
export async function fetchKnownHashes(url: string): Promise<KnownHashEntry[]> {
  const res = await fetch(url, { method: 'GET', credentials: 'omit', cache: 'no-store' });
  if (!res.ok) throw new Error(`Arşiv getirilemedi: ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data?.hashes)) {
    throw new Error('Arşiv biçimi geçersiz');
  }
  return data.hashes as KnownHashEntry[];
}

/**
 * pHash'i arşivle karşılaştırır; eşik altındaki en yakın eşleşmeyi döner.
 * Eşleşme yoksa null.
 */
export function matchAgainstArchive(
  phash: string,
  archive: KnownHashEntry[],
  threshold: number = DEFAULT_THRESHOLD
): ArchiveMatch | null {
  let best: ArchiveMatch | null = null;
  for (const entry of archive) {
    if (entry.phash.length !== phash.length) continue;
    const distance = hammingDistance(phash, entry.phash);
    if (distance <= threshold && (!best || distance < best.distance)) {
      best = { entry, distance };
    }
  }
  return best;
}
