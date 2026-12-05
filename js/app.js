(function (global) {
  const CRM = (global.GenshinCRM = global.GenshinCRM || {});
  const { escapeHtml, formatDuration, formatClockTime, renderGameIcon, renderCharAvatar, getCvRating, ELEMENTS, SERVERS, MAP_PROVIDERS, SLOT_LABELS } = CRM.Data;

  let activeTab = "dashboard";
  let selectedCharId = null;
  let rosterElemFilter = "ALL";
  let theaterChartInstance = null;
  let mapPopoutRef = null;

  function showToast(msg, isError) {
    const host = document.getElementById("toast-root");
    if (!host) return;
    const el = document.createElement("div");
    el.className = `toast-enter pointer-events-auto px-4 py-2.5 rounded-xl text-xs font-medium shadow-xl border ${
      isError
        ? "bg-elevated border-crit/50 text-crit"
        : "bg-elevated border-gold/40 text-txt-primary"
    }`;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  function closeModal() {
    const mr = document.getElementById("modal-root");
    if (mr) mr.innerHTML = "";
  }

  function openModal(html) {
    const mr = document.getElementById("modal-root");
    if (!mr) return;
    mr.innerHTML = `
      <div id="modal-backdrop" class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="crm-elevated w-full max-w-lg max-h-[88vh] overflow-y-auto p-5 shadow-2xl" onclick="event.stopPropagation()">
          ${html}
        </div>
      </div>
    `;
    document.getElementById("modal-backdrop")?.addEventListener("click", closeModal);
    refreshIcons();
  }

  function refreshIcons() {
    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }
  }

  function useHd() {
    const s = CRM.Storage.getState().settings;
    return s.securityMode === "showcase" && s.useHdIcons;
  }

  function openMapPopout(providerId) {
    const st = CRM.Storage.getState();
    const pid = providerId || st.settings.mapProvider || "appsample";
    const prov = MAP_PROVIDERS[pid] || MAP_PROVIDERS.appsample;
    if (mapPopoutRef && !mapPopoutRef.closed) {
      mapPopoutRef.location.href = prov.url;
      mapPopoutRef.focus();
      return;
    }
    mapPopoutRef = window.open(
      prov.url,
      "GenshinInteractiveMap",
      "width=1220,height=800,menubar=no,toolbar=no,location=yes,status=no"
    );
  }

  // -------------------------------------------------------
  // Top Header + Sidebar Shell
  // -------------------------------------------------------
  function renderHeader(st, prof, comp) {
    const isBunker = st.settings.securityMode === "bunker";
    const now = Math.floor(Date.now() / 1000);
    const dndActive = st.settings.dndUntilTs && st.settings.dndUntilTs > now;
    const srv = SERVERS[prof.serverRegion] || SERVERS.europe;
    const perm = CRM.Notifications.getPermissionStatus();

    const profileOptions = st.profiles
      .map((p) => {
        const s = SERVERS[p.serverRegion] || SERVERS.europe;
        const uidTag = p.uid ? ` · ${p.uid}` : " · без UID";
        return `<option value="${escapeHtml(p.id)}" ${p.id === prof.id ? "selected" : ""}>${escapeHtml(p.name)} (${s.code}${uidTag})</option>`;
      })
      .join("");

    return `
      <header class="h-14 shrink-0 bg-surface/95 border-b border-white/[0.07] px-4 flex items-center justify-between gap-3 select-none">
        <div class="flex items-center gap-3 min-w-0">
          <div class="flex items-center gap-2 shrink-0">
            <img src="./assets/icon.svg" alt="logo" class="w-7 h-7 rounded-lg" />
            <div class="leading-tight">
              <div class="font-bold text-sm tracking-wide text-txt-primary">
                GENSHIN <span class="text-gold">CRM</span>
              </div>
              <div class="text-[10px] text-txt-muted font-mono-num">Web Edition · Local First</div>
            </div>
          </div>

          <!-- Profile Switcher -->
          <div class="flex items-center gap-1.5 ml-2 pl-3 border-l border-white/10 min-w-0">
            <select id="profile-switcher" class="crm-input py-1.5 px-2.5 text-xs font-medium max-w-[240px] truncate" title="Переключить аккаунт / сервер">
              ${profileOptions}
            </select>
            <button id="btn-open-profiles" class="btn-ghost px-2.5 py-1.5 text-xs flex items-center gap-1.5 shrink-0" title="Управление профилями и UID">
              <i data-lucide="user-cog" class="w-3.5 h-3.5 text-gold"></i>
              <span class="hidden md:inline">Профили</span>
            </button>
          </div>

          <button id="btn-mode-pill" class="hidden lg:flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full border transition shrink-0 ${
            isBunker
              ? "bg-ok/10 border-ok/35 text-ok hover:bg-ok/20"
              : "bg-resin/10 border-resin/35 text-resin hover:bg-resin/20"
          }">
            <i data-lucide="${isBunker ? "shield-check" : "globe"}" class="w-3.5 h-3.5"></i>
            <span>${isBunker ? "Бункер · Локально" : "Витрина · Enka API"}</span>
          </button>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <button id="btn-top-map" class="btn-ghost px-2.5 py-1.5 text-xs flex items-center gap-1.5" title="Открыть карту в отдельном мини-окне (Alt+M)">
            <i data-lucide="map" class="w-3.5 h-3.5 text-gold"></i>
            <span class="hidden sm:inline">Карта</span>
            <kbd class="hidden xl:inline text-[10px] font-mono-num text-txt-muted bg-black/30 px-1 rounded">Alt+M</kbd>
          </button>

          <button id="btn-top-widget" class="btn-ghost px-2.5 py-1.5 text-xs flex items-center gap-1.5" title="Плавающий мини-виджет поверх экрана (PiP)">
            <i data-lucide="picture-in-picture-2" class="w-3.5 h-3.5 text-resin"></i>
            <span class="hidden sm:inline">Виджет</span>
          </button>

          <button id="btn-top-push" class="btn-ghost px-2.5 py-1.5 text-xs flex items-center gap-1.5 ${
            perm === "granted" ? "border-ok/35 text-ok" : "border-warn/40 text-warn"
          }" title="${perm === "granted" ? "Системные пуши активны" : "Нажмите, чтобы включить пуши Windows"}">
            <i data-lucide="${perm === "granted" ? "bell-ring" : "bell"}" class="w-3.5 h-3.5"></i>
            <span class="hidden md:inline">${perm === "granted" ? "Пуши ВКЛ" : "Включить пуши"}</span>
          </button>

          <button id="btn-top-dnd" class="btn-ghost p-1.5 ${dndActive ? "border-warn/50 text-warn bg-warn/10" : "text-txt-muted"}" title="${dndActive ? "Выключить режим тишины" : "Пауза уведомлений на 2 часа"}">
            <i data-lucide="${dndActive ? "bell-off" : "moon"}" class="w-4 h-4"></i>
          </button>
        </div>
      </header>
    `;
  }

  function renderSidebar(st, prof, comp) {
    const readyCount = [
      comp.resinCurrent >= st.settings.resinWarnThreshold,
      comp.teapotCurrent >= (comp.teapotCap * st.settings.teapotWarnPercent) / 100,
      comp.transformerRemSec === 0,
      comp.crystalflyTrapRemSec === 0,
      comp.expeditionRemSec === 0,
      comp.gardenRemSec === 0,
    ].filter(Boolean).length;

    const srv = SERVERS[prof.serverRegion] || SERVERS.europe;

    const items = [
      { id: "dashboard", label: "Дашборд", icon: "layout-dashboard", badge: readyCount > 0 ? readyCount : null },
      { id: "map", label: "Карта Тейвата", icon: "map" },
      { id: "roster", label: "Ростер и UID", icon: "users", badge: prof.characters.length || null },
      { id: "teams", label: "Анализ отрядов", icon: "swords" },
      { id: "farm", label: "Фарм и Крутки", icon: "calendar-clock" },
      { id: "settings", label: "Настройки", icon: "settings" },
    ];

    return `
      <aside class="w-56 shrink-0 bg-surface border-r border-white/[0.07] p-3 flex flex-col justify-between select-none hidden sm:flex">
        <nav class="space-y-1">
          ${items
            .map(
              (it) => `
            <button data-nav="${it.id}" class="nav-btn ${activeTab === it.id ? "active" : ""}">
              <span class="flex items-center gap-2.5">
                <i data-lucide="${it.icon}" class="w-4 h-4"></i>
                <span>${it.label}</span>
              </span>
              ${
                it.badge !== null && it.badge !== undefined
                  ? `<span class="text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded-full ${
                      it.id === "dashboard"
                        ? "bg-gold/20 text-gold border border-gold/40"
                        : "bg-white/5 text-txt-muted"
                    }">${it.badge}</span>`
                  : ""
              }
            </button>`
            )
            .join("")}
        </nav>

        <div class="space-y-2">
          <div class="p-3 rounded-xl bg-canvas/85 border border-white/[0.06] space-y-1.5 text-[11px]">
            <div class="flex items-center justify-between">
              <span class="text-txt-muted">Активный профиль</span>
              <span class="font-mono-num font-bold text-gold">${srv.code}</span>
            </div>
            <div class="font-semibold text-txt-primary truncate">${escapeHtml(prof.name)}</div>
            <div class="font-mono-num text-txt-muted flex items-center justify-between">
              <span>UID: ${prof.uid ? escapeHtml(prof.uid) : "не задан"}</span>
              <button id="btn-sidebar-uid" class="text-gold hover:underline text-[10px]">изм.</button>
            </div>
          </div>

          <div class="px-3 py-2 rounded-xl bg-canvas/60 border border-white/[0.05] text-[10px] text-txt-muted flex items-center justify-between">
            <span>GeForce NOW Ready</span>
            <span class="w-2 h-2 rounded-full bg-ok"></span>
          </div>
        </div>
      </aside>
    `;
  }

  // -------------------------------------------------------
  // TAB 1: DASHBOARD (Bento Grid)
  // -------------------------------------------------------
  function renderDashboard(st, prof, comp) {
    const hd = useHd();
    const resinPct = Math.min(100, (comp.resinCurrent / 200) * 100);
    const resinColor =
      comp.resinCurrent >= 200
        ? "bg-crit"
        : comp.resinCurrent >= st.settings.resinWarnThreshold
        ? "bg-warn"
        : "bg-resin";

    const teapotPct = Math.min(100, (comp.teapotCurrent / comp.teapotCap) * 100);
    const teapotWarn = teapotPct >= st.settings.teapotWarnPercent;

    const cooldowns = [
      {
        key: "transformer",
        title: "Параметрический преобразователь",
        sub: "Откат 7 дней · 150 ресурсов",
        icon: "transformer",
        rem: comp.transformerRemSec,
        max: 7 * 86400,
        resetLbl: "+7 дн",
      },
      {
        key: "crystalfly_trap",
        title: "Капкан для кристальных бабочек",
        sub: "Откат 7 дней · 15 ядер бабочек",
        icon: "crystalfly_trap",
        rem: comp.crystalflyTrapRemSec,
        max: 7 * 86400,
        resetLbl: "+7 дн",
      },
      {
        key: "expedition",
        title: "Экспедиции (Катерина)",
        sub: `Цикл ${prof.timers.expeditionDurationHours || 20} ч`,
        icon: "expedition",
        rem: comp.expeditionRemSec,
        max: (prof.timers.expeditionDurationHours || 20) * 3600,
        resetLbl: `+${prof.timers.expeditionDurationHours || 20} ч`,
      },
      {
        key: "garden",
        title: "Грядки в Чайнике",
        sub: "Созревание 70 часов",
        icon: "garden",
        rem: comp.gardenRemSec,
        max: 70 * 3600,
        resetLbl: "+70 ч",
      },
    ];

    const todayGoals = (prof.farmGoals || []).filter(
      (g) => !g.completed && (comp.serverWeekday === 7 || (g.domainDays || []).includes(comp.serverWeekday))
    );

    const w = prof.wishes;
    const pullsNow = Math.floor(w.primogems / 160) + w.intertwinedFates;
    const dailyGems = 60 + (w.hasWelkin ? 90 : 0);
    const projGems = w.primogems + w.targetDaysLeft * dailyGems + w.expectedAbyssGems + w.expectedEventsGems + (w.hasBp ? 680 : 0);
    const pullsProj = Math.floor(projGems / 160) + w.intertwinedFates + (w.hasBp ? 4 : 0);

    const analysis = CRM.Analyzer.analyzeTeams(prof);
    const abyssCleared = prof.timers.abyssClearedCycle === comp.currentAbyssCycle;
    const theaterCleared = prof.timers.theaterClearedCycle === comp.currentTheaterCycle;

    return `
      <div class="space-y-4 pb-8">
        <!-- ROW 1: RESIN & TEAPOT -->
        <div class="grid grid-cols-12 gap-4">
          <section class="col-span-12 lg:col-span-8 crm-card p-5 flex flex-col justify-between gap-4">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div class="flex items-center gap-3.5">
                <div class="w-12 h-12 rounded-xl bg-resin/10 border border-resin/30 flex items-center justify-center shrink-0">
                  ${renderGameIcon("resin", 34, hd)}
                </div>
                <div>
                  <div class="text-xs uppercase tracking-wider text-txt-muted font-medium">Первородная смола</div>
                  <div class="flex items-baseline gap-2 mt-0.5">
                    <span data-live="resin-current" class="text-3xl font-bold font-mono-num text-txt-primary">${comp.resinCurrent}</span>
                    <span class="text-lg font-mono-num text-txt-muted">/ 200</span>
                    <button id="btn-edit-resin" class="ml-1 p-1 text-txt-muted hover:text-gold transition" title="Указать точное значение смолы">
                      <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                    </button>
                  </div>
                </div>
              </div>

              <!-- Condensed Resin Box -->
              <div class="bg-canvas/75 border border-white/[0.07] rounded-xl px-3.5 py-2 flex items-center gap-3">
                ${renderGameIcon("condensed_resin", 28, hd)}
                <div>
                  <div class="text-[11px] text-txt-muted">Густая смола</div>
                  <div class="font-mono-num font-bold text-sm text-txt-primary">${comp.condensedResin} / 5</div>
                </div>
                <div class="flex flex-col gap-1 ml-1">
                  <button data-act="craft-condensed" class="text-[10px] font-semibold px-2 py-0.5 rounded bg-resin/20 text-resin border border-resin/35 hover:bg-resin/30 disabled:opacity-35" ${comp.condensedResin >= 5 || comp.resinCurrent < 40 ? "disabled" : ""}>+1 (-40)</button>
                  <button data-act="use-condensed" class="text-[10px] font-medium px-2 py-0.5 rounded bg-white/5 text-txt-muted hover:text-txt-primary disabled:opacity-35" ${comp.condensedResin <= 0 ? "disabled" : ""}>Потратить</button>
                </div>
              </div>
            </div>

            <div class="space-y-2">
              <div class="relative h-3 rounded-full bg-canvas overflow-hidden border border-white/[0.07]">
                <div data-live="resin-bar" class="h-full rounded-full transition-all duration-500 ${resinColor}" style="width:${resinPct}%"></div>
                <div class="absolute inset-0 resin-ticks pointer-events-none"></div>
              </div>
              <div class="flex flex-wrap items-center justify-between text-xs font-mono-num text-txt-muted gap-2">
                <span data-live="resin-next">
                  ${
                    comp.resinCurrent >= 200
                      ? `<strong class="text-crit">Кап достигнут — смола больше не копится!</strong>`
                      : `Следующая +1 через <strong class="text-txt-primary">${formatDuration(comp.resinNextSec, true)}</strong>`
                  }
                </span>
                <span data-live="resin-full">
                  ${
                    comp.resinCurrent >= 200
                      ? ""
                      : `Полный кап через <strong class="text-resin">${formatDuration(comp.resinFullSec)}</strong> (в ${formatClockTime(comp.resinFullAtTs)})`
                  }
                </span>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              ${[-20, -40, -60]
                .map(
                  (d) => `<button data-resin-delta="${d}" class="btn-ghost px-3.5 py-1.5 font-mono-num text-xs font-semibold">${d} смолы</button>`
                )
                .join("")}
              <button data-resin-delta="60" class="px-3.5 py-1.5 rounded-lg bg-gold/15 hover:bg-gold/25 border border-gold/35 font-mono-num text-xs font-semibold text-gold transition">+60 (Слабая)</button>
            </div>
          </section>

          <!-- Teapot Card -->
          <section class="col-span-12 lg:col-span-4 crm-card p-5 flex flex-col justify-between gap-4">
            <div class="flex items-start justify-between">
              <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-xl bg-gold/10 border border-gold/30 flex items-center justify-center shrink-0">
                  ${renderGameIcon("teapot", 30, hd)}
                </div>
                <div>
                  <div class="text-xs uppercase tracking-wider text-txt-muted font-medium">Чайник Безмятежности</div>
                  <div class="flex items-baseline gap-1.5 mt-0.5">
                    <span data-live="teapot-current" class="text-2xl font-bold font-mono-num text-txt-primary">${comp.teapotCurrent.toLocaleString("ru-RU")}</span>
                    <span class="text-sm font-mono-num text-txt-muted">/ ${comp.teapotCap.toLocaleString("ru-RU")}</span>
                  </div>
                </div>
              </div>
              <button id="btn-edit-teapot" class="p-1.5 text-txt-muted hover:text-gold transition" title="Настроить монеты и скорость / ч">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
            </div>

            <div class="space-y-2">
              <div class="h-2.5 rounded-full bg-canvas overflow-hidden border border-white/[0.06]">
                <div data-live="teapot-bar" class="h-full rounded-full transition-all duration-500 ${teapotWarn ? "bg-warn" : "bg-gold"}" style="width:${teapotPct}%"></div>
              </div>
              <div class="flex justify-between text-xs font-mono-num text-txt-muted">
                <span>+${comp.teapotRatePerHour} / ч</span>
                <span data-live="teapot-full">${comp.teapotFullSec === 0 ? "Сосуд полон!" : "Кап через " + formatDuration(comp.teapotFullSec)}</span>
              </div>
            </div>

            <button data-act="collect-teapot" class="w-full py-2 rounded-xl bg-gold/15 hover:bg-gold/25 border border-gold/40 text-gold text-xs font-semibold transition">
              Забрать монеты (сбросить к 0)
            </button>
          </section>
        </div>

        <!-- ROW 2: COOLDOWNS + DAILY FARM & WISHES -->
        <div class="grid grid-cols-12 gap-4">
          <section class="col-span-12 lg:col-span-6 crm-card p-5 space-y-3.5">
            <div class="flex items-center justify-between">
              <h2 class="text-xs uppercase tracking-wider text-txt-muted font-semibold">Активные таймеры и кулдауны</h2>
              <span class="text-[11px] text-txt-muted">Клик по времени — точный ввод часов</span>
            </div>

            <div class="space-y-2.5">
              ${cooldowns
                .map((row) => {
                  const ready = row.rem === 0;
                  const pct = ready ? 100 : Math.max(4, Math.min(100, ((row.max - row.rem) / row.max) * 100));
                  return `
                  <div class="p-3 rounded-xl border transition ${
                    ready ? "bg-gold/10 border-gold/40" : "bg-canvas/65 border-white/[0.06] hover:border-white/15"
                  }">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-3 min-w-0">
                        ${renderGameIcon(row.icon, 26, hd)}
                        <div class="min-w-0">
                          <div class="text-sm font-medium text-txt-primary truncate">${row.title}</div>
                          <div class="text-[11px] text-txt-muted">${row.sub}</div>
                        </div>
                      </div>
                      <div class="flex items-center gap-2 shrink-0">
                        <button data-edit-cd="${row.key}" data-cd-title="${escapeHtml(row.title)}" data-cd-hours="${Math.round((row.rem / 3600) * 10) / 10}"
                          data-live="cd-${row.key}"
                          class="font-mono-num text-xs font-semibold px-2 py-1 rounded-md transition ${
                            ready ? "text-gold bg-gold/15" : "text-txt-primary bg-surface hover:text-gold"
                          }">
                          ${formatDuration(row.rem, row.rem < 86400)}
                        </button>
                        <button data-reset-cd="${row.key}" class="btn-ghost px-2.5 py-1 text-[11px] font-medium flex items-center gap-1">
                          <i data-lucide="rotate-ccw" class="w-3 h-3"></i>
                          <span>${row.resetLbl}</span>
                        </button>
                      </div>
                    </div>
                    <div class="mt-2 h-1 rounded-full bg-surface overflow-hidden">
                      <div class="h-full rounded-full ${ready ? "bg-gold" : "bg-resin/70"}" style="width:${pct}%"></div>
                    </div>
                  </div>`;
                })
                .join("")}
            </div>

            <!-- Bosses, Abyss, Theater -->
            <div class="grid grid-cols-3 gap-2.5 pt-1">
              <div class="p-2.5 rounded-xl bg-canvas/75 border border-white/[0.06]">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] text-txt-muted">Боссы (скидка)</span>
                  ${renderGameIcon("boss", 18, hd)}
                </div>
                <div class="flex items-center gap-1.5 mt-2">
                  ${[1, 2, 3]
                    .map(
                      (n) => `
                    <button data-boss-n="${n}" class="flex-1 py-1 rounded-md font-mono-num text-xs font-semibold border transition ${
                      n <= comp.weeklyBossesUsed
                        ? "bg-purple-500/25 border-purple-400/50 text-txt-primary"
                        : "bg-surface border-white/10 text-txt-muted hover:text-txt-primary"
                    }">${n}</button>`
                    )
                    .join("")}
                </div>
                <div class="text-[10px] font-mono-num text-txt-muted mt-1.5">Сброс: ${formatDuration(comp.weeklyResetRemSec)}</div>
              </div>

              <button data-endgame="abyss" class="p-2.5 rounded-xl border text-left transition ${
                abyssCleared ? "bg-ok/10 border-ok/35" : "bg-canvas/75 border-white/[0.06] hover:border-white/20"
              }">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] text-txt-muted">Витая Бездна</span>
                  ${renderGameIcon("abyss", 18, hd)}
                </div>
                <div class="text-xs font-semibold mt-2 ${abyssCleared ? "text-ok" : "text-txt-primary"}">
                  ${abyssCleared ? "Закрыта ✓" : "Не отмечена"}
                </div>
                <div class="text-[10px] font-mono-num text-txt-muted mt-1">Сброс: ${formatDuration(comp.abyssResetRemSec)}</div>
              </button>

              <button data-endgame="theater" class="p-2.5 rounded-xl border text-left transition ${
                theaterCleared ? "bg-ok/10 border-ok/35" : "bg-canvas/75 border-white/[0.06] hover:border-white/20"
              }">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] text-txt-muted">Театр Вообр.</span>
                  ${renderGameIcon("theater", 18, hd)}
                </div>
                <div class="text-xs font-semibold mt-2 ${theaterCleared ? "text-ok" : "text-txt-primary"}">
                  ${theaterCleared ? "Закрыт ✓" : "Не отмечен"}
                </div>
                <div class="text-[10px] font-mono-num text-txt-muted mt-1">Сброс: ${formatDuration(comp.theaterResetRemSec)}</div>
              </button>
            </div>
          </section>

          <!-- Daily Farm Radar & Wish Mini -->
          <section class="col-span-12 lg:col-span-6 crm-card p-5 flex flex-col justify-between gap-4">
            <div class="space-y-3.5">
              <div class="flex items-center justify-between">
                <div>
                  <h2 class="text-xs uppercase tracking-wider text-txt-muted font-semibold">Фарм-радар на сегодня</h2>
                  <div class="text-sm font-semibold text-gold mt-0.5 flex items-center gap-1.5">
                    <i data-lucide="sparkles" class="w-3.5 h-3.5"></i>
                    <span>${comp.serverDayLabel}</span>
                  </div>
                </div>
                <button data-nav="farm" class="text-xs text-txt-muted hover:text-gold flex items-center gap-1">
                  <span>Все цели</span>
                  <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
                </button>
              </div>

              ${
                todayGoals.length === 0
                  ? `<div class="p-6 rounded-xl bg-canvas/60 border border-dashed border-white/10 text-center space-y-2">
                      <p class="text-sm text-txt-muted">Сегодня нет открытых целей по книгам/оружию — идеальный день для фарма артефактов или боссов!</p>
                      <button data-nav="farm" class="text-xs text-gold hover:underline">+ Добавить цель фарма</button>
                    </div>`
                  : `<div class="space-y-2.5">
                      ${todayGoals
                        .slice(0, 4)
                        .map((g) => {
                          const el = ELEMENTS[g.element] || ELEMENTS.Anemo;
                          const pct = Math.min(100, Math.round((g.currentProgress / Math.max(1, g.targetProgress)) * 100));
                          return `
                          <div class="p-3 rounded-xl bg-canvas/70 border border-white/[0.06] space-y-2">
                            <div class="flex items-center justify-between gap-2">
                              <div class="flex items-center gap-2 min-w-0">
                                <span class="w-2 h-2 rounded-full shrink-0" style="background:${el.hex}"></span>
                                <span class="text-sm font-medium text-txt-primary truncate">${escapeHtml(g.name)}</span>
                              </div>
                              <span class="text-[11px] font-mono-num text-gold shrink-0">~${g.estimatedResinDays} дн смолы</span>
                            </div>
                            <div class="flex items-center justify-between text-[11px] text-txt-muted">
                              <span>${escapeHtml(g.domainName)} · <strong class="text-txt-primary/90">${escapeHtml(g.materialName)}</strong></span>
                              <span class="font-mono-num">${g.currentProgress} / ${g.targetProgress}</span>
                            </div>
                            <div class="h-1.5 rounded-full bg-surface overflow-hidden">
                              <div class="h-full rounded-full" style="width:${pct}%;background:${el.hex}"></div>
                            </div>
                          </div>`;
                        })
                        .join("")}
                    </div>`
              }
            </div>

            <!-- Wish Mini Banner -->
            <div data-nav="farm" class="p-4 rounded-xl bg-gradient-to-r from-canvas to-elevated/85 border border-gold/25 hover:border-gold/50 cursor-pointer transition flex items-center justify-between gap-4">
              <div class="flex items-center gap-3">
                ${renderGameIcon("primogem", 30, hd)}
                <div>
                  <div class="text-xs text-txt-muted">Wish CRM · ${escapeHtml(w.targetBannerName)}</div>
                  <div class="flex items-baseline gap-2 mt-0.5">
                    <span class="font-mono-num font-bold text-lg text-txt-primary">${pullsNow} круток</span>
                    <span class="text-xs font-mono-num text-gold">→ прогноз ${pullsProj}</span>
                  </div>
                </div>
              </div>
              <div class="text-right">
                <div class="text-xs font-mono-num text-txt-primary">
                  Гарант: <span class="${w.pityCount >= 74 ? "text-gold font-bold" : ""}">${w.pityCount} / 74</span>
                </div>
                <span class="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  w.isGuaranteed ? "bg-ok/15 text-ok border border-ok/35" : "bg-warn/15 text-warn border border-warn/35"
                }">${w.isGuaranteed ? "100% Гарант" : "50 / 50"}</span>
              </div>
            </div>
          </section>
        </div>

        <!-- ROW 3: TEAMS SNAPSHOT -->
        <section class="crm-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-xs uppercase tracking-wider text-txt-muted font-semibold">Отряды профиля и аудит конфликтов</h2>
            <button data-nav="teams" class="text-xs text-gold hover:underline flex items-center gap-1">
              <span>Анализатор и пересборка отрядов</span>
              <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            ${(prof.teams || [])
              .slice(0, 2)
              .map((team) => {
                const diag = analysis.teamDiagnostics.find((d) => d.teamId === team.id);
                const members = diag ? diag.members : [];
                const teamWeaponConflict = members.find((m) => (analysis.weaponUsage.get(m.weaponName)?.length || 0) > 1);
                return `
                <div data-nav="teams" class="p-4 rounded-xl bg-canvas/75 border border-white/[0.07] hover:border-gold/35 cursor-pointer transition space-y-3">
                  <div class="flex items-center justify-between">
                    <span class="font-semibold text-sm text-txt-primary">${escapeHtml(team.name)}</span>
                    <span class="text-[11px] font-mono-num text-gold">Синергия: ${diag ? diag.synergyScore : 0}% · CV ${diag ? diag.avgCv : 0}</span>
                  </div>
                  <div class="grid grid-cols-4 gap-2">
                    ${[0, 1, 2, 3]
                      .map((idx) => {
                        const ch = members[idx];
                        if (!ch) {
                          return `<div class="h-14 rounded-lg border border-dashed border-white/10 flex items-center justify-center text-[11px] text-txt-muted/50">Слот ${idx + 1}</div>`;
                        }
                        const el = ELEMENTS[ch.element] || ELEMENTS.Anemo;
                        return `
                        <div class="p-2 rounded-lg bg-surface border border-white/10 flex flex-col justify-between" style="border-top:2px solid ${el.hex}">
                          <div class="text-xs font-medium text-txt-primary truncate">${escapeHtml(ch.name)}</div>
                          <div class="text-[10px] font-mono-num text-txt-muted truncate">Lv.${ch.level} · ВЭ ${Math.round(ch.erPercent)}%</div>
                        </div>`;
                      })
                      .join("")}
                  </div>
                  <div class="flex flex-wrap items-center gap-2 text-[11px]">
                    ${
                      teamWeaponConflict
                        ? `<span class="px-2 py-0.5 rounded-full bg-crit/15 text-crit border border-crit/35">Конфликт оружия: ${escapeHtml(teamWeaponConflict.weaponName)}</span>`
                        : `<span class="px-2 py-0.5 rounded-full bg-ok/15 text-ok border border-ok/35">Конфликтов оружия нет</span>`
                    }
                    ${
                      diag && diag.erWarnings.length > 0
                        ? `<span class="px-2 py-0.5 rounded-full bg-warn/15 text-warn border border-warn/35">Проверьте ВЭ (${diag.erWarnings.length})</span>`
                        : ""
                    }
                  </div>
                </div>`;
              })
              .join("")}
          </div>
        </section>
      </div>
    `;
  }

  // -------------------------------------------------------
  // TAB 2: EMBEDDED INTERACTIVE MAP
  // -------------------------------------------------------
  function renderMapTab(st) {
    const pid = st.settings.mapProvider || "appsample";
    const prov = MAP_PROVIDERS[pid] || MAP_PROVIDERS.appsample;

    return `
      <div class="h-full flex flex-col gap-3 pb-2">
        <div class="crm-card p-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div class="flex flex-wrap items-center gap-2">
            ${Object.values(MAP_PROVIDERS)
              .map(
                (p) => `
              <button data-map-provider="${p.id}" class="px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                p.id === pid
                  ? "bg-gold/20 border-gold/50 text-gold"
                  : "bg-canvas border-white/10 text-txt-muted hover:text-txt-primary"
              }">
                ${p.name}
              </button>`
              )
              .join("")}
          </div>

          <div class="flex items-center gap-2">
            <span class="text-[11px] text-txt-muted hidden xl:inline">${prov.desc}</span>
            <button id="btn-popout-map" class="btn-gold px-3.5 py-1.5 text-xs flex items-center gap-1.5 shrink-0">
              <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
              <span>Открыть в мини-окне (Alt+M)</span>
            </button>
          </div>
        </div>

        <div class="flex-1 crm-card overflow-hidden relative min-h-[460px]">
          <iframe
            id="map-iframe"
            src="${prov.url}"
            class="w-full h-full border-0 bg-canvas"
            referrerpolicy="no-referrer"
            allow="fullscreen"
            title="Интерактивная карта Тейвата"
          ></iframe>
          <div class="absolute bottom-3 left-3 glass-panel px-3 py-1.5 rounded-xl text-[11px] text-txt-muted pointer-events-auto flex items-center gap-2">
            <span>Если официальная карта HoYoLAB не отображается во фрейме (ограничение X-Frame-Options) — выберите <strong>Appsample</strong> или нажмите <strong>Мини-окно</strong>.</span>
          </div>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------
  // TAB 3: ROSTER, UID MANAGEMENT & ARTIFACT AUDIT
  // -------------------------------------------------------
  function renderRosterTab(st, prof) {
    const hd = useHd();
    const chars = prof.characters || [];
    const filtered = rosterElemFilter === "ALL" ? chars : chars.filter((c) => c.element === rosterElemFilter);
    const sel = chars.find((c) => c.id === selectedCharId) || filtered[0] || null;
    if (sel) selectedCharId = sel.id;

    const allArts = chars.flatMap((c) => c.artifacts || []);
    const strongboxCount = allArts.filter((a) => a.strongboxCandidate).length;
    const srv = SERVERS[prof.serverRegion] || SERVERS.europe;

    return `
      <div class="space-y-4 pb-8">
        <!-- UID & Import Toolbar -->
        <div class="crm-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 class="text-lg font-bold text-txt-primary">Ростер профиля «${escapeHtml(prof.name)}» (${srv.code})</h1>
              <p class="text-xs text-txt-muted mt-0.5">
                Введите свой UID — он сохранится локально для этого профиля с возможностью изменить или сбросить в любой момент.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <label class="btn-ghost px-3.5 py-2 text-xs font-medium flex items-center gap-1.5 cursor-pointer">
                <i data-lucide="upload" class="w-3.5 h-3.5 text-gold"></i>
                <span>Импорт GOOD (.json)</span>
                <input id="input-good-json" type="file" accept=".json" class="hidden" />
              </label>
              <button id="btn-add-char" class="btn-gold px-3.5 py-2 text-xs flex items-center gap-1.5">
                <i data-lucide="plus" class="w-3.5 h-3.5"></i>
                <span>Добавить героя</span>
              </button>
            </div>
          </div>

          <!-- UID Save / Sync / Reset Bar -->
          <div class="p-3.5 rounded-xl bg-canvas/80 border border-white/[0.07] flex flex-wrap items-center gap-2.5">
            <span class="text-xs text-txt-muted font-medium">UID аккаунта:</span>
            <input id="roster-uid-input" type="text" placeholder="Введите ваш UID (9–10 цифр)" value="${escapeHtml(prof.uid || "")}"
              class="crm-input font-mono-num text-xs w-48" />
            <button id="btn-save-uid" class="btn-ghost px-3 py-2 text-xs font-semibold text-gold border-gold/35">
              Сохранить UID
            </button>
            ${
              prof.uid
                ? `<button id="btn-reset-uid" class="btn-ghost px-3 py-2 text-xs text-crit border-crit/30 hover:bg-crit/10">Сбросить UID</button>`
                : ""
            }
            <div class="h-5 w-px bg-white/10 hidden sm:block mx-1"></div>
            <button id="btn-sync-enka" class="px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
              st.settings.securityMode === "bunker"
                ? "bg-white/5 text-txt-muted border border-white/10 cursor-not-allowed"
                : "bg-resin text-canvas hover:brightness-110"
            }">
              <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
              <span>Считать витрину (Enka API)</span>
            </button>
            <span class="text-[11px] text-txt-muted ml-auto">
              ${
                st.settings.securityMode === "bunker"
                  ? "Режим «Бункер»: сеть заблокирована (переключите в Настройках для Enka)"
                  : "Публичный Enka.Network · без паролей и куки · до 12 героев за проход"
              }
            </span>
          </div>
          <div id="enka-status-box" class="hidden text-xs px-3.5 py-2.5 rounded-xl border"></div>
        </div>

        <!-- Element Filter + Strongbox Counter -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <button data-elem-filter="ALL" class="px-3 py-1 rounded-lg text-xs font-medium border transition ${
              rosterElemFilter === "ALL" ? "bg-gold/20 border-gold/45 text-gold" : "bg-surface border-white/10 text-txt-muted"
            }">Все (${chars.length})</button>
            ${Object.entries(ELEMENTS)
              .map(([key, meta]) => {
                const cnt = chars.filter((c) => c.element === key).length;
                return `
                <button data-elem-filter="${key}" class="px-2.5 py-1 rounded-lg text-xs font-medium border transition flex items-center gap-1.5 ${
                  rosterElemFilter === key ? "bg-elevated border-white/30 text-txt-primary" : "bg-surface border-white/[0.07] text-txt-muted"
                }">
                  <span class="w-2 h-2 rounded-full" style="background:${meta.hex}"></span>
                  <span>${meta.label}</span>
                  <span class="font-mono-num text-[10px] opacity-75">${cnt}</span>
                </button>`;
              })
              .join("")}
          </div>

          ${
            strongboxCount > 0
              ? `<span class="text-xs px-3 py-1 rounded-lg bg-warn/10 border border-warn/30 text-warn flex items-center gap-1.5">
                  <i data-lucide="recycle" class="w-3.5 h-3.5"></i>
                  Кандидатов на перекрафт: ${strongboxCount}
                </span>`
              : ""
          }
        </div>

        <!-- Split Grid: Roster Cards + Selected Character Inspector -->
        <div class="grid grid-cols-12 gap-4">
          <div class="col-span-12 lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3 content-start">
            ${
              filtered.length === 0
                ? `<div class="col-span-full crm-card p-8 text-center space-y-2">
                    <p class="text-sm text-txt-muted">Ростер этого профиля пока пуст.</p>
                    <p class="text-xs text-txt-muted/80">Впишите свой UID выше и нажмите <strong>«Считать витрину (Enka API)»</strong>, загрузите файл GOOD JSON или добавьте персонажей вручную.</p>
                  </div>`
                : filtered
                    .map((ch) => {
                      const el = ELEMENTS[ch.element] || ELEMENTS.Anemo;
                      const active = sel && sel.id === ch.id;
                      const rating = getCvRating(ch.avgCv || 0);
                      return `
                      <div data-select-char="${escapeHtml(ch.id)}" class="p-3 rounded-xl border cursor-pointer transition space-y-2 ${
                        active ? "bg-elevated border-gold/50" : "bg-surface border-white/[0.07] hover:border-white/20"
                      }">
                        <div class="flex items-center gap-2.5">
                          ${renderCharAvatar(ch, 40, hd)}
                          <div class="min-w-0">
                            <div class="font-semibold text-sm text-txt-primary truncate">${escapeHtml(ch.name)}</div>
                            <div class="text-[11px] font-mono-num text-txt-muted">Lv.${ch.level} · C${ch.constellation}</div>
                          </div>
                        </div>
                        <div class="text-[11px] text-txt-muted truncate border-t border-white/[0.06] pt-1.5">
                          ${escapeHtml(ch.weaponName)} (R${ch.weaponRefinement || 1})
                        </div>
                        <div class="flex items-center justify-between text-[11px] font-mono-num">
                          <span class="text-txt-muted">ВЭ ${Math.round(ch.erPercent || 100)}%</span>
                          <span class="${rating.color}">CV ${ch.avgCv || 0}</span>
                        </div>
                      </div>`;
                    })
                    .join("")
            }
          </div>

          <div class="col-span-12 lg:col-span-5 crm-card p-5 space-y-4 self-start">
            ${
              !sel
                ? `<div class="text-sm text-txt-muted text-center py-8">Выберите героя слева для разбора статов и артефактов.</div>`
                : `
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-3">
                    ${renderCharAvatar(sel, 46, hd)}
                    <div>
                      <div class="flex items-center gap-2">
                        <h2 class="text-base font-bold text-txt-primary">${escapeHtml(sel.name)}</h2>
                        <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full border" style="color:${(ELEMENTS[sel.element]||ELEMENTS.Anemo).hex};border-color:${(ELEMENTS[sel.element]||ELEMENTS.Anemo).hex}">
                          ${(ELEMENTS[sel.element]||ELEMENTS.Anemo).label}
                        </span>
                      </div>
                      <div class="text-xs text-txt-muted mt-0.5">Ур. ${sel.level} · C${sel.constellation} · ${escapeHtml(sel.source || "manual").toUpperCase()}</div>
                    </div>
                  </div>
                  <button data-delete-char="${escapeHtml(sel.id)}" class="p-1.5 text-txt-muted hover:text-crit transition" title="Удалить героя">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                  </button>
                </div>

                <div class="grid grid-cols-3 gap-2">
                  <div class="p-2.5 rounded-xl bg-canvas/80 border border-white/[0.06]">
                    <div class="text-[10px] text-txt-muted">КШ / КУ</div>
                    <div class="font-mono-num text-xs font-semibold text-txt-primary mt-0.5">${sel.critRate || 5}% / ${sel.critDmg || 50}%</div>
                  </div>
                  <div class="p-2.5 rounded-xl bg-canvas/80 border border-white/[0.06]">
                    <div class="text-[10px] text-txt-muted">Восст. энергии</div>
                    <div class="font-mono-num text-xs font-semibold text-resin mt-0.5">${sel.erPercent || 100}%</div>
                  </div>
                  <div class="p-2.5 rounded-xl bg-canvas/80 border border-white/[0.06]">
                    <div class="text-[10px] text-txt-muted">Ср. CV / RV</div>
                    <div class="font-mono-num text-xs font-semibold text-gold mt-0.5">${sel.avgCv || 0} / ${sel.avgRv || 0}%</div>
                  </div>
                </div>

                <div class="p-3 rounded-xl bg-canvas/75 border border-white/[0.06] flex items-center justify-between text-xs">
                  <span class="text-txt-muted">Оружие:</span>
                  <span class="font-semibold text-txt-primary">${escapeHtml(sel.weaponName)} · Lv.${sel.weaponLevel || 90} · R${sel.weaponRefinement || 1}</span>
                </div>

                <div class="space-y-2">
                  <div class="text-xs uppercase tracking-wider text-txt-muted font-semibold">Артефакты (${(sel.artifacts || []).length})</div>
                  ${
                    !sel.artifacts || sel.artifacts.length === 0
                      ? `<p class="text-xs text-txt-muted bg-canvas/55 p-3 rounded-xl border border-dashed border-white/10">Подробный разбор всех 5 слотов с CV и Roll Value подтянется автоматически после синхронизации через Enka или GOOD JSON.</p>`
                      : `<div class="space-y-2 max-h-72 overflow-y-auto pr-1">
                          ${sel.artifacts
                            .map((a) => {
                              const r = getCvRating(a.cv);
                              return `
                              <div class="p-2.5 rounded-xl bg-canvas/80 border border-white/[0.06] space-y-1.5">
                                <div class="flex items-center justify-between text-xs">
                                  <span class="font-semibold text-txt-primary">${SLOT_LABELS[a.slot] || a.slot} (+${a.level}) · ${escapeHtml(a.mainStat)}</span>
                                  <span class="font-mono-num font-semibold ${r.color}">CV ${a.cv} · RV ${a.rv}%</span>
                                </div>
                                <div class="flex flex-wrap gap-1.5">
                                  ${(a.substats || [])
                                    .map((s) => `<span class="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-surface text-txt-muted">${escapeHtml(s.key)}: ${s.value}</span>`)
                                    .join("")}
                                </div>
                                ${a.strongboxCandidate ? `<div class="text-[10px] text-warn">Кандидат на перекрафт (много слабых статов)</div>` : ""}
                              </div>`;
                            })
                            .join("")}
                        </div>`
                  }
                </div>`
            }
          </div>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------
  // TAB 4: TEAMS ANALYZER, REBUILDER & CHART.JS THEATER MATRIX
  // -------------------------------------------------------
  function renderTeamsTab(st, prof) {
    const analysis = CRM.Analyzer.analyzeTeams(prof);
    const chars = prof.characters || [];

    return `
      <div class="space-y-5 pb-8">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 class="text-lg font-bold text-txt-primary">Анализатор и умная перестройка отрядов</h1>
            <p class="text-xs text-txt-muted mt-0.5">
              Проверка пересечений по героям и оружию, баланс ВЭ, резонансы и автоподбор более сильных сборок из вашего ростера.
            </p>
          </div>
          <button id="btn-add-team" class="btn-gold px-4 py-2 text-xs flex items-center gap-1.5">
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>Создать отряд</span>
          </button>
        </div>

        ${
          analysis.duplicateChars.length > 0 || analysis.duplicateWeapons.length > 0
            ? `<div class="p-4 rounded-2xl bg-crit/10 border border-crit/35 space-y-2">
                <div class="flex items-center gap-2 text-sm font-semibold text-crit">
                  <i data-lucide="alert-triangle" class="w-4 h-4"></i>
                  <span>Найдены конфликты между отрядами</span>
                </div>
                <ul class="text-xs text-txt-primary/90 space-y-1 list-disc list-inside">
                  ${analysis.duplicateChars
                    .map((d) => `<li>Персонаж <strong class="text-gold">${escapeHtml(d.char?.name)}</strong> стоит сразу в: ${escapeHtml(d.teams.join(", "))}.</li>`)
                    .join("")}
                  ${analysis.duplicateWeapons
                    .map((w) => `<li>Оружие <strong class="text-gold">${escapeHtml(w.weapon)}</strong> делят: ${escapeHtml(w.entries.map((e) => `${e.charName} (${e.teamName})`).join(" и "))}.</li>`)
                    .join("")}
                </ul>
              </div>`
            : ""
        }

        <!-- Smart Team Rebuilder Suggestions -->
        ${
          analysis.suggestions.length > 0
            ? `<section class="crm-card p-5 border-gold/30 space-y-3">
                <div class="flex items-center justify-between flex-wrap gap-2">
                  <div class="flex items-center gap-2">
                    <i data-lucide="wand-sparkles" class="w-4 h-4 text-gold"></i>
                    <h2 class="text-sm font-bold text-gold">Предложения по перестройке отрядов (сильнее и без конфликтов)</h2>
                  </div>
                  <span class="text-[11px] text-txt-muted">Собрано из ваших ${chars.length} героев</span>
                </div>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  ${analysis.suggestions
                    .map(
                      (sug, sIdx) => `
                    <div class="p-4 rounded-xl bg-canvas/85 border border-white/10 space-y-2.5">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-semibold text-xs text-txt-primary">${escapeHtml(sug.title)}</span>
                        <button data-apply-suggestion="${sIdx}" class="px-2.5 py-1 rounded-lg bg-gold/20 hover:bg-gold/35 text-gold text-[11px] font-semibold border border-gold/35 transition">
                          Применить в слот #${sIdx + 1}
                        </button>
                      </div>
                      <div class="flex flex-wrap gap-1.5">
                        ${sug.members
                          .map((m) => {
                            const el = ELEMENTS[m.element] || ELEMENTS.Anemo;
                            return `<span class="text-xs px-2.5 py-1 rounded-lg bg-surface border font-medium" style="border-color:${el.hex}">${escapeHtml(m.name)}</span>`;
                          })
                          .join("")}
                      </div>
                      <p class="text-[11px] text-txt-muted leading-relaxed">${escapeHtml(sug.reason)}</p>
                    </div>`
                    )
                    .join("")}
                </div>
              </section>`
            : `<div class="crm-card p-4 text-xs text-txt-muted flex items-center gap-2.5">
                <i data-lucide="wand-sparkles" class="w-4 h-4 text-gold shrink-0"></i>
                <span>Добавьте минимум 4 персонажа в «Ростер» (через Enka, GOOD или вручную), чтобы включился автоподбор более сильных составов.</span>
              </div>`
        }

        <!-- User Teams Grid -->
        <div class="grid grid-cols-1 xl:grid-cols-2 gap-4">
          ${(prof.teams || [])
            .map((team) => {
              const diag = analysis.teamDiagnostics.find((d) => d.teamId === team.id) || {
                members: [],
                resonances: [],
                tips: [],
                avgCv: 0,
                synergyScore: 0,
              };
              return `
              <div class="crm-card p-5 space-y-4">
                <div class="flex items-center justify-between gap-2">
                  <input data-team-name="${escapeHtml(team.id)}" value="${escapeHtml(team.name)}"
                    class="bg-transparent font-bold text-base text-txt-primary focus:outline-none focus:border-b border-gold w-full" />
                  <span class="text-xs font-mono-num px-2 py-0.5 rounded bg-gold/15 text-gold shrink-0">Синергия ${diag.synergyScore}%</span>
                  <button data-delete-team="${escapeHtml(team.id)}" class="p-1.5 text-txt-muted hover:text-crit" title="Удалить отряд">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                  </button>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  ${[0, 1, 2, 3]
                    .map((slotIdx) => {
                      const assignedId = (team.memberIds || [])[slotIdx] || "";
                      const ch = chars.find((c) => c.id === assignedId);
                      const el = ch ? ELEMENTS[ch.element] || ELEMENTS.Anemo : null;
                      const isDup = assignedId && (analysis.charUsage.get(assignedId)?.length || 0) > 1;
                      return `
                      <div class="p-2.5 rounded-xl bg-canvas/85 border space-y-2 ${isDup ? "border-crit/60" : "border-white/[0.08]"}" ${
                        el ? `style="border-top:2px solid ${el.hex}"` : ""
                      }>
                        <select data-team-slot="${escapeHtml(team.id)}" data-slot-idx="${slotIdx}" class="w-full bg-surface border border-white/10 rounded-lg px-2 py-1 text-xs text-txt-primary outline-none focus:border-gold">
                          <option value="">+ Слот ${slotIdx + 1}</option>
                          ${chars
                            .map(
                              (opt) =>
                                `<option value="${escapeHtml(opt.id)}" ${opt.id === assignedId ? "selected" : ""}>${escapeHtml(opt.name)} (${(ELEMENTS[opt.element]||ELEMENTS.Anemo).label})</option>`
                            )
                            .join("")}
                        </select>
                        ${
                          ch
                            ? `<div class="text-[10px] font-mono-num text-txt-muted space-y-0.5">
                                <div class="truncate text-txt-primary/90">${escapeHtml(ch.weaponName)}</div>
                                <div class="flex justify-between"><span>ВЭ ${Math.round(ch.erPercent)}%</span><span class="text-gold">CV ${ch.avgCv || 0}</span></div>
                              </div>`
                            : `<div class="text-[10px] text-txt-muted/50 py-1">Пусто</div>`
                        }
                      </div>`;
                    })
                    .join("")}
                </div>

                <div class="space-y-2 pt-2 border-t border-white/[0.06]">
                  <div class="flex flex-wrap gap-1.5">
                    ${
                      diag.resonances.length
                        ? diag.resonances
                            .map((r) => `<span class="text-[11px] px-2.5 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/30">${r}</span>`)
                            .join("")
                        : `<span class="text-[11px] text-txt-muted">Нет стихийного резонанса</span>`
                    }
                    <span class="text-[11px] px-2.5 py-0.5 rounded-full bg-surface border border-white/10 font-mono-num text-txt-primary">Ср. CV: ${diag.avgCv}</span>
                  </div>

                  ${
                    diag.tips.length > 0
                      ? `<div class="p-2.5 rounded-xl bg-warn/10 border border-warn/25 text-[11px] text-warn space-y-1">
                          ${diag.tips.map((tip) => `<div>• ${escapeHtml(tip)}</div>`).join("")}
                        </div>`
                      : diag.members.length >= 3
                      ? `<div class="text-[11px] text-ok">✓ Отряд сбалансирован по выживаемости и энергии.</div>`
                      : ""
                  }

                  <input data-team-notes="${escapeHtml(team.id)}" value="${escapeHtml(team.notes || "")}"
                    placeholder="Заметки по ротации, щитам боссов..."
                    class="crm-input w-full text-xs py-1.5" />
                </div>
              </div>`;
            })
            .join("")}
        </div>

        <!-- Imaginarium Theater Coverage + Chart.js Visual -->
        <section class="crm-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold text-txt-primary">Матрица готовности к Театру Воображариум (персонажи 70+ ур.)</h2>
              <p class="text-xs text-txt-muted">Покрытие аккаунта по каждой стихии — сразу видно, каких элементов не хватает до эндгейма.</p>
            </div>
            <span class="text-xs font-mono-num text-gold">Цель: от 4 героев на стихию</span>
          </div>
          <div class="grid grid-cols-12 gap-4 items-center">
            <div class="col-span-12 lg:col-span-7 h-52">
              <canvas id="theater-chart"></canvas>
            </div>
            <div class="col-span-12 lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-2">
              ${Object.entries(ELEMENTS)
                .map(([key, meta]) => {
                  const cnt = chars.filter((c) => c.element === key && (c.level || 1) >= 70).length;
                  return `
                  <div class="p-2.5 rounded-xl bg-canvas/80 border border-white/[0.06] text-center">
                    <div class="text-xs font-semibold" style="color:${meta.hex}">${meta.label}</div>
                    <div class="text-lg font-bold font-mono-num ${cnt >= 4 ? "text-ok" : "text-txt-primary"}">${cnt}</div>
                    <div class="text-[10px] text-txt-muted">${cnt >= 4 ? "Готово" : "Докачать"}</div>
                  </div>`;
                })
                .join("")}
            </div>
          </div>
        </section>
      </div>
    `;
  }

  function mountTheaterChart(prof) {
    const canvas = document.getElementById("theater-chart");
    if (!canvas || !window.Chart) return;
    if (theaterChartInstance) {
      theaterChartInstance.destroy();
      theaterChartInstance = null;
    }
    const chars = prof.characters || [];
    const keys = Object.keys(ELEMENTS);
    const labels = keys.map((k) => ELEMENTS[k].label);
    const values = keys.map((k) => chars.filter((c) => c.element === k && (c.level || 1) >= 70).length);
    const colors = keys.map((k) => ELEMENTS[k].hex);

    theaterChartInstance = new window.Chart(canvas, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Героев 70+ ур.",
            data: values,
            backgroundColor: colors.map((c) => c + "B8"),
            borderColor: colors,
            borderWidth: 1.5,
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
        },
        scales: {
          y: {
            beginAtZero: true,
            suggestedMax: 6,
            ticks: { stepSize: 1, color: "#8B95A5", font: { family: "JetBrains Mono" } },
            grid: { color: "rgba(255,255,255,0.06)" },
          },
          x: {
            ticks: { color: "#ECEFF4", font: { size: 11 } },
            grid: { display: false },
          },
        },
      },
    });
  }

  // -------------------------------------------------------
  // TAB 5: FARMING ROADMAP & WISH CRM
  // -------------------------------------------------------
  function renderFarmTab(st, prof, comp) {
    const hd = useHd();
    const w = prof.wishes;
    const dailyIncome = 60 + (w.hasWelkin ? 90 : 0);
    const currentPulls = Math.floor(w.primogems / 160) + w.intertwinedFates;
    const futureGems = w.targetDaysLeft * dailyIncome + w.expectedAbyssGems + w.expectedEventsGems + (w.hasBp ? 680 : 0);
    const totalProjected = Math.floor((w.primogems + futureGems) / 160) + w.intertwinedFates + (w.hasBp ? 4 : 0);

    return `
      <div class="grid grid-cols-12 gap-5 pb-8">
        <!-- Farm Goals -->
        <section class="col-span-12 xl:col-span-7 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h1 class="text-lg font-bold text-txt-primary">Дорожная карта фарма</h1>
              <div class="text-xs text-gold font-medium mt-0.5">${comp.serverDayLabel}</div>
            </div>
            <button id="btn-add-goal" class="btn-gold px-3.5 py-2 text-xs flex items-center gap-1.5">
              <i data-lucide="plus" class="w-4 h-4"></i>
              <span>Новая цель</span>
            </button>
          </div>

          <div class="space-y-2.5">
            ${
              (prof.farmGoals || []).length === 0
                ? `<div class="crm-card p-6 text-center text-sm text-txt-muted">Целей фарма пока нет. Нажмите «Новая цель», чтобы CRM подсказывала нужные данжи по дням недели.</div>`
                : prof.farmGoals
                    .map((g) => {
                      const el = ELEMENTS[g.element] || ELEMENTS.Anemo;
                      const openToday = comp.serverWeekday === 7 || (g.domainDays || []).includes(comp.serverWeekday);
                      const pct = Math.min(100, Math.round((g.currentProgress / Math.max(1, g.targetProgress)) * 100));
                      return `
                      <div class="crm-card p-4 space-y-2.5 ${g.completed ? "opacity-55" : ""}">
                        <div class="flex items-start justify-between gap-2">
                          <div class="flex items-start gap-2.5">
                            <button data-toggle-goal="${escapeHtml(g.id)}" class="mt-0.5">
                              <i data-lucide="${g.completed ? "check-circle-2" : "circle"}" class="w-4 h-4 ${g.completed ? "text-ok" : "text-txt-muted"}"></i>
                            </button>
                            <div>
                              <div class="font-semibold text-sm text-txt-primary flex flex-wrap items-center gap-2">
                                <span>${escapeHtml(g.name)}</span>
                                ${openToday && !g.completed ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-ok/15 text-ok border border-ok/35">Открыт сегодня</span>` : ""}
                              </div>
                              <div class="text-xs text-txt-muted mt-0.5">${escapeHtml(g.domainName)} · ${escapeHtml(g.materialName)} · ~${g.estimatedResinDays} дн смолы</div>
                            </div>
                          </div>
                          <button data-delete-goal="${escapeHtml(g.id)}" class="p-1 text-txt-muted hover:text-crit">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                          </button>
                        </div>

                        <div class="flex items-center gap-3">
                          <div class="flex-1 h-2 rounded-full bg-canvas overflow-hidden">
                            <div class="h-full rounded-full" style="width:${pct}%;background:${el.hex}"></div>
                          </div>
                          <div class="flex items-center gap-1.5 font-mono-num text-xs">
                            <button data-goal-step="${escapeHtml(g.id)}" data-step="-1" class="btn-ghost px-2 py-0.5">-</button>
                            <span class="w-16 text-center">${g.currentProgress}/${g.targetProgress}</span>
                            <button data-goal-step="${escapeHtml(g.id)}" data-step="1" class="btn-ghost px-2 py-0.5">+</button>
                          </div>
                        </div>
                      </div>`;
                    })
                    .join("")
            }
          </div>
        </section>

        <!-- Wish CRM -->
        <section class="col-span-12 xl:col-span-5 crm-card p-5 space-y-4 self-start">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2.5">
              ${renderGameIcon("primogem", 28, hd)}
              <div>
                <h2 class="font-bold text-base text-txt-primary">Wish CRM и прогноз круток</h2>
                <div class="text-[11px] text-txt-muted">Профиль: ${escapeHtml(prof.name)}</div>
              </div>
            </div>
            ${renderGameIcon("fate", 24, hd)}
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="p-3.5 rounded-xl bg-canvas/85 border border-white/[0.07]">
              <div class="text-[11px] text-txt-muted">Есть сейчас</div>
              <div class="text-2xl font-bold font-mono-num text-txt-primary mt-0.5">${currentPulls}</div>
              <div class="text-[11px] text-txt-muted">круток</div>
            </div>
            <div class="p-3.5 rounded-xl bg-gold/10 border border-gold/35">
              <div class="text-[11px] text-gold">К концу баннера</div>
              <div class="text-2xl font-bold font-mono-num text-gold mt-0.5">${totalProjected}</div>
              <div class="text-[11px] text-txt-muted">+${totalProjected - currentPulls} за ${w.targetDaysLeft} дн.</div>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-canvas/75 border border-white/[0.06] space-y-2">
            <div class="flex justify-between text-xs">
              <span class="text-txt-muted">Откручено от 5★:</span>
              <span class="font-mono-num font-bold text-txt-primary">${w.pityCount} / 90 <span class="text-gold font-normal">(soft: ${Math.max(0, 74 - w.pityCount)})</span></span>
            </div>
            <div class="h-2 rounded-full bg-surface overflow-hidden">
              <div class="h-full rounded-full ${w.pityCount >= 74 ? "bg-gold" : "bg-resin"}" style="width:${Math.min(100, (w.pityCount / 90) * 100)}%"></div>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3 text-xs">
            <label class="col-span-2 space-y-1 text-txt-muted">
              Целевой баннер
              <input data-wish-field="targetBannerName" value="${escapeHtml(w.targetBannerName)}" class="crm-input w-full" />
            </label>
            <label class="space-y-1 text-txt-muted">
              Камни истока
              <input type="number" min="0" data-wish-field="primogems" value="${w.primogems}" class="crm-input w-full font-mono-num" />
            </label>
            <label class="space-y-1 text-txt-muted">
              Переплетающиеся судьбы
              <input type="number" min="0" data-wish-field="intertwinedFates" value="${w.intertwinedFates}" class="crm-input w-full font-mono-num" />
            </label>
            <label class="space-y-1 text-txt-muted">
              Счётчик гаранта (0–89)
              <input type="number" min="0" max="89" data-wish-field="pityCount" value="${w.pityCount}" class="crm-input w-full font-mono-num" />
            </label>
            <label class="space-y-1 text-txt-muted">
              Дней до конца баннера
              <input type="number" min="0" max="365" data-wish-field="targetDaysLeft" value="${w.targetDaysLeft}" class="crm-input w-full font-mono-num" />
            </label>
            <label class="space-y-1 text-txt-muted">
              Ожидаемо: Бездна/Театр
              <input type="number" min="0" step="100" data-wish-field="expectedAbyssGems" value="${w.expectedAbyssGems}" class="crm-input w-full font-mono-num" />
            </label>
            <label class="space-y-1 text-txt-muted">
              Ожидаемо: Ивенты/промо
              <input type="number" min="0" step="100" data-wish-field="expectedEventsGems" value="${w.expectedEventsGems}" class="crm-input w-full font-mono-num" />
            </label>
          </div>

          <div class="space-y-2 pt-1 text-xs">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" data-wish-check="isGuaranteed" ${w.isGuaranteed ? "checked" : ""} class="accent-gold" />
              <span>100% Гарант (после проигрыша 50/50)</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" data-wish-check="hasWelkin" ${w.hasWelkin ? "checked" : ""} class="accent-gold" />
              <span>Благословение полой Луны (+90 примогемов/день)</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" data-wish-check="hasBp" ${w.hasBp ? "checked" : ""} class="accent-gold" />
              <span>Жемчужный гимн (БП)</span>
            </label>
          </div>
        </section>
      </div>
    `;
  }

  // -------------------------------------------------------
  // TAB 6: SETTINGS (Security, Push Notifications, Profiles Backup)
  // -------------------------------------------------------
  function renderSettingsTab(st) {
    const s = st.settings;
    const perm = CRM.Notifications.getPermissionStatus();
    const isSecure = CRM.Notifications.isSecureContextForPush();

    return `
      <div class="space-y-5 max-w-4xl pb-8">
        <!-- 1. Security & Network Mode -->
        <section class="crm-card p-5 space-y-4">
          <div>
            <h1 class="text-lg font-bold text-txt-primary">Безопасность, API и иконки</h1>
            <p class="text-xs text-txt-muted mt-0.5">
              Данные хранятся локально в памяти браузера (localStorage). Никаких паролей, куки HoYoLAB и вмешательства в игру.
            </p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <button data-set-mode="bunker" class="p-4 rounded-2xl border text-left transition space-y-1.5 ${
              s.securityMode === "bunker" ? "bg-ok/10 border-ok/50" : "bg-canvas/70 border-white/[0.08] hover:border-white/20"
            }">
              <div class="flex items-center justify-between">
                <span class="font-semibold text-sm text-txt-primary flex items-center gap-2">
                  <i data-lucide="shield-check" class="w-4 h-4 text-ok"></i>
                  Режим «Бункер» (Локальный)
                </span>
                <span class="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-ok/20 text-ok">0% сети</span>
              </div>
              <p class="text-xs text-txt-muted leading-relaxed">
                Запросы к Enka и загрузка HD-иконок полностью отключены. Используются встроенные SVG-иконки, ручной ввод и оффлайн GOOD JSON.
              </p>
            </button>

            <button data-set-mode="showcase" class="p-4 rounded-2xl border text-left transition space-y-1.5 ${
              s.securityMode === "showcase" ? "bg-resin/10 border-resin/50" : "bg-canvas/70 border-white/[0.08] hover:border-white/20"
            }">
              <div class="flex items-center justify-between">
                <span class="font-semibold text-sm text-txt-primary flex items-center gap-2">
                  <i data-lucide="globe" class="w-4 h-4 text-resin"></i>
                  Режим «Витрина» (Enka + HD-иконки)
                </span>
                <span class="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-resin/20 text-resin">Рекомендуемый</span>
              </div>
              <p class="text-xs text-txt-muted leading-relaxed">
                Чтение публичной витрины аккаунта по UID через Enka.Network и отображение оригинальных HD-иконок с открытых CDN Enka / Ambr.top.
              </p>
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
            <label class="flex items-center gap-2.5 cursor-pointer text-txt-primary">
              <input type="checkbox" data-set-check="useHdIcons" ${s.useHdIcons ? "checked" : ""} class="accent-gold" />
              <span>Подгружать официальные HD-иконки из Enka / Ambr (с авто-откатом на SVG)</span>
            </label>

            <label class="space-y-1 text-txt-muted">
              Способ запроса к Enka.Network API
              <select data-set-select="enkaRelayMode" class="crm-input w-full text-xs">
                <option value="auto" ${s.enkaRelayMode === "auto" ? "selected" : ""}>Авто (Локальный мост → Прямой → CORS-мост)</option>
                <option value="local" ${s.enkaRelayMode === "local" ? "selected" : ""}>Только локальный мост (START_WEB.bat / localhost)</option>
                <option value="direct" ${s.enkaRelayMode === "direct" ? "selected" : ""}>Только прямой запрос к enka.network</option>
              </select>
            </label>
          </div>
        </section>

        <!-- 2. Browser Push Notifications (Like System Tray) -->
        <section class="crm-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-semibold text-sm text-txt-primary flex items-center gap-2">
                <i data-lucide="bell-ring" class="w-4 h-4 text-gold"></i>
                <span>Системные пуш-уведомления через браузер</span>
              </h2>
              <p class="text-xs text-txt-muted mt-0.5">
                Приходят прямо в центр уведомлений Windows (как из системного трея), даже если вкладка свёрнута.
              </p>
            </div>
            <div class="flex items-center gap-2">
              <button id="btn-req-push" class="btn-gold px-3.5 py-2 text-xs">
                ${perm === "granted" ? "Пуши разрешены ✓" : "Разрешить пуши Windows"}
              </button>
              <button id="btn-test-push" class="btn-ghost px-3.5 py-2 text-xs">Тест пуша</button>
            </div>
          </div>

          ${
            !isSecure
              ? `<div class="p-3 rounded-xl bg-warn/10 border border-warn/35 text-xs text-warn">
                  Сейчас страница открыта напрямую как файл (<code>file://</code>). Для нативных Windows-пушей браузеру нужен <code>localhost</code> или <code>HTTPS</code> — просто запустите <strong>START_WEB.bat</strong> из папки проекта (откроется локально на <code>http://localhost:8765</code>) либо выложите папку на GitHub Pages.
                </div>`
              : ""
          }

          <div class="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <label class="space-y-1 text-txt-muted">
              Порог смолы (из 200)
              <input type="number" min="60" max="199" data-set-num="resinWarnThreshold" value="${s.resinWarnThreshold}" class="crm-input w-full font-mono-num" />
            </label>
            <label class="space-y-1 text-txt-muted">
              Порог Чайника (%)
              <input type="number" min="50" max="100" data-set-num="teapotWarnPercent" value="${s.teapotWarnPercent}" class="crm-input w-full font-mono-num" />
            </label>
            <div class="space-y-1 text-txt-muted">
              Тихие часы (ночь)
              <div class="flex items-center gap-1.5">
                <input type="number" min="0" max="23" data-set-num="quietStartHour" value="${s.quietStartHour}" class="crm-input w-16 font-mono-num" />
                <span>до</span>
                <input type="number" min="0" max="23" data-set-num="quietEndHour" value="${s.quietEndHour}" class="crm-input w-16 font-mono-num" />
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" data-set-check="notificationsEnabled" ${s.notificationsEnabled ? "checked" : ""} class="accent-gold" />
              <span>Включить мониторинг таймеров и пуши</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" data-set-check="notifyAllProfiles" ${s.notifyAllProfiles ? "checked" : ""} class="accent-gold" />
              <span>Присылать пуши по ВСЕМ профилям (с именем аккаунта и сервера)</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" data-set-check="soundEnabled" ${s.soundEnabled ? "checked" : ""} class="accent-gold" />
              <span>Мягкий звуковой сигнал при уведомлении</span>
            </label>
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" data-set-check="quietHoursEnabled" ${s.quietHoursEnabled ? "checked" : ""} class="accent-gold" />
              <span>Включить тихие часы</span>
            </label>
          </div>
        </section>

        <!-- 3. Backup & Reset -->
        <section class="crm-card p-5 space-y-3">
          <h2 class="font-semibold text-sm text-txt-primary">Резервная копия всех профилей</h2>
          <p class="text-xs text-txt-muted">
            Выгрузите все ваши профили, UID, таймеры, ростеры и отряды в один JSON-файл, чтобы перенести на другой ПК или браузер.
          </p>
          <div class="flex flex-wrap gap-2.5">
            <button id="btn-export-all" class="btn-gold px-4 py-2 text-xs">Скачать JSON-бэкап</button>
            <label class="btn-ghost px-4 py-2 text-xs cursor-pointer">
              Восстановить из JSON
              <input id="input-import-all" type="file" accept=".json" class="hidden" />
            </label>
          </div>
        </section>
      </div>
    `;
  }

  // -------------------------------------------------------
  // MODALS: Profiles Manager, Resin/Teapot Edit, Add Char, Add Goal
  // -------------------------------------------------------
  function openProfilesModal() {
    const st = CRM.Storage.getState();
    const active = CRM.Storage.getActiveProfile();

    const listHtml = st.profiles
      .map((p) => {
        const srv = SERVERS[p.serverRegion] || SERVERS.europe;
        const isCurrent = p.id === active.id;
        return `
        <div class="p-3.5 rounded-xl border ${isCurrent ? "bg-gold/10 border-gold/45" : "bg-canvas/80 border-white/10"} space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div>
              <div class="font-semibold text-sm text-txt-primary flex items-center gap-2">
                <span>${escapeHtml(p.name)}</span>
                <span class="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-surface border border-white/10 text-gold">${srv.code}</span>
                ${isCurrent ? `<span class="text-[10px] text-ok">● Активен</span>` : ""}
              </div>
              <div class="text-xs font-mono-num text-txt-muted mt-0.5">
                UID: ${p.uid ? escapeHtml(p.uid) : "не задан"} · Героев: ${(p.characters || []).length}
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              ${!isCurrent ? `<button data-prof-switch="${p.id}" class="btn-gold px-2.5 py-1 text-[11px]">Выбрать</button>` : ""}
              <button data-prof-edit="${p.id}" class="btn-ghost px-2 py-1 text-[11px]" title="Изменить имя, UID или сервер">Изм.</button>
              <button data-prof-reset="${p.id}" class="btn-ghost px-2 py-1 text-[11px] text-warn" title="Сбросить UID и данные профиля">Сброс</button>
              ${
                st.profiles.length > 1
                  ? `<button data-prof-del="${p.id}" class="btn-ghost px-2 py-1 text-[11px] text-crit" title="Удалить профиль">✕</button>`
                  : ""
              }
            </div>
          </div>
        </div>`;
      })
      .join("");

    openModal(`
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-bold text-base text-txt-primary">Профили и аккаунты (${st.profiles.length})</h3>
          <button id="m-close" class="text-txt-muted hover:text-txt-primary text-lg leading-none">✕</button>
        </div>

        <div class="space-y-2.5">${listHtml}</div>

        <div class="pt-3 border-t border-white/10 space-y-3">
          <h4 class="text-xs uppercase tracking-wider text-gold font-semibold">Добавить новый профиль (другой сервер / UID)</h4>
          <div class="grid grid-cols-2 gap-2.5 text-xs">
            <label class="col-span-2 space-y-1 text-txt-muted">
              Название профиля
              <input id="new-prof-name" placeholder="Например: Твин на Азии" class="crm-input w-full" />
            </label>
            <label class="space-y-1 text-txt-muted">
              UID (необязательно, можно позже)
              <input id="new-prof-uid" placeholder="Например: 800123456" class="crm-input w-full font-mono-num" />
            </label>
            <label class="space-y-1 text-txt-muted">
              Сервер (авто по 1-й цифре UID)
              <select id="new-prof-server" class="crm-input w-full">
                ${Object.entries(SERVERS)
                  .map(([k, v]) => `<option value="${k}">${v.label}</option>`)
                  .join("")}
              </select>
            </label>
          </div>
          <button id="btn-create-profile" class="btn-gold w-full py-2 text-xs">Создать и переключиться</button>
        </div>
      </div>
    `);

    document.getElementById("m-close")?.addEventListener("click", closeModal);

    // Auto-select server when typing UID prefix (6=NA, 7=EU, 8=Asia, 9=TW)
    const uidEl = document.getElementById("new-prof-uid");
    const srvEl = document.getElementById("new-prof-server");
    uidEl?.addEventListener("input", () => {
      const det = CRM.Data.detectServerFromUid(uidEl.value);
      if (det && srvEl) srvEl.value = det;
    });

    document.getElementById("btn-create-profile")?.addEventListener("click", () => {
      const name = document.getElementById("new-prof-name").value.trim() || `Аккаунт #${st.profiles.length + 1}`;
      const uid = document.getElementById("new-prof-uid").value.trim();
      const srv = document.getElementById("new-prof-server").value;
      CRM.Storage.addProfile(name, uid, srv);
      closeModal();
      showToast(`Профиль «${name}» создан и активирован`);
    });

    document.querySelectorAll("[data-prof-switch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        CRM.Storage.setActiveProfile(btn.getAttribute("data-prof-switch"));
        closeModal();
      });
    });

    document.querySelectorAll("[data-prof-edit]").forEach((btn) => {
      btn.addEventListener("click", () => openEditProfileModal(btn.getAttribute("data-prof-edit")));
    });

    document.querySelectorAll("[data-prof-reset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-prof-reset");
        if (confirm("Сбросить UID, таймеры и данные этого профиля? (Другие профили не пострадают)")) {
          CRM.Storage.resetProfileAllData(pid);
          openProfilesModal();
          showToast("Данные профиля сброшены");
        }
      });
    });

    document.querySelectorAll("[data-prof-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pid = btn.getAttribute("data-prof-del");
        if (confirm("Удалить этот профиль безвозвратно?")) {
          try {
            CRM.Storage.deleteProfile(pid);
            openProfilesModal();
            showToast("Профиль удалён");
          } catch (e) {
            showToast(e.message, true);
          }
        }
      });
    });
  }

  function openEditProfileModal(profileId) {
    const st = CRM.Storage.getState();
    const prof = st.profiles.find((p) => p.id === profileId);
    if (!prof) return;

    openModal(`
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-bold text-base text-txt-primary">Редактировать профиль</h3>
          <button id="m-close" class="text-txt-muted hover:text-txt-primary">✕</button>
        </div>
        <div class="space-y-3 text-xs">
          <label class="block space-y-1 text-txt-muted">
            Название
            <input id="ep-name" value="${escapeHtml(prof.name)}" class="crm-input w-full" />
          </label>
          <label class="block space-y-1 text-txt-muted">
            UID аккаунта (оставьте пустым для сброса)
            <input id="ep-uid" value="${escapeHtml(prof.uid || "")}" class="crm-input w-full font-mono-num" />
          </label>
          <label class="block space-y-1 text-txt-muted">
            Сервер (часовой пояс сброса 04:00)
            <select id="ep-srv" class="crm-input w-full">
              ${Object.entries(SERVERS)
                .map(([k, v]) => `<option value="${k}" ${k === prof.serverRegion ? "selected" : ""}>${v.label}</option>`)
                .join("")}
            </select>
          </label>
        </div>
        <div class="flex justify-between pt-2">
          <button id="ep-clear-uid" class="btn-ghost px-3 py-1.5 text-xs text-crit">Сбросить UID</button>
          <div class="flex gap-2">
            <button id="ep-cancel" class="btn-ghost px-3 py-1.5 text-xs">Назад</button>
            <button id="ep-save" class="btn-gold px-4 py-1.5 text-xs">Сохранить</button>
          </div>
        </div>
      </div>
    `);

    const epUid = document.getElementById("ep-uid");
    const epSrv = document.getElementById("ep-srv");
    epUid?.addEventListener("input", () => {
      const det = CRM.Data.detectServerFromUid(epUid.value);
      if (det && epSrv) epSrv.value = det;
    });

    document.getElementById("m-close")?.addEventListener("click", closeModal);
    document.getElementById("ep-cancel")?.addEventListener("click", openProfilesModal);
    document.getElementById("ep-clear-uid")?.addEventListener("click", () => {
      CRM.Storage.resetProfileUid(profileId);
      openProfilesModal();
      showToast("UID очищен");
    });
    document.getElementById("ep-save")?.addEventListener("click", () => {
      CRM.Storage.updateProfileMeta(profileId, {
        name: document.getElementById("ep-name").value,
        uid: document.getElementById("ep-uid").value,
        serverRegion: document.getElementById("ep-srv").value,
      });
      openProfilesModal();
      showToast("Профиль обновлён");
    });
  }

  function openAddCharModal() {
    openModal(`
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-bold text-base text-txt-primary">Добавить персонажа вручную</h3>
          <button id="m-close" class="text-txt-muted hover:text-txt-primary">✕</button>
        </div>
        <div class="grid grid-cols-2 gap-3 text-xs">
          <label class="col-span-2 space-y-1 text-txt-muted">
            Имя персонажа
            <input id="ac-name" placeholder="Например: Эола, Фурина, Кадзуха..." class="crm-input w-full" />
          </label>
          <label class="space-y-1 text-txt-muted">
            Стихия
            <select id="ac-elem" class="crm-input w-full">
              ${Object.entries(ELEMENTS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
            </select>
          </label>
          <label class="space-y-1 text-txt-muted">
            Уровень / Созвездие
            <div class="flex gap-2">
              <input id="ac-lvl" type="number" min="1" max="90" value="90" class="crm-input w-1/2 font-mono-num" />
              <input id="ac-cons" type="number" min="0" max="6" value="0" class="crm-input w-1/2 font-mono-num" />
            </div>
          </label>
          <label class="col-span-2 space-y-1 text-txt-muted">
            Оружие
            <input id="ac-weapon" placeholder="Например: Меч Фавония" class="crm-input w-full" />
          </label>
          <label class="space-y-1 text-txt-muted">
            Восст. энергии (%)
            <input id="ac-er" type="number" value="140" class="crm-input w-full font-mono-num" />
          </label>
          <label class="space-y-1 text-txt-muted">
            Средний CV артефактов
            <input id="ac-cv" type="number" value="28" class="crm-input w-full font-mono-num" />
          </label>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button id="m-close-2" class="btn-ghost px-3.5 py-2 text-xs">Отмена</button>
          <button id="ac-submit" class="btn-gold px-4 py-2 text-xs">Сохранить</button>
        </div>
      </div>
    `);
    document.getElementById("m-close")?.addEventListener("click", closeModal);
    document.getElementById("m-close-2")?.addEventListener("click", closeModal);
    document.getElementById("ac-submit")?.addEventListener("click", () => {
      const name = document.getElementById("ac-name").value.trim();
      if (!name) return;
      const elem = document.getElementById("ac-elem").value;
      const meta = CRM.Data.inferRolesByName(name, elem);
      const prof = CRM.Storage.getActiveProfile();
      const cv = Number(document.getElementById("ac-cv").value || 0);
      prof.characters.unshift({
        id: CRM.Storage.makeId("char"),
        name,
        element: elem,
        rarity: meta.rarity || 5,
        level: Number(document.getElementById("ac-lvl").value || 90),
        constellation: Number(document.getElementById("ac-cons").value || 0),
        weaponName: document.getElementById("ac-weapon").value.trim() || "Не назначено",
        weaponLevel: 90,
        weaponRefinement: 1,
        erPercent: Number(document.getElementById("ac-er").value || 100),
        critRate: 60,
        critDmg: 140,
        avgCv: cv,
        avgRv: Math.round(cv * 17),
        iconName: meta.icon || null,
        roles: meta.roles,
        erNeed: meta.erNeed,
        source: "manual",
        artifacts: [],
        updatedAt: Math.floor(Date.now() / 1000),
      });
      CRM.Storage.save();
      closeModal();
      showToast(`Персонаж ${name} добавлен`);
    });
  }

  function openAddGoalModal() {
    openModal(`
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-bold text-base text-txt-primary">Новая цель фарма</h3>
          <button id="m-close" class="text-txt-muted hover:text-txt-primary">✕</button>
        </div>
        <div class="grid grid-cols-2 gap-3 text-xs">
          <label class="col-span-2 space-y-1 text-txt-muted">
            Название цели
            <input id="ag-name" placeholder="Например: Фурина — таланты 8 → 10" class="crm-input w-full" />
          </label>
          <label class="space-y-1 text-txt-muted">
            Подземелье
            <input id="ag-domain" placeholder="Бледный забытый цветок" class="crm-input w-full" />
          </label>
          <label class="space-y-1 text-txt-muted">
            Материал
            <input id="ag-mat" placeholder="Философия о «Справедливости»" class="crm-input w-full" />
          </label>
          <label class="space-y-1 text-txt-muted">
            Стихия
            <select id="ag-elem" class="crm-input w-full">
              ${Object.entries(ELEMENTS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
            </select>
          </label>
          <label class="space-y-1 text-txt-muted">
            Дни открытия данжа
            <select id="ag-days" class="crm-input w-full">
              <option value="1,4,7">Пн / Чт / Вс</option>
              <option value="2,5,7">Вт / Пт / Вс</option>
              <option value="3,6,7">Ср / Сб / Вс</option>
              <option value="1,2,3,4,5,6,7">Каждый день</option>
            </select>
          </label>
          <label class="space-y-1 text-txt-muted">
            Нужно штук
            <input id="ag-target" type="number" min="1" value="38" class="crm-input w-full font-mono-num" />
          </label>
          <label class="space-y-1 text-txt-muted">
            Оценка дней смолы
            <input id="ag-rdays" type="number" min="1" value="3" class="crm-input w-full font-mono-num" />
          </label>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button id="m-close-2" class="btn-ghost px-3.5 py-2 text-xs">Отмена</button>
          <button id="ag-submit" class="btn-gold px-4 py-2 text-xs">Добавить цель</button>
        </div>
      </div>
    `);
    document.getElementById("m-close")?.addEventListener("click", closeModal);
    document.getElementById("m-close-2")?.addEventListener("click", closeModal);
    document.getElementById("ag-submit")?.addEventListener("click", () => {
      const name = document.getElementById("ag-name").value.trim();
      if (!name) return;
      const prof = CRM.Storage.getActiveProfile();
      prof.farmGoals.push({
        id: CRM.Storage.makeId("goal"),
        name,
        element: document.getElementById("ag-elem").value,
        domainDays: document.getElementById("ag-days").value.split(",").map(Number),
        domainName: document.getElementById("ag-domain").value.trim() || "Подземелье",
        materialName: document.getElementById("ag-mat").value.trim() || "Ресурс",
        currentProgress: 0,
        targetProgress: Math.max(1, Number(document.getElementById("ag-target").value || 1)),
        estimatedResinDays: Math.max(1, Number(document.getElementById("ag-rdays").value || 1)),
        completed: false,
      });
      CRM.Storage.save();
      closeModal();
      showToast("Цель фарма добавлена");
    });
  }

  // -------------------------------------------------------
  // EVENT BINDINGS AFTER RENDER
  // -------------------------------------------------------
  function bindEvents() {
    const st = CRM.Storage.getState();
    const prof = CRM.Storage.getActiveProfile();
    const comp = CRM.Timers.computeProfileTimers(prof);

    // Navigation buttons
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", () => {
        activeTab = el.getAttribute("data-nav");
        render();
      });
    });

    // Header actions
    document.getElementById("profile-switcher")?.addEventListener("change", (e) => {
      selectedCharId = null;
      CRM.Storage.setActiveProfile(e.target.value);
    });
    document.getElementById("btn-open-profiles")?.addEventListener("click", openProfilesModal);
    document.getElementById("btn-sidebar-uid")?.addEventListener("click", () => openEditProfileModal(prof.id));
    document.getElementById("btn-mode-pill")?.addEventListener("click", () => {
      activeTab = "settings";
      render();
    });
    document.getElementById("btn-top-map")?.addEventListener("click", () => openMapPopout());
    document.getElementById("btn-top-widget")?.addEventListener("click", () => CRM.Widget.openFloatingWidget());

    document.getElementById("btn-top-push")?.addEventListener("click", async () => {
      const res = await CRM.Notifications.requestPermission();
      showToast(res.reason, !res.ok);
      if (res.ok) {
        CRM.Notifications.sendSystemPush("Genshin CRM", "Пуш-уведомления успешно активированы!", "welcome");
      }
      render();
    });

    document.getElementById("btn-top-dnd")?.addEventListener("click", () => {
      const now = Math.floor(Date.now() / 1000);
      const active = st.settings.dndUntilTs && st.settings.dndUntilTs > now;
      CRM.Storage.updateSettings({ dndUntilTs: active ? null : now + 2 * 3600 });
      showToast(active ? "Режим тишины выключен" : "Уведомления на паузе на 2 часа");
    });

    // Dashboard actions
    document.querySelectorAll("[data-resin-delta]").forEach((btn) => {
      btn.addEventListener("click", () => CRM.Timers.adjustResin(prof, Number(btn.getAttribute("data-resin-delta"))));
    });
    document.querySelector("[data-act='craft-condensed']")?.addEventListener("click", () => {
      try {
        CRM.Timers.craftCondensed(prof);
      } catch (e) {
        showToast(e.message, true);
      }
    });
    document.querySelector("[data-act='use-condensed']")?.addEventListener("click", () => CRM.Timers.useCondensed(prof));
    document.querySelector("[data-act='collect-teapot']")?.addEventListener("click", () => CRM.Timers.collectTeapot(prof));

    document.getElementById("btn-edit-resin")?.addEventListener("click", () => {
      openModal(`
        <div class="space-y-4">
          <h3 class="font-bold text-base text-txt-primary">Точное значение смолы</h3>
          <input id="m-resin-val" type="number" min="0" max="200" value="${comp.resinCurrent}" class="crm-input w-full font-mono-num text-lg" autofocus />
          <div class="flex justify-end gap-2">
            <button id="m-cancel" class="btn-ghost px-3 py-1.5 text-xs">Отмена</button>
            <button id="m-ok" class="btn-gold px-4 py-1.5 text-xs">Задать</button>
          </div>
        </div>
      `);
      document.getElementById("m-cancel")?.addEventListener("click", closeModal);
      document.getElementById("m-ok")?.addEventListener("click", () => {
        const v = Number(document.getElementById("m-resin-val").value);
        if (!isNaN(v)) CRM.Timers.setResinExact(prof, v);
        closeModal();
      });
    });

    document.getElementById("btn-edit-teapot")?.addEventListener("click", () => {
      openModal(`
        <div class="space-y-4">
          <h3 class="font-bold text-base text-txt-primary">Настройка Чайника Безмятежности</h3>
          <div class="grid grid-cols-3 gap-2.5 text-xs">
            <label class="space-y-1 text-txt-muted">Монет сейчас<input id="mt-coins" type="number" min="0" max="2400" value="${comp.teapotCurrent}" class="crm-input w-full font-mono-num"/></label>
            <label class="space-y-1 text-txt-muted">Скорость / час<input id="mt-rate" type="number" min="4" max="30" value="${comp.teapotRatePerHour}" class="crm-input w-full font-mono-num"/></label>
            <label class="space-y-1 text-txt-muted">Кап сосуда<input id="mt-cap" type="number" min="300" max="2400" value="${comp.teapotCap}" class="crm-input w-full font-mono-num"/></label>
          </div>
          <div class="flex justify-end gap-2">
            <button id="m-cancel" class="btn-ghost px-3 py-1.5 text-xs">Отмена</button>
            <button id="m-ok" class="btn-gold px-4 py-1.5 text-xs">Сохранить</button>
          </div>
        </div>
      `);
      document.getElementById("m-cancel")?.addEventListener("click", closeModal);
      document.getElementById("m-ok")?.addEventListener("click", () => {
        CRM.Timers.setTeapotExact(
          prof,
          Number(document.getElementById("mt-coins").value),
          Number(document.getElementById("mt-rate").value),
          Number(document.getElementById("mt-cap").value)
        );
        closeModal();
      });
    });

    document.querySelectorAll("[data-reset-cd]").forEach((btn) => {
      btn.addEventListener("click", () => CRM.Timers.resetCooldown(prof, btn.getAttribute("data-reset-cd")));
    });

    document.querySelectorAll("[data-edit-cd]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-edit-cd");
        const title = btn.getAttribute("data-cd-title");
        const hrs = btn.getAttribute("data-cd-hours");
        openModal(`
          <div class="space-y-4">
            <h3 class="font-bold text-base text-txt-primary">${escapeHtml(title)}</h3>
            <p class="text-xs text-txt-muted">Сколько часов осталось до готовности сейчас? (Например, <code class="text-gold">48</code> = 2 дня, <code class="text-gold">0</code> = готово)</p>
            <input id="m-cd-hrs" type="number" step="0.5" min="0" value="${hrs}" class="crm-input w-full font-mono-num" autofocus />
            <div class="flex justify-end gap-2">
              <button id="m-cancel" class="btn-ghost px-3 py-1.5 text-xs">Отмена</button>
              <button id="m-ok" class="btn-gold px-4 py-1.5 text-xs">Синхронизировать</button>
            </div>
          </div>
        `);
        document.getElementById("m-cancel")?.addEventListener("click", closeModal);
        document.getElementById("m-ok")?.addEventListener("click", () => {
          const val = parseFloat(document.getElementById("m-cd-hrs").value);
          if (!isNaN(val)) CRM.Timers.resetCooldown(prof, key, val);
          closeModal();
        });
      });
    });

    document.querySelectorAll("[data-boss-n]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const n = Number(btn.getAttribute("data-boss-n"));
        CRM.Timers.setWeeklyBosses(prof, comp.weeklyBossesUsed === n ? n - 1 : n);
      });
    });

    document.querySelectorAll("[data-endgame]").forEach((btn) => {
      btn.addEventListener("click", () => CRM.Timers.toggleEndgame(prof, btn.getAttribute("data-endgame")));
    });

    // Map Tab actions
    document.querySelectorAll("[data-map-provider]").forEach((btn) => {
      btn.addEventListener("click", () => {
        CRM.Storage.updateSettings({ mapProvider: btn.getAttribute("data-map-provider") });
      });
    });
    document.getElementById("btn-popout-map")?.addEventListener("click", () => openMapPopout());

    // Roster Tab actions
    document.getElementById("btn-save-uid")?.addEventListener("click", () => {
      const val = document.getElementById("roster-uid-input").value.trim();
      const det = CRM.Data.detectServerFromUid(val);
      CRM.Storage.updateProfileMeta(prof.id, {
        uid: val,
        serverRegion: det || prof.serverRegion,
      });
      showToast(val ? `UID ${val.replace(/\D/g, "")} сохранён` : "UID очищен");
    });

    document.getElementById("btn-reset-uid")?.addEventListener("click", () => {
      CRM.Storage.resetProfileUid(prof.id);
      showToast("UID сброшен");
    });

    document.getElementById("btn-sync-enka")?.addEventListener("click", async () => {
      const box = document.getElementById("enka-status-box");
      const uidVal = document.getElementById("roster-uid-input").value.trim();
      if (box) {
        box.className = "text-xs px-3.5 py-2.5 rounded-xl border bg-resin/10 border-resin/35 text-resin";
        box.textContent = "Запрос публичной витрины Enka.Network...";
      }
      try {
        const res = await CRM.Analyzer.syncEnkaForProfile(prof, uidVal);
        showToast(`Импортировано ${res.characters.length} героев с витрины Enka!`);
      } catch (err) {
        if (box) {
          box.className = "text-xs px-3.5 py-2.5 rounded-xl border bg-crit/10 border-crit/35 text-crit";
          box.textContent = err.message;
        }
        showToast(err.message, true);
      }
    });

    document.getElementById("input-good-json")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const cnt = CRM.Analyzer.importGoodJsonForProfile(prof, String(reader.result || ""));
          showToast(`Импортировано ${cnt} персонажей из ${file.name}`);
        } catch (err) {
          showToast(err.message, true);
        }
      };
      reader.readAsText(file);
    });

    document.getElementById("btn-add-char")?.addEventListener("click", openAddCharModal);

    document.querySelectorAll("[data-elem-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        rosterElemFilter = btn.getAttribute("data-elem-filter");
        render();
      });
    });

    document.querySelectorAll("[data-select-char]").forEach((el) => {
      el.addEventListener("click", () => {
        selectedCharId = el.getAttribute("data-select-char");
        render();
      });
    });

    document.querySelectorAll("[data-delete-char]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-delete-char");
        prof.characters = prof.characters.filter((c) => c.id !== id);
        if (selectedCharId === id) selectedCharId = null;
        CRM.Storage.save();
        showToast("Персонаж удалён");
      });
    });

    // Teams Tab actions
    document.getElementById("btn-add-team")?.addEventListener("click", () => {
      prof.teams.push({
        id: CRM.Storage.makeId("team"),
        name: `Отряд #${prof.teams.length + 1}`,
        purpose: "custom",
        memberIds: [],
        notes: "",
      });
      CRM.Storage.save();
    });

    document.querySelectorAll("[data-delete-team]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tid = btn.getAttribute("data-delete-team");
        prof.teams = prof.teams.filter((t) => t.id !== tid);
        CRM.Storage.save();
      });
    });

    document.querySelectorAll("[data-team-name]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const t = prof.teams.find((x) => x.id === inp.getAttribute("data-team-name"));
        if (t) {
          t.name = inp.value.trim() || t.name;
          CRM.Storage.save(true);
        }
      });
    });

    document.querySelectorAll("[data-team-notes]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const t = prof.teams.find((x) => x.id === inp.getAttribute("data-team-notes"));
        if (t) {
          t.notes = inp.value;
          CRM.Storage.save(true);
        }
      });
    });

    document.querySelectorAll("[data-team-slot]").forEach((sel) => {
      sel.addEventListener("change", () => {
        const tid = sel.getAttribute("data-team-slot");
        const idx = Number(sel.getAttribute("data-slot-idx"));
        const t = prof.teams.find((x) => x.id === tid);
        if (!t) return;
        const arr = [...(t.memberIds || [])];
        while (arr.length <= idx) arr.push("");
        arr[idx] = sel.value;
        t.memberIds = arr.filter(Boolean);
        CRM.Storage.save();
      });
    });

    document.querySelectorAll("[data-apply-suggestion]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sIdx = Number(btn.getAttribute("data-apply-suggestion"));
        const analysis = CRM.Analyzer.analyzeTeams(prof);
        const sug = analysis.suggestions[sIdx];
        if (!sug) return;
        while (prof.teams.length <= sIdx) {
          prof.teams.push({ id: CRM.Storage.makeId("team"), name: `Бездна · Половина ${prof.teams.length + 1}`, purpose: "abyss", memberIds: [], notes: "" });
        }
        prof.teams[sIdx].memberIds = [...sug.memberIds];
        prof.teams[sIdx].notes = sug.reason;
        CRM.Storage.save();
        showToast(`Рекомендация применена в «${prof.teams[sIdx].name}»!`);
      });
    });

    // Farm & Wish actions
    document.getElementById("btn-add-goal")?.addEventListener("click", openAddGoalModal);

    document.querySelectorAll("[data-toggle-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const g = prof.farmGoals.find((x) => x.id === btn.getAttribute("data-toggle-goal"));
        if (g) {
          g.completed = !g.completed;
          CRM.Storage.save();
        }
      });
    });

    document.querySelectorAll("[data-delete-goal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        prof.farmGoals = prof.farmGoals.filter((x) => x.id !== btn.getAttribute("data-delete-goal"));
        CRM.Storage.save();
      });
    });

    document.querySelectorAll("[data-goal-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const g = prof.farmGoals.find((x) => x.id === btn.getAttribute("data-goal-step"));
        const step = Number(btn.getAttribute("data-step"));
        if (g) {
          g.currentProgress = Math.max(0, Math.min(g.targetProgress, g.currentProgress + step));
          CRM.Storage.save();
        }
      });
    });

    document.querySelectorAll("[data-wish-field]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const f = inp.getAttribute("data-wish-field");
        prof.wishes[f] = inp.type === "number" ? Math.max(0, Number(inp.value || 0)) : inp.value;
        CRM.Storage.save();
      });
    });

    document.querySelectorAll("[data-wish-check]").forEach((chk) => {
      chk.addEventListener("change", () => {
        prof.wishes[chk.getAttribute("data-wish-check")] = chk.checked;
        CRM.Storage.save();
      });
    });

    // Settings Tab actions
    document.querySelectorAll("[data-set-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        CRM.Storage.updateSettings({ securityMode: btn.getAttribute("data-set-mode") });
        showToast("Режим безопасности обновлён");
      });
    });

    document.querySelectorAll("[data-set-check]").forEach((chk) => {
      chk.addEventListener("change", () => {
        CRM.Storage.updateSettings({ [chk.getAttribute("data-set-check")]: chk.checked });
      });
    });

    document.querySelectorAll("[data-set-num]").forEach((inp) => {
      inp.addEventListener("change", () => {
        CRM.Storage.updateSettings({ [inp.getAttribute("data-set-num")]: Number(inp.value) });
      });
    });

    document.querySelectorAll("[data-set-select]").forEach((sel) => {
      sel.addEventListener("change", () => {
        CRM.Storage.updateSettings({ [sel.getAttribute("data-set-select")]: sel.value });
      });
    });

    document.getElementById("btn-req-push")?.addEventListener("click", async () => {
      const res = await CRM.Notifications.requestPermission();
      showToast(res.reason, !res.ok);
      render();
    });

    document.getElementById("btn-test-push")?.addEventListener("click", () => {
      CRM.Notifications.sendSystemPush(
        `[${prof.name}] Проверка пуш-уведомлений`,
        `Смола: ${comp.resinCurrent}/200 · Чайник: ${comp.teapotCurrent}/${comp.teapotCap}. Всё работает!`,
        "test-push"
      );
    });

    document.getElementById("btn-export-all")?.addEventListener("click", () => {
      const raw = CRM.Storage.exportAllJson();
      const blob = new Blob([raw], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `genshin-crm-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Полный бэкап всех профилей скачан");
    });

    document.getElementById("input-import-all")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          CRM.Storage.importAllJson(String(reader.result || ""));
          showToast("Резервная копия успешно восстановлена!");
        } catch (err) {
          showToast(err.message, true);
        }
      };
      reader.readAsText(file);
    });
  }

  // -------------------------------------------------------
  // ZERO-FLICKER 1-SECOND LIVE TICK (Updates only timers!)
  // -------------------------------------------------------
  function tickLiveTimers() {
    const st = CRM.Storage.getState();
    const prof = CRM.Storage.getActiveProfile();
    const comp = CRM.Timers.computeProfileTimers(prof);

    // Update browser tab title so user sees Resin right on the browser tab!
    const srv = (SERVERS[prof.serverRegion] || SERVERS.europe).code;
    document.title = `(${comp.resinCurrent}/200) ${prof.name} [${srv}] · Genshin CRM`;

    if (activeTab !== "dashboard") return;

    const setTxt = (attr, text) => {
      const el = document.querySelector(`[data-live="${attr}"]`);
      if (el) el.textContent = text;
    };
    const setHtml = (attr, html) => {
      const el = document.querySelector(`[data-live="${attr}"]`);
      if (el) el.innerHTML = html;
    };

    setTxt("resin-current", String(comp.resinCurrent));
    const bar = document.querySelector('[data-live="resin-bar"]');
    if (bar) bar.style.width = `${Math.min(100, (comp.resinCurrent / 200) * 100)}%`;

    if (comp.resinCurrent >= 200) {
      setHtml("resin-next", `<strong class="text-crit">Кап достигнут — смола больше не копится!</strong>`);
      setTxt("resin-full", "");
    } else {
      setHtml("resin-next", `Следующая +1 через <strong class="text-txt-primary">${formatDuration(comp.resinNextSec, true)}</strong>`);
      setHtml("resin-full", `Полный кап через <strong class="text-resin">${formatDuration(comp.resinFullSec)}</strong> (в ${formatClockTime(comp.resinFullAtTs)})`);
    }

    setTxt("teapot-current", comp.teapotCurrent.toLocaleString("ru-RU"));
    const tbar = document.querySelector('[data-live="teapot-bar"]');
    if (tbar) tbar.style.width = `${Math.min(100, (comp.teapotCurrent / comp.teapotCap) * 100)}%`;
    setTxt("teapot-full", comp.teapotFullSec === 0 ? "Сосуд полон!" : "Кап через " + formatDuration(comp.teapotFullSec));

    setTxt("cd-transformer", formatDuration(comp.transformerRemSec, comp.transformerRemSec < 86400));
    setTxt("cd-crystalfly_trap", formatDuration(comp.crystalflyTrapRemSec, comp.crystalflyTrapRemSec < 86400));
    setTxt("cd-expedition", formatDuration(comp.expeditionRemSec, comp.expeditionRemSec < 86400));
    setTxt("cd-garden", formatDuration(comp.gardenRemSec, comp.gardenRemSec < 86400));
  }

  function render() {
    const root = document.getElementById("app-root");
    if (!root) return;

    const st = CRM.Storage.getState();
    const prof = CRM.Storage.getActiveProfile();
    const comp = CRM.Timers.computeProfileTimers(prof);

    let mainContent = "";
    if (activeTab === "dashboard") mainContent = renderDashboard(st, prof, comp);
    else if (activeTab === "map") mainContent = renderMapTab(st);
    else if (activeTab === "roster") mainContent = renderRosterTab(st, prof);
    else if (activeTab === "teams") mainContent = renderTeamsTab(st, prof);
    else if (activeTab === "farm") mainContent = renderFarmTab(st, prof, comp);
    else if (activeTab === "settings") mainContent = renderSettingsTab(st);

    // Mobile bottom navigation bar for narrow windows
    const mobileBar = `
      <nav class="sm:hidden h-14 shrink-0 bg-surface border-t border-white/10 grid grid-cols-6 text-[10px]">
        ${[
          ["dashboard", "Дашб.", "layout-dashboard"],
          ["map", "Карта", "map"],
          ["roster", "Ростер", "users"],
          ["teams", "Отряды", "swords"],
          ["farm", "Фарм", "calendar-clock"],
          ["settings", "Опции", "settings"],
        ]
          .map(
            ([id, lbl, ic]) => `
          <button data-nav="${id}" class="flex flex-col items-center justify-center gap-0.5 ${activeTab === id ? "text-gold" : "text-txt-muted"}">
            <i data-lucide="${ic}" class="w-4 h-4"></i>
            <span>${lbl}</span>
          </button>`
          )
          .join("")}
      </nav>
    `;

    root.innerHTML = `
      ${renderHeader(st, prof, comp)}
      <div class="flex-1 flex min-h-0">
        ${renderSidebar(st, prof, comp)}
        <main class="flex-1 overflow-y-auto p-4 sm:p-5">
          ${mainContent}
        </main>
      </div>
      ${mobileBar}
    `;

    bindEvents();
    refreshIcons();
    if (activeTab === "teams") {
      mountTheaterChart(prof);
    }
    CRM.Widget.paintPip();
  }

  // Global keyboard shortcut Alt+M inside app -> Pop-out interactive map
  window.addEventListener("keydown", (e) => {
    if (e.altKey && (e.code === "KeyM" || e.key.toLowerCase() === "m")) {
      e.preventDefault();
      openMapPopout();
    }
  });

  CRM.UI = {
    showToast,
    render,
  };

  // Boot application
  window.addEventListener("DOMContentLoaded", () => {
    CRM.Storage.load();

    if (window.location.hash === "#widget") {
      CRM.Widget.mountPopoutWidgetMode();
      return;
    }

    CRM.Notifications.initServiceWorker();
    CRM.Storage.subscribe(() => render());
    render();
    tickLiveTimers();

    setInterval(tickLiveTimers, 1000);
    setInterval(() => CRM.Notifications.checkAllProfilesAndNotify(), 25000);
  });
})(window);
