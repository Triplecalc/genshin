(function (global) {
  const CRM = (global.GenshinCRM = global.GenshinCRM || {});

  const RESIN_MAX = 200;
  const RESIN_REGEN_SEC = 480; // 8 minutes per 1 resin
  const SEVEN_DAYS_SEC = 7 * 24 * 3600;
  const GARDEN_SEC = 70 * 3600;

  function getServerOffsetHours(region) {
    const s = CRM.Data.SERVERS[region] || CRM.Data.SERVERS.europe;
    return s.offsetHours;
  }

  function getIsoWeekKey(dateObj) {
    const d = new Date(Date.UTC(dateObj.getUTCFullYear(), dateObj.getUTCMonth(), dateObj.getUTCDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
  }

  function computeProfileTimers(profile, customNowSec) {
    const t = profile.timers;
    const region = profile.serverRegion || "europe";
    const now = customNowSec || Math.floor(Date.now() / 1000);

    // 1. Original Resin
    const elapsedResin = Math.max(0, now - t.resinUpdatedAt);
    const gainedResin = Math.floor(elapsedResin / RESIN_REGEN_SEC);
    const resinCurrent = Math.min(RESIN_MAX, Math.max(0, t.resinBase + gainedResin));
    let resinNextSec = 0;
    let resinFullSec = 0;
    if (resinCurrent < RESIN_MAX) {
      const rem = elapsedResin % RESIN_REGEN_SEC;
      resinNextSec = RESIN_REGEN_SEC - rem;
      resinFullSec = resinNextSec + Math.max(0, RESIN_MAX - resinCurrent - 1) * RESIN_REGEN_SEC;
    }

    // 2. Serenitea Pot Coins
    const elapsedTeapot = Math.max(0, now - t.teapotUpdatedAt);
    const rate = Math.max(4, t.teapotRatePerHour || 30);
    const cap = Math.max(300, t.teapotCap || 2400);
    const gainedCoins = Math.floor((elapsedTeapot * rate) / 3600);
    const teapotCurrent = Math.min(cap, Math.max(0, t.teapotBase + gainedCoins));
    let teapotFullSec = 0;
    if (teapotCurrent < cap) {
      const missing = cap - teapotCurrent;
      const stepSec = Math.max(1, Math.floor(3600 / rate));
      teapotFullSec = Math.max(0, Math.ceil((missing * 3600) / rate) - (elapsedTeapot % stepSec));
    }

    // 3. Cooldowns (0 = READY!)
    const transformerRemSec = Math.max(0, t.transformerReadyAt - now);
    const crystalflyTrapRemSec = Math.max(0, t.crystalflyTrapReadyAt - now);
    const expeditionRemSec = Math.max(0, t.expeditionReadyAt - now);
    const gardenRemSec = Math.max(0, t.gardenReadyAt - now);

    // 4. Server Clock & 04:00 Rollover Math
    const offsetH = getServerOffsetHours(region);
    const shiftedDate = new Date((now + (offsetH - 4) * 3600) * 1000);
    const jsDay = shiftedDate.getUTCDay(); // 0=Sun..6=Sat
    const serverWeekday = jsDay === 0 ? 7 : jsDay; // 1=Mon..7=Sun

    const dayLabels = {
      1: "Понедельник · Данжи Пн/Чт",
      2: "Вторник · Данжи Вт/Пт",
      3: "Среда · Данжи Ср/Сб",
      4: "Четверг · Данжи Пн/Чт",
      5: "Пятница · Данжи Вт/Пт",
      6: "Суббота · Данжи Ср/Сб",
      7: "Воскресенье · Открыты ВСЕ данжи",
    };

    // Next Monday 04:00 server time -> convert back to UTC timestamp
    const daysUntilMon = 8 - serverWeekday;
    const nextMonMidnightShifted = Date.UTC(
      shiftedDate.getUTCFullYear(),
      shiftedDate.getUTCMonth(),
      shiftedDate.getUTCDate() + daysUntilMon,
      0, 0, 0
    );
    const nextMonUtcSec = Math.floor(nextMonMidnightShifted / 1000) - (offsetH - 4) * 3600;
    const weeklyResetRemSec = Math.max(0, nextMonUtcSec - now);

    // Spiral Abyss resets 16th at 04:00 server time
    const sYear = shiftedDate.getUTCFullYear();
    const sMonth = shiftedDate.getUTCMonth(); // 0-indexed
    const sDay = shiftedDate.getUTCDate();
    const abyssTargetY = sDay < 16 ? sYear : sMonth === 11 ? sYear + 1 : sYear;
    const abyssTargetM = sDay < 16 ? sMonth : sMonth === 11 ? 0 : sMonth + 1;
    const abyssShifted = Date.UTC(abyssTargetY, abyssTargetM, 16, 0, 0, 0);
    const abyssResetUtcSec = Math.floor(abyssShifted / 1000) - (offsetH - 4) * 3600;
    const abyssResetRemSec = Math.max(0, abyssResetUtcSec - now);
    const currentAbyssCycle = `${abyssTargetY}-${String(abyssTargetM + 1).padStart(2, "0")}-16`;

    // Imaginarium Theater resets 1st at 04:00 server time
    const theaterTargetY = sMonth === 11 ? sYear + 1 : sYear;
    const theaterTargetM = sMonth === 11 ? 0 : sMonth + 1;
    const theaterShifted = Date.UTC(theaterTargetY, theaterTargetM, 1, 0, 0, 0);
    const theaterResetUtcSec = Math.floor(theaterShifted / 1000) - (offsetH - 4) * 3600;
    const theaterResetRemSec = Math.max(0, theaterResetUtcSec - now);
    const currentTheaterCycle = `${sYear}-${String(sMonth + 1).padStart(2, "0")}-01`;

    const activeWeekKey = getIsoWeekKey(shiftedDate);
    const weeklyBossesUsed = t.weeklyBossesWeekKey === activeWeekKey ? Math.min(3, Math.max(0, t.weeklyBossesUsed)) : 0;

    return {
      nowTs: now,
      resinCurrent,
      resinMax: RESIN_MAX,
      resinNextSec,
      resinFullSec,
      resinFullAtTs: now + resinFullSec,
      condensedResin: Math.min(5, Math.max(0, t.condensedResin || 0)),
      teapotCurrent,
      teapotCap: cap,
      teapotRatePerHour: rate,
      teapotFullSec,
      transformerRemSec,
      crystalflyTrapRemSec,
      expeditionRemSec,
      gardenRemSec,
      weeklyBossesUsed,
      activeWeekKey,
      weeklyResetRemSec,
      abyssResetRemSec,
      theaterResetRemSec,
      serverWeekday,
      serverDayLabel: dayLabels[serverWeekday],
      currentAbyssCycle,
      currentTheaterCycle,
    };
  }

  function adjustResin(profile, delta) {
    const now = Math.floor(Date.now() / 1000);
    const t = profile.timers;
    const elapsed = Math.max(0, now - t.resinUpdatedAt);
    const current = Math.min(RESIN_MAX, Math.max(0, t.resinBase + Math.floor(elapsed / RESIN_REGEN_SEC)));
    const rem = current >= RESIN_MAX ? 0 : elapsed % RESIN_REGEN_SEC;
    const nextVal = Math.min(RESIN_MAX, Math.max(0, current + delta));
    t.resinBase = nextVal;
    t.resinUpdatedAt = nextVal >= RESIN_MAX ? now : now - rem;
    CRM.Storage.save();
  }

  function setResinExact(profile, val) {
    const now = Math.floor(Date.now() / 1000);
    profile.timers.resinBase = Math.min(RESIN_MAX, Math.max(0, Math.round(val)));
    profile.timers.resinUpdatedAt = now;
    CRM.Storage.save();
  }

  function craftCondensed(profile) {
    if (profile.timers.condensedResin >= 5) {
      throw new Error("Максимум 5 Густой смолы в сумке!");
    }
    const comp = computeProfileTimers(profile);
    if (comp.resinCurrent < 40) {
      throw new Error("Недостаточно смолы (нужно 40).");
    }
    adjustResin(profile, -40);
    profile.timers.condensedResin = Math.min(5, (profile.timers.condensedResin || 0) + 1);
    CRM.Storage.save();
  }

  function useCondensed(profile) {
    profile.timers.condensedResin = Math.max(0, (profile.timers.condensedResin || 0) - 1);
    CRM.Storage.save();
  }

  function collectTeapot(profile) {
    profile.timers.teapotBase = 0;
    profile.timers.teapotUpdatedAt = Math.floor(Date.now() / 1000);
    CRM.Storage.save();
  }

  function setTeapotExact(profile, coins, rate, cap) {
    const t = profile.timers;
    t.teapotRatePerHour = Math.min(30, Math.max(4, Math.round(rate || 30)));
    t.teapotCap = Math.min(2400, Math.max(300, Math.round(cap || 2400)));
    t.teapotBase = Math.min(t.teapotCap, Math.max(0, Math.round(coins || 0)));
    t.teapotUpdatedAt = Math.floor(Date.now() / 1000);
    CRM.Storage.save();
  }

  function resetCooldown(profile, key, customHours) {
    const now = Math.floor(Date.now() / 1000);
    const t = profile.timers;
    const hasCustom = customHours !== undefined && customHours !== null && !isNaN(customHours);
    const customSec = hasCustom ? Math.max(0, Math.round(customHours * 3600)) : null;

    if (key === "transformer") t.transformerReadyAt = now + (customSec !== null ? customSec : SEVEN_DAYS_SEC);
    if (key === "crystalfly_trap") t.crystalflyTrapReadyAt = now + (customSec !== null ? customSec : SEVEN_DAYS_SEC);
    if (key === "expedition") {
      t.expeditionReadyAt = now + (customSec !== null ? customSec : (t.expeditionDurationHours || 20) * 3600);
    }
    if (key === "garden") t.gardenReadyAt = now + (customSec !== null ? customSec : GARDEN_SEC);
    CRM.Storage.save();
  }

  function setWeeklyBosses(profile, count) {
    const comp = computeProfileTimers(profile);
    profile.timers.weeklyBossesUsed = Math.min(3, Math.max(0, count));
    profile.timers.weeklyBossesWeekKey = comp.activeWeekKey;
    CRM.Storage.save();
  }

  function toggleEndgame(profile, mode) {
    const comp = computeProfileTimers(profile);
    if (mode === "abyss") {
      profile.timers.abyssClearedCycle =
        profile.timers.abyssClearedCycle === comp.currentAbyssCycle ? "" : comp.currentAbyssCycle;
    } else if (mode === "theater") {
      profile.timers.theaterClearedCycle =
        profile.timers.theaterClearedCycle === comp.currentTheaterCycle ? "" : comp.currentTheaterCycle;
    }
    CRM.Storage.save();
  }

  CRM.Timers = {
    RESIN_MAX,
    SEVEN_DAYS_SEC,
    GARDEN_SEC,
    computeProfileTimers,
    adjustResin,
    setResinExact,
    craftCondensed,
    useCondensed,
    collectTeapot,
    setTeapotExact,
    resetCooldown,
    setWeeklyBosses,
    toggleEndgame,
  };
})(window);
