'use strict';

const express = require('express');
const path    = require('path');

let addon;
try {
  addon = require('./build/Release/cubiomes_addon');
} catch (e) {
  console.error('\n❌  Аддон не найден. Сначала выполни: node build.js\n');
  process.exit(1);
}

// ── Versions ───────────────────────────────────────────────────────────────────
const JAVA_VERSIONS = [
  { id: 12, label: '1.12.2'  },
  { id: 13, label: '1.13.2'  },
  { id: 14, label: '1.14.4'  },
  { id: 15, label: '1.15.2'  },
  { id: 16, label: '1.16.1'  },
  { id: 17, label: '1.16.5'  },
  { id: 18, label: '1.17.1'  },
  { id: 19, label: '1.18.1'  },
  { id: 19, label: '1.18.2'  },
  { id: 20, label: '1.19.2'  },
  { id: 21, label: '1.19.4'  },
  { id: 22, label: '1.20.1'  },
  { id: 22, label: '1.20.4'  },
  { id: 22, label: '1.20.6'  },
  { id: 23, label: '1.21.1'  },
  { id: 24, label: '1.21.3'  },
  { id: 25, label: '1.21.4'  },
  { id: 25, label: '1.21.5'  },
  { id: 25, label: '1.21.8'  },
  { id: 25, label: '1.21.11' },
];

// ── Biomes ─────────────────────────────────────────────────────────────────────
const BIOMES = [
  { id:   0, en: 'Ocean',                   ru: 'Океан' },
  { id:   1, en: 'Plains',                  ru: 'Равнина' },
  { id:   2, en: 'Desert',                  ru: 'Пустыня' },
  { id:   4, en: 'Forest',                  ru: 'Лес' },
  { id:   5, en: 'Taiga',                   ru: 'Тайга' },
  { id:   6, en: 'Swamp',                   ru: 'Болото' },
  { id:  10, en: 'Frozen Ocean',            ru: 'Ледяной океан' },
  { id:  12, en: 'Snowy Plains',            ru: 'Снежная равнина' },
  { id:  14, en: 'Mushroom Fields',          ru: 'Грибные поля' },
  { id:  16, en: 'Beach',                   ru: 'Пляж' },
  { id:  21, en: 'Jungle',                  ru: 'Джунгли' },
  { id:  27, en: 'Birch Forest',            ru: 'Берёзовый лес' },
  { id:  29, en: 'Dark Forest',             ru: 'Тёмный лес' },
  { id:  35, en: 'Savanna',                 ru: 'Саванна' },
  { id:  37, en: 'Badlands',               ru: 'Бэдлендс' },
  { id: 174, en: 'Old Growth Birch Forest', ru: 'Старый берёзовый лес' },
  { id: 177, en: 'Windswept Hills',         ru: 'Ветреные холмы' },
  { id: 178, en: 'Grove',                   ru: 'Роща' },
  { id: 179, en: 'Snowy Slopes',            ru: 'Снежные склоны' },
  { id: 182, en: 'Jagged Peaks',            ru: 'Зазубренные пики' },
  { id: 183, en: 'Frozen Peaks',            ru: 'Ледяные пики' },
  { id: 184, en: 'Stony Peaks',             ru: 'Каменные пики' },
  { id: 185, en: 'Cherry Grove',            ru: 'Вишнёвая роща' },
  { id: 186, en: 'Meadow',                  ru: 'Луг' },
];

// ── Сетка проверки вокруг спавна ───────────────────────────────────────────────
// Спавн в Minecraft выбирается в радиусе ~200 блоков от (0,0).
// Проверяем 9 точек — центр + 8 по кругу радиусом 112 блоков.
// Если хотя бы одна точка совпадает — сид засчитывается.
const SPAWN_OFFSETS = [
  [   0,   0 ],
  [ 112,   0 ],
  [-112,   0 ],
  [   0, 112 ],
  [   0,-112 ],
  [  80,  80 ],
  [ -80,  80 ],
  [  80, -80 ],
  [ -80, -80 ],
];

function randomSeed() {
  return (Math.floor(Math.random() * 0x100000000) - 0x80000000).toString();
}

// Проверяем сид: биом совпадает хотя бы в одной из точек сетки
function checkSeedRadius(seed, biomeId, version) {
  const y = version >= 19 ? 64 : 63; // 1.18+ использует y=64
  for (const [dx, dz] of SPAWN_OFFSETS) {
    try {
      const biome = addon.getBiomeAt(seed, dx, y, dz, version);
      if (biome === biomeId) return true;
    } catch (_) {
      return false;
    }
  }
  return false;
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/biomes',        (_req, res) => res.json(BIOMES));
app.get('/versions/java', (_req, res) => res.json(JAVA_VERSIONS));

/*
 * GET /scan?biomeId=27&count=10000&mcVersion=25
 *
 * Server-Sent Events — шлём результаты по мере нахождения.
 * Клиент получает строки:
 *   data: {"type":"found","seed":"-1234567"}
 *   data: {"type":"progress","checked":1000,"total":10000}
 *   data: {"type":"done","checked":10000,"found":3,"timeMs":420}
 */
app.get('/scan', (req, res) => {
  const biomeId   = parseInt(req.query.biomeId);
  const mcVersion = parseInt(req.query.mcVersion) || 25;
  const limit     = Math.min(Math.max(parseInt(req.query.count) || 1000, 1), 100000);

  if (isNaN(biomeId)) {
    return res.status(400).json({ error: 'biomeId required' });
  }

  // SSE заголовки
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.flushHeaders();

  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  const started   = Date.now();
  let found       = 0;
  const PROGRESS_EVERY = 500; // шлём прогресс каждые 500 проверок

  for (let i = 0; i < limit; i++) {
    // Проверяем не отвалился ли клиент
    if (res.writableEnded) break;

    const seed = randomSeed();
    if (checkSeedRadius(seed, biomeId, mcVersion)) {
      found++;
      send({ type: 'found', seed });
    }

    if ((i + 1) % PROGRESS_EVERY === 0) {
      send({ type: 'progress', checked: i + 1, total: limit });
    }
  }

  send({ type: 'done', checked: limit, found, timeMs: Date.now() - started });
  res.end();
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`\n🌿  Overchunk → http://localhost:${PORT}\n`);
});