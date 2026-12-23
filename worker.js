// ============================================================
// VALVE HUB API v1.5 — Cloudflare Worker (ванильный JS, без зависимостей)
// Развёрнут: valvehub-api.pepeeror.workers.dev
// База KV: VALVEHUB_DB
// ============================================================

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Content-Type": "application/json; charset=utf-8"
};

const DEFAULT_ARCANAS = [
  { id: 1, hero: "Phantom Assassin", name: "Manifold Paradox", market_usd: 21.5, steam_usd: 29.8, tag: "ТОП ВЫГОДА" },
  { id: 2, hero: "Juggernaut", name: "Bladeform Legacy", market_usd: 22.1, steam_usd: 30.2, tag: "ЛИКВИД" },
  { id: 3, hero: "Pudge", name: "Feast of Abscession", market_usd: 22.8, steam_usd: 31.0, tag: "ХИТ" },
  { id: 4, hero: "Shadow Fiend", name: "Demon Eater", market_usd: 20.9, steam_usd: 28.5, tag: "ТОП ВЫГОДА" },
  { id: 5, hero: "Legion Commander", name: "Blades of Voth Domosh", market_usd: 21.4, steam_usd: 29.1, tag: "ЛИКВИД" },
  { id: 6, hero: "Rubick", name: "The Magus Cypher", market_usd: 23.5, steam_usd: 31.5, tag: "ПОПУЛЯРНОЕ" },
  { id: 7, hero: "Ogre Magi", name: "Flockheart's Gamble", market_usd: 22.0, steam_usd: 29.6, tag: "ЛИКВИД" },
  { id: 8, hero: "Zeus", name: "Tempest Helm of the Thundergod", market_usd: 21.8, steam_usd: 29.4, tag: "СТАБИЛЬНО" },
  { id: 9, hero: "Terrorblade", name: "Fractal Horns of Inner Abysm", market_usd: 20.5, steam_usd: 27.9, tag: "ВЫГОДНО" },
  { id: 10, hero: "Monkey King", name: "Great Sage's Reckoning", market_usd: 21.2, steam_usd: 28.7, tag: "ВЫГОДНО" },
  { id: 11, hero: "Crystal Maiden", name: "Frost Avalanche", market_usd: 20.8, steam_usd: 28.2, tag: "СТАБИЛЬНО" },
  { id: 12, hero: "Lina", name: "Fiery Soul of the Slayer", market_usd: 19.6, steam_usd: 26.4, tag: "БЮДЖЕТ" },
  { id: 13, hero: "Techies", name: "Swine of the Sunken Galley", market_usd: 18.9, steam_usd: 25.1, tag: "БЮДЖЕТ" },
  { id: 14, hero: "Io", name: "Benevolent Companion", market_usd: 34.0, steam_usd: 44.5, tag: "РЕДКОСТЬ" },
  { id: 15, hero: "Earthshaker", name: "Planetfall", market_usd: 36.5, steam_usd: 47.0, tag: "РЕДКОСТЬ" },
  { id: 16, hero: "Wraith King", name: "The One True King", market_usd: 38.0, steam_usd: 49.2, tag: "ПРЕМИУМ" },
  { id: 17, hero: "Queen of Pain", name: "Eminence of Ristul", market_usd: 37.2, steam_usd: 48.0, tag: "ПРЕМИУМ" },
  { id: 18, hero: "Windranger", name: "Compass of the Rising Gale", market_usd: 39.0, steam_usd: 50.5, tag: "ПРЕМИУМ" },
  { id: 19, hero: "Drow Ranger", name: "Dread Retribution", market_usd: 41.0, steam_usd: 53.0, tag: "ТОП СПРОС" },
  { id: 20, hero: "Faceless Void", name: "Claszian Apostasy", market_usd: 42.5, steam_usd: 55.0, tag: "ТОП СПРОС" }
];

// Считает чистый баланс Steam (-13%) и % плюса к депозиту для любого предмета.
function enrichItem(item) {
  const netSteam = +(item.steam_usd * 0.87).toFixed(2);
  const bonusPct = +(((netSteam - item.market_usd) / item.market_usd) * 100).toFixed(1);
  return { ...item, net_steam_usd: netSteam, bonus_pct: bonusPct };
}

// Расширенный каталог ходовых предметов.
// ВАЖНО: цены ориентировочные и обновляются вручную (в PRO — живые). game: "dota" | "cs2" | "tf2".
const CATALOG = [
  // ---- Dota 2: арканы (база) ----
  ...DEFAULT_ARCANAS.map(a => ({ game: "dota", hero: a.hero, name: a.name, market_usd: a.market_usd, steam_usd: a.steam_usd, tag: a.tag })),
  // ---- Dota 2: ходовые имморталы / экзальтеды ----
  { game: "dota", hero: "Pudge", name: "Dragonclaw Hook", market_usd: 340, steam_usd: 470, tag: "ИММОРТАЛ" },
  { game: "dota", hero: "Faceless Void", name: "Timebreaker", market_usd: 42, steam_usd: 57, tag: "ИММОРТАЛ" },
  { game: "dota", hero: "Faceless Void", name: "Mace of Aeons", market_usd: 24, steam_usd: 33, tag: "ИММОРТАЛ" },
  { game: "dota", hero: "Phantom Assassin", name: "Exalted Manifold Paradox", market_usd: 30, steam_usd: 40, tag: "EXALTED" },
  { game: "dota", hero: "Pudge", name: "Exalted Feast of Abscession", market_usd: 28, steam_usd: 38, tag: "EXALTED" },
  { game: "dota", hero: "Juggernaut", name: "Exalted Bladeform Legacy", market_usd: 27, steam_usd: 37, tag: "EXALTED" },
  { game: "dota", hero: "Necrophos", name: "Apostle of Decay", market_usd: 6.5, steam_usd: 9.0, tag: "ИММОРТАЛ" },
  { game: "dota", hero: "Necrophos", name: "Sullen Harvest", market_usd: 11, steam_usd: 15, tag: "ИММОРТАЛ" },
  { game: "dota", hero: "Any", name: "Genuine Scythe of Vyse", market_usd: 30, steam_usd: 40, tag: "РЕДКОСТЬ" },
  { game: "dota", hero: "Any", name: "Ice Baby Roshan", market_usd: 8, steam_usd: 11, tag: "КУРЬЕР" },

  // ---- CS2: ходовые скины (популярные, ликвидные) ----
  { game: "cs2", name: "AK-47 | Redline (Field-Tested)", market_usd: 13, steam_usd: 18, tag: "ЛИКВИД" },
  { game: "cs2", name: "AK-47 | Redline (Minimal Wear)", market_usd: 25, steam_usd: 34, tag: "ЛИКВИД" },
  { game: "cs2", name: "AK-47 | Asiimov (Field-Tested)", market_usd: 60, steam_usd: 80, tag: "ЛИКВИД" },
  { game: "cs2", name: "AK-47 | Asiimov (Battle-Scarred)", market_usd: 35, steam_usd: 47, tag: "ЛИКВИД" },
  { game: "cs2", name: "AK-47 | Vulcan (Field-Tested)", market_usd: 120, steam_usd: 160, tag: "ПРЕМИУМ" },
  { game: "cs2", name: "AK-47 | Bloodsport (Field-Tested)", market_usd: 45, steam_usd: 60, tag: "ПОПУЛЯРНОЕ" },
  { game: "cs2", name: "AK-47 | Fire Serpent (Field-Tested)", market_usd: 600, steam_usd: 800, tag: "РЕДКОСТЬ" },
  { game: "cs2", name: "AK-47 | Slate (Field-Tested)", market_usd: 8, steam_usd: 11, tag: "БЮДЖЕТ" },
  { game: "cs2", name: "AK-47 | Frontside Misty (Field-Tested)", market_usd: 15, steam_usd: 20, tag: "БЮДЖЕТ" },
  { game: "cs2", name: "M4A4 | Asiimov (Field-Tested)", market_usd: 55, steam_usd: 75, tag: "ЛИКВИД" },
  { game: "cs2", name: "M4A4 | Howl (Field-Tested)", market_usd: 3200, steam_usd: 4200, tag: "ТОП РЕДКОСТЬ" },
  { game: "cs2", name: "M4A1-S | Cyrex (Field-Tested)", market_usd: 12, steam_usd: 16, tag: "БЮДЖЕТ" },
  { game: "cs2", name: "M4A1-S | Cyrex (Factory New)", market_usd: 25, steam_usd: 34, tag: "ЛИКВИД" },
  { game: "cs2", name: "M4A1-S | Printstream (Field-Tested)", market_usd: 60, steam_usd: 80, tag: "ЛИКВИД" },
  { game: "cs2", name: "M4A1-S | Hyper Beast (Field-Tested)", market_usd: 20, steam_usd: 27, tag: "ПОПУЛЯРНОЕ" },
  { game: "cs2", name: "M4A1-S | Night Terror (Factory New)", market_usd: 15, steam_usd: 20, tag: "БЮДЖЕТ" },
  { game: "cs2", name: "AWP | Asiimov (Field-Tested)", market_usd: 73, steam_usd: 98, tag: "ЛИКВИД" },
  { game: "cs2", name: "AWP | Asiimov (Battle-Scarred)", market_usd: 45, steam_usd: 60, tag: "ЛИКВИД" },
  { game: "cs2", name: "AWP | Redline (Field-Tested)", market_usd: 12, steam_usd: 16, tag: "БЮДЖЕТ" },
  { game: "cs2", name: "AWP | Redline (Minimal Wear)", market_usd: 25, steam_usd: 34, tag: "ЛИКВИД" },
  { game: "cs2", name: "AWP | Neo-Noir (Field-Tested)", market_usd: 30, steam_usd: 40, tag: "ПОПУЛЯРНОЕ" },
  { game: "cs2", name: "AWP | Dragon Lore (Field-Tested)", market_usd: 4200, steam_usd: 5600, tag: "ТОП РЕДКОСТЬ" },
  { game: "cs2", name: "AWP | Atheris (Minimal Wear)", market_usd: 7, steam_usd: 10, tag: "БЮДЖЕТ" },
  { game: "cs2", name: "USP-S | Kill Confirmed (Field-Tested)", market_usd: 22, steam_usd: 30, tag: "ЛИКВИД" },
  { game: "cs2", name: "USP-S | Kill Confirmed (Factory New)", market_usd: 70, steam_usd: 95, tag: "ЛИКВИД" },
  { game: "cs2", name: "USP-S | Printstream (Field-Tested)", market_usd: 35, steam_usd: 48, tag: "ЛИКВИД" },
  { game: "cs2", name: "Glock-18 | Fade (Factory New)", market_usd: 600, steam_usd: 800, tag: "ПРЕМИУМ" },
  { game: "cs2", name: "Glock-18 | Water Elemental (Field-Tested)", market_usd: 2.5, steam_usd: 3.6, tag: "БЮДЖЕТ" },
  { game: "cs2", name: "Desert Eagle | Blaze (Factory New)", market_usd: 500, steam_usd: 660, tag: "ПРЕМИУМ" },
  { game: "cs2", name: "Desert Eagle | Printstream (Field-Tested)", market_usd: 50, steam_usd: 65, tag: "ЛИКВИД" },
  { game: "cs2", name: "Desert Eagle | Code Red (Field-Tested)", market_usd: 4, steam_usd: 6, tag: "БЮДЖЕТ" },
  { game: "cs2", name: "MP9 | Hydra (Minimal Wear)", market_usd: 3, steam_usd: 4.5, tag: "БЮДЖЕТ" },
  { game: "cs2", name: "SSG 08 | Blood in the Water (Field-Tested)", market_usd: 15, steam_usd: 20, tag: "БЮДЖЕТ" },
  // ---- CS2: ножи (популярные) ----
  { game: "cs2", name: "★ Karambit | Doppler (Factory New)", market_usd: 800, steam_usd: 1050, tag: "НОЖ" },
  { game: "cs2", name: "★ Karambit | Fade (Factory New)", market_usd: 900, steam_usd: 1200, tag: "НОЖ" },
  { game: "cs2", name: "★ M9 Bayonet | Doppler (Factory New)", market_usd: 700, steam_usd: 900, tag: "НОЖ" },
  { game: "cs2", name: "★ Butterfly Knife | Doppler (Factory New)", market_usd: 1200, steam_usd: 1600, tag: "НОЖ" },
  { game: "cs2", name: "★ Bayonet | Doppler (Factory New)", market_usd: 350, steam_usd: 470, tag: "НОЖ" },
  { game: "cs2", name: "★ Flip Knife | Doppler (Factory New)", market_usd: 300, steam_usd: 400, tag: "НОЖ" },

  // ---- TF2: ключи, билеты, инструменты, ходовые предметы ----
  { game: "tf2", name: "Mann Co. Supply Crate Key", market_usd: 1.85, steam_usd: 2.45, tag: "КЛЮЧ" },
  { game: "tf2", name: "Tour of Duty Ticket", market_usd: 0.82, steam_usd: 1.05, tag: "БИЛЕТ" },
  { game: "tf2", name: "Name Tag", market_usd: 0.5, steam_usd: 0.8, tag: "ИНСТРУМЕНТ" },
  { game: "tf2", name: "Description Tag", market_usd: 0.4, steam_usd: 0.7, tag: "ИНСТРУМЕНТ" },
  { game: "tf2", name: "Backpack Expander", market_usd: 0.6, steam_usd: 0.95, tag: "ИНСТРУМЕНТ" },
  { game: "tf2", name: "Gift Wrap", market_usd: 1.2, steam_usd: 1.8, tag: "ИНСТРУМЕНТ" },
  { game: "tf2", name: "Earbuds", market_usd: 18, steam_usd: 24, tag: "РЕДКОСТЬ" },
  { game: "tf2", name: "Bill's Hat", market_usd: 9, steam_usd: 13, tag: "РЕДКОСТЬ" },
  { game: "tf2", name: "Max's Severed Head", market_usd: 35, steam_usd: 45, tag: "РЕДКОСТЬ" },
  { game: "tf2", name: "Strange Australium Ambassador", market_usd: 20.08, steam_usd: 27.89, tag: "AUSTRALIUM" },
  { game: "tf2", name: "Strange Australium Scattergun", market_usd: 66.42, steam_usd: 92.25, tag: "AUSTRALIUM" },
  { game: "tf2", name: "Strange Australium Minigun", market_usd: 34.67, steam_usd: 48.15, tag: "AUSTRALIUM" },
  { game: "tf2", name: "Taunt: The Schadenfreude", market_usd: 2.5, steam_usd: 3.8, tag: "ТАУНТ" },
  { game: "tf2", name: "Taunt: Kazotsky Kick", market_usd: 5, steam_usd: 8, tag: "ТАУНТ" },
  { game: "tf2", name: "Taunt: Conga", market_usd: 4, steam_usd: 6, tag: "ТАУНТ" },
  { game: "tf2", name: "Professional Killstreak Scattergun Kit", market_usd: 15, steam_usd: 22, tag: "KIT" }
];

// Читает очередь задач (pull-модель: ноутбук сам опрашивает воркер).
async function readQueue(env) {
  try {
    const q = await env.VALVEHUB_DB.get("inventory_queue", { type: "json" });
    return Array.isArray(q) ? q : [];
  } catch (e) { return []; }
}

// Читает свежие цены, которые присылает ноутбук (если есть, то живые).
async function loadPrices(env) {
  try {
    const saved = await env.VALVEHUB_DB.get("catalog_prices", { type: "json" });
    if (saved && saved.prices) return saved.prices;
  } catch (e) {}
  return null;
}

// То же, но вместе с временем обновления (для надписи «цены обновлены …»).
async function loadPricesMeta(env) {
  try {
    const saved = await env.VALVEHUB_DB.get("catalog_prices", { type: "json" });
    if (saved && saved.prices) return { prices: saved.prices, ts: saved.ts || null, freshTs: saved.freshTs || null };
  } catch (e) {}
  return { prices: null, ts: null };
}

// Количество лотов (volume) по предметам — присылает ноутбук вместе с ценами.
async function loadVolumes(env) {
  try {
    const saved = await env.VALVEHUB_DB.get("catalog_volumes", { type: "json" });
    if (saved && saved.volumes) return saved.volumes;
  } catch (e) {}
  return null;
}

// Реальные цены сторонних площадок (Skinport) — присылает ноутбук.
async function loadMarket(env) {
  try {
    const saved = await env.VALVEHUB_DB.get("catalog_market", { type: "json" });
    if (saved && saved.prices) return saved;
  } catch (e) {}
  return null;
}

// Достаёт реальную цену маркета по точному имени. Понимает и {usd, qty}, и число.
function marketFor(market, name) {
  if (!market || !market.prices) return null;
  const m = market.prices[name];
  if (m == null) return null;
  const usd = Number(m.usd != null ? m.usd : m);
  if (!(usd > 0)) return null;
  return { usd: +usd.toFixed(2), qty: Number(m.qty) || 0, src: (m && m.src) || null };
}

// Проверяет секрет агента. Если задан LAPTOP_SECRET — принимается ТОЛЬКО он.
// ADMIN_SECRET для агентских эндпоинтов годится лишь как запасной вариант,
// пока LAPTOP_SECRET ещё не настроен (совместимость при раскатке).
function validSecret(env, s) {
  if (!s) return false;
  if (env.LAPTOP_SECRET) return s === env.LAPTOP_SECRET;
  return !!(env.ADMIN_SECRET && s === env.ADMIN_SECRET);
}

// Дополняет найденную цену расчётными полями (как у каталога).
// Если есть реальная цена маркета (Skinport) — берём её, иначе оценка 72% от Steam.
function finalizePriceItem(item, market) {
  if (!item || !(Number(item.steam_usd) > 0)) return item || null;
  const s = Number(item.steam_usd);
  let marketUsd = +(s * 0.72).toFixed(2);
  let source = null;
  const mm = marketFor(market, item.name);
  if (mm) { marketUsd = mm.usd; source = mm.src || market.source || "skinport"; }
  const net = +(s * 0.87).toFixed(2);
  const bonus = marketUsd > 0 ? +(((net - marketUsd) / marketUsd) * 100).toFixed(1) : 0;
  return {
    ...item,
    steam_usd: s,
    market_usd: marketUsd,
    net_steam_usd: net,
    bonus_pct: bonus,
    live: true,
    ...(source ? { market_source: source } : {})
  };
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: CORS_HEADERS });
}

function extractXmlTag(xml, tag) {
  const re = new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${tag}>`, "i");
  const m = xml.match(re);
  return m ? m[1].trim() : "";
}

// Приводит "dragonclaw hook" / "DRAGONCLAW HOOK" к "Dragonclaw Hook" — так как
// Steam priceoverview чувствителен к регистру и ищет только точное имя предмета.
function titleCase(s) {
  return s.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());
}

// Дата дня в часовом поясе Беларуси (YYYY-MM-DD) для статистики посещений.
function dayKey(d) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Minsk" }).format(d);
  } catch (e) {
    return new Date(d).toISOString().slice(0, 10);
  }
}

function buildSteamXmlUrl(rawInput) {
  const HOST = "steamcommunity.com";
  let clean = rawInput.trim().replace(/\/+$/, "");
  const profMatch = clean.match(/steamcommunity\.com\/profiles\/(\d{17})/i);
  if (profMatch) return `https://${HOST}/profiles/${profMatch[1]}/?xml=1`;
  const idMatch = clean.match(/steamcommunity\.com\/id\/([^/?#]+)/i);
  if (idMatch) return `https://${HOST}/id/${encodeURIComponent(idMatch[1])}/?xml=1`;
  if (/^\d{17}$/.test(clean) && clean.startsWith("7656119")) {
    return `https://${HOST}/profiles/${clean}/?xml=1`;
  }
  if (/^\d{1,11}$/.test(clean)) {
    const steam64 = (BigInt(clean) + BigInt("76561197960265728")).toString();
    return `https://${HOST}/profiles/${steam64}/?xml=1`;
  }
  return `https://${HOST}/id/${encodeURIComponent(clean)}/?xml=1`;
}

// ============================================================
// TELEGRAM-БОТ + watchlist-алерты
// env: TG_BOT_TOKEN, TG_ADMIN_CHAT_ID, TG_WEBHOOK_SECRET
// ============================================================
function tgEsc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const TG_MAIN_KB = {
  inline_keyboard: [
    [{ text: "🔑 Купить PRO", callback_data: "buy" }, { text: "💎 Купить PRO+", callback_data: "buypro" }],
    [{ text: "📋 Мои ключи", callback_data: "mykeys" }, { text: "🔔 Алерты", callback_data: "alerts" }],
    [{ text: "💎 PRO+", callback_data: "proinfo" }, { text: "❓ Помощь", callback_data: "help" }]
  ]
};

const TG_HELP =
  "👋 <b>VALVE HUB</b> — бот-помощник.\n\n" +
  "🔑 /buy — заявка на ключ (PRO — 10 BYN/мес, PRO+ — 15 BYN/мес)\n" +
  "📋 /mykeys — мои ключи\n" +
  "🔔 /watch &lt;название&gt; &lt;цена&gt; — следить за ценой Steam\n" +
  "   напр.: <code>/watch AWP | Atheris (Field-Tested) 5</code>\n" +
  "📋 /watchlist — мои алерты\n" +
  "❌ /unwatch &lt;название&gt; — убрать алерт\n\n" +
  "🔗 /link &lt;ключ&gt; — привязать PRO/PRO+ ключ\n" +
  "📊 /plan — мой план и лимит алертов\n\n" +
  "Лимиты алертов: без ключа — 1, PRO — 10, PRO+ — безлимит.\n" +
  "Алерт сработает, когда цена Steam станет ≤ указанной.";

const TG_PRO_TEXT =
  "💎 <b>PRO+</b> — для серьёзных трейдеров:\n\n" +
  "• 📊 Портфель и P&amp;L (CS2 + Dota 2 + TF2)\n" +
  "• 🔎 Автосканер выгодных trade-up контрактов\n" +
  "• 📈 История цен\n" +
  "• 🔔 Безлимитные Telegram-алерты (PRO — 10, бесплатно — 1)\n\n" +
  "Цены: PRO — 10 BYN/мес, PRO+ — 15 BYN/мес.\n\n" +
  "Оформить: кнопка «Купить PRO+» или <code>/buy PRO+</code> (оплата через администратора).\n" +
  "Привязать уже есть ключ: <code>/link VH-XXXXXXXX</code>";

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

async function tgApi(env, method, params) {
  if (!env.TG_BOT_TOKEN) return null;
  try {
    const r = await fetch("https://api.telegram.org/bot" + env.TG_BOT_TOKEN + "/" + method, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(params || {})
    });
    return await r.json();
  } catch (e) { return null; }
}

async function tgSend(env, chatId, text, reply_markup) {
  const p = { chat_id: chatId, text: text, parse_mode: "HTML", disable_web_page_preview: true };
  if (reply_markup) p.reply_markup = reply_markup;
  return tgApi(env, "sendMessage", p);
}

function tgIsAdmin(env, chatId) {
  return !!(env.TG_ADMIN_CHAT_ID && String(chatId) === String(env.TG_ADMIN_CHAT_ID));
}

async function tgNewOrder(env, chatId, from, plan) {
  const planName = /pro\s*\+/i.test(String(plan || "")) ? "PRO+" : "PRO";
  const price = planName === "PRO+" ? 15 : 10;
  const id = "O" + Math.random().toString(36).slice(2, 8).toUpperCase();
  const rec = { id, chatId, username: (from && from.username) || "", first: (from && from.first_name) || "", plan: planName, status: "new", ts: Date.now() };
  await env.VALVEHUB_DB.put("tg_order:" + id, JSON.stringify(rec));
  await tgSend(env, chatId,
    "🧾 Заявка <b>" + id + "</b> создана.\nТариф: " + planName + " — " + price + " BYN/мес.\n\n" +
    "Оплата подтверждается администратором. После подтверждения ключ придёт сюда.", TG_MAIN_KB);
  if (env.TG_ADMIN_CHAT_ID) {
    await tgSend(env, env.TG_ADMIN_CHAT_ID,
      "🆕 Заявка <b>" + id + "</b> на " + planName + " — " + price + " BYN/мес\nот @" + tgEsc(rec.username || "—") + " (chat " + chatId + ")\n\n" +
      "Выдать ключ: /approve " + id + "\nОтклонить: /reject " + id,
      { inline_keyboard: [[
        { text: "✅ Выдать ключ", callback_data: "adm_approve:" + id },
        { text: "❌ Отклонить", callback_data: "adm_reject:" + id }
      ]] });
  }
}

async function tgApprove(env, orderId, adminChat) {
  const rec = await env.VALVEHUB_DB.get("tg_order:" + orderId, { type: "json" });
  if (!rec) return tgSend(env, adminChat, "Заявка " + orderId + " не найдена.");
  if (rec.status === "approved") return tgSend(env, adminChat, "Уже выдан: " + (rec.key || ""));
  const key = "VH-" + Math.random().toString(36).substring(2, 10).toUpperCase();
  await env.VALVEHUB_DB.put("pro_key:" + key, JSON.stringify({ active: true, plan: rec.plan || "PRO", created: Date.now(), issuedBy: "telegram", tgUser: rec.chatId }));
  rec.status = "approved"; rec.key = key; rec.approvedAt = Date.now();
  await env.VALVEHUB_DB.put("tg_order:" + orderId, JSON.stringify(rec));
  await env.VALVEHUB_DB.put("tg_key:" + rec.chatId + ":" + key, JSON.stringify({ key: key, created: Date.now() }));
  await tgSend(env, rec.chatId, "✅ Оплата подтверждена!\n\nВаш PRO-ключ: <code>" + key + "</code>\n\nАктивируй его на сайте в PRO-разделе.");
  return tgSend(env, adminChat, "✅ Ключ выдан: <code>" + key + "</code>");
}

async function tgShowMyKeys(env, chatId) {
  const list = await env.VALVEHUB_DB.list({ prefix: "tg_key:" + chatId + ":", limit: 50 });
  if (!list.keys.length) return tgSend(env, chatId, "Ключей пока нет. /buy — оформить заявку.", TG_MAIN_KB);
  let out = "📋 <b>Мои PRO-ключи</b>\n\n";
  for (const k of list.keys) {
    const rec = await env.VALVEHUB_DB.get(k.name, { type: "json" });
    if (rec && rec.key) out += "• <code>" + tgEsc(rec.key) + "</code>\n";
  }
  return tgSend(env, chatId, out);
}

async function tgShowAlerts(env, chatId) {
  const lp = await tgLinkedPlan(env, chatId);
  const chat = await tgChat(env, chatId);
  const planLine = "\nПлан: <b>" + lp.plan + "</b> · лимит алертов: " + planLimitText(lp.plan) + (lp.key && !lp.valid ? " (ключ недействителен)" : "") + "\n";
  if (!chat.watches.length) return tgSend(env, chatId, "Алертов нет.\nДобавь: /watch AWP | Atheris (Field-Tested) 5" + planLine);
  const pm = await loadPricesMeta(env);
  const prices = (pm && pm.prices) || {};
  let out = "🔔 <b>Мои алерты (цена Steam ≤ цели)</b>\n" + planLine + "Занято: " + chat.watches.length + "\n\n";
  for (const w of chat.watches) {
    const cur = Number(prices[w.name]);
    out += "• " + tgEsc(w.name) + " — цель ≤ $" + w.target + (cur > 0 ? " (сейчас $" + cur.toFixed(2) + ")" : "") + "\n";
  }
  out += "\nУбрать: /unwatch &lt;название&gt;";
  return tgSend(env, chatId, out);
}

async function tgWatch(env, chatId, rest) {
  const i = rest.lastIndexOf(" ");
  if (i < 2) return tgSend(env, chatId, "Формат: <code>/watch Название предмета 5.50</code>\nНапример: <code>/watch AWP | Atheris (Field-Tested) 5</code>");
  const name = rest.slice(0, i).trim();
  const target = parseFloat(rest.slice(i + 1).replace(",", "."));
  if (!name || !(target > 0)) return tgSend(env, chatId, "Не понял цену. Пример: <code>/watch AWP | Atheris (Field-Tested) 5</code>");
  const nmKey = name.toLowerCase();
  const chat = await tgChat(env, chatId);
  const idx = chat.watches.findIndex(function (w) { return String(w.name).toLowerCase() === nmKey; });
  if (idx === -1) {
    const lp = await tgLinkedPlan(env, chatId);
    if (chat.watches.length >= lp.limit) {
      return tgSend(env, chatId, "⚠️ Достигнут лимит алертов для плана <b>" + lp.plan + "</b>: " + planLimitText(lp.plan) + ".\nПривяжи ключ PRO/PRO+: <code>/link ВАШ-КЛЮЧ</code> или удали лишний алерт /unwatch.");
    }
    chat.watches.push({ name: name, target: target, created: Date.now(), lastAlert: 0, lastPrice: 0 });
  } else {
    chat.watches[idx].target = target;
  }
  await tgSaveChat(env, chatId, chat);
  const pm = await loadPricesMeta(env);
  const cur = pm && pm.prices ? Number(pm.prices[name]) : NaN;
  let msg = "✅ Алерт добавлен:\n<b>" + tgEsc(name) + "</b> — цель ≤ $" + target;
  if (cur > 0) msg += "\nСейчас Steam: $" + cur.toFixed(2);
  else msg += "\n(точное имя не найдено в каталоге — проверь написание)";
  return tgSend(env, chatId, msg);
}

async function tgUnwatch(env, chatId, rest) {
  const name = rest.trim();
  if (!name) return tgSend(env, chatId, "Формат: <code>/unwatch AWP | Atheris (Field-Tested)</code>");
  const chat = await tgChat(env, chatId);
  const nmKey = name.toLowerCase();
  const before = chat.watches.length;
  chat.watches = chat.watches.filter(function (w) { return String(w.name).toLowerCase() !== nmKey; });
  if (chat.watches.length === before) return tgSend(env, chatId, "Такого алерта нет. Список: /watchlist");
  await tgSaveChat(env, chatId, chat);
  return tgSend(env, chatId, "❌ Алерт убран: " + tgEsc(name));
}

async function tgLink(env, chatId, rest) {
  const code = String(rest || "").trim().toUpperCase();
  if (!code) return tgSend(env, chatId, "Формат: <code>/link VH-XXXXXXXX</code>\nЭто тот же ключ, что для входа в PRO на сайте.");
  const info = await keyState(env, code);
  if (!info.valid) return tgSend(env, chatId, "❌ " + tgEsc(info.error || "Ключ не подошёл"));
  const chat = await tgChat(env, chatId);
  chat.link = { key: code, linkedAt: Date.now() };
  await tgSaveChat(env, chatId, chat);
  const exp = info.expires ? "до " + new Date(info.expires).toLocaleDateString("ru-RU") : "бессрочно";
  return tgSend(env, chatId, "✅ Ключ привязан.\nПлан: <b>" + info.plan + "</b>\nСрок: " + exp + "\nЛимит алертов: " + planLimitText(info.plan));
}

async function tgUnlink(env, chatId) {
  const chat = await tgChat(env, chatId);
  chat.link = null;
  await tgSaveChat(env, chatId, chat);
  return tgSend(env, chatId, "🔓 Ключ отвязан. План: FREE · лимит алертов: " + planLimitText("FREE"));
}

async function tgPlanInfo(env, chatId) {
  const lp = await tgLinkedPlan(env, chatId);
  const chat = await tgChat(env, chatId);
  let s = "📊 <b>Ваш план</b>\n\nПлан: <b>" + lp.plan + "</b>\nЛимит алертов: " + planLimitText(lp.plan) + "\nИспользовано алертов: " + chat.watches.length;
  if (lp.key && lp.valid) s += "\nКлюч: <code>" + tgEsc(lp.key.slice(0, 4) + "…" + lp.key.slice(-3)) + "</code>" + (lp.expires ? "\nДо: " + new Date(lp.expires).toLocaleDateString("ru-RU") : "");
  if (lp.key && !lp.valid) s += "\n⚠️ Привязанный ключ недействителен" + (lp.reason ? ": " + tgEsc(lp.reason) : "");
  s += "\n\nПривязать ключ: /link &lt;ключ&gt;\nОтвязать: /unlink";
  return tgSend(env, chatId, s);
}

// ================= АДМИН-ПАНЕЛЬ В БОТЕ =================
function tgAdminKb() {
  return {
    inline_keyboard: [
      [{ text: "🔑 Выдать PRO", callback_data: "adm_new:PRO" }, { text: "🔑 Выдать PRO+", callback_data: "adm_new:PRO+" }],
      [{ text: "📦 Заявки", callback_data: "adm_orders" }, { text: "📃 Ключи", callback_data: "adm_keys" }],
      [{ text: "📊 Статистика", callback_data: "adm_stats" }]
    ]
  };
}

async function tgAdminMenu(env, chatId) {
  return tgSend(env, chatId, "🛠 <b>Админ-панель VALVE HUB</b>\n\nВыбери действие:", tgAdminKb());
}

async function tgAdminCallback(env, chatId, data) {
  const back = { inline_keyboard: [[{ text: "⬅️ В меню", callback_data: "adm_menu" }]] };
  if (data === "adm_menu") return tgAdminMenu(env, chatId);
  if (data === "adm_new:PRO" || data === "adm_new:PRO+") {
    const plan = data.split(":")[1];
    return tgSend(env, chatId, "🔑 <b>" + plan + "</b> — выбери срок:", {
      inline_keyboard: [
        [{ text: "30 дней", callback_data: "adm_do:" + plan + ":30" }, { text: "90 дней", callback_data: "adm_do:" + plan + ":90" }],
        [{ text: "♾ Навсегда", callback_data: "adm_do:" + plan + ":0" }],
        [{ text: "⬅️ Назад", callback_data: "adm_menu" }]
      ]
    });
  }
  if (data.startsWith("adm_do:")) {
    const parts = data.split(":");
    const plan = parts[1] === "PRO+" ? "PRO+" : "PRO";
    const days = parseInt(parts[2], 10) || 0;
    const key = "VH-" + Math.random().toString(36).substring(2, 10).toUpperCase();
    const expires = days > 0 ? Date.now() + days * 86400000 : null;
    await env.VALVEHUB_DB.put("pro_key:" + key, JSON.stringify({
      active: true, plan, created: Date.now(), expires, maxUses: 0, uses: 0, issuedBy: "telegram_admin"
    }));
    return tgSend(env, chatId,
      "✅ <b>Ключ выдан</b>\nТариф: " + plan + "\nСрок: " + (days > 0 ? days + " дн." : "бессрочный") +
      "\n\n<code>" + key + "</code>\n\nНажми на ключ, чтобы скопировать.",
      { inline_keyboard: [[{ text: "🔑 Ещё ключ", callback_data: "adm_new:" + plan }], [{ text: "⬅️ В меню", callback_data: "adm_menu" }]] });
  }
  if (data === "adm_orders") {
    const list = await env.VALVEHUB_DB.list({ prefix: "tg_order:", limit: 100 });
    let text = "📦 <b>Новые заявки</b>\n\n"; const kb = [];
    for (const k of list.keys) {
      const rec = await env.VALVEHUB_DB.get(k.name, { type: "json" });
      if (!rec || rec.status !== "new") continue;
      text += rec.id + " — @" + tgEsc(rec.username || "—") + " (chat " + rec.chatId + ")\n";
      kb.push([{ text: "✅ " + rec.id + " — выдать", callback_data: "adm_approve:" + rec.id }, { text: "❌", callback_data: "adm_reject:" + rec.id }]);
    }
    if (!kb.length) return tgSend(env, chatId, "Новых заявок нет.", back);
    kb.push([{ text: "⬅️ В меню", callback_data: "adm_menu" }]);
    return tgSend(env, chatId, text, { inline_keyboard: kb });
  }
  if (data.startsWith("adm_approve:")) return tgApprove(env, data.slice("adm_approve:".length).toUpperCase(), chatId);
  if (data.startsWith("adm_reject:")) {
    const id = data.slice("adm_reject:".length).toUpperCase();
    const rec = await env.VALVEHUB_DB.get("tg_order:" + id, { type: "json" });
    if (rec && rec.status === "new") {
      rec.status = "rejected";
      await env.VALVEHUB_DB.put("tg_order:" + id, JSON.stringify(rec));
      await tgSend(env, rec.chatId, "❌ Заявка " + rec.id + " отклонена.");
      return tgSend(env, chatId, "❌ Заявка " + id + " отклонена.", back);
    }
    return tgSend(env, chatId, "Заявка не найдена или уже обработана.", back);
  }
  if (data === "adm_keys") {
    const list = await env.VALVEHUB_DB.list({ prefix: "pro_key:", limit: 1000 });
    const recs = [];
    for (const k of list.keys) {
      const r = await env.VALVEHUB_DB.get(k.name, { type: "json" });
      if (r) recs.push({ key: k.name.slice("pro_key:".length), ...r });
    }
    recs.sort((a, b) => (b.created || 0) - (a.created || 0));
    if (!recs.length) return tgSend(env, chatId, "Ключей пока нет.", back);
    let out = "📃 <b>Последние ключи</b>\n\n";
    for (const r of recs.slice(0, 15)) {
      const expired = r.expires && r.expires <= Date.now();
      const st = !r.active ? "off" : expired ? "истёк" : "активен";
      out += "<code>" + tgEsc(r.key) + "</code> — " + tgEsc(r.plan || "PRO") + " — " + st +
        (r.expires ? " — до " + new Date(r.expires).toLocaleDateString("ru-RU") : "") + "\n";
    }
    return tgSend(env, chatId, out, back);
  }
  if (data === "adm_stats") {
    const now = Date.now();
    const kl = await env.VALVEHUB_DB.list({ prefix: "pro_key:", limit: 1000 });
    let active = 0, expired = 0;
    for (const k of kl.keys) {
      const r = await env.VALVEHUB_DB.get(k.name, { type: "json" });
      if (!r) continue;
      if (r.active && (!r.expires || r.expires > now)) active++;
      else if (r.expires && r.expires <= now) expired++;
    }
    const ol = await env.VALVEHUB_DB.list({ prefix: "tg_order:", limit: 100 });
    let pending = 0;
    for (const k of ol.keys) {
      const r = await env.VALVEHUB_DB.get(k.name, { type: "json" });
      if (r && r.status === "new") pending++;
    }
    const wl = await env.VALVEHUB_DB.list({ prefix: "tg_chat:", limit: 1000 });
    let alertCount = 0;
    for (const k of wl.keys) {
      const cr = await env.VALVEHUB_DB.get(k.name, { type: "json" });
      if (cr && Array.isArray(cr.watches)) alertCount += cr.watches.length;
    }
    let views = "0";
    try { views = (await env.VALVEHUB_DB.get("stats:day:" + dayKey(new Date()))) || "0"; } catch (e) {}
    return tgSend(env, chatId,
      "📊 <b>Статистика</b>\n\n" +
      "🔑 Ключей всего: " + kl.keys.length + "\n✅ Активных: " + active + (expired ? " · истекло: " + expired : "") + "\n" +
      "📦 Новых заявок: " + pending + "\n🔔 Алертов: " + alertCount + "\n👁 Визитов сегодня: " + views, back);
  }
  return tgAdminMenu(env, chatId);
}

async function tgHandleUpdate(env, update) {
  if (!env.TG_BOT_TOKEN || !env.VALVEHUB_DB) return;
  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = cq.message && cq.message.chat && cq.message.chat.id;
    if (!chatId) return;
    await tgApi(env, "answerCallbackQuery", { callback_query_id: cq.id });
    if (String(cq.data || "").startsWith("adm_")) {
      if (!tgIsAdmin(env, chatId)) return tgSend(env, chatId, "⛔ Только для администратора.");
      return tgAdminCallback(env, chatId, cq.data);
    }
    if (cq.data === "buy") return tgNewOrder(env, chatId, cq.from || {});
    if (cq.data === "buypro") return tgNewOrder(env, chatId, cq.from || {}, "PRO+");
    if (cq.data === "proinfo") return tgSend(env, chatId, TG_PRO_TEXT, TG_MAIN_KB);
    if (cq.data === "mykeys") return tgShowMyKeys(env, chatId);
    if (cq.data === "alerts") return tgShowAlerts(env, chatId);
    return tgSend(env, chatId, TG_HELP, TG_MAIN_KB);
  }
  const m = update.message;
  if (!m || !m.chat || !m.text) return;
  const chatId = m.chat.id;
  const text = String(m.text).trim();
  if (!text.startsWith("/")) return tgSend(env, chatId, "Я понимаю только команды. /help — список.", TG_MAIN_KB);
  const sp = text.indexOf(" ");
  const cmd = (sp === -1 ? text : text.slice(0, sp)).split("@")[0].toLowerCase();
  const rest = sp === -1 ? "" : text.slice(sp + 1).trim();
  if (cmd === "/start") {
    if (tgIsAdmin(env, chatId)) return tgAdminMenu(env, chatId);
    return tgSend(env, chatId, TG_HELP, TG_MAIN_KB);
  }
  if (cmd === "/help") return tgSend(env, chatId, TG_HELP, TG_MAIN_KB);
  if (cmd === "/admin") {
    if (!tgIsAdmin(env, chatId)) return tgSend(env, chatId, "⛔ Только для администратора.");
    return tgAdminMenu(env, chatId);
  }
  if (cmd === "/id" || cmd === "/chatid") return tgSend(env, chatId, "Ваш Telegram ID: <code>" + chatId + "</code>");
  if (cmd === "/link" || cmd === "/key") return tgLink(env, chatId, rest);
  if (cmd === "/unlink") return tgUnlink(env, chatId);
  if (cmd === "/plan") return tgPlanInfo(env, chatId);
  if (cmd === "/buy" || cmd === "/order") return tgNewOrder(env, chatId, m.from || {}, /pro\s*\+/i.test(rest) ? "PRO+" : "PRO");
  if (cmd === "/pro") return tgSend(env, chatId, TG_PRO_TEXT, TG_MAIN_KB);
  if (cmd === "/mykeys") return tgShowMyKeys(env, chatId);
  if (cmd === "/watchlist") return tgShowAlerts(env, chatId);
  if (cmd === "/watch") return tgWatch(env, chatId, rest);
  if (cmd === "/unwatch") return tgUnwatch(env, chatId, rest);
  if (cmd === "/approve" || cmd === "/reject" || cmd === "/pending") {
    if (!tgIsAdmin(env, chatId)) return tgSend(env, chatId, "⛔ Команда только для администратора.");
    if (cmd === "/approve") return tgApprove(env, rest.trim().toUpperCase(), chatId);
    if (cmd === "/reject") {
      const rec = await env.VALVEHUB_DB.get("tg_order:" + rest.trim().toUpperCase(), { type: "json" });
      if (rec) { rec.status = "rejected"; await env.VALVEHUB_DB.put("tg_order:" + rec.id, JSON.stringify(rec)); await tgSend(env, rec.chatId, "❌ Заявка " + rec.id + " отклонена."); }
      return tgSend(env, chatId, rec ? "Отклонено." : "Не найдено.");
    }
    const list = await env.VALVEHUB_DB.list({ prefix: "tg_order:", limit: 100 });
    let out = "📦 <b>Заявки</b>\n\n"; let n = 0;
    for (const k of list.keys) {
      const rec = await env.VALVEHUB_DB.get(k.name, { type: "json" });
      if (!rec || rec.status !== "new") continue;
      out += rec.id + " — @" + tgEsc(rec.username || "—") + " (chat " + rec.chatId + ")\n";
      n++;
    }
    return tgSend(env, chatId, n ? out : "Новых заявок нет.");
  }
  return tgSend(env, chatId, "Неизвестная команда. /help — список.", TG_MAIN_KB);
}

// Cron (каждые 15 минут): проверяет watchlist и шлёт алерты в Telegram.
async function runWatchAlerts(env) {
  if (!env.TG_BOT_TOKEN || !env.VALVEHUB_DB) return;
  const list = await env.VALVEHUB_DB.list({ prefix: "tg_chat:", limit: 1000 });
  if (!list.keys.length) return;
  const pm = await loadPricesMeta(env);
  const prices = (pm && pm.prices) || {};
  for (const k of list.keys) {
    const chatId = k.name.slice("tg_chat:".length);
    const rec = await env.VALVEHUB_DB.get(k.name, { type: "json" });
    if (!rec || !Array.isArray(rec.watches) || !rec.watches.length) continue;
    let changed = false;
    for (const w of rec.watches) {
      if (!w || !(w.target > 0)) continue;
      const p = Number(prices[w.name]);
      if (!(p > 0)) continue;
      const recent = w.lastAlert && (Date.now() - w.lastAlert < 6 * 3600 * 1000);
      if (p <= w.target && !recent) {
        const sent = await tgSend(env, chatId,
          "🔔 <b>" + tgEsc(w.name) + "</b>\nЦена Steam: <b>$" + p.toFixed(2) + "</b> — цель ≤ $" + w.target + "\n\n/watchlist — все алерты");
        if (sent && sent.ok) { w.lastAlert = Date.now(); w.lastPrice = p; changed = true; }
      } else if (w.lastPrice !== p) { w.lastPrice = p; changed = true; }
    }
    if (changed) await env.VALVEHUB_DB.put(k.name, JSON.stringify(rec));
  }
}

// ---- Мониторинг здоровья агентов и цен (cron каждые 15 минут) ----
function opsAgeText(ms) {
  if (!(ms >= 0)) return "нет данных";
  const min = Math.round(ms / 60000);
  if (min < 60) return min + " мин";
  return (min / 60).toFixed(1) + " ч";
}

async function runOpsHealthAlerts(env, opts = {}) {
  const dryRun = !!opts.dryRun;
  if (!env.VALVEHUB_DB) return { ok: false, error: "Хранилище недоступно" };
  const now = Date.now();
  const issues = [];
  let market = null, pricesMeta = null;
  try { market = await loadMarket(env); } catch (e) {}
  try { pricesMeta = await loadPricesMeta(env); } catch (e) {}

  const marketAge = market && market.updated ? now - market.updated : null;
  const steamAge = pricesMeta && pricesMeta.ts ? now - pricesMeta.ts : null;
  const phoneSeenRaw = Number(await env.VALVEHUB_DB.get("agent_seen:phone")) || 0;
  const phoneSeen = phoneSeenRaw || (market && market.updated ? Number(market.updated) : 0);
  const phoneAge = phoneSeen ? now - phoneSeen : null;
  const pcSeen = Number(await env.VALVEHUB_DB.get("agent_seen:pc")) || 0;

  if (marketAge == null || marketAge > 90 * 60 * 1000) {
    issues.push({ code: "market_stale", text: "Skinport-цены не обновлялись: " + opsAgeText(marketAge) + " (порог 1.5 ч)." });
  }
  if (phoneAge == null || phoneAge > 20 * 60 * 1000) {
    issues.push({ code: "phone_agent", text: "Телефонный агент не выходит на связь: " + opsAgeText(phoneAge) + " (порог 20 мин)." });
  }
  if (steamAge == null || steamAge > 36 * 3600 * 1000) {
    issues.push({ code: "steam_prices", text: "Steam-цены каталога не обновлялись: " + opsAgeText(steamAge) + " (порог 36 ч)." });
  }

  const code = issues.map(i => i.code).sort().join(",");
  let prev = {};
  try { prev = (await env.VALVEHUB_DB.get("ops_health_state", { type: "json" })) || {}; } catch (e) {}
  const changed = (prev.code || "") !== code;
  let action = "none";
  const next = { code: code, since: code ? (changed ? now : prev.since || now) : null, lastSent: prev.lastSent || 0, lastCheck: now };
  const canSend = !!(env.TG_ADMIN_CHAT_ID && env.TG_BOT_TOKEN);

  if (code) {
    const due = changed || now - next.lastSent >= 6 * 3600 * 1000;
    if (due) {
      if (dryRun) action = "would_alert";
      else if (!canSend) action = "alert_no_telegram";
      else {
        const text = "⚠️ <b>VALVE HUB: нужна проверка</b>\n\n" +
          issues.map(i => "• " + tgEsc(i.text)).join("\n") +
          "\n\nСайт: https://valvehub-pro.pepeeror.workers.dev\nПроверь агентов и обновление цен.";
        const sent = await tgSend(env, env.TG_ADMIN_CHAT_ID, text);
        if (sent && sent.ok) { action = "alert_sent"; next.lastSent = now; }
        else action = "alert_failed";
      }
    }
  } else if (prev.code) {
    if (dryRun) action = "would_recover";
    else if (!canSend) action = "recover_no_telegram";
    else {
      const sent = await tgSend(env, env.TG_ADMIN_CHAT_ID, "✅ <b>VALVE HUB: снова всё в норме</b>\nАгент на связи, Skinport- и Steam-цены в пределах порогов.");
      if (sent && sent.ok) { action = "recovered"; next.lastSent = now; }
      else { action = "recover_failed"; next.code = prev.code; next.since = prev.since || now; }
    }
  }
  if (!dryRun) {
    try { await env.VALVEHUB_DB.put("ops_health_state", JSON.stringify(next)); } catch (e) {}
  }
  return { ok: true, dryRun: dryRun, action: action, issues: issues, state: next,
    ages: { marketMs: marketAge, phoneMs: phoneAge, steamMs: steamAge, pcMs: pcSeen ? now - pcSeen : null } };
}

// Ежедневный снапшот цен каталога для истории (1 запись в KV на день).
async function runPriceHistorySnapshot(env) {
  if (!env.VALVEHUB_DB) return;
  try {
    const day = dayKey(new Date());
    const last = await env.VALVEHUB_DB.get("ph:last");
    if (last === day) return;
    const meta = await loadPricesMeta(env);
    const market = await loadMarket(env);
    const steam = (meta && meta.prices) || {};
    const items = {};
    for (const c of CATALOG) {
      const s = Number(steam[c.name] || 0);
      const m = marketFor(market, c.name);
      if (s || m) items[c.name] = { s: s || null, m: m ? m.usd : null };
    }
    if (Object.keys(items).length) {
      await env.VALVEHUB_DB.put("ph:" + day, JSON.stringify({ day, ts: Date.now(), items }));
    }
    await env.VALVEHUB_DB.put("ph:last", day);
  } catch (e) {}
}

// ===== Планы / ключи: единая проверка =====
// FREE — без ключа, PRO, PRO+.
const PLAN_ALERT_LIMITS = { FREE: 1, PRO: 10, "PRO+": 100000 };

function normPlanName(p) {
  return /pro\s*\+/i.test(String(p || "")) ? "PRO+" : "PRO";
}

// Проверка ключа без списания активации.
async function keyState(env, rawKey) {
  const code = String(rawKey || "").trim().toUpperCase();
  if (!code) return { valid: false, error: "Введите ключ" };
  if (!env.VALVEHUB_DB) return { valid: false, error: "Хранилище недоступно" };
  const record = await env.VALVEHUB_DB.get("pro_key:" + code, { type: "json" });
  if (!record) return { valid: false, error: "Неверный или уже использованный PRO-ключ" };
  if (!record.active) return { valid: false, error: "Ключ отключён администратором" };
  if (record.expires && record.expires <= Date.now()) return { valid: false, error: "Срок действия PRO-ключа истёк" };
  if (record.maxUses && (record.uses || 0) >= record.maxUses) return { valid: false, error: "Лимит активаций ключа исчерпан" };
  return { valid: true, code, plan: normPlanName(record.plan), expires: record.expires || null, record };
}

async function requireProPlus(env, rawKey) {
  const info = await keyState(env, rawKey);
  if (!info.valid) return { ok: false, response: jsonResponse({ ok: false, error: info.error || "Нужен PRO+ ключ" }, 401) };
  if (info.plan !== "PRO+") return { ok: false, response: jsonResponse({ ok: false, error: "Эта функция доступна только на тарифе PRO+" }, 403) };
  return { ok: true, info };
}

async function tgLinkedPlan(env, chatId) {
  const chat = await tgChat(env, chatId);
  const link = chat.link;
  if (!link || !link.key) return { plan: "FREE", limit: PLAN_ALERT_LIMITS.FREE, key: null, valid: false };
  const info = await keyState(env, link.key);
  if (!info.valid) return { plan: "FREE", limit: PLAN_ALERT_LIMITS.FREE, key: link.key, valid: false, reason: info.error };
  return { plan: info.plan, limit: PLAN_ALERT_LIMITS[info.plan] || 1, key: link.key, valid: true, expires: info.expires };
}

function planLimitText(plan) {
  const lim = PLAN_ALERT_LIMITS[plan] || PLAN_ALERT_LIMITS.FREE;
  return lim >= 100000 ? "безлимит" : String(lim);
}

// Одна KV-запись на Telegram-чат: { link:{key,linkedAt}|null, watches:[...] }.
async function tgChat(env, chatId) {
  let rec = await env.VALVEHUB_DB.get("tg_chat:" + chatId, { type: "json" });
  if (!rec || typeof rec !== "object") rec = { watches: [], link: null };
  if (!Array.isArray(rec.watches)) rec.watches = [];
  if (!rec.link) rec.link = null;
  return rec;
}
async function tgSaveChat(env, chatId, rec) {
  rec.updatedAt = Date.now();
  await env.VALVEHUB_DB.put("tg_chat:" + chatId, JSON.stringify(rec));
}

async function skinportRefreshAdmin(env, body) {
  const apps = ["730", "440", "570"];
  const keep = new Set(Array.isArray(body.keep) ? body.keep.map(String) : []);
  const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
  const prices = {}, phases = {};
  const appsDone = [];
  for (const app of apps) {
    let arr;
    try {
      const r = await fetch("https://api.skinport.com/v1/items?app_id=" + app + "&currency=USD", { headers: { "User-Agent": UA } });
      if (!r.ok) {
        const detail = (await r.text()).slice(0, 200);
        return jsonResponse({ ok: false, error: "Skinport app " + app + " HTTP " + r.status, detail, appsDone }, 502);
      }
      arr = await r.json();
    } catch (e) {
      return jsonResponse({ ok: false, error: "Skinport app " + app + ": " + e.message, appsDone }, 502);
    }
    if (!Array.isArray(arr)) return jsonResponse({ ok: false, error: "Skinport app " + app + " — ответ не массив", appsDone }, 502);
    appsDone.push(app);
    for (const it of arr) {
      const name = it && it.market_hash_name;
      if (!name) continue;
      if (app !== "730" && keep.size && !keep.has(name)) continue;
      const minP = Number(it.min_price), sugP = Number(it.suggested_price), q = Number(it.quantity) || 0;
      if (it.version && /Doppler/i.test(name)) {
        const usd = minP > 0 ? +minP.toFixed(2) : (sugP > 0 ? +sugP.toFixed(2) : 0);
        if (usd > 0) {
          const bucket = phases[name] || (phases[name] = {});
          const cur = bucket[it.version];
          if (!cur || usd < cur.usd) bucket[it.version] = { usd, qty: q, ...(minP > 0 ? {} : { est: true }) };
          else cur.qty += q;
        }
      }
      if (minP > 0) {
        const cur = prices[name];
        if (cur && cur.src === "skinport") { cur.qty += q; if (minP < cur.usd) cur.usd = +minP.toFixed(2); }
        else if (!cur || cur.src === "skinport_est") { prices[name] = { usd: +minP.toFixed(2), qty: q, src: "skinport" }; }
      } else if (sugP > 0 && !prices[name]) {
        prices[name] = { usd: +sugP.toFixed(2), qty: 0, src: "skinport_est" };
      }
    }
  }
  const prev = await env.VALVEHUB_DB.get("catalog_market", { type: "json" });
  let restoredPrev = 0;
  if (prev && prev.prices) {
    for (const [n, p] of Object.entries(prev.prices)) {
      if (!prices[n] && p && p.usd > 0) { prices[n] = p; restoredPrev++; }
    }
  }
  const priceCount = Object.keys(prices).length, phaseNames = Object.keys(phases).length;
  if (priceCount < 30000 || phaseNames < 50) {
    return jsonResponse({ ok: false, error: "Недостаточно данных для записи: цен " + priceCount + ", фаз " + phaseNames + " — прошлые не тронуты", appsDone, priceCount, phaseNames }, 502);
  }
  await env.VALVEHUB_DB.put("catalog_market", JSON.stringify({ updated: Date.now(), source: "skinport", prices, phases }));
  return jsonResponse({ ok: true, count: priceCount, phaseNames, restoredPrev, appsDone });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const STEAM_HOST = "steamcommunity.com";

    // 0. Учёт посещений (для графика в админке)
    if (path === "/api/track" && request.method === "POST") {
      try {
        const body = await request.json().catch(() => ({}));
        const page = String(body.page || "").slice(0, 80);
        if (!env.VALVEHUB_DB || page === "admin.html") return jsonResponse({ ok: true });
        const key = `stats:day:${dayKey(new Date())}`;
        const cur = parseInt(await env.VALVEHUB_DB.get(key), 10) || 0;
        await env.VALVEHUB_DB.put(key, String(cur + 1));
        return jsonResponse({ ok: true });
      } catch (e) {
        return jsonResponse({ ok: false }, 400);
      }
    }

    // 1. Витрина аркан Dota 2
    if (path === "/api/dota-arcanas" || path === "/api/arcanas") {
      let arcanas = DEFAULT_ARCANAS;
      if (env.VALVEHUB_DB) {
        try {
          const saved = await env.VALVEHUB_DB.get("dota_arcanas", { type: "json" });
          if (Array.isArray(saved) && saved.length > 0) arcanas = saved;
          else await env.VALVEHUB_DB.put("dota_arcanas", JSON.stringify(DEFAULT_ARCANAS));
        } catch (e) {}
      }
      // Подставляем живые цены, если ноутбук их уже прислал.
      const priceMeta = await loadPricesMeta(env);
      const live = priceMeta.prices;
      const freshTs = priceMeta.freshTs;
      const vols = await loadVolumes(env);
      const market = await loadMarket(env);
      const enriched = arcanas.map(item => {
        let it = { ...item, live: false };
        if (live && live[item.name] && live[item.name] > 0) {
          const v = vols ? vols[item.name] : null;
          it = { ...item, steam_usd: live[item.name], market_usd: +(live[item.name] * 0.72).toFixed(2), live: !freshTs || !!freshTs[item.name], listings: v != null ? v : null };
        }
        const mm = marketFor(market, item.name);
        if (mm) it = { ...it, market_usd: mm.usd, market_source: mm.src || market.source || "skinport", market_qty: mm.qty };
        return enrichItem(it);
      });
      return jsonResponse({ ok: true, count: enriched.length, items: enriched, market_updated: market ? market.updated : null });
    }

    // 1.4. Расширенный каталог предметов (все игры) — /api/catalog?game=&q=
    if (path === "/api/catalog") {
      const game = (url.searchParams.get("game") || "").trim();
      const q = (url.searchParams.get("q") || "").trim().toLowerCase();
      let list = CATALOG;
      if (game) list = list.filter(c => c.game === game);
      if (q.length >= 2) {
        list = list.filter(c =>
          String(c.name || "").toLowerCase().includes(q) ||
          String(c.hero || "").toLowerCase().includes(q)
        );
      }
      // Если ноутбук прислал живые цены — подставляем их вместо статичных.
      const meta = await loadPricesMeta(env);
      const live = meta.prices;
      const freshTs = meta.freshTs;
      const vols = await loadVolumes(env);
      const market = await loadMarket(env);
      let priced = list.slice(0, 100).map(c => ({ ...c, live: false }));
      if (live) {
        priced = priced.map(c => {
          const p = live[c.name];
          if (p && p > 0) {
            const v = vols ? vols[c.name] : null;
            return { ...c, steam_usd: p, market_usd: +(p * 0.72).toFixed(2), live: !freshTs || !!freshTs[c.name], listings: v != null ? v : null };
          }
          return c;
        });
      }
      // Реальные цены сторонних площадок (Skinport) — где есть.
      if (market) {
        priced = priced.map(c => {
          const mm = marketFor(market, c.name);
          return mm ? { ...c, market_usd: mm.usd, market_source: mm.src || market.source || "skinport", market_qty: mm.qty } : c;
        });
      }
      const items = priced.map(enrichItem);
      return jsonResponse({ ok: true, count: items.length, items, updated: meta.ts, market_updated: market ? market.updated : null, market_source: market ? market.source : null });
    }

    // 1.5. Общая база цен и курсов валют (/api/prices)
    if (path === "/api/prices") {
      const prices = {
        "Mann Co. Supply Crate Key": { steam: 2.35, market: 1.78 },
        "Tour of Duty Ticket": { steam: 1.05, market: 0.82 },
        "AK-47 | Redline (Field-Tested)": { steam: 18.50, market: 13.80 },
        "AWP | Asiimov (Field-Tested)": { steam: 98.00, market: 73.50 }
      };
      DEFAULT_ARCANAS.forEach(a => {
        prices[a.name] = { steam: a.steam_usd, market: a.market_usd };
      });
      return jsonResponse({
        ok: true,
        rates: { USD: 1, BYN: 3.28, RUB: 98.5, KZT: 495.0 },
        prices
      });
    }

    // 2. Живой поиск цен Steam Market
    if (path === "/api/steam-search") {
      const q = (url.searchParams.get("q") || "").trim().replace(/\s+/g, " ");
      const appid = (url.searchParams.get("appid") || "570").trim();
      if (q.length < 2) return jsonResponse({ ok: false, error: "Введите минимум 2 символа" }, 400);

      const cacheKey = `steam_price_v2:${appid}:${q.toLowerCase()}`;
      if (env.VALVEHUB_DB) {
        try {
          const cached = await env.VALVEHUB_DB.get(cacheKey, { type: "json" });
          if (cached) return jsonResponse({ ok: true, items: [cached] });
        } catch (e) {}
      }

      // Steam ищет только по точному имени, поэтому пробуем несколько вариантов написания:
      // как ввёл пользователь, с заглавными буквами, строчными и ВЕРХНИМИ.
      const candidates = [];
      for (const c of [q, titleCase(q), q.toLowerCase(), q.toUpperCase()]) {
        if (!candidates.includes(c)) candidates.push(c);
      }

      let blocked = false;
      try {
        for (const name of candidates) {
          const pParams = new URLSearchParams({ appid, currency: "1", market_hash_name: name });
          const pResp = await fetch(`https://${STEAM_HOST}/market/priceoverview/?${pParams.toString()}`, {
            headers: { "User-Agent": "Mozilla/5.0" }
          });
          if (!pResp.ok) { blocked = true; continue; }
          const pData = await pResp.json();
          // ВАЖНО: success:true приходит и на пустой ответ, поэтому проверяем именно lowest_price.
          if (!(pData && pData.success && pData.lowest_price)) continue;

          const steamUsd = parseFloat(pData.lowest_price.replace(/[^0-9.]/g, ""));
          const listings = parseInt((pData.volume || "10").replace(/,/g, ""), 10) || 10;
          if (!isNaN(steamUsd) && steamUsd > 0) {
            const marketUsd = +(steamUsd * 0.72).toFixed(2);
            const netSteam = +(steamUsd * 0.87).toFixed(2);
            const bonusPct = +(((netSteam - marketUsd) / marketUsd) * 100).toFixed(1);
            const itemObj = { name, appid, listings, steam_usd: steamUsd, market_usd: marketUsd, net_steam_usd: netSteam, bonus_pct: bonusPct, live: true };
            if (env.VALVEHUB_DB) {
              try { await env.VALVEHUB_DB.put(cacheKey, JSON.stringify(itemObj), { expirationTtl: 1800 }); } catch (e) {}
            }
            return jsonResponse({ ok: true, items: [itemObj] });
          }
        }
      } catch (e) { blocked = true; }

      // Steam блокирует market-эндпоинты с IP Cloudflare, поэтому живой поиск часто
      // недоступен. Ищем предмет в расширенном локальном каталоге (все игры),
      // отфильтрованном по игре текущего appid — чтобы пользователь всё равно получал результат.
      {
        const gameByApp = { "570": "dota", "730": "cs2", "440": "tf2" };
        const game = gameByApp[appid] || null;
        const ql = q.toLowerCase();
        const priceMeta = await loadPricesMeta(env);
        const live = priceMeta.prices;
        const freshTs = priceMeta.freshTs;
        const vols = await loadVolumes(env);
        const market = await loadMarket(env);
        const matches = CATALOG
          .filter(c => (!game || c.game === game) &&
            (String(c.name || "").toLowerCase().includes(ql) || String(c.hero || "").toLowerCase().includes(ql)))
          .slice(0, 6)
          .map(c => {
            let item = { ...c };
            let listings = 0;
            let isLive = false;
            if (live && live[c.name] && live[c.name] > 0) {
              item = { ...item, steam_usd: live[c.name] };
              if (vols && vols[c.name] != null) listings = vols[c.name];
              isLive = !freshTs || !!freshTs[c.name];
            }
            const mm = marketFor(market, c.name);
            if (mm) item = { ...item, market_usd: mm.usd, market_source: mm.src || market.source || "skinport", market_qty: mm.qty };
            else if (isLive) item = { ...item, market_usd: +(live[c.name] * 0.72).toFixed(2) };
            return { ...enrichItem(item), appid, listings, live: isLive };
          });
        if (matches.length) return jsonResponse({ ok: true, items: matches, cached: true });
      }

      if (blocked) {
        return jsonResponse({ ok: false, error: "Живые цены Steam доступны в PRO-подписке. Сейчас работает поиск по каталогу — введите название популярного предмета." }, 503);
      }
      return jsonResponse({ ok: false, error: "Предмет не найден в каталоге. Укажите точное английское название (например: Dragonclaw Hook, Manifold Paradox)." }, 404);
    }

    // 3. Универсальный сканер профиля Steam через XML (?xml=1)
    if (path === "/api/steam-player" || path === "/api/dota-player") {
      const rawId = (url.searchParams.get("id") || "").trim();
      if (!rawId) return jsonResponse({ ok: false, error: "Укажите SteamID64, Friend ID или ссылку на профиль" }, 400);

      const xmlUrl = buildSteamXmlUrl(rawId);
      const cacheKey = `steam_xml_v1:${xmlUrl}`;
      if (env.VALVEHUB_DB) {
        try {
          const cached = await env.VALVEHUB_DB.get(cacheKey, { type: "json" });
          if (cached) return jsonResponse(cached);
        } catch (e) {}
      }

      try {
      const resp = await fetch(xmlUrl, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" } });
        if (!resp.ok) return jsonResponse({ ok: false, error: "Steam временно недоступен (" + resp.status + ")" }, 502);
        const xml = await resp.text();
        const errMsg = extractXmlTag(xml, "error");
        if (errMsg) return jsonResponse({ ok: false, error: "Профиль Steam не найден" }, 404);

        const steamId64 = extractXmlTag(xml, "steamID64");
        if (!steamId64) return jsonResponse({ ok: false, error: "Не удалось прочитать XML профиля Steam" }, 404);

        const accountId = (BigInt(steamId64) - BigInt("76561197960265728")).toString();
        const resultObj = {
          ok: true,
          steamid64: steamId64,
          account_id: accountId,
          name: extractXmlTag(xml, "steamID") || ("Игрок #" + accountId),
          avatar: extractXmlTag(xml, "avatarFull"),
          privacy: extractXmlTag(xml, "privacyState") || "unknown",
          online_state: extractXmlTag(xml, "onlineState") || "offline",
          state_message: extractXmlTag(xml, "stateMessage"),
          member_since: extractXmlTag(xml, "memberSince"),
          vac_banned: extractXmlTag(xml, "vacBanned") === "1",
          trade_ban: extractXmlTag(xml, "tradeBanState") || "None"
        };

        if (env.VALVEHUB_DB) {
          try { await env.VALVEHUB_DB.put(cacheKey, JSON.stringify(resultObj), { expirationTtl: 900 }); } catch (e) {}
        }
        return jsonResponse(resultObj);
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка запроса Steam XML: " + e.message }, 502);
      }
    }

    // 3.5. Автозагрузка и оценка инвентаря Steam (/api/inventory)
    if (path === "/api/inventory") {
      const steamid = (url.searchParams.get("steamid") || "").trim();
      const appid = (url.searchParams.get("appid") || "730").trim();
      if (!/^\d{17}$/.test(steamid)) return jsonResponse({ ok: false, error: "Неверный SteamID64" }, 400);

      const cacheKey = `inv_v1:${steamid}:${appid}`;
      if (env.VALVEHUB_DB) {
        try {
          const cached = await env.VALVEHUB_DB.get(cacheKey, { type: "json" });
          if (cached) return jsonResponse(cached);
        } catch (e) {}
      }

      try {
        const invResp = await fetch(`https://${STEAM_HOST}/inventory/${steamid}/${appid}/2?l=english&count=100`, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" }
        });
        if (!invResp.ok) return jsonResponse({ ok: false, error: "Инвентарь скрыт или недоступен (" + invResp.status + ")" }, 403);
        const data = await invResp.json();
        if (!data || !Array.isArray(data.assets) || !Array.isArray(data.descriptions)) {
          return jsonResponse({ ok: false, error: "Инвентарь пуст или закрыт настройками приватности" }, 404);
        }

        const counts = {};
        data.assets.forEach(a => {
          const k = `${a.classid}_${a.instanceid || "0"}`;
          counts[k] = (counts[k] || 0) + 1;
        });

        const priceMap = {
          "mann co. supply crate key": 2.35,
          "tour of duty ticket": 1.05,
          "ak-47 | redline (field-tested)": 18.50,
          "awp | asiimov (field-tested)": 98.00
        };
        DEFAULT_ARCANAS.forEach(a => { priceMap[a.name.toLowerCase()] = a.steam_usd; });

        const rawItems = [];
        Object.entries(counts).forEach(([k, qty]) => {
          const [cid, iid] = k.split("_");
          const desc = data.descriptions.find(d => d.classid === cid && (d.instanceid || "0") === iid);
          if (desc && desc.marketable === 1) {
            const name = desc.market_hash_name || desc.name;
            rawItems.push({ name, qty, price: priceMap[name.toLowerCase()] || 0 });
          }
        });

        for (let i = 0; i < Math.min(12, rawItems.length); i++) {
          if (rawItems[i].price > 0) continue;
          const pKey = `steam_price_v2:${appid}:${rawItems[i].name.toLowerCase()}`;
          if (env.VALVEHUB_DB) {
            const cPrice = await env.VALVEHUB_DB.get(pKey, { type: "json" });
            if (cPrice && cPrice.steam_usd) { rawItems[i].price = cPrice.steam_usd; continue; }
          }
          try {
            const pUrl = `https://${STEAM_HOST}/market/priceoverview/?appid=${appid}&currency=1&market_hash_name=${encodeURIComponent(rawItems[i].name)}`;
            const pr = await fetch(pUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
            if (pr.ok) {
              const pd = await pr.json();
              const val = pd && pd.lowest_price ? parseFloat(pd.lowest_price.replace(/[^0-9.]/g, "")) : 0;
              if (val > 0) {
                rawItems[i].price = val;
                if (env.VALVEHUB_DB) await env.VALVEHUB_DB.put(pKey, JSON.stringify({ steam_usd: val }), { expirationTtl: 3600 });
              }
            }
          } catch (e) {}
        }

        const out = { ok: true, count: rawItems.length, items: rawItems };
        if (env.VALVEHUB_DB && rawItems.length > 0) {
          try { await env.VALVEHUB_DB.put(cacheKey, JSON.stringify(out), { expirationTtl: 900 }); } catch (e) {}
        }
        return jsonResponse(out);
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка чтения инвентаря: " + e.message }, 502);
      }
    }

    // 3.6. Живой поиск по всей базе предметов Steam Market (/api/market-catalog)
    if (path === "/api/market-catalog") {
      const q = (url.searchParams.get("q") || "").trim();
      const appid = (url.searchParams.get("appid") || "730").trim();
      if (q.length < 2) return jsonResponse({ ok: false, items: [] });

      const cacheKey = `mcat_v1:${appid}:${q.toLowerCase()}`;
      if (env.VALVEHUB_DB) {
        try {
          const cached = await env.VALVEHUB_DB.get(cacheKey, { type: "json" });
          if (cached) return jsonResponse({ ok: true, items: cached });
        } catch (e) {}
      }

      try {
        const sUrl = `https://${STEAM_HOST}/market/search/render/?query=${encodeURIComponent(q)}&start=0&count=15&search_descriptions=0&sort_column=popular&sort_dir=desc&appid=${appid}&norender=1`;
        const resp = await fetch(sUrl, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36" }
        });
        if (resp.ok) {
          const data = await resp.json();
          // FIX: было `https://steamstatic.com{r.asset_description.icon_url}` — не хватало "$" в шаблонной строке,
          // из-за чего иконки приходили с битым URL. Исправлено на корректную интерполяцию.
          const list = Array.isArray(data.results) ? data.results.map(r => ({
            name: r.hash_name || r.name,
            price: +((r.sell_price || 0) / 100).toFixed(2),
            listings: r.sell_listings || 0,
            icon: r.asset_description && r.asset_description.icon_url
              ? `https://steamstatic.com${r.asset_description.icon_url}/64fx64f`
              : ""
          })) : [];
          if (env.VALVEHUB_DB && list.length) {
            try { await env.VALVEHUB_DB.put(cacheKey, JSON.stringify(list), { expirationTtl: 1800 }); } catch (e) {}
          }
          return jsonResponse({ ok: true, items: list });
        }
      } catch (e) {}
      return jsonResponse({ ok: false, items: [] });
    }

    // 4. Проверка PRO-ключа
    if (path === "/api/verify-key" && request.method === "POST") {
      try {
        const body = await request.json();
        const info = await keyState(env, body.key);
        if (!info.valid) return jsonResponse({ ok: false, error: info.error }, String(info.error).indexOf("Введите") === 0 ? 400 : 403);
        if (info.record.maxUses) {
          info.record.uses = (info.record.uses || 0) + 1;
          await env.VALVEHUB_DB.put("pro_key:" + info.code, JSON.stringify(info.record));
        }
        return jsonResponse({ ok: true, valid: true, plan: info.plan, expires: info.expires });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка проверки ключа" }, 400);
      }
    }

    // Проверка ключа без расхода активации (для страниц/гейтинга).
    if (path === "/api/key-info" && request.method === "POST") {
      try {
        const body = await request.json();
        const info = await keyState(env, body.key);
        if (!info.valid) return jsonResponse({ ok: false, valid: false, error: info.error });
        return jsonResponse({ ok: true, valid: true, plan: info.plan, expires: info.expires });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка проверки ключа" }, 400);
      }
    }

    // 5. Админ-API для admin.html (требует env.ADMIN_SECRET)
    if (path === "/api/admin" && request.method === "POST") {
      try {
        const body = await request.json();
        if (!env.ADMIN_SECRET || body.secret !== env.ADMIN_SECRET) {
          return jsonResponse({ ok: false, error: "Неверный пароль администратора" }, 403);
        }
        if (body.action === "skinport_refresh") {
          if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
          return await skinportRefreshAdmin(env, body);
        }
        if (body.action === "create_key" && env.VALVEHUB_DB) {
          const newKey = "VH-" + Math.random().toString(36).substring(2, 10).toUpperCase();
          const days = Math.max(0, parseInt(body.days, 10) || 0);
          const maxUses = Math.max(0, parseInt(body.maxUses, 10) || 0);
          const expires = days > 0 ? Date.now() + days * 86400000 : null;
          await env.VALVEHUB_DB.put(`pro_key:${newKey}`, JSON.stringify({
            active: true, plan: body.plan || "PRO", created: Date.now(), expires, maxUses, uses: 0
          }));
          return jsonResponse({ ok: true, key: newKey, expires, maxUses });
        }
        if (body.action === "save_arcanas" && Array.isArray(body.items) && env.VALVEHUB_DB) {
          await env.VALVEHUB_DB.put("dota_arcanas", JSON.stringify(body.items));
          return jsonResponse({ ok: true, count: body.items.length });
        }
        if (body.action === "list_keys" && env.VALVEHUB_DB) {
          const list = await env.VALVEHUB_DB.list({ prefix: "pro_key:", limit: 200 });
          const keys = [];
          for (const k of list.keys) {
            const rec = await env.VALVEHUB_DB.get(k.name, { type: "json" });
            const enabled = !!(rec && rec.active);
            const expired = !!(rec && rec.expires && rec.expires <= Date.now());
            const exhausted = !!(rec && rec.maxUses && (rec.uses || 0) >= rec.maxUses);
            keys.push({
              key: k.name.replace("pro_key:", ""),
              active: enabled && !expired && !exhausted,
              enabled: enabled,
              expired: expired,
              exhausted: exhausted,
              plan: (rec && rec.plan) || "PRO",
              created: (rec && rec.created) || null,
              expires: (rec && rec.expires) || null,
              maxUses: (rec && rec.maxUses) || 0,
              uses: (rec && rec.uses) || 0
            });
          }
          keys.sort((a, b) => (b.created || 0) - (a.created || 0));
          return jsonResponse({ ok: true, count: keys.length, keys });
        }
        if (body.action === "set_key_active" && env.VALVEHUB_DB) {
          const key = (body.key || "").trim().toUpperCase();
          if (!key) return jsonResponse({ ok: false, error: "Нет ключа" }, 400);
          if (typeof body.enabled !== "boolean") return jsonResponse({ ok: false, error: "Нужно enabled: true/false" }, 400);
          const rec = await env.VALVEHUB_DB.get(`pro_key:${key}`, { type: "json" });
          if (!rec) return jsonResponse({ ok: false, error: "Ключ не найден" }, 404);
          rec.active = body.enabled;
          await env.VALVEHUB_DB.put(`pro_key:${key}`, JSON.stringify(rec));
          return jsonResponse({ ok: true, key, enabled: rec.active });
        }
        if (body.action === "ops_health_check") {
          const dryRun = body.dryRun !== false;
          return jsonResponse(await runOpsHealthAlerts(env, { dryRun }));
        }
        // Отложенное автообновление телефонного агента и удалённые команды.
        if (body.action === "stage_agent_update") {
          if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
          if (typeof body.code !== "string" || body.code.length < 1000 || body.code.length > 250000) {
            return jsonResponse({ ok: false, error: "Некорректный размер кода агента" }, 400);
          }
          const id = "upd_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
          const rec = {
            id: id, sha256: await sha256Hex(body.code), code: body.code,
            note: String(body.note || "").slice(0, 300), createdAt: Date.now(),
            applyAfter: Number(body.applyAfter) > 0 ? Number(body.applyAfter) : Date.now()
          };
          await env.VALVEHUB_DB.put("agent_update:phone", JSON.stringify(rec));
          return jsonResponse({ ok: true, id: id, sha256: rec.sha256, bytes: body.code.length, applyAfter: rec.applyAfter });
        }
        if (body.action === "agent_update_info") {
          if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
          const rec = await env.VALVEHUB_DB.get("agent_update:phone", { type: "json" });
          const last = await env.VALVEHUB_DB.get("agent_update_last", { type: "json" });
          return jsonResponse({ ok: true,
            pending: rec ? { id: rec.id, sha256: rec.sha256, note: rec.note || "", bytes: (rec.code || "").length, createdAt: rec.createdAt, applyAfter: rec.applyAfter } : null,
            last: last || null
          });
        }
        if (body.action === "cancel_agent_update") {
          if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
          await env.VALVEHUB_DB.delete("agent_update:phone");
          return jsonResponse({ ok: true });
        }
        if (body.action === "queue_agent_command") {
          if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
          const cmd = typeof body.cmd === "string" ? body.cmd.trim() : "";
          if (!cmd || cmd.length > 4000) return jsonResponse({ ok: false, error: "Некорректная команда" }, 400);
          const id = "cmd_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
          const rec = { id: id, cmd: cmd, createdAt: Date.now(), applyAfter: Number(body.applyAfter) > 0 ? Number(body.applyAfter) : Date.now() };
          await env.VALVEHUB_DB.put("agent_command:phone", JSON.stringify(rec));
          return jsonResponse({ ok: true, id: id, applyAfter: rec.applyAfter });
        }
        if (body.action === "agent_command_info") {
          if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
          const rec = await env.VALVEHUB_DB.get("agent_command:phone", { type: "json" });
          const last = await env.VALVEHUB_DB.get("agent_command_last", { type: "json" });
          return jsonResponse({ ok: true, pending: rec || null, last: last || null });
        }
        if (body.action === "cancel_agent_command") {
          if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
          await env.VALVEHUB_DB.delete("agent_command:phone");
          return jsonResponse({ ok: true });
        }
        if (body.action === "delete_key" && env.VALVEHUB_DB) {
          const key = (body.key || "").trim().toUpperCase();
          if (!key) return jsonResponse({ ok: false, error: "Нет ключа" }, 400);
          await env.VALVEHUB_DB.delete(`pro_key:${key}`);
          return jsonResponse({ ok: true });
        }
        if (body.action === "save_tradeup_scan" && env.VALVEHUB_DB) {
          if (!body.data || !Array.isArray(body.data.contracts)) return jsonResponse({ ok: false, error: "Нет данных скана" }, 400);
          await env.VALVEHUB_DB.put("tradeup_scan", JSON.stringify(body.data));
          return jsonResponse({ ok: true, count: body.data.contracts.length, generated: body.data.generated || null });
        }
        if (body.action === "get_chat_state" && env.VALVEHUB_DB) {
          const chatId = String(body.chatId || "").trim();
          if (!chatId) return jsonResponse({ ok: false, error: "Нет chatId" }, 400);
          const rec = await tgChat(env, chatId);
          const lp = await tgLinkedPlan(env, chatId);
          return jsonResponse({ ok: true, chat: rec, plan: lp.plan, limit: lp.limit });
        }
        if (body.action === "snapshot_history" && env.VALVEHUB_DB) {
          await runPriceHistorySnapshot(env);
          const day = dayKey(new Date());
          const rec = await env.VALVEHUB_DB.get("ph:" + day, { type: "json" });
          return jsonResponse({ ok: true, day, items: rec && rec.items ? Object.keys(rec.items).length : 0 });
        }
        if (body.action === "get_stats" && env.VALVEHUB_DB) {
          const days = Math.min(90, Math.max(7, parseInt(body.days, 10) || 30));
          const now = new Date();
          const series = [];
          let total = 0;
          for (let i = days - 1; i >= 0; i--) {
            const d = new Date(now.getTime() - i * 86400000);
            const dk = dayKey(d);
            let v = 0;
            try { v = parseInt(await env.VALVEHUB_DB.get(`stats:day:${dk}`), 10) || 0; } catch (e) {}
            series.push({ date: dk, views: v });
            total += v;
          }
          return jsonResponse({ ok: true, days, series, total, today: series[series.length - 1].views });
        }
        return jsonResponse({ ok: false, error: "Неизвестное действие" }, 400);
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка админ-запроса" }, 400);
      }
    }

    // ============================================================
    // Pull-модель: домашний ноутбук сам опрашивает воркер.
    // Ноутбук имеет жилой IP (Steam его пускает), поэтому он:
    //   1) обновляет цены каталога (/api/refresh-prices),
    //   2) обрабатывает заявки на оценку инвентаря (/api/pull-jobs + /api/submit-result).
    // Всё защищено секретом env.LAPTOP_SECRET.
    // ============================================================

    // Пользователь отправляет заявку на оценку инвентаря.
    if (path === "/api/inventory-request" && request.method === "POST") {
      try {
        const body = await request.json();
        const steamid = String(body.steamid || "").trim();
        const appid = String(body.appid || "730").trim();
        const fresh = body.fresh === true; // кнопка «Обновить»: не отдавать кэш
        if (!/^\d{17}$/.test(steamid)) return jsonResponse({ ok: false, error: "Укажите SteamID64 (17 цифр). Профиль должен быть открытым." }, 400);
        if (!["730", "570", "440"].includes(appid)) return jsonResponse({ ok: false, error: "Неизвестная игра" }, 400);
        if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);

        // Простая защита от флуда: не больше 20 заявок с одного IP в минуту.
        try {
          const ip = request.headers.get("CF-Connecting-IP") || "unknown";
          const rlKey = "inv_rl:" + ip + ":" + Math.floor(Date.now() / 60000);
          const used = parseInt(await env.VALVEHUB_DB.get(rlKey), 10) || 0;
          if (used >= 20) return jsonResponse({ ok: false, error: "Слишком много запросов. Попробуй через минуту." }, 429);
          await env.VALVEHUB_DB.put(rlKey, String(used + 1), { expirationTtl: 120 });
        } catch (e) {}

        // Свежий готовый результат (10 минут) отдаём мгновенно, без новой задачи телефону.
        const cacheKey = "inv_cache_v2:" + steamid + ":" + appid;
        if (!fresh) {
          try {
            const cached = await env.VALVEHUB_DB.get(cacheKey, { type: "json" });
            if (cached && cached.data && Date.now() - (cached.ts || 0) < 10 * 60 * 1000) {
              return jsonResponse({ ok: true, cached: true, data: cached.data });
            }
          } catch (e) {}
        }

        const queue = await readQueue(env);
        const active = queue.filter(j => j && Date.now() - (j.ts || 0) < 5 * 60 * 1000);
        const existing = active.find(j => j.steamid === steamid && j.appid === appid);
        if (existing) return jsonResponse({ ok: true, jobId: existing.jobId, pending: true });

        const jobId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        active.push({ jobId, type: "inventory", steamid, appid, ts: Date.now() });
        // Храним не более 50 активных задач, чтобы очередь не раздувалась.
        await env.VALVEHUB_DB.put("inventory_queue", JSON.stringify(active.slice(-50)));
        return jsonResponse({ ok: true, jobId });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка запроса" }, 400);
      }
    }

    // Пользователь спрашивает: готово ли?
    if (path === "/api/inventory-status") {
      const jobId = (url.searchParams.get("id") || "").trim();
      if (!jobId) return jsonResponse({ ok: false, error: "Нет id задачи" }, 400);
      if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
      try {
        const result = await env.VALVEHUB_DB.get(`result:${jobId}`, { type: "json" });
        if (result) return jsonResponse({ ok: true, status: "done", data: result });
        const queue = await readQueue(env);
        const pendingJob = queue.find(j => j.jobId === jobId);
        if (pendingJob) return jsonResponse({
          ok: true, status: "pending", forPc: !!pendingJob.forPc,
          takenBy: pendingJob.takenBy || null, phoneError: pendingJob.phoneError || null
        });
        return jsonResponse({ ok: false, status: "expired", error: "Задача не найдена или истекла. Попробуйте ещё раз." });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка" }, 500);
      }
    }

    // 3.55. Портфель (PRO+): сохранённая стоимость инвентаря и P&L.
    if (path === "/api/portfolio") {
      if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
      if (request.method === "GET") {
        const auth = await requireProPlus(env, url.searchParams.get("key"));
        if (!auth.ok) return auth.response;
        const steamid = (url.searchParams.get("steamid") || "").trim();
        if (!/^\d{17}$/.test(steamid)) return jsonResponse({ ok: false, error: "Неверный SteamID64" }, 400);
        const rec = await env.VALVEHUB_DB.get("portfolio:" + steamid, { type: "json" });
        return jsonResponse({ ok: true, portfolio: rec || null });
      }
      if (request.method === "POST") {
        try {
          const body = await request.json();
          const auth = await requireProPlus(env, body.key);
          if (!auth.ok) return auth.response;
          const steamid = String(body.steamid || "").trim();
          if (!/^\d{17}$/.test(steamid)) return jsonResponse({ ok: false, error: "Неверный SteamID64" }, 400);
          let rec = await env.VALVEHUB_DB.get("portfolio:" + steamid, { type: "json" });
          if (!rec || typeof rec !== "object") rec = { steamid, created: Date.now(), updated: 0, cost: null, history: [] };
          if (!Array.isArray(rec.history)) rec.history = [];
          if (body.cost !== undefined) {
            if (body.cost === null || body.cost === "") rec.cost = null;
            else {
              const c = Number(body.cost);
              if (!(c >= 0)) return jsonResponse({ ok: false, error: "Некорректная сумма" }, 400);
              rec.cost = +c.toFixed(2);
            }
          }
          if (body.snapshot && typeof body.snapshot === "object") {
            const s = body.snapshot;
            const bg = {};
            const rawBg = (s.byGame && typeof s.byGame === "object") ? s.byGame : {};
            for (const g of ["730", "570", "440"]) {
              if (rawBg[g]) bg[g] = { total: +(Number(rawBg[g].total) || 0).toFixed(2), count: Math.max(0, parseInt(rawBg[g].count, 10) || 0) };
            }
            const snap = {
              ts: Date.now(), day: dayKey(new Date()),
              total: +Math.max(0, Number(s.total) || 0).toFixed(2),
              count: Math.max(0, parseInt(s.count, 10) || 0),
              valued: Math.max(0, parseInt(s.valued, 10) || 0),
              byGame: bg
            };
            rec.history = rec.history.filter(h => h && h.day !== snap.day);
            rec.history.push(snap);
            rec.history.sort((a, b) => (a.ts || 0) - (b.ts || 0));
            if (rec.history.length > 400) rec.history = rec.history.slice(-400);
            rec.last = snap;
            rec.updated = snap.ts;
          }
          if (!rec.updated) rec.updated = Date.now();
          await env.VALVEHUB_DB.put("portfolio:" + steamid, JSON.stringify(rec));
          return jsonResponse({ ok: true, portfolio: rec });
        } catch (e) {
          return jsonResponse({ ok: false, error: "Ошибка запроса" }, 400);
        }
      }
    }

    // История цен каталога (дневные снапшоты).
    if (path === "/api/price-history" && request.method === "GET") {
      if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
      const auth = await requireProPlus(env, url.searchParams.get("key"));
      if (!auth.ok) return auth.response;
      const name = (url.searchParams.get("name") || "").trim();
      const days = Math.min(90, Math.max(1, parseInt(url.searchParams.get("days"), 10) || 30));
      if (!name) return jsonResponse({ ok: false, error: "Нет названия предмета" }, 400);
      try {
        const list = await env.VALVEHUB_DB.list({ prefix: "ph:", limit: 1000 });
        const keys = list.keys.map(k => k.name).filter(k => /^ph:\d{4}-\d{2}-\d{2}$/.test(k)).sort().slice(-days);
        const points = [];
        for (const k of keys) {
          const rec = await env.VALVEHUB_DB.get(k, { type: "json" });
          const it = rec && rec.items && rec.items[name];
          if (it) points.push({ date: k.slice(3), steam: it.s || null, market: it.m || null });
        }
        return jsonResponse({ ok: true, name, days: points.length, points });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка истории цен" }, 500);
      }
    }

    // Автосканер trade-up: данные лежат в KV, доступ — только PRO+.
    if (path === "/api/tradeup-scan" && request.method === "GET") {
      const auth = await requireProPlus(env, url.searchParams.get("key"));
      if (!auth.ok) return auth.response;
      try {
        const rec = await env.VALVEHUB_DB.get("tradeup_scan", { type: "json" });
        if (!rec) return jsonResponse({ ok: false, error: "Скан ещё не готов" }, 404);
        return jsonResponse({ ok: true, scan: rec });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка чтения скана" }, 500);
      }
    }

    // Поиск цены любого предмета Steam (задача для ноутбука).
    if (path === "/api/price-request" && request.method === "POST") {
      try {
        const body = await request.json();
        const q = (body.q || body.name || "").trim().replace(/\s+/g, " ");
        const appid = String(body.appid || "570").trim();
        if (q.length < 2) return jsonResponse({ ok: false, error: "Введите минимум 2 символа" }, 400);
        if (!["570", "730", "440"].includes(appid)) return jsonResponse({ ok: false, error: "Неизвестная игра" }, 400);
        if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);

        try {
          const cached = await env.VALVEHUB_DB.get(`price_cache:${appid}:${q.toLowerCase()}`, { type: "json" });
          if (cached && cached.item) return jsonResponse({ ok: true, cached: true, item: cached.item });
        } catch (e) {}

        const jobId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        const queue = await readQueue(env);
        const existing = queue.find(j => j.type === "price" && j.appid === appid && String(j.q || "").toLowerCase() === q.toLowerCase());
        if (existing) return jsonResponse({ ok: true, jobId: existing.jobId, pending: true });
        queue.push({ jobId, type: "price", q, appid, ts: Date.now() });
        await env.VALVEHUB_DB.put("inventory_queue", JSON.stringify(queue.slice(-50)));
        return jsonResponse({ ok: true, jobId, pending: true });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка запроса" }, 400);
      }
    }

    // Статус поиска цены (готово / в процессе).
    if (path === "/api/price-status") {
      const jobId = (url.searchParams.get("id") || "").trim();
      if (!jobId) return jsonResponse({ ok: false, error: "Нет id задачи" }, 400);
      if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
      try {
        const result = await env.VALVEHUB_DB.get(`result:${jobId}`, { type: "json" });
        if (result) {
          if (result.item) {
            const market = await loadMarket(env);
            result.item = finalizePriceItem(result.item, market);
          }
          return jsonResponse({ ok: true, status: "done", data: result });
        }
        const queue = await readQueue(env);
        if (queue.some(j => j.jobId === jobId)) return jsonResponse({ ok: true, status: "pending" });
        return jsonResponse({ ok: false, status: "expired", error: "Ноутбук не ответил. Проверь, что он включён и скрипт запущен." });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка" }, 500);
      }
    }

    // Ноутбук забирает свежие задачи.
    if (path === "/api/pull-jobs" && request.method === "POST") {
      try {
        const body = await request.json();
        if (!validSecret(env, body.secret)) {
          return jsonResponse({ ok: false, error: "Нет доступа" }, 403);
        }
        const agent = body.agent === "pc" ? "pc" : "phone";
        const queue = await readQueue(env);
        const now = Date.now();
        try {
          const hbKey = "agent_seen:" + agent;
          const lastHb = Number(await env.VALVEHUB_DB.get(hbKey)) || 0;
          if (now - lastHb >= 5 * 60 * 1000) await env.VALVEHUB_DB.put(hbKey, String(now));
        } catch (e) {}
        const eligible = queue.filter(j => {
          if (!j || now - (j.ts || 0) >= 5 * 60 * 1000) return false;
          const stale = !j.takenBy || now - (j.takenAt || 0) >= 60000;
          if (!stale) return false;
          if (agent === "pc") return !!j.forPc || (!j.takenBy && now - (j.ts || 0) > 30000);
          return !j.forPc;
        }).slice(0, 5);
        if (eligible.length) {
          for (const j of eligible) { j.takenBy = agent; j.takenAt = now; }
          await env.VALVEHUB_DB.put("inventory_queue", JSON.stringify(queue));
        }
        let agentUpdate = null, agentCommand = null;
        if (agent === "phone") {
          try {
            const u = await env.VALVEHUB_DB.get("agent_update:phone", { type: "json" });
            if (u && u.code && (!u.applyAfter || u.applyAfter <= now)) {
              agentUpdate = { id: u.id, sha256: u.sha256, code: u.code, note: u.note || "" };
            }
          } catch (e) {}
          try {
            const c = await env.VALVEHUB_DB.get("agent_command:phone", { type: "json" });
            if (c && c.cmd && (!c.applyAfter || c.applyAfter <= now)) {
              agentCommand = { id: c.id, cmd: c.cmd };
            }
          } catch (e) {}
        }
        return jsonResponse({ ok: true, jobs: eligible, agentUpdate: agentUpdate, agentCommand: agentCommand });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка" }, 400);
      }
    }

    // Результат автообновления телефонного агента.
    if (path === "/api/agent-update-result" && request.method === "POST") {
      try {
        const body = await request.json();
        if (!validSecret(env, body.secret)) return jsonResponse({ ok: false, error: "Нет доступа" }, 403);
        if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
        const id = String(body.id || "");
        const rec = await env.VALVEHUB_DB.get("agent_update:phone", { type: "json" });
        if (rec && rec.id === id) await env.VALVEHUB_DB.delete("agent_update:phone");
        const last = { id: id, ok: !!body.ok, error: String(body.error || "").slice(0, 500), note: (rec && rec.note) || "", at: Date.now() };
        await env.VALVEHUB_DB.put("agent_update_last", JSON.stringify(last));
        if (env.TG_ADMIN_CHAT_ID && env.TG_BOT_TOKEN) {
          await tgSend(env, env.TG_ADMIN_CHAT_ID, last.ok
            ? "✅ <b>Агент на телефоне обновлён</b>" + (last.note ? "\n" + tgEsc(last.note) : "")
            : "❌ <b>Автообновление агента не применено</b>\n" + tgEsc(last.error || "без деталей"));
        }
        return jsonResponse({ ok: true });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка" }, 400);
      }
    }

    // Результат удалённой shell-команды с телефона.
    if (path === "/api/agent-command-result" && request.method === "POST") {
      try {
        const body = await request.json();
        if (!validSecret(env, body.secret)) return jsonResponse({ ok: false, error: "Нет доступа" }, 403);
        if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
        const id = String(body.id || "");
        const rec = await env.VALVEHUB_DB.get("agent_command:phone", { type: "json" });
        if (rec && rec.id === id) await env.VALVEHUB_DB.delete("agent_command:phone");
        const last = { id: id, cmd: (rec && rec.cmd) || "", exitCode: Number(body.exitCode) || 0,
          output: String(body.output || "").slice(0, 8000), at: Date.now() };
        await env.VALVEHUB_DB.put("agent_command_last", JSON.stringify(last));
        return jsonResponse({ ok: true });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка" }, 400);
      }
    }

    // Ноутбук возвращает результат оценки инвентаря.
    if (path === "/api/submit-result" && request.method === "POST") {
      try {
        const body = await request.json();
        if (!validSecret(env, body.secret)) {
          return jsonResponse({ ok: false, error: "Нет доступа" }, 403);
        }
        const jobId = (body.jobId || "").trim();
        if (!jobId) return jsonResponse({ ok: false, error: "Нет jobId" }, 400);
        if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
        const agent = body.agent === "pc" ? "pc" : "phone";
        const result = body.result || {};
        const queue = await readQueue(env);
        const job = queue.find(j => j.jobId === jobId);
        if (job && agent === "phone" && result.ok === false && result.retryable !== false) {
          // Телефон не смог (429 и т.п.) — не закрываем заявку, а передаём ПК-агенту.
          job.forPc = true;
          job.phoneError = String(result.error || "Ошибка на телефоне").slice(0, 200);
          job.takenBy = null;
          job.takenAt = 0;
          job.ts = Date.now();
          await env.VALVEHUB_DB.put("inventory_queue", JSON.stringify(queue));
          return jsonResponse({ ok: true, requeued: true });
        }
        if (job && job.type === "price" && result && result.ok && result.item) {
          const market = await loadMarket(env);
          result.item = finalizePriceItem(result.item, market);
          try {
            await env.VALVEHUB_DB.put(`price_cache:${job.appid}:${String(job.q || "").toLowerCase()}`, JSON.stringify({ ts: Date.now(), item: result.item }), { expirationTtl: 21600 });
          } catch (e) {}
        }
        if (agent === "pc") {
          result.source = "pc";
          if (job && job.phoneError) result.phoneError = job.phoneError;
        } else {
          result.source = "phone";
        }
        // Кэшируем успешный результат по steamid+appid: повторный ввод того же ID
        // в течение 10 минут отдаётся сразу, без нового похода в Steam.
        if (job && job.steamid && job.appid && result.ok === true) {
          try {
            await env.VALVEHUB_DB.put(
              `inv_cache_v2:${job.steamid}:${job.appid}`,
              JSON.stringify({ ts: Date.now(), data: result }),
              { expirationTtl: 900 }
            );
          } catch (e) {}
        }
        await env.VALVEHUB_DB.put(`result:${jobId}`, JSON.stringify(result), { expirationTtl: 900 });
        const nextQueue = queue.filter(j => j.jobId !== jobId);
        await env.VALVEHUB_DB.put("inventory_queue", JSON.stringify(nextQueue));
        return jsonResponse({ ok: true });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка" }, 400);
      }
    }

    // Ноутбук присылает свежие цены каталога (имя -> цена Steam в $).
    if (path === "/api/refresh-prices" && request.method === "POST") {
      try {
        const body = await request.json();
        if (!validSecret(env, body.secret)) {
          return jsonResponse({ ok: false, error: "Нет доступа" }, 403);
        }
        const prices = body.prices || {};
        const volumes = body.volumes || null;
        if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
        const ts = Date.now();
        // Частичное обновление: свежие имена получают freshTs, остальные цены
        // сохраняются как fallback и не считаются «живыми» на сайте.
        const freshNames = Array.isArray(body.freshNames)
          ? [...new Set(body.freshNames.filter(n => typeof n === "string" && Number(prices[n]) > 0))]
          : [];
        let record;
        if (freshNames.length) {
          const prev = (await env.VALVEHUB_DB.get("catalog_prices", { type: "json" })) || {};
          const mergedPrices = Object.assign({}, prev.prices || {}, prices);
          const mergedFresh = Object.assign({}, prev.freshTs || {});
          for (const n of freshNames) mergedFresh[n] = ts;
          record = { ts, prices: mergedPrices, freshTs: mergedFresh };
        } else {
          record = { ts, prices };
        }
        await env.VALVEHUB_DB.put("catalog_prices", JSON.stringify(record));
        if (volumes && typeof volumes === "object" && Object.keys(volumes).length > 0) {
          try {
            const prevV = await env.VALVEHUB_DB.get("catalog_volumes", { type: "json" });
            const merged = Object.assign({}, (prevV && prevV.volumes) || {}, volumes);
            await env.VALVEHUB_DB.put("catalog_volumes", JSON.stringify({ ts, volumes: merged }));
          } catch (e) {}
        }
        return jsonResponse({ ok: true, count: Object.keys(prices).length, fresh: freshNames.length });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка" }, 400);
      }
    }

    // Ноутбук присылает реальные цены сторонних площадок (Skinport).
    if (path === "/api/refresh-market" && request.method === "POST") {
      try {
        const body = await request.json();
        if (!validSecret(env, body.secret)) {
          return jsonResponse({ ok: false, error: "Нет доступа" }, 403);
        }
        const data = body.data || {};
        if (!data.prices || typeof data.prices !== "object") {
          return jsonResponse({ ok: false, error: "Нет цен" }, 400);
        }
        const incomingCount = Object.keys(data.prices).length;
        if (incomingCount < 500) {
          return jsonResponse({ ok: false, error: "Слишком мало цен (" + incomingCount + ") — не перезаписываю прошлые" }, 400);
        }
        if (Array.isArray(data.apps)) {
          const have = new Set(data.apps.map(String));
          if (!["730", "440", "570"].every(a => have.has(a))) {
            return jsonResponse({ ok: false, error: "Неполные данные Skinport (пришли только: " + data.apps.join(", ") + ") — не перезаписываю прошлые" }, 400);
          }
        }
        if (!env.VALVEHUB_DB) return jsonResponse({ ok: false, error: "Хранилище недоступно" }, 500);
        const marketRecord = {
          updated: data.updated || Date.now(),
          source: data.source || "skinport",
          prices: data.prices
        };
        if (data.phases && typeof data.phases === "object") marketRecord.phases = data.phases;
        await env.VALVEHUB_DB.put("catalog_market", JSON.stringify(marketRecord));
        return jsonResponse({ ok: true, count: Object.keys(data.prices).length });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка" }, 400);
      }
    }

    // Реальные цены маркета по списку имён (для калькулятора trade-up).
    if (path === "/api/market-prices" && request.method === "POST") {
      try {
        const body = await request.json();
        const names = Array.isArray(body.names) ? body.names.slice(0, 500).map(n => String(n)) : [];
        const market = await loadMarket(env);
        const prices = {};
        const phases = {};
        if (market) {
          for (const n of names) {
            const mm = marketFor(market, n);
            if (mm) prices[n] = mm;
            if (market.phases && market.phases[n]) phases[n] = market.phases[n];
          }
        }
        return jsonResponse({
          ok: true,
          source: market ? (market.source || "skinport") : null,
          updated: market ? market.updated : null,
          prices,
          phases
        });
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка запроса" }, 400);
      }
    }

    // 6. Telegram webhook (обновления от Telegram)
    if (path === "/api/telegram/webhook" && request.method === "POST") {
      if (env.TG_WEBHOOK_SECRET) {
        const got = request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "";
        if (got !== env.TG_WEBHOOK_SECRET) return jsonResponse({ ok: false }, 403);
      }
      try { await tgHandleUpdate(env, await request.json()); } catch (e) {}
      return jsonResponse({ ok: true });
    }

    if (path === "/api/telegram/info") {
      return jsonResponse({ ok: true, connected: !!env.TG_BOT_TOKEN, username: env.TG_BOT_USERNAME || null });
    }

    return jsonResponse({
      ok: true,
      service: "VALVE HUB API v1.6",
      endpoints: ["/api/dota-arcanas", "/api/prices", "/api/steam-search?q=...", "/api/steam-player?id=...", "/api/inventory?steamid=...&appid=730", "/api/verify-key", "/api/admin"]
    });
  },

  // Cron Trigger: проверка watchlist и отправка алертов в Telegram.
  async scheduled(event, env, ctx) {
    try { await runWatchAlerts(env); } catch (e) {}
    try { await runPriceHistorySnapshot(env); } catch (e) {}
    try { await runOpsHealthAlerts(env); } catch (e) {}
  }
};
