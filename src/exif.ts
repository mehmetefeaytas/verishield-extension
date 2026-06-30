// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Saf TS JPEG EXIF (APP1/TIFF) parser. Yalnız DateTimeOriginal + GPS okur.
// Tüm ayrıştırma CİHAZDA yapılır; veri hiçbir yere gönderilmez.

export interface ExifResult {
  hasExif: boolean;
  dateTimeOriginal?: string; // "YYYY:MM:DD HH:MM:SS"
  gps?: { lat: number; lon: number };
  software?: string;
}

// İlgilendiğimiz IFD etiketleri
const TAG_DATETIME_ORIGINAL = 0x9003;
const TAG_SOFTWARE = 0x0131;
const TAG_EXIF_IFD_POINTER = 0x8769;
const TAG_GPS_IFD_POINTER = 0x8825;
const TAG_GPS_LAT_REF = 0x0001;
const TAG_GPS_LAT = 0x0002;
const TAG_GPS_LON_REF = 0x0003;
const TAG_GPS_LON = 0x0004;

// EXIF tip -> bayt sayısı
const TYPE_SIZES: Record<number, number> = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  7: 1, // UNDEFINED
  9: 4, // SLONG
  10: 8, // SRATIONAL
};

/**
 * JPEG byte dizisinden EXIF bilgilerini çıkarır. JPEG değilse / EXIF yoksa
 * hasExif=false döner (hata fırlatmaz).
 */
export function parseExif(bytes: Uint8Array): ExifResult {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // JPEG imzası: FFD8
  if (bytes.length < 4 || dv.getUint16(0) !== 0xffd8) {
    return { hasExif: false };
  }

  // APP1 (FFE1) segmentini bul
  let offset = 2;
  let app1Start = -1;
  while (offset + 1 < bytes.length) {
    const marker = dv.getUint16(offset);
    if (marker === 0xffe1) {
      app1Start = offset;
      break;
    }
    // Geçerli bir işaretçi değilse dur.
    if ((marker & 0xff00) !== 0xff00) break;
    // Standalone (uzunluksuz) işaretçiler: SOI/EOI/RSTn -> durmadan ilerleyemeyiz.
    // FFD9 (EOI) görüldüyse segment kalmadı; çık.
    if (marker === 0xffd9 || marker === 0xffda) break; // EOI veya SOS (tarama verisi başlar)
    // Uzunluk alanını okumak için yer var mı?
    if (offset + 4 > bytes.length) break;
    const segLen = dv.getUint16(offset + 2);
    if (segLen < 2) break; // bozuk
    offset += 2 + segLen;
  }
  if (app1Start < 0) return { hasExif: false };

  // "Exif\0\0" başlığı (APP1 marker + 2 byte length sonrası)
  const exifHeader = app1Start + 4;
  if (
    bytes[exifHeader] !== 0x45 || // E
    bytes[exifHeader + 1] !== 0x78 || // x
    bytes[exifHeader + 2] !== 0x69 || // i
    bytes[exifHeader + 3] !== 0x66 // f
  ) {
    return { hasExif: false };
  }

  // TIFF başlangıcı "Exif\0\0" sonrası
  const tiff = exifHeader + 6;
  const byteOrder = dv.getUint16(tiff);
  const little = byteOrder === 0x4949; // "II" little-endian, "MM" big-endian

  const u16 = (o: number) => dv.getUint16(o, little);
  const u32 = (o: number) => dv.getUint32(o, little);

  // 0. IFD ofseti
  const ifd0 = tiff + u32(tiff + 4);

  const result: ExifResult = { hasExif: true };

  const readAscii = (valOffset: number, count: number): string => {
    let s = '';
    for (let i = 0; i < count; i++) {
      const c = bytes[valOffset + i];
      if (c === 0) break;
      s += String.fromCharCode(c);
    }
    return s;
  };

  // Bir IFD'yi gez, etiket->{type,count,valueOffset} olarak callback'e ver
  const walkIfd = (
    ifdOffset: number,
    onTag: (tag: number, type: number, count: number, valOffset: number) => void
  ): void => {
    if (ifdOffset < tiff || ifdOffset + 2 > bytes.length) return;
    const entries = u16(ifdOffset);
    for (let i = 0; i < entries; i++) {
      const entry = ifdOffset + 2 + i * 12;
      if (entry + 12 > bytes.length) break;
      const tag = u16(entry);
      const type = u16(entry + 2);
      const count = u32(entry + 4);
      const compSize = TYPE_SIZES[type] || 1;
      const totalSize = compSize * count;
      // <=4 byte ise değer entry içinde, değilse ofset
      const valOffset = totalSize <= 4 ? entry + 8 : tiff + u32(entry + 8);
      onTag(tag, type, count, valOffset);
    }
  };

  let exifIfdOffset = -1;
  let gpsIfdOffset = -1;

  walkIfd(ifd0, (tag, type, count, valOffset) => {
    if (tag === TAG_SOFTWARE && type === 2) {
      result.software = readAscii(valOffset, count);
    } else if (tag === TAG_EXIF_IFD_POINTER) {
      exifIfdOffset = tiff + u32(valOffset);
    } else if (tag === TAG_GPS_IFD_POINTER) {
      gpsIfdOffset = tiff + u32(valOffset);
    }
  });

  if (exifIfdOffset > 0) {
    walkIfd(exifIfdOffset, (tag, type, count, valOffset) => {
      if (tag === TAG_DATETIME_ORIGINAL && type === 2) {
        result.dateTimeOriginal = readAscii(valOffset, count);
      }
    });
  }

  if (gpsIfdOffset > 0) {
    let latRef = '';
    let lonRef = '';
    let lat: number | undefined;
    let lon: number | undefined;
    const readRationalTriple = (valOffset: number): number => {
      // 3 RATIONAL: derece, dakika, saniye
      let deg = 0;
      for (let i = 0; i < 3; i++) {
        const num = u32(valOffset + i * 8);
        const den = u32(valOffset + i * 8 + 4) || 1;
        deg += num / den / Math.pow(60, i);
      }
      return deg;
    };
    walkIfd(gpsIfdOffset, (tag, type, count, valOffset) => {
      if (tag === TAG_GPS_LAT_REF) latRef = readAscii(valOffset, count);
      else if (tag === TAG_GPS_LON_REF) lonRef = readAscii(valOffset, count);
      else if (tag === TAG_GPS_LAT && count >= 3) lat = readRationalTriple(valOffset);
      else if (tag === TAG_GPS_LON && count >= 3) lon = readRationalTriple(valOffset);
    });
    if (lat !== undefined && lon !== undefined) {
      if (latRef === 'S') lat = -lat;
      if (lonRef === 'W') lon = -lon;
      result.gps = { lat, lon };
    }
  }

  return result;
}
