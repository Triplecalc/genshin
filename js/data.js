(function (global) {
  const CRM = (global.GenshinCRM = global.GenshinCRM || {});

  const ELEMENTS = {
    Pyro: { hex: "#E06C5A", label: "Пиро" },
    Hydro: { hex: "#4A9CE6", label: "Гидро" },
    Cryo: { hex: "#7CD1E8", label: "Крио" },
    Electro: { hex: "#A776E6", label: "Электро" },
    Anemo: { hex: "#5CC7A3", label: "Анемо" },
    Geo: { hex: "#DFB553", label: "Гео" },
    Dendro: { hex: "#82C957", label: "Дендро" },
  };

  const SERVERS = {
    europe: { code: "EU", label: "Europe (UTC+1)", offsetHours: 1, uidPrefix: "7" },
    asia: { code: "ASIA", label: "Asia (UTC+8)", offsetHours: 8, uidPrefix: "8" },
    america: { code: "NA", label: "America (UTC-5)", offsetHours: -5, uidPrefix: "6" },
    tw_hk_mo: { code: "TW", label: "TW / HK / MO (UTC+8)", offsetHours: 8, uidPrefix: "9" },
  };

  const MAP_PROVIDERS = {
    appsample: {
      id: "appsample",
      name: "Appsample Map",
      badge: "Лучше всего встраивается",
      url: "https://genshin-impact-map.appsample.com/",
      desc: "Популярная интерактивная карта с подсказками и комментариями игроков. Отлично работает прямо внутри вкладки.",
    },
    hoyolab: {
      id: "hoyolab",
      name: "Официальная HoYoLAB",
      badge: "Официальная",
      url: "https://act.hoyolab.com/ys/app/interactive-map/index.html",
      desc: "Официальная карта HoYoverse с синхронизацией меток. Если браузер блокирует iframe, откройте её кнопкой «Мини-окно».",
    },
    mapgenie: {
      id: "mapgenie",
      name: "MapGenie Teyvat",
      badge: "Альтернатива",
      url: "https://mapgenie.io/genshin-impact/maps/teyvat",
      desc: "Удобные фильтры по руде, диковинкам и маршрутам фарма артефактов.",
    },
  };

  // Official open HD icon IDs on Enka.Network / Ambr.top CDN
  const HD_ICON_IDS = {
    resin: "UI_ItemIcon_210",
    condensed_resin: "UI_ItemIcon_220007",
    teapot: "UI_ItemIcon_204",
    transformer: "UI_ItemIcon_220021",
    crystalfly_trap: "UI_ItemIcon_220085",
    primogem: "UI_ItemIcon_201",
    fate: "UI_ItemIcon_223",
    expedition: "UI_Icon_Activity_Expedition",
    abyss: "UI_Icon_Tower",
  };

  // Role tags help the Team Rebuilder assemble genuinely stronger teams
  // roles: "dps" | "subdps" | "support" | "healer" | "shielder" | "anemo_shred" | "battery"
  const CHARACTER_META = {
    10000002: { name: "Аяка", element: "Cryo", rarity: 5, icon: "UI_AvatarIcon_Ayaka", roles: ["dps"], erNeed: 135 },
    10000003: { name: "Джинн", element: "Anemo", rarity: 5, icon: "UI_AvatarIcon_Qin", roles: ["healer", "anemo_shred"], erNeed: 170 },
    10000005: { name: "Путешественник", element: "Dendro", rarity: 5, icon: "UI_AvatarIcon_PlayerBoy", roles: ["subdps", "support"], erNeed: 190 },
    10000007: { name: "Путешественница", element: "Dendro", rarity: 5, icon: "UI_AvatarIcon_PlayerGirl", roles: ["subdps", "support"], erNeed: 190 },
    10000016: { name: "Дилюк", element: "Pyro", rarity: 5, icon: "UI_AvatarIcon_Diluc", roles: ["dps"], erNeed: 110 },
    10000022: { name: "Венти", element: "Anemo", rarity: 5, icon: "UI_AvatarIcon_Venti", roles: ["anemo_shred", "support"], erNeed: 160 },
    10000023: { name: "Сян Лин", element: "Pyro", rarity: 4, icon: "UI_AvatarIcon_Xiangling", roles: ["subdps"], erNeed: 190 },
    10000025: { name: "Син Цю", element: "Hydro", rarity: 4, icon: "UI_AvatarIcon_Xingqiu", roles: ["subdps", "support"], erNeed: 185 },
    10000026: { name: "Сяо", element: "Anemo", rarity: 5, icon: "UI_AvatarIcon_Xiao", roles: ["dps"], erNeed: 130 },
    10000030: { name: "Чжун Ли", element: "Geo", rarity: 5, icon: "UI_AvatarIcon_Zhongli", roles: ["shielder", "support"], erNeed: 110 },
    10000031: { name: "Фишль", element: "Electro", rarity: 4, icon: "UI_AvatarIcon_Fischl", roles: ["subdps", "battery"], erNeed: 120 },
    10000032: { name: "Беннет", element: "Pyro", rarity: 4, icon: "UI_AvatarIcon_Bennett", roles: ["healer", "support", "battery"], erNeed: 200 },
    10000033: { name: "Тарталья", element: "Hydro", rarity: 5, icon: "UI_AvatarIcon_Tartaglia", roles: ["dps"], erNeed: 125 },
    10000037: { name: "Гань Юй", element: "Cryo", rarity: 5, icon: "UI_AvatarIcon_Ganyu", roles: ["dps", "subdps"], erNeed: 120 },
    10000038: { name: "Альбедо", element: "Geo", rarity: 5, icon: "UI_AvatarIcon_Albedo", roles: ["subdps"], erNeed: 110 },
    10000039: { name: "Диона", element: "Cryo", rarity: 4, icon: "UI_AvatarIcon_Diona", roles: ["shielder", "healer", "battery"], erNeed: 180 },
    10000041: { name: "Мона", element: "Hydro", rarity: 5, icon: "UI_AvatarIcon_Mona", roles: ["support"], erNeed: 200 },
    10000042: { name: "Кэ Цин", element: "Electro", rarity: 5, icon: "UI_AvatarIcon_Keqing", roles: ["dps"], erNeed: 110 },
    10000043: { name: "Сахароза", element: "Anemo", rarity: 4, icon: "UI_AvatarIcon_Sucrose", roles: ["anemo_shred", "support"], erNeed: 160 },
    10000045: { name: "Розария", element: "Cryo", rarity: 4, icon: "UI_AvatarIcon_Rosaria", roles: ["subdps", "battery"], erNeed: 145 },
    10000046: { name: "Ху Тао", element: "Pyro", rarity: 5, icon: "UI_AvatarIcon_Hutao", roles: ["dps"], erNeed: 110 },
    10000047: { name: "Кадзуха", element: "Anemo", rarity: 5, icon: "UI_AvatarIcon_Kazuha", roles: ["anemo_shred", "support"], erNeed: 165 },
    10000049: { name: "Ёимия", element: "Pyro", rarity: 5, icon: "UI_AvatarIcon_Yoimiya", roles: ["dps"], erNeed: 110 },
    10000051: { name: "Эола", element: "Cryo", rarity: 5, icon: "UI_AvatarIcon_Eula", roles: ["dps"], erNeed: 135 },
    10000052: { name: "Райдэн", element: "Electro", rarity: 5, icon: "UI_AvatarIcon_Shougun", roles: ["dps", "battery", "subdps"], erNeed: 220 },
    10000054: { name: "Кокоми", element: "Hydro", rarity: 5, icon: "UI_AvatarIcon_Kokomi", roles: ["healer", "support"], erNeed: 165 },
    10000057: { name: "Итто", element: "Geo", rarity: 5, icon: "UI_AvatarIcon_Itto", roles: ["dps"], erNeed: 130 },
    10000058: { name: "Яэ Мико", element: "Electro", rarity: 5, icon: "UI_AvatarIcon_Yae", roles: ["subdps", "dps"], erNeed: 135 },
    10000060: { name: "Е Лань", element: "Hydro", rarity: 5, icon: "UI_AvatarIcon_Yelan", roles: ["subdps", "support"], erNeed: 175 },
    10000063: { name: "Шэнь Хэ", element: "Cryo", rarity: 5, icon: "UI_AvatarIcon_Shenhe", roles: ["support"], erNeed: 175 },
    10000065: { name: "Куки Синобу", element: "Electro", rarity: 4, icon: "UI_AvatarIcon_Shinobu", roles: ["healer", "subdps"], erNeed: 115 },
    10000066: { name: "Аято", element: "Hydro", rarity: 5, icon: "UI_AvatarIcon_Ayato", roles: ["dps"], erNeed: 130 },
    10000069: { name: "Тигнари", element: "Dendro", rarity: 5, icon: "UI_AvatarIcon_Tighnari", roles: ["dps"], erNeed: 120 },
    10000070: { name: "Нилу", element: "Hydro", rarity: 5, icon: "UI_AvatarIcon_Nilou", roles: ["support", "subdps"], erNeed: 120 },
    10000071: { name: "Сайно", element: "Electro", rarity: 5, icon: "UI_AvatarIcon_Cyno", roles: ["dps"], erNeed: 135 },
    10000073: { name: "Нахида", element: "Dendro", rarity: 5, icon: "UI_AvatarIcon_Nahida", roles: ["subdps", "support"], erNeed: 125 },
    10000075: { name: "Странник", element: "Anemo", rarity: 5, icon: "UI_AvatarIcon_Wanderer", roles: ["dps"], erNeed: 115 },
    10000076: { name: "Фарузан", element: "Anemo", rarity: 4, icon: "UI_AvatarIcon_Faruzan", roles: ["support"], erNeed: 220 },
    10000078: { name: "Аль-Хайтам", element: "Dendro", rarity: 5, icon: "UI_AvatarIcon_Alhatham", roles: ["dps"], erNeed: 130 },
    10000080: { name: "Мика", element: "Cryo", rarity: 4, icon: "UI_AvatarIcon_Mika", roles: ["healer", "support"], erNeed: 185 },
    10000082: { name: "Бай Чжу", element: "Dendro", rarity: 5, icon: "UI_AvatarIcon_Baizhuer", roles: ["healer", "shielder"], erNeed: 180 },
    10000084: { name: "Лини", element: "Pyro", rarity: 5, icon: "UI_AvatarIcon_Liney", roles: ["dps"], erNeed: 120 },
    10000086: { name: "Ризли", element: "Cryo", rarity: 5, icon: "UI_AvatarIcon_Wriothesley", roles: ["dps"], erNeed: 115 },
    10000087: { name: "Нёвиллет", element: "Hydro", rarity: 5, icon: "UI_AvatarIcon_Neuvillette", roles: ["dps"], erNeed: 120 },
    10000089: { name: "Фурина", element: "Hydro", rarity: 5, icon: "UI_AvatarIcon_Furina", roles: ["subdps", "support"], erNeed: 175 },
    10000090: { name: "Шеврёз", element: "Pyro", rarity: 4, icon: "UI_AvatarIcon_Chevreuse", roles: ["healer", "support"], erNeed: 140 },
    10000091: { name: "Навия", element: "Geo", rarity: 5, icon: "UI_AvatarIcon_Navia", roles: ["dps"], erNeed: 125 },
    10000093: { name: "Сянь Юнь", element: "Anemo", rarity: 5, icon: "UI_AvatarIcon_Liuyun", roles: ["healer", "anemo_shred", "support"], erNeed: 175 },
    10000094: { name: "Тиори", element: "Geo", rarity: 5, icon: "UI_AvatarIcon_Chiori", roles: ["subdps"], erNeed: 115 },
    10000096: { name: "Арлекино", element: "Pyro", rarity: 5, icon: "UI_AvatarIcon_Arlecchino", roles: ["dps"], erNeed: 110 },
    10000098: { name: "Клоринда", element: "Electro", rarity: 5, icon: "UI_AvatarIcon_Clorinde", roles: ["dps"], erNeed: 115 },
    10000099: { name: "Эмилия", element: "Dendro", rarity: 5, icon: "UI_AvatarIcon_Emilie", roles: ["subdps"], erNeed: 125 },
    10000101: { name: "Кинич", element: "Dendro", rarity: 5, icon: "UI_AvatarIcon_Kinich", roles: ["dps"], erNeed: 115 },
    10000102: { name: "Муалани", element: "Hydro", rarity: 5, icon: "UI_AvatarIcon_Mualani", roles: ["dps"], erNeed: 115 },
    10000103: { name: "Шилонен", element: "Geo", rarity: 5, icon: "UI_AvatarIcon_Xilonen", roles: ["healer", "support", "anemo_shred"], erNeed: 165 },
    10000104: { name: "Часка", element: "Anemo", rarity: 5, icon: "UI_AvatarIcon_Chasca", roles: ["dps"], erNeed: 115 },
    10000106: { name: "Мавуика", element: "Pyro", rarity: 5, icon: "UI_AvatarIcon_Mavuika", roles: ["dps", "subdps"], erNeed: 100 },
    10000107: { name: "Ситлали", element: "Cryo", rarity: 5, icon: "UI_AvatarIcon_Citlali", roles: ["shielder", "support"], erNeed: 160 },
  };

  const SLOT_LABELS = {
    flower: "Цветок",
    plume: "Перо",
    sands: "Часы",
    goblet: "Кубок",
    circlet: "Корона",
  };

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function detectServerFromUid(uid) {
    const clean = String(uid || "").replace(/\D/g, "");
    if (!clean) return null;
    if (clean.startsWith("6")) return "america";
    if (clean.startsWith("7")) return "europe";
    if (clean.startsWith("8") || clean.startsWith("18")) return "asia";
    if (clean.startsWith("9")) return "tw_hk_mo";
    return null;
  }

  function formatDuration(totalSec, showSeconds) {
    const s = Math.max(0, Math.floor(totalSec));
    if (s === 0) return "Готово!";
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (d > 0) return `${d} дн ${h} ч`;
    if (h > 0) {
      return showSeconds
        ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
        : `${h} ч ${m} мин`;
    }
    return showSeconds
      ? `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
      : `${m} мин ${sec} сек`;
  }

  function formatClockTime(unixSec) {
    const d = new Date(unixSec * 1000);
    return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  }

  function getCvRating(cv) {
    if (cv >= 40) return { label: "Топ-тир", color: "text-gold" };
    if (cv >= 30) return { label: "Отлично", color: "text-ok" };
    if (cv >= 20) return { label: "Норма", color: "text-resin" };
    return { label: "Слабо", color: "text-txt-muted" };
  }

  function getSvgIcon(kind, size) {
    const sz = size || 24;
    const map = {
      resin: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><path d="M21.5 5.5C15.5 6 11 10.9 11 17C11 22.8 15.5 27.5 21.3 28C14.1 28.8 7 23.6 6.2 16.4C5.4 9.2 10.6 3.5 18 3.5C19.3 3.5 20.5 4.2 21.5 5.5Z" fill="#5DA9E9" stroke="#D8F0FF" stroke-width="1.2"/><path d="M21 10L22.6 13.4L26 15L22.6 16.6L21 20L19.4 16.6L16 15L19.4 13.4L21 10Z" fill="#ECEFF4"/></svg>`,
      condensed_resin: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><polygon points="16,3 27,12 22,28 10,28 5,12" fill="#4A9CE6" fill-opacity="0.28" stroke="#7CD1E8" stroke-width="1.6"/><polygon points="16,7 23,14 16,25 9,14" fill="#5DA9E9" stroke="#D8F0FF" stroke-width="1"/><circle cx="16" cy="15" r="2.2" fill="#ECEFF4"/></svg>`,
      teapot: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="12" fill="#D3BC8E" fill-opacity="0.18" stroke="#D3BC8E" stroke-width="1.6"/><circle cx="16" cy="16" r="8.5" stroke="#DFB553" stroke-width="1" stroke-dasharray="2 2"/><rect x="12.5" y="12.5" width="7" height="7" rx="1" transform="rotate(45 16 16)" fill="#D3BC8E"/><rect x="14.3" y="14.3" width="3.4" height="3.4" transform="rotate(45 16 16)" fill="#161B24"/></svg>`,
      transformer: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><polygon points="16,3 28,10 28,22 16,29 4,22 4,10" fill="#1E2532" stroke="#D3BC8E" stroke-width="1.5"/><polygon points="16,8 23,16 16,24 9,16" fill="#5DA9E9" fill-opacity="0.35" stroke="#7CD1E8" stroke-width="1.2"/><circle cx="16" cy="16" r="3" fill="#D3BC8E"/></svg>`,
      crystalfly_trap: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><rect x="5" y="5" width="22" height="22" rx="6" fill="#1E2532" stroke="#D3BC8E" stroke-width="1.5"/><path d="M16 15C13 10 8.5 10.5 9 14.5C9.5 17.5 13 17.5 16 16Z" fill="#7CD1E8"/><path d="M16 15C19 10 23.5 10.5 23 14.5C22.5 17.5 19 17.5 16 16Z" fill="#7CD1E8"/><path d="M16 16.5C13.5 17.5 10.5 19.5 11.5 22C12.5 23.5 15 21.5 16 18.5Z" fill="#5DA9E9"/><path d="M16 16.5C18.5 17.5 21.5 19.5 20.5 22C19.5 23.5 17 21.5 16 18.5Z" fill="#5DA9E9"/><circle cx="16" cy="16" r="1.8" fill="#ECEFF4"/></svg>`,
      expedition: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="11.5" stroke="#D3BC8E" stroke-width="1.5" fill="#D3BC8E" fill-opacity="0.1"/><polygon points="16,7 19.5,16 16,25 12.5,16" fill="#D3BC8E"/><polygon points="16,7 19.5,16 16,16" fill="#ECEFF4"/></svg>`,
      garden: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><path d="M16 26V14" stroke="#82C957" stroke-width="2" stroke-linecap="round"/><path d="M16 15C16 10 21 7 25 8C25 13 21 16 16 15Z" fill="#82C957"/><path d="M16 18C16 13 11 10 7 11C7 16 11 19 16 18Z" fill="#5CC7A3"/><path d="M10 26H22" stroke="#D3BC8E" stroke-width="1.8" stroke-linecap="round"/></svg>`,
      boss: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><path d="M6 22L8 10L13 15L16 7L19 15L24 10L26 22H6Z" fill="#A776E6" fill-opacity="0.3" stroke="#A776E6" stroke-width="1.6" stroke-linejoin="round"/><circle cx="16" cy="18" r="2" fill="#D3BC8E"/></svg>`,
      abyss: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="11" stroke="#A776E6" stroke-width="1.5" fill="#A776E6" fill-opacity="0.14"/><path d="M16 7L18.5 13.5L25 16L18.5 18.5L16 25L13.5 18.5L7 16L13.5 13.5L16 7Z" fill="#A776E6"/><circle cx="16" cy="16" r="2.2" fill="#ECEFF4"/></svg>`,
      theater: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><rect x="5" y="7" width="22" height="18" rx="4" fill="#E06C5A" fill-opacity="0.16" stroke="#D3BC8E" stroke-width="1.5"/><path d="M11 13H21M11 19H17" stroke="#D3BC8E" stroke-width="1.6" stroke-linecap="round"/><circle cx="20.5" cy="19" r="1.5" fill="#E06C5A"/></svg>`,
      primogem: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><path d="M16 3L20.5 11.5L29 16L20.5 20.5L16 29L11.5 20.5L3 16L11.5 11.5L16 3Z" fill="#5DA9E9" fill-opacity="0.32" stroke="#D3BC8E" stroke-width="1.5"/><path d="M16 8L18.5 13.5L24 16L18.5 18.5L16 24L13.5 18.5L8 16L13.5 13.5L16 8Z" fill="#ECEFF4"/></svg>`,
      fate: `<svg width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="10.5" fill="#A776E6" fill-opacity="0.22" stroke="#D3BC8E" stroke-width="1.5"/><path d="M16 7L18.2 13.8L25 16L18.2 18.2L16 25L13.8 18.2L7 16L13.8 13.8L16 7Z" fill="#7CD1E8"/></svg>`,
    };
    return map[kind] || map.primogem;
  }

  /**
   * Renders HD official icon from Enka/Ambr CDN when Showcase + HD Icons are enabled,
   * automatically falling back to crisp custom Genshin-styled SVG if offline or in Bunker mode.
   */
  function renderGameIcon(kind, size, useHd) {
    const sz = size || 24;
    const svg = getSvgIcon(kind, sz);
    const uiId = HD_ICON_IDS[kind];
    if (!useHd || !uiId) {
      return `<span class="inline-flex items-center justify-center shrink-0" style="width:${sz}px;height:${sz}px">${svg}</span>`;
    }
    const primaryUrl = `https://enka.network/ui/${uiId}.png`;
    const fallbackUrl = `https://api.ambr.top/assets/UI/${uiId}.png`;
    return `<span class="inline-flex items-center justify-center shrink-0 relative" style="width:${sz}px;height:${sz}px">
      <img src="${primaryUrl}" width="${sz}" height="${sz}" alt="${kind}" class="object-contain select-none"
        onerror="if(!this.dataset.tried){this.dataset.tried='1';this.src='${fallbackUrl}';}else{this.style.display='none';this.nextElementSibling.style.display='inline-flex';}" />
      <span style="display:none;width:${sz}px;height:${sz}px" class="items-center justify-center">${svg}</span>
    </span>`;
  }

  function renderCharAvatar(ch, size, useHd) {
    const sz = size || 40;
    const elem = ELEMENTS[ch.element] || ELEMENTS.Anemo;
    const initials = escapeHtml((ch.name || "?").slice(0, 2).toUpperCase());
    if (useHd && ch.iconName) {
      const url1 = `https://enka.network/ui/${ch.iconName}.png`;
      const url2 = `https://api.ambr.top/assets/UI/${ch.iconName}.png`;
      return `<div class="rounded-xl overflow-hidden bg-canvas flex items-center justify-center shrink-0 border" style="width:${sz}px;height:${sz}px;border-color:${elem.hex}">
        <img src="${url1}" alt="${escapeHtml(ch.name)}" class="w-full h-full object-cover"
          onerror="if(!this.dataset.t){this.dataset.t='1';this.src='${url2}';}else{this.style.display='none';this.nextElementSibling.style.display='flex';}" />
        <span style="display:none;color:${elem.hex}" class="text-xs font-bold items-center justify-center w-full h-full">${initials}</span>
      </div>`;
    }
    return `<div class="rounded-xl bg-canvas flex items-center justify-center shrink-0 border" style="width:${sz}px;height:${sz}px;border-color:${elem.hex}">
      <span class="text-xs font-bold" style="color:${elem.hex}">${initials}</span>
    </div>`;
  }

  function inferRolesByName(name, element) {
    const lower = String(name || "").toLowerCase();
    for (const key in CHARACTER_META) {
      if (CHARACTER_META[key].name.toLowerCase() === lower) {
        return CHARACTER_META[key];
      }
    }
    return {
      name,
      element: element || "Anemo",
      rarity: 5,
      icon: null,
      roles: element === "Anemo" ? ["anemo_shred", "support"] : ["subdps"],
      erNeed: 140,
    };
  }

  CRM.Data = {
    ELEMENTS,
    SERVERS,
    MAP_PROVIDERS,
    HD_ICON_IDS,
    CHARACTER_META,
    SLOT_LABELS,
    escapeHtml,
    detectServerFromUid,
    formatDuration,
    formatClockTime,
    getCvRating,
    getSvgIcon,
    renderGameIcon,
    renderCharAvatar,
    inferRolesByName,
  };
})(window);
