// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Ayar deposu yardımcısı. Tüm varsayılanlar GİZLİLİK-ÖNCELİKLİ:
//  - aiGenEndpoint boş (AI-gen KAPALI)
//  - telemetry KAPALI
//  - arşiv kaynağı paket-içi statik dosya (CDN placeholder ayrıca verilir).

declare const browser: typeof chrome | undefined;
const api: typeof chrome = typeof browser !== 'undefined' ? (browser as typeof chrome) : chrome;

export interface Settings {
  aiGenEndpoint: string; // BOŞ = kapalı
  archiveUrl: string; // varsayılan: paket-içi statik
  telemetry: boolean; // varsayılan KAPALI
  textHeuristicEnabled: boolean;
  threshold: number;
  lang: 'tr' | 'en';
}

export function defaultArchiveUrl(): string {
  return api.runtime.getURL('archive/known_hashes.json');
}

// CDN placeholder — gerçek dağıtımda resmî kaynakla değiştirilir.
export const CDN_PLACEHOLDER = 'https://cdn.example.org/verishield/known_hashes.json';

export function defaultSettings(): Settings {
  return {
    aiGenEndpoint: '',
    archiveUrl: defaultArchiveUrl(),
    telemetry: false,
    textHeuristicEnabled: true,
    threshold: 10,
    lang: 'tr',
  };
}

export async function loadSettings(): Promise<Settings> {
  const stored = await api.storage.local.get('settings');
  return { ...defaultSettings(), ...(stored.settings ?? {}) };
}

export async function saveSettings(s: Settings): Promise<void> {
  await api.storage.local.set({ settings: s });
}
