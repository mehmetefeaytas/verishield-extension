// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Popup mantığı. Bekleyen sorguyu (kullanıcının sağ-tıkladığı içerik) okur,
// cihazda analiz eder, skor + gerekçeleri nötr dille gösterir.
// Güvenlik: tüm DOM içeriği textContent ile yazılır (innerHTML KULLANILMAZ).

import { analyzeImage, analyzeText, type AnalyzeOptions } from './analyze.js';
import { loadSettings } from './settings.js';
import type { Reason } from './score.js';

declare const browser: typeof chrome | undefined;
const api: typeof chrome = typeof browser !== 'undefined' ? (browser as typeof chrome) : chrome;

const $ = (id: string) => document.getElementById(id)!;

function severityColor(sev: Reason['severity']): string {
  switch (sev) {
    case 'high':
      return '#b25f00'; // nötr turuncu — "SAHTE" demez
    case 'medium':
      return '#8a6d00';
    case 'low':
      return '#3a6ea5';
    default:
      return '#555';
  }
}

function bandColor(band: string): string {
  if (band === 'yüksek') return '#b25f00';
  if (band === 'orta') return '#8a6d00';
  return '#2e7d32';
}

function clear(el: HTMLElement): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

function renderReasons(reasons: Reason[]): void {
  const list = $('reasons');
  clear(list);
  for (const r of reasons) {
    const li = document.createElement('li');
    li.className = 'reason';
    const badge = document.createElement('span');
    badge.className = 'loc';
    badge.textContent = r.location === 'cihazda' ? 'Cihazda' : 'Sunucuda';
    badge.style.background = r.location === 'cihazda' ? '#e6f4ea' : '#fde8e8';
    const title = document.createElement('strong');
    title.textContent = r.signal;
    title.style.color = severityColor(r.severity);
    const detail = document.createElement('div');
    detail.className = 'detail';
    detail.textContent = r.detail;
    li.appendChild(badge);
    li.appendChild(title);
    li.appendChild(detail);
    list.appendChild(li);
  }
}

function showScore(score: number, band: string): void {
  $('score-num').textContent = String(score);
  $('score-band').textContent = `Dikkat düzeyi: ${band}`;
  ($('score-ring') as HTMLElement).style.borderColor = bandColor(band);
  ($('score-num') as HTMLElement).style.color = bandColor(band);
}

async function run(): Promise<void> {
  const settings = await loadSettings();
  const store = api.storage.session ?? api.storage.local;
  const data = await store.get('pendingQuery');
  const q = data.pendingQuery as
    | { kind: 'image' | 'text'; src?: string; text?: string }
    | undefined;

  if (!q) {
    ($('empty') as HTMLElement).style.display = 'block';
    ($('result') as HTMLElement).style.display = 'none';
    return;
  }

  ($('empty') as HTMLElement).style.display = 'none';
  ($('result') as HTMLElement).style.display = 'block';
  $('status').textContent = 'Cihazınızda analiz ediliyor…';

  const opts: AnalyzeOptions = {
    archiveUrl: settings.archiveUrl,
    textHeuristicEnabled: settings.textHeuristicEnabled,
    aiGenEndpoint: settings.aiGenEndpoint,
    aiGenConfirmed: false, // AI-gen yalnız açık onayla; aşağıda sorulur
    threshold: settings.threshold,
  };

  try {
    if (q.kind === 'image' && q.src) {
      // AI-gen açıksa kullanıcıdan AÇIK onay al (görsel o adımda gider).
      if (settings.aiGenEndpoint) {
        const ok = confirm(
          `Gelişmiş yapay zeka kontrolü açık. Onaylarsanız görsel YALNIZ bu adımda şu uç noktaya gönderilecek:\n\n${settings.aiGenEndpoint}\n\nGöndermek istiyor musunuz? (Hayır derseniz görsel cihazınızda kalır.)`
        );
        opts.aiGenConfirmed = ok;
      }
      const res = await analyzeImage(q.src, opts);
      showScore(res.score.score, res.score.band);
      renderReasons(res.score.reasons);
      $('phash').textContent = `pHash: ${res.phash}`;
    } else if (q.kind === 'text' && q.text) {
      const res = analyzeText(q.text, opts);
      showScore(res.score.score, res.score.band);
      renderReasons(res.score.reasons);
      $('phash').textContent = '';
    }
    $('status').textContent = 'Tamamlandı.';
  } catch (e) {
    $('status').textContent = 'Analiz sırasında bir sorun oluştu: ' + (e as Error).message;
  }
}

$('open-options').addEventListener('click', (ev) => {
  ev.preventDefault();
  api.runtime.openOptionsPage();
});

document.addEventListener('DOMContentLoaded', run);
