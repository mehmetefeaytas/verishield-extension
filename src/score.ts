// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Sinyalleri birleştirip 0-100 "dikkat skoru" + Türkçe gerekçeler üretir.
// DİKKAT: Bu bir "SAHTE/GERÇEK" damgası DEĞİLDİR. Skor yükseldikçe "daha
// dikkatli incelenmeli" anlamına gelir; kesin hüküm vermez.
//
// Her gerekçe, kontrolün NEREDE yapıldığını ("cihazda" / "sunucuda") belirtir.

import type { ExifResult } from './exif.js';
import type { ArchiveMatch } from './archive.js';

export type Severity = 'info' | 'low' | 'medium' | 'high';
export type Location = 'cihazda' | 'sunucuda';

export interface Reason {
  signal: string;
  detail: string;
  severity: Severity;
  location: Location;
}

export interface ScoreInput {
  archiveMatch?: ArchiveMatch | null;
  exif?: ExifResult;
  textHeuristic?: TextHeuristicResult;
  aiGen?: { enabled: boolean; score?: number; note?: string };
}

export interface ScoreResult {
  score: number; // 0-100, yüksek = daha fazla dikkat gerekir
  reasons: Reason[];
  band: 'düşük' | 'orta' | 'yüksek';
}

export interface TextHeuristicResult {
  flagged: boolean;
  matches: string[];
}

// Basit, opsiyonel metin sezgiseli (anahtar-kelime). Varsayılan kelime listesi
// "kesin dil / aciliyet / kaynaksız iddia" kalıplarına işaret eder.
const SENSATIONAL_PATTERNS = [
  'kesinlikle',
  'acil paylaş',
  'herkese yayın',
  'devlet gizliyor',
  'doğrulanmış değil',
  'son dakika kesin',
  'mucize',
  'şok edici',
  'asla söylemediler',
];

export function runTextHeuristic(text: string): TextHeuristicResult {
  const lower = text.toLocaleLowerCase('tr');
  const matches = SENSATIONAL_PATTERNS.filter((p) => lower.includes(p));
  return { flagged: matches.length > 0, matches };
}

export function computeScore(input: ScoreInput): ScoreResult {
  const reasons: Reason[] = [];
  let score = 0;

  // 1) pHash geri-dönüşüm (cihazda)
  if (input.archiveMatch) {
    const { entry, distance } = input.archiveMatch;
    score += 45;
    reasons.push({
      signal: 'Görsel geçmişi',
      detail: `Bu görsel daha önce başka bir bağlamda görülmüş görünüyor: "${entry.context}" (${entry.date}). Benzerlik çok yüksek (fark: ${distance}/64). Görselin bu habere ait olmayabileceğini değerlendirin.`,
      severity: 'high',
      location: 'cihazda',
    });
  } else if (input.archiveMatch === null) {
    reasons.push({
      signal: 'Görsel geçmişi',
      detail: 'Görsel, bilinen arşivdeki kayıtlarla eşleşmedi. Bu, görselin yeni olduğunu kanıtlamaz; arşiv sınırlıdır.',
      severity: 'info',
      location: 'cihazda',
    });
  }

  // 2) EXIF tutarlılığı (cihazda)
  if (input.exif) {
    if (!input.exif.hasExif) {
      score += 10;
      reasons.push({
        signal: 'EXIF üst verisi',
        detail: 'Görselde EXIF üst verisi yok. Sosyal medya genelde EXIF siler; bu tek başına olumsuz değildir ancak kaynağı/tarihi doğrulamayı zorlaştırır.',
        severity: 'low',
        location: 'cihazda',
      });
    } else {
      const parts: string[] = [];
      if (input.exif.dateTimeOriginal) parts.push(`çekim tarihi ${input.exif.dateTimeOriginal}`);
      if (input.exif.gps) parts.push(`konum ${input.exif.gps.lat.toFixed(4)}, ${input.exif.gps.lon.toFixed(4)}`);
      if (input.exif.software) {
        parts.push(`yazılım "${input.exif.software}"`);
        if (/photoshop|gimp|generative|firefly|midjourney|stable/i.test(input.exif.software)) {
          score += 15;
          reasons.push({
            signal: 'EXIF düzenleme izi',
            detail: `Üst veride düzenleme/üretim yazılımı görünüyor: "${input.exif.software}". Bu, görselin işlenmiş olabileceğine işaret eder (kesin değildir).`,
            severity: 'medium',
            location: 'cihazda',
          });
        }
      }
      reasons.push({
        signal: 'EXIF üst verisi',
        detail: parts.length ? `Bulunan üst veri: ${parts.join(', ')}.` : 'EXIF mevcut ancak tarih/konum okunamadı.',
        severity: 'info',
        location: 'cihazda',
      });
    }
  }

  // 3) Metin sezgiseli (cihazda, opsiyonel)
  if (input.textHeuristic) {
    if (input.textHeuristic.flagged) {
      score += 20;
      reasons.push({
        signal: 'Metin dili',
        detail: `Metinde dikkat çeken kalıplar var: ${input.textHeuristic.matches.join(', ')}. Kesin/aciliyet bildiren dil, doğrulanmamış iddialarda sık görülür. İçeriği resmî kaynaklarla karşılaştırın.`,
        severity: 'medium',
        location: 'cihazda',
      });
    } else {
      reasons.push({
        signal: 'Metin dili',
        detail: 'Metinde belirgin sansasyonel/aciliyet kalıbı bulunmadı.',
        severity: 'info',
        location: 'cihazda',
      });
    }
  }

  // 4) AI-üretimi (sunucuda, OPSİYONEL, varsayılan KAPALI)
  if (input.aiGen) {
    if (!input.aiGen.enabled) {
      reasons.push({
        signal: 'Yapay zeka üretimi kontrolü',
        detail: 'Bu kontrol kapalı (varsayılan). Açmak için Ayarlar\'dan bir uç nokta girip onaylamanız gerekir. Açılana kadar görsel hiçbir sunucuya gönderilmez.',
        severity: 'info',
        location: 'cihazda',
      });
    } else if (typeof input.aiGen.score === 'number') {
      const aiScore = Math.max(0, Math.min(100, input.aiGen.score));
      score += Math.round(aiScore * 0.2);
      reasons.push({
        signal: 'Yapay zeka üretimi kontrolü',
        detail: `Sizin onayınızla seçtiğiniz uç noktaya gönderildi. Dönen değerlendirme: %${aiScore}. ${input.aiGen.note ?? ''}`.trim(),
        severity: aiScore >= 60 ? 'high' : aiScore >= 30 ? 'medium' : 'low',
        location: 'sunucuda',
      });
    }
  }

  score = Math.max(0, Math.min(100, score));
  const band = score >= 60 ? 'yüksek' : score >= 30 ? 'orta' : 'düşük';
  return { score, reasons, band };
}
