// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Arka plan service worker. YALNIZ:
//  - sağ-tık (context menu) kaydı,
//  - kullanıcı bir görsel/metin seçtiğinde seçimi storage.session'a yazıp
//    popup'ı tetikleme (kullanıcı eylemiyle başlar).
//
// DEĞİŞMEZ: Sayfa içeriğini OKUMAZ. Otomatik/arka plan tarama YOK. Hiçbir
// dış ağ çağrısı yapmaz. activeTab izni yalnız kullanıcı menüyü tıkladığında
// o sekme için geçici erişim sağlar.

// WebExtensions API: Chrome'da `chrome`, Firefox'ta `browser`. İkisini birleştir.
declare const browser: typeof chrome | undefined;
const api: typeof chrome = typeof browser !== 'undefined' ? (browser as typeof chrome) : chrome;

const MENU_IMAGE = 'verishield-verify-image';
const MENU_TEXT = 'verishield-verify-text';

api.runtime.onInstalled.addListener(() => {
  // Görsel için menü
  api.contextMenus.create({
    id: MENU_IMAGE,
    title: 'VeriShield ile doğrula (görsel)',
    contexts: ['image'],
  });
  // Seçili metin için menü
  api.contextMenus.create({
    id: MENU_TEXT,
    title: 'VeriShield ile doğrula (metin)',
    contexts: ['selection'],
  });

  // İlk kurulumda gizlilik bilgi ekranını aç (yalnız bir kez).
  api.tabs.create({ url: api.runtime.getURL('privacy.html') }).catch(() => {
    /* sekme açılamazsa sessiz geç */
  });
});

api.contextMenus.onClicked.addListener(async (info) => {
  // SADECE kullanıcının açıkça sağ-tıkladığı içerik. Sayfa okunmaz.
  let payload: { kind: 'image' | 'text'; src?: string; text?: string } | null = null;

  if (info.menuItemId === MENU_IMAGE && info.srcUrl) {
    payload = { kind: 'image', src: info.srcUrl };
  } else if (info.menuItemId === MENU_TEXT && info.selectionText) {
    payload = { kind: 'text', text: info.selectionText };
  }
  if (!payload) return;

  // Seçimi oturum deposuna yaz; popup açılınca okur. (Kalıcı depo değil.)
  const store = api.storage.session ?? api.storage.local;
  await store.set({ pendingQuery: { ...payload, ts: Date.now() } });

  // Popup'ı aç (kullanıcı eylemiyle tetiklendi).
  if (api.action?.openPopup) {
    try {
      await api.action.openPopup();
    } catch {
      // Bazı tarayıcılarda programatik açma kısıtlı; kullanıcı simgeye tıklar.
    }
  }
});
