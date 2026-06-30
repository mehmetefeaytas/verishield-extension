// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Mehmet Efe Aytaş
//
// ".js" -> ".ts" çözümleyici kancasını kaydeder (testler için).

import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

register('./ts-js-resolver.mjs', pathToFileURL('./test/'));
