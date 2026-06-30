// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Saf TS algısal hash (pHash) — DCT tabanlı, 64-bit.
// Akış: grayscale -> 32x32 yeniden boyutlandır -> 2B DCT -> düşük-frekans 8x8 blok
// -> medyan üstü/altı -> 64 bit. Görsel CİHAZDAN ÇIKMAZ; tüm hesap burada yapılır.

const SIZE = 32; // DCT giriş matrisi boyutu
const LOW = 8; // alınan düşük-frekans blok boyutu (8x8 = 64 bit)

/**
 * RGBA piksel verisini (genişlik*yükseklik*4) gri tonlamaya çevirir.
 * Luma katsayıları (Rec. 601): 0.299 R + 0.587 G + 0.114 B.
 */
export function toGrayscale(rgba: Uint8ClampedArray | Uint8Array, width: number, height: number): Float64Array {
  const out = new Float64Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    out[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return out;
}

/**
 * Gri tonlama matrisini bilineer örnekleme ile SIZE x SIZE matrise küçültür.
 */
export function resizeGray(
  gray: Float64Array,
  srcW: number,
  srcH: number,
  dstSize: number = SIZE
): Float64Array {
  const out = new Float64Array(dstSize * dstSize);
  const xRatio = srcW / dstSize;
  const yRatio = srcH / dstSize;
  for (let y = 0; y < dstSize; y++) {
    for (let x = 0; x < dstSize; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x + 0.5) * xRatio));
      const sy = Math.min(srcH - 1, Math.floor((y + 0.5) * yRatio));
      out[y * dstSize + x] = gray[sy * srcW + sx];
    }
  }
  return out;
}

/**
 * Tek boyutlu DCT-II için kosinüs katsayı tablosu (önbelleğe alınır).
 */
const cosCache = new Map<number, Float64Array>();
function cosTable(n: number): Float64Array {
  const cached = cosCache.get(n);
  if (cached) return cached;
  const t = new Float64Array(n * n);
  for (let u = 0; u < n; u++) {
    for (let x = 0; x < n; x++) {
      t[u * n + x] = Math.cos(((2 * x + 1) * u * Math.PI) / (2 * n));
    }
  }
  cosCache.set(n, t);
  return t;
}

/**
 * NxN matris üzerinde ayrılabilir 2B DCT-II uygular.
 */
export function dct2d(matrix: Float64Array, n: number = SIZE): Float64Array {
  const cos = cosTable(n);
  // Önce satırlar
  const rows = new Float64Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let u = 0; u < n; u++) {
      let sum = 0;
      for (let x = 0; x < n; x++) {
        sum += matrix[y * n + x] * cos[u * n + x];
      }
      rows[y * n + u] = sum;
    }
  }
  // Sonra sütunlar
  const out = new Float64Array(n * n);
  for (let u = 0; u < n; u++) {
    for (let v = 0; v < n; v++) {
      let sum = 0;
      for (let y = 0; y < n; y++) {
        sum += rows[y * n + u] * cos[v * n + y];
      }
      out[v * n + u] = sum;
    }
  }
  return out;
}

/**
 * DCT sonucundan sol-üst LOWxLOW düşük-frekans bloğu alır, DC terimini (0,0)
 * medyan hesabından dışlar, medyana göre 64-bit hash üretir.
 * Çıktı: 16 karakterlik hex string.
 */
export function dctHash(dct: Float64Array, n: number = SIZE): string {
  const vals: number[] = [];
  for (let v = 0; v < LOW; v++) {
    for (let u = 0; u < LOW; u++) {
      vals.push(dct[v * n + u]);
    }
  }
  // DC terimini (ilk) medyandan dışla
  const forMedian = vals.slice(1).sort((a, b) => a - b);
  const median = forMedian[Math.floor(forMedian.length / 2)];
  let bits = '';
  for (let i = 0; i < 64; i++) {
    bits += vals[i] > median ? '1' : '0';
  }
  // 64 bit -> 16 hex
  let hex = '';
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

/**
 * Tek adımda: ham RGBA + boyut -> pHash hex.
 */
export function computePHash(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): string {
  const gray = toGrayscale(rgba, width, height);
  const resized = resizeGray(gray, width, height, SIZE);
  const dct = dct2d(resized, SIZE);
  return dctHash(dct, SIZE);
}

/**
 * İki hex pHash arasındaki Hamming uzaklığı (farklı bit sayısı, 0-64).
 */
export function hammingDistance(a: string, b: string): number {
  if (a.length !== b.length) {
    throw new Error('pHash uzunlukları eşleşmiyor');
  }
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    let xor = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (xor) {
      dist += xor & 1;
      xor >>= 1;
    }
  }
  return dist;
}
