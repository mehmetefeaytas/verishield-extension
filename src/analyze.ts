// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Cihaz-içi analiz hattı. Görsel YALNIZ tarayıcı belleğinde çözülür:
// fetch -> ArrayBuffer (EXIF için) + ImageBitmap/OffscreenCanvas (pHash için).
// Hiçbir görsel/metin başka bir sunucuya GİTMEZ (AI-gen hariç; o ayrı, onaylı).

import { computePHash } from './phash.js';
import { parseExif, type ExifResult } from './exif.js';
import { fetchKnownHashes, matchAgainstArchive, type ArchiveMatch } from './archive.js';
import { computeScore, runTextHeuristic, type ScoreResult } from './score.js';

export interface AnalyzeOptions {
  archiveUrl: string;
  textHeuristicEnabled: boolean;
  aiGenEndpoint: string; // boş = kapalı
  aiGenConfirmed: boolean; // kullanıcı bu oturumda onayladı mı
  threshold: number;
}

export interface ImageAnalysis {
  kind: 'image';
  phash: string;
  exif: ExifResult;
  archiveMatch: ArchiveMatch | null;
  score: ScoreResult;
}

export interface TextAnalysis {
  kind: 'text';
  score: ScoreResult;
}

/**
 * Görsel kaynağını cihazda çözüp pHash + EXIF hesaplar, arşivle karşılaştırır.
 * AI-gen yalnızca aiGenConfirmed && endpoint dolu ise ÇAĞRILIR (görsel o adımda
 * kullanıcının belirlediği uç noktaya gider).
 */
export async function analyzeImage(src: string, opts: AnalyzeOptions): Promise<ImageAnalysis> {
  // Görsel baytlarını al (data: veya https:; sayfadaki görselin kendisi).
  const resp = await fetch(src, { credentials: 'omit', cache: 'no-store' });
  const buf = new Uint8Array(await resp.arrayBuffer());

  // EXIF — cihazda
  const exif = parseExif(buf);

  // pHash — cihazda (OffscreenCanvas ile piksel verisi)
  const blob = new Blob([buf]);
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas bağlamı alınamadı');
  ctx.drawImage(bitmap, 0, 0);
  const imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  const phash = computePHash(imageData.data, bitmap.width, bitmap.height);
  bitmap.close();

  // Arşiv — yalnız statik liste indirilir; görsel İNDİRİLMEZ/GÖNDERİLMEZ.
  let archiveMatch: ArchiveMatch | null = null;
  try {
    const archive = await fetchKnownHashes(opts.archiveUrl);
    archiveMatch = matchAgainstArchive(phash, archive, opts.threshold);
  } catch {
    archiveMatch = null; // arşiv erişilemezse sinyal atlanır
  }

  // AI-gen — OPSİYONEL, varsayılan KAPALI, yalnız onaylı + endpoint dolu ise.
  let aiGen: { enabled: boolean; score?: number; note?: string } = { enabled: false };
  if (opts.aiGenEndpoint && opts.aiGenConfirmed) {
    try {
      const fd = new FormData();
      fd.append('image', blob, 'image');
      const aiResp = await fetch(opts.aiGenEndpoint, { method: 'POST', body: fd, credentials: 'omit' });
      const aiData = await aiResp.json();
      aiGen = {
        enabled: true,
        score: typeof aiData?.score === 'number' ? aiData.score : undefined,
        note: typeof aiData?.note === 'string' ? aiData.note : undefined,
      };
    } catch (e) {
      aiGen = { enabled: true, note: 'Uç noktaya ulaşılamadı.' };
    }
  }

  const score = computeScore({ archiveMatch, exif, aiGen });
  return { kind: 'image', phash, exif, archiveMatch, score };
}

/**
 * Metni cihazda sezgisel olarak değerlendirir (opsiyonel). Metin hiçbir yere
 * gönderilmez.
 */
export function analyzeText(text: string, opts: AnalyzeOptions): TextAnalysis {
  const textHeuristic = opts.textHeuristicEnabled ? runTextHeuristic(text) : undefined;
  const score = computeScore({ textHeuristic });
  return { kind: 'text', score };
}
