// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// Test çözümleyici kancası: kaynak kod tarayıcı/esbuild için ".js" uzantılı
// göreli içe-aktarım kullanır (ESM gereği). Node'un yerel TS strip'i bu dosyaları
// ".ts" olarak çözebilsin diye ".js" -> ".ts" yeniden eşleriz (yalnız src/ altında,
// yalnız .ts karşılığı varsa).

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && specifier.endsWith('.js')) {
    try {
      const base = new URL(specifier, context.parentURL);
      const tsURL = new URL(base.href.replace(/\.js$/, '.ts'));
      if (existsSync(fileURLToPath(tsURL))) {
        return nextResolve(specifier.replace(/\.js$/, '.ts'), context);
      }
    } catch {
      /* düş, varsayılana bırak */
    }
  }
  return nextResolve(specifier, context);
}
