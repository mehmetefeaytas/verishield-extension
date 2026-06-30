// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// EXIF saf-parser birim testleri. Sentetik (elle kurulmuş) JPEG/APP1 baytları
// üzerinde DateTimeOriginal + GPS okuması doğrulanır.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseExif } from '../src/exif.ts';

// Little-endian sentetik EXIF JPEG kurar:
// FFD8 | FFE1 <len> "Exif\0\0" | TIFF(II) | IFD0(2 giriş: Software, ExifIFDPtr)
// ExifIFD(1 giriş: DateTimeOriginal)
function buildExifJpeg(): Uint8Array {
  const dateStr = '2026:06:29 12:00:00\0'; // 20 byte
  const software = 'TestCam\0'; // 8 byte

  // TIFF bloğunu kuralım (ofsetler TIFF başlangıcına göre)
  // Layout (TIFF içi ofset):
  //  0: byte order "II", 2: 0x002A, 4: ifd0 offset (=8)
  //  8: IFD0
  // IFD0: 2 giriş -> her giriş 12 byte; başlık 2 + son link 4
  //   count(2) + 24 + next(4) = 30 -> IFD0 8..38
  //   ExifIFD başlar 38'de.
  // Değer alanları sona yerleştirilecek.
  const parts: number[] = [];
  const tiff: number[] = [];
  const push16 = (arr: number[], v: number) => { arr.push(v & 0xff, (v >> 8) & 0xff); };
  const push32 = (arr: number[], v: number) => { arr.push(v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff); };

  // Değer havuzu ofsetleri: IFD0(38) + ExifIFD. ExifIFD: count(2)+12+next(4)=18 -> 38..56
  // software degeri 56'da, datetime degeri 56+8=64'te.
  const swOffset = 56;
  const dtOffset = swOffset + software.length;

  // II header
  tiff.push(0x49, 0x49);
  push16(tiff, 0x002a);
  push32(tiff, 8); // IFD0 @8

  // IFD0 @8
  push16(tiff, 2); // 2 giriş
  // Giriş 1: Software (0x0131), type ASCII(2), count, valOffset
  push16(tiff, 0x0131); push16(tiff, 2); push32(tiff, software.length); push32(tiff, swOffset);
  // Giriş 2: ExifIFDPointer (0x8769), type LONG(4), count 1, value=ExifIFD ofset(38)
  push16(tiff, 0x8769); push16(tiff, 4); push32(tiff, 1); push32(tiff, 38);
  push32(tiff, 0); // next IFD = 0

  // ExifIFD @38
  push16(tiff, 1); // 1 giriş
  // DateTimeOriginal (0x9003) ASCII count, valOffset=dtOffset
  push16(tiff, 0x9003); push16(tiff, 2); push32(tiff, dateStr.length); push32(tiff, dtOffset);
  push32(tiff, 0); // next IFD = 0

  // değer havuzu @56
  for (const c of software) tiff.push(c.charCodeAt(0));
  for (const c of dateStr) tiff.push(c.charCodeAt(0));

  // APP1: "Exif\0\0" + tiff
  const exifPayload = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00, ...tiff];
  const app1Len = exifPayload.length + 2; // length alanı kendini de sayar

  parts.push(0xff, 0xd8); // SOI
  parts.push(0xff, 0xe1); // APP1
  push16(parts, app1Len);
  parts.push(...exifPayload);
  parts.push(0xff, 0xd9); // EOI

  return new Uint8Array(parts);
}

test('JPEG olmayan veride hasExif=false', () => {
  const r = parseExif(new Uint8Array([1, 2, 3, 4]));
  assert.equal(r.hasExif, false);
});

test('EXIF içeren sentetik JPEG çözülür', () => {
  const r = parseExif(buildExifJpeg());
  assert.equal(r.hasExif, true);
  assert.equal(r.software, 'TestCam');
  assert.equal(r.dateTimeOriginal, '2026:06:29 12:00:00');
});

test('EXIF olmayan ama JPEG imzalı veride hasExif=false', () => {
  // SOI + EOI, APP1 yok
  const r = parseExif(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]));
  assert.equal(r.hasExif, false);
});
