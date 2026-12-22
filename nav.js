const VH_API = "https://" + "valvehub-api.pepeeror.workers.dev";


window.VH = {
  api: VH_API,
  prices: null,

  // Загрузка живых цен с сервера (с кэшем на 5 минут в браузере)
  async getPrices() {
    if (this.prices) return this.prices;
    try {
      const cached = sessionStorage.getItem("vh_prices");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.ts < 5 * 60 * 1000) {
          this.prices = parsed.data;
          return this.prices;
        }
      }
      const res = await fetch(`${VH_API}/api/prices`);
      const data = await res.json();
      if (data && data.prices) {
        this.prices = data;
        sessionStorage.setItem("vh_prices", JSON.stringify({ ts: Date.now(), data }));
        return data;
      }
    } catch (e) {
      console.warn("VALVEHUB API offline, using fallback:", e);
    }
    return null;
  },

  // Проверка статуса PRO-доступа
  isPro() {
    if (localStorage.getItem("vh_pro_active") !== "1") return false;
    const exp = Number(localStorage.getItem("vh_pro_expires") || 0);
    if (exp && Date.now() > exp) {
      this.clearProAccess();
      return false;
    }
    return true;
  },

  clearProAccess() {
    ["vh_pro_active", "vh_pro_key", "vh_pro_expires", "vh_pro_plan", "valvehub_pro_unlocked"]
      .forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
  },

  // Перепроверка уже сохранённого доступа на сервере: если ключ отключили,
  // стираем локальную активацию. При сетевой ошибке не выкидываем пользователя.
  async validatePro() {
    if (localStorage.getItem("vh_pro_active") !== "1") return false;
    const key = (localStorage.getItem("vh_pro_key") || "").trim();
    if (!key) return this.isPro();
    try {
      const res = await fetch(`${VH_API}/api/key-info`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: key.toUpperCase() })
      });
      const data = await res.json();
      if (data && data.ok && data.valid) {
        if (data.plan) localStorage.setItem("vh_pro_plan", data.plan);
        if (data.expires) localStorage.setItem("vh_pro_expires", String(data.expires));
        else localStorage.removeItem("vh_pro_expires");
        return true;
      }
      if (data && data.valid === false) {
        this.clearProAccess();
        return false;
      }
    } catch (e) {}
    return this.isPro();
  },

  // Серверная активация одноразового PRO-ключа
  async activateKey(rawKey) {
    const key = (rawKey || "").trim().toUpperCase();
    if (!key) return { valid: false, error: "Введите ключ доступа" };
    try {
      const res = await fetch(`${VH_API}/api/verify-key`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key })
      });
      const data = await res.json();
      if (data && (data.ok || data.valid)) {
        localStorage.setItem("vh_pro_active", "1");
        localStorage.setItem("vh_pro_key", key);
        localStorage.setItem("vh_pro_expires", data.expires ? String(data.expires) : "");
        localStorage.setItem("vh_pro_plan", data.plan || "");
      }
      return data;
    } catch (e) {
      return { valid: false, error: "Нет связи с сервером проверки" };
    }
  },

  // Живой каталог с ценами (кэш 5 минут в рамках вкладки)
  async getCatalog(game, force) {
    const key = "vh_catalog_" + (game || "all");
    if (!force) {
      try {
        const cached = sessionStorage.getItem(key);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Date.now() - parsed.ts < 5 * 60 * 1000) return parsed.data;
        }
      } catch (e) {}
    }
    try {
      const res = await fetch(`${VH_API}/api/catalog${game ? "?game=" + encodeURIComponent(game) : ""}`);
      const data = await res.json();
      if (data && data.ok) {
        try { sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data })); } catch (e) {}
        return data;
      }
    } catch (e) {
      console.warn("VALVEHUB catalog offline:", e);
    }
    return null;
  },

  // Трекинг посещаемости страницы (админку не учитываем)
  trackPage() {
    const page = location.pathname.split("/").pop() || "index.html";
    if (page === "admin" || page === "admin.html") return;
    fetch(`${VH_API}/api/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ page })
    }).catch(() => {});
  }
};

// ============================================================
// МЕНЮ НАВИГАЦИИ (общее для всех страниц)
// Раньше <ul class="nav-links"> оставался пустым — по сайту
// нельзя было ходить. Теперь ссылки строятся автоматически,
// а текущая страница подсвечивается.
// ============================================================
const NAV_ITEMS = [
  { href: "index.html", label: "Главная" },
  { href: "steam-topup.html", label: "Steam" },
  { href: "cs2-config.html", label: "CS2" },
  { href: "dota2-tools.html", label: "Dota 2" },
  { href: "tf2-converter.html", label: "TF2" },
  { href: "inventory-value.html", label: "Инвентарь" },
  { href: "tradeup-scan.html", label: "Trade-up скан" },
  { href: "portfolio.html", label: "Портфель" },
  { href: "watchlist.html", label: "Алерты" },
  { href: "pro.html", label: "PRO+" },
  { href: "https://t.me/valvehub_news", label: "Telegram", external: true }
];

function buildNav() {
  const ul = document.querySelector(".nav-links");
  if (!ul) return; // на страницах без шапки (dota2-pro-scanner) меню просто не строится
  const current = location.pathname.split("/").pop() || "index.html";
  ul.innerHTML = NAV_ITEMS.map(item => {
    const active = !item.external && item.href === current ? ' class="active"' : "";
    const external = item.external ? ' target="_blank" rel="noopener"' : "";
    return '<li><a href="' + item.href + '"' + active + external + '>' + item.label + '</a></li>';
  }).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  buildNav();
  window.VH.trackPage();

  // Ссылка на Telegram-канал во всех футерах (общий nav.js).
  document.querySelectorAll("footer").forEach(footer => {
    if (footer.querySelector('a[href="https://t.me/valvehub_news"]')) return;
    const p = document.createElement("p");
    p.style.marginTop = "8px";
    p.innerHTML = '<a href="https://t.me/valvehub_news" target="_blank" rel="noopener" style="color:var(--accent, #3b82f6);">Telegram-канал VALVE HUB →</a>';
    footer.appendChild(p);
  });

  // Автоматическое обновление бейджей PRO в шапке
  const proBadge = document.getElementById("nav-pro-status");
  if (proBadge && window.VH.isPro()) {
    proBadge.textContent = "PRO АКТИВЕН";
    proBadge.style.color = "#4ade80";
  }
});
