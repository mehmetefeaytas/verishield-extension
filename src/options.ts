// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Ayarlar sayfası mantığı. AI-gen uç noktası varsayılan BOŞ; telemetri KAPALI.

import { loadSettings, saveSettings, defaultArchiveUrl, CDN_PLACEHOLDER, type Settings } from './settings.js';

const $ = (id: string) => document.getElementById(id) as HTMLInputElement;
const $sel = (id: string) => document.getElementById(id) as unknown as HTMLSelectElement;

async function init(): Promise<void> {
  const s = await loadSettings();
  $('aiGenEndpoint').value = s.aiGenEndpoint;
  $('archiveUrl').value = s.archiveUrl;
  ($('telemetry') as HTMLInputElement).checked = s.telemetry;
  ($('textHeuristic') as HTMLInputElement).checked = s.textHeuristicEnabled;
  $('threshold').value = String(s.threshold);
  $sel("lang").value = s.lang;
  (document.getElementById('cdn-hint') as HTMLElement).textContent =
    `Önerilen resmî kaynak (örnek): ${CDN_PLACEHOLDER}. Paket-içi varsayılan: ${defaultArchiveUrl()}`;
}

async function save(): Promise<void> {
  const s: Settings = {
    aiGenEndpoint: $('aiGenEndpoint').value.trim(),
    archiveUrl: $('archiveUrl').value.trim() || defaultArchiveUrl(),
    telemetry: ($('telemetry') as HTMLInputElement).checked,
    textHeuristicEnabled: ($('textHeuristic') as HTMLInputElement).checked,
    threshold: Math.max(0, Math.min(64, parseInt($('threshold').value, 10) || 10)),
    lang: $sel("lang").value as 'tr' | 'en',
  };

  // Güvenlik: AI-gen uç noktası boş değilse HTTPS zorunlu.
  if (s.aiGenEndpoint && !/^https:\/\//i.test(s.aiGenEndpoint)) {
    (document.getElementById('msg') as HTMLElement).textContent =
      'Yapay zeka uç noktası HTTPS ile başlamalı. Kaydedilmedi.';
    return;
  }

  await saveSettings(s);
  (document.getElementById('msg') as HTMLElement).textContent =
    'Kaydedildi. Yapay zeka kontrolü ' + (s.aiGenEndpoint ? 'AÇIK (her sorguda ayrıca onay istenir).' : 'KAPALI.');
}

document.addEventListener('DOMContentLoaded', () => {
  init();
  (document.getElementById('save') as HTMLButtonElement).addEventListener('click', save);
});
