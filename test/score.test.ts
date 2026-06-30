// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// score + archive + metin sezgiseli birim testleri.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeScore, runTextHeuristic } from '../src/score.ts';
import { matchAgainstArchive, DEFAULT_THRESHOLD } from '../src/archive.ts';

test('arşiv eşleşmesi yüksek skor + cihazda gerekçe üretir', () => {
  const r = computeScore({
    archiveMatch: { entry: { phash: 'ffffffffffffffff', context: 'eski olay', date: '2010-01-01' }, distance: 2 },
  });
  assert.ok(r.score >= 45);
  assert.equal(r.band, 'orta');
  assert.ok(r.reasons.some((x) => x.signal === 'Görsel geçmişi' && x.location === 'cihazda'));
});

test('skor asla SAHTE/GERÇEK damgası içermez; sadece dikkat düzeyi', () => {
  const r = computeScore({ archiveMatch: null });
  const text = JSON.stringify(r).toLocaleLowerCase('tr');
  assert.ok(!text.includes('sahte'));
  assert.ok(!text.includes('gerçek değil'));
  assert.ok(['düşük', 'orta', 'yüksek'].includes(r.band));
});

test('AI-gen varsayılan kapalı -> cihazda bilgi gerekçesi, skora etkisi yok', () => {
  const r = computeScore({ aiGen: { enabled: false } });
  const reason = r.reasons.find((x) => x.signal === 'Yapay zeka üretimi kontrolü');
  assert.ok(reason);
  assert.equal(reason!.location, 'cihazda');
  assert.equal(r.score, 0);
});

test('AI-gen sonucu sunucuda olarak işaretlenir', () => {
  const r = computeScore({ aiGen: { enabled: true, score: 80, note: 'test' } });
  const reason = r.reasons.find((x) => x.signal === 'Yapay zeka üretimi kontrolü');
  assert.equal(reason!.location, 'sunucuda');
});

test('metin sezgiseli sansasyonel kalıbı yakalar', () => {
  const r = runTextHeuristic('Bunu ACİL PAYLAŞ, devlet gizliyor!');
  assert.equal(r.flagged, true);
  assert.ok(r.matches.length >= 1);
});

test('metin sezgiseli normal metinde tetiklenmez', () => {
  const r = runTextHeuristic('Bugün hava güzel, parka gittik.');
  assert.equal(r.flagged, false);
});

test('matchAgainstArchive eşik altında en yakını döner', () => {
  const archive = [
    { phash: '0000000000000000', context: 'a', date: '2020-01-01' },
    { phash: '0000000000000003', context: 'b', date: '2021-01-01' }, // 2 bit
  ];
  const m = matchAgainstArchive('0000000000000001', archive, DEFAULT_THRESHOLD);
  assert.ok(m);
  assert.equal(m!.entry.context, 'a'); // 1 bit, daha yakın
  assert.equal(m!.distance, 1);
});

test('matchAgainstArchive eşik üstündeyse null', () => {
  const archive = [{ phash: 'ffffffffffffffff', context: 'a', date: '2020-01-01' }];
  const m = matchAgainstArchive('0000000000000000', archive, DEFAULT_THRESHOLD);
  assert.equal(m, null);
});
