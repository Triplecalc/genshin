(function (global) {
  const CRM = (global.GenshinCRM = global.GenshinCRM || {});

  let swRegistration = null;

  async function initServiceWorker() {
    if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
      try {
        swRegistration = await navigator.serviceWorker.register("./sw.js");
      } catch (err) {
        console.warn("SW registration skipped:", err);
      }
    }
  }

  function isSecureContextForPush() {
    return location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  }

  function getPermissionStatus() {
    if (!("Notification" in window)) return "unsupported";
    return Notification.permission; // "default" | "granted" | "denied"
  }

  async function requestPermission() {
    if (!("Notification" in window)) {
      return { ok: false, reason: "Ваш браузер не поддерживает системные уведомления." };
    }
    if (!isSecureContextForPush()) {
      return {
        ok: false,
        reason: "Браузеры разрешают системные пуши Windows только через HTTPS или localhost. Запустите START_WEB.bat (откроет localhost) или разместите файлы на GitHub Pages.",
      };
    }
    const perm = await Notification.requestPermission();
    return {
      ok: perm === "granted",
      reason:
        perm === "granted"
          ? "Системные пуш-уведомления включены!"
          : "Разрешение отклонено. Включите уведомления в иконке замка слева от адресной строки.",
    };
  }

  function playChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [587.33, 880.0]; // Soft D5 -> A5 crystalline chime
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.12 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.38);
      });
    } catch (_) {}
  }

  async function sendSystemPush(title, body, tag) {
    const st = CRM.Storage.getState();
    if (st.settings.soundEnabled) playChime();

    // Always also surface subtle in-app toast if tab is visible
    if (CRM.UI && CRM.UI.showToast) {
      CRM.UI.showToast(`${title} — ${body}`);
    }

    if (!("Notification" in window) || Notification.permission !== "granted") {
      return false;
    }

    const opts = {
      body,
      icon: "./assets/icon.svg",
      badge: "./assets/icon.svg",
      tag: tag || "genshin-crm",
      renotify: true,
    };

    try {
      if (swRegistration && swRegistration.showNotification) {
        await swRegistration.showNotification(title, opts);
      } else {
        const n = new Notification(title, opts);
        n.onclick = () => {
          window.focus();
          n.close();
        };
      }
      return true;
    } catch (err) {
      console.warn("Notification dispatch error:", err);
      return false;
    }
  }

  function isQuietNow(settings) {
    if (!settings.quietHoursEnabled) return false;
    const h = new Date().getHours();
    const s = settings.quietStartHour;
    const e = settings.quietEndHour;
    if (s === e) return false;
    return s < e ? h >= s && h < e : h >= s || h < e;
  }

  function checkAllProfilesAndNotify() {
    const st = CRM.Storage.getState();
    const settings = st.settings;
    const now = Math.floor(Date.now() / 1000);
    const dnd = settings.dndUntilTs && settings.dndUntilTs > now;
    const quiet = isQuietNow(settings);

    const targets = settings.notifyAllProfiles
      ? st.profiles
      : [CRM.Storage.getActiveProfile()];

    let dirty = false;

    targets.forEach((prof) => {
      const comp = CRM.Timers.computeProfileTimers(prof, now);
      const flags = prof.notifFlags || (prof.notifFlags = {});
      const srv = (CRM.Data.SERVERS[prof.serverRegion] || CRM.Data.SERVERS.europe).code;
      const prefix = st.profiles.length > 1 ? `[${prof.name} · ${srv}] ` : "";

      // Reset anti-spam flags once resources drop below threshold
      if (comp.resinCurrent < settings.resinWarnThreshold && flags.resinWarnSent) {
        flags.resinWarnSent = false;
        dirty = true;
      }
      if (comp.resinCurrent < 200 && flags.resinCapSent) {
        flags.resinCapSent = false;
        dirty = true;
      }
      const teapotPct = (comp.teapotCurrent * 100) / Math.max(1, comp.teapotCap);
      if (teapotPct < settings.teapotWarnPercent && flags.teapotWarnSent) {
        flags.teapotWarnSent = false;
        dirty = true;
      }

      if (!settings.notificationsEnabled || dnd || quiet) return;

      if (comp.resinCurrent >= 200 && !flags.resinCapSent) {
        flags.resinCapSent = true;
        flags.resinWarnSent = true;
        dirty = true;
        sendSystemPush(
          `${prefix}Смола достигла капа (200/200)!`,
          "Первородная смола переполнена — пора скрафтить Густую или сходить в данж.",
          `resin-cap-${prof.id}`
        );
      } else if (comp.resinCurrent >= settings.resinWarnThreshold && !flags.resinWarnSent) {
        flags.resinWarnSent = true;
        dirty = true;
        sendSystemPush(
          `${prefix}Смола: ${comp.resinCurrent}/200`,
          `До полного капа осталось ${CRM.Data.formatDuration(comp.resinFullSec)}.`,
          `resin-warn-${prof.id}`
        );
      }

      if (teapotPct >= settings.teapotWarnPercent && !flags.teapotWarnSent) {
        flags.teapotWarnSent = true;
        dirty = true;
        sendSystemPush(
          `${prefix}Чайник Безмятежности полон`,
          `Накоплено ${comp.teapotCurrent}/${comp.teapotCap} монет — пора забрать сокровища.`,
          `teapot-${prof.id}`
        );
      }

      if (comp.transformerRemSec === 0 && flags.transformerSentFor !== prof.timers.transformerReadyAt) {
        flags.transformerSentFor = prof.timers.transformerReadyAt;
        dirty = true;
        sendSystemPush(
          `${prefix}Преобразователь готов!`,
          "Откат 7 дней завершён — закиньте 150 ресурсов за награды.",
          `transformer-${prof.id}`
        );
      }

      if (comp.crystalflyTrapRemSec === 0 && flags.crystalflySentFor !== prof.timers.crystalflyTrapReadyAt) {
        flags.crystalflySentFor = prof.timers.crystalflyTrapReadyAt;
        dirty = true;
        sendSystemPush(
          `${prefix}Капкан бабочек готов!`,
          "Прошло 7 дней — заберите 15 кристальных ядер и перезарядите ловушку.",
          `crystalfly-${prof.id}`
        );
      }

      if (comp.expeditionRemSec === 0 && flags.expeditionSentFor !== prof.timers.expeditionReadyAt) {
        flags.expeditionSentFor = prof.timers.expeditionReadyAt;
        dirty = true;
        sendSystemPush(
          `${prefix}Экспедиции завершены`,
          "Персонажи вернулись к Катерине — можно забрать руду и мору.",
          `expedition-${prof.id}`
        );
      }

      if (comp.gardenRemSec === 0 && flags.gardenSentFor !== prof.timers.gardenReadyAt) {
        flags.gardenSentFor = prof.timers.gardenReadyAt;
        dirty = true;
        sendSystemPush(
          `${prefix}Урожай в Чайнике созрел`,
          "Прошло 70 часов — соберите диковинки на грядках.",
          `garden-${prof.id}`
        );
      }
    });

    if (dirty) CRM.Storage.save(true);
  }

  CRM.Notifications = {
    initServiceWorker,
    isSecureContextForPush,
    getPermissionStatus,
    requestPermission,
    playChime,
    sendSystemPush,
    checkAllProfilesAndNotify,
  };
})(window);
