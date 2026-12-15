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

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const STEAM_HOST = "steamcommunity.com";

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
      const enriched = arcanas.map(item => {
        const netSteam = +(item.steam_usd * 0.87).toFixed(2);
        const bonusPct = +(((netSteam - item.market_usd) / item.market_usd) * 100).toFixed(1);
        return { ...item, net_steam_usd: netSteam, bonus_pct: bonusPct };
      });
      return jsonResponse({ ok: true, count: enriched.length, items: enriched });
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

      // Steam блокирует market-эндпоинты с IP Cloudflare, поэтому живой поиск
      // часто недоступен. В этом случае ищем предмет в локальном каталоге (KV),
      // который заполняется через админку и DEFAULT_ARCANAS.
      if (env.VALVEHUB_DB) {
        try {
          const saved = await env.VALVEHUB_DB.get("dota_arcanas", { type: "json" });
          const catalog = Array.isArray(saved) && saved.length ? saved : DEFAULT_ARCANAS;
          const ql = q.toLowerCase();
          const matches = catalog
            .filter(a => String(a.name || "").toLowerCase().includes(ql) || String(a.hero || "").toLowerCase().includes(ql))
            .slice(0, 6)
            .map(a => {
              const netSteam = +(a.steam_usd * 0.87).toFixed(2);
              const bonusPct = +(((netSteam - a.market_usd) / a.market_usd) * 100).toFixed(1);
              return { name: a.name, appid, listings: 0, steam_usd: a.steam_usd, market_usd: a.market_usd, net_steam_usd: netSteam, bonus_pct: bonusPct, live: false };
            });
          if (matches.length) return jsonResponse({ ok: true, items: matches, cached: true });
        } catch (e) {}
      }

      if (blocked) {
        return jsonResponse({ ok: false, error: "Steam ограничивает живые запросы с серверов Cloudflare. Попробуйте позже или используйте витрину аркан." }, 503);
      }
      return jsonResponse({ ok: false, error: "Предмет не найден на Steam Market. Укажите точное английское название (например: Dragonclaw Hook, Manifold Paradox)." }, 404);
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
        const resp = await fetch(xmlUrl, { headers: { "User-Agent": "Mozilla/5.0 VALVEHUB/1.5" } });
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
          headers: { "User-Agent": "Mozilla/5.0 VALVEHUB/1.5" }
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
        const code = (body.key || "").trim().toUpperCase();
        if (!code) return jsonResponse({ ok: false, error: "Введите ключ" }, 400);
        if (env.VALVEHUB_DB) {
          const record = await env.VALVEHUB_DB.get(`pro_key:${code}`, { type: "json" });
          if (record && record.active) return jsonResponse({ ok: true, plan: record.plan || "PRO", expires: record.expires || null });
        }
        return jsonResponse({ ok: false, error: "Неверный или уже использованный PRO-ключ" }, 403);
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
        if (body.action === "create_key" && env.VALVEHUB_DB) {
          const newKey = "VH-" + Math.random().toString(36).substring(2, 10).toUpperCase();
          await env.VALVEHUB_DB.put(`pro_key:${newKey}`, JSON.stringify({ active: true, plan: body.plan || "PRO", created: Date.now() }));
          return jsonResponse({ ok: true, key: newKey });
        }
        if (body.action === "save_arcanas" && Array.isArray(body.items) && env.VALVEHUB_DB) {
          await env.VALVEHUB_DB.put("dota_arcanas", JSON.stringify(body.items));
          return jsonResponse({ ok: true, count: body.items.length });
        }
        return jsonResponse({ ok: false, error: "Неизвестное действие" }, 400);
      } catch (e) {
        return jsonResponse({ ok: false, error: "Ошибка админ-запроса" }, 400);
      }
    }

    return jsonResponse({
      ok: true,
      service: "VALVE HUB API v1.5",
      endpoints: ["/api/dota-arcanas", "/api/prices", "/api/steam-search?q=...", "/api/steam-player?id=...", "/api/inventory?steamid=...&appid=730", "/api/verify-key", "/api/admin"]
    });
  }
};
