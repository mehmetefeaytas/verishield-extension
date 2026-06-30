// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// pHash saf-fonksiyon birim testleri. Sabit girdi -> beklenen çıktı.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  toGrayscale,
  resizeGray,
  computePHash,
  hammingDistance,
} from '../src/phash.ts';

// Yardımcı: düz renkli RGBA üret
function solidRGBA(w: number, h: number, r: number, g: number, b: number): Uint8ClampedArray {
  const a = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    a[i * 4] = r;
    a[i * 4 + 1] = g;
    a[i * 4 + 2] = b;
    a[i * 4 + 3] = 255;
  }
  return a;
}

test('toGrayscale luma katsayıları doğru', () => {
  const g = toGrayscale(solidRGBA(1, 1, 255, 0, 0), 1, 1);
  assert.ok(Math.abs(g[0] - 0.299 * 255) < 0.001);
});

test('hammingDistance aynı hash için 0', () => {
  assert.equal(hammingDistance('ffffffffffffffff', 'ffffffffffffffff'), 0);
});

test('hammingDistance tek bit farkı 1', () => {
  // 0x0 vs 0x1 -> 1 bit
  assert.equal(hammingDistance('0000000000000000', '0000000000000001'), 1);
});

test('hammingDistance tamamen ters 64', () => {
  assert.equal(hammingDistance('0000000000000000', 'ffffffffffffffff'), 64);
});

test('hammingDistance farklı uzunlukta hata fırlatır', () => {
  assert.throws(() => hammingDistance('ff', 'ffff'));
});

test('computePHash 16 hex karakter üretir ve deterministiktir', () => {
  const img = solidRGBA(40, 40, 120, 120, 120);
  const h1 = computePHash(img, 40, 40);
  const h2 = computePHash(img, 40, 40);
  assert.equal(h1.length, 16);
  assert.equal(h1, h2);
});

test('benzer görseller düşük, çok farklı görseller yüksek Hamming verir', () => {
  // Gerçek foto benzeri sürekli tonlu görüntü: çapraz iki-eksenli gradyan
  // (DCT katsayıları medyandan iyi ayrışsın diye düz/iki-tonlu değil).
  const w = 64;
  const h = 64;
  // Genlik, +12 parlaklık kayması sonrası 0–255 sınırında satürasyon olmayacak
  // şekilde seçildi (satürasyon test verisini bozar, pHash'i değil).
  const tone = (x: number, y: number) =>
    Math.round(
      100 +
        60 * Math.sin((x / w) * Math.PI) * Math.cos((y / h) * Math.PI) +
        12 * Math.sin((x / w) * 4 * Math.PI)
    );
  const make = (fn: (x: number, y: number) => number) => {
    const a = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        a[i] = a[i + 1] = a[i + 2] = fn(x, y);
        a[i + 3] = 255;
      }
    }
    return a;
  };
  const base = make(tone);
  // Algısal olarak "aynı": +12 parlaklık kayması (pHash'in dayanıklı olduğu durum).
  const noisy = make((x, y) => tone(x, y) + 12);
  // Çok farklı görüntü: gradyanın yatay/dikey ekseni yer değiştirmiş.
  const inverted = make((x, y) => tone(y, x));
  const hBase = computePHash(base, w, h);
  const hNoisy = computePHash(noisy, w, h);
  const hInv = computePHash(inverted, w, h);

  const near = hammingDistance(hBase, hNoisy);
  const far = hammingDistance(hBase, hInv);
  assert.ok(near < far, `near(${near}) < far(${far}) bekleniyordu`);
  assert.ok(near <= 12, `parlaklık-kaydırılmış kopya yakın olmalı, ölçülen ${near}`);
});

test('resizeGray hedef boyutta matris üretir', () => {
  const g = toGrayscale(solidRGBA(10, 10, 100, 100, 100), 10, 10);
  const r = resizeGray(g, 10, 10, 32);
  assert.equal(r.length, 32 * 32);
  assert.ok(Math.abs(r[0] - 100) < 0.001);
});
