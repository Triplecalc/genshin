(function (global) {
  const CRM = (global.GenshinCRM = global.GenshinCRM || {});

  const STORAGE_KEY = "genshin_crm_web_state_v1";

  function nowSec() {
    return Math.floor(Date.now() / 1000);
  }

  function makeId(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function createEmptyTimers() {
    const now = nowSec();
    return {
      resinBase: 140,
      resinUpdatedAt: now,
      condensedResin: 2,
      teapotBase: 1500,
      teapotRatePerHour: 30,
      teapotCap: 2400,
      teapotUpdatedAt: now,
      transformerReadyAt: now + 2 * 86400,
      crystalflyTrapReadyAt: now + 3 * 86400,
      expeditionReadyAt: now + 5 * 3600,
      expeditionDurationHours: 20,
      gardenReadyAt: now + 24 * 3600,
      weeklyBossesUsed: 0,
      weeklyBossesWeekKey: "",
      abyssClearedCycle: "",
      theaterClearedCycle: "",
    };
  }

  function createDefaultWishes() {
    return {
      primogems: 3200,
      intertwinedFates: 10,
      pityCount: 0,
      isGuaranteed: false,
      targetBannerName: "Целевой баннер",
      targetDaysLeft: 21,
      hasWelkin: true,
      hasBp: false,
      expectedAbyssGems: 800,
      expectedEventsGems: 1680,
    };
  }

  function createProfile({ name, uid, serverRegion, withStarterGoals }) {
    const cleanUid = String(uid || "").replace(/\D/g, "");
    const detected = CRM.Data.detectServerFromUid(cleanUid);
    const region = serverRegion || detected || "europe";

    return {
      id: makeId("prof"),
      name: (name || "Основной аккаунт").trim(),
      uid: cleanUid,
      serverRegion: region,
      createdAt: nowSec(),
      timers: createEmptyTimers(),
      characters: [],
      teams: [
        { id: makeId("team"), name: "Бездна · 1 половина", purpose: "abyss_1", memberIds: [], notes: "" },
        { id: makeId("team"), name: "Бездна · 2 половина", purpose: "abyss_2", memberIds: [], notes: "" },
      ],
      farmGoals: withStarterGoals
        ? [
            {
              id: makeId("goal"),
              name: "Таланты основного ДД (8 → 10)",
              element: "Cryo",
              domainDays: [2, 5, 7],
              domainName: "Забытый каньон",
              materialName: "Философия о «Борьбе»",
              currentProgress: 6,
              targetProgress: 22,
              estimatedResinDays: 3,
              completed: false,
            },
          ]
        : [],
      wishes: createDefaultWishes(),
      notifFlags: {
        resinWarnSent: false,
        resinCapSent: false,
        teapotWarnSent: false,
        transformerSentFor: 0,
        crystalflySentFor: 0,
        expeditionSentFor: 0,
        gardenSentFor: 0,
      },
    };
  }

  function createInitialState() {
    const firstProfile = createProfile({
      name: "Основной аккаунт",
      uid: "",
      serverRegion: "europe",
      withStarterGoals: true,
    });

    return {
      version: 1,
      activeProfileId: firstProfile.id,
      settings: {
        securityMode: "showcase", // "bunker" | "showcase"
        useHdIcons: true,
        enkaRelayMode: "auto", // "auto" | "local" | "direct" | "corsproxy"
        notificationsEnabled: true,
        notifyAllProfiles: true,
        soundEnabled: true,
        resinWarnThreshold: 180,
        teapotWarnPercent: 90,
        quietHoursEnabled: false,
        quietStartHour: 23,
        quietEndHour: 8,
        dndUntilTs: null,
        mapProvider: "appsample",
      },
      profiles: [firstProfile],
    };
  }

  let _state = null;
  const _listeners = [];

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
          _state = parsed;
          if (!_state.profiles.some((p) => p.id === _state.activeProfileId)) {
            _state.activeProfileId = _state.profiles[0].id;
          }
          return _state;
        }
      }
    } catch (err) {
      console.warn("Storage parse warning, creating fresh state:", err);
    }
    _state = createInitialState();
    save();
    return _state;
  }

  function save(silent) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(_state));
    } catch (err) {
      console.error("Failed to save localStorage:", err);
    }
    if (!silent) {
      _listeners.forEach((fn) => fn(_state));
    }
  }

  function getState() {
    if (!_state) load();
    return _state;
  }

  function getActiveProfile() {
    const st = getState();
    return st.profiles.find((p) => p.id === st.activeProfileId) || st.profiles[0];
  }

  function subscribe(fn) {
    _listeners.push(fn);
  }

  function setActiveProfile(profileId) {
    const st = getState();
    if (st.profiles.some((p) => p.id === profileId)) {
      st.activeProfileId = profileId;
      save();
    }
  }

  function addProfile(name, uid, serverRegion) {
    const st = getState();
    const prof = createProfile({ name, uid, serverRegion, withStarterGoals: false });
    st.profiles.push(prof);
    st.activeProfileId = prof.id;
    save();
    return prof;
  }

  function updateProfileMeta(profileId, { name, uid, serverRegion }) {
    const st = getState();
    const prof = st.profiles.find((p) => p.id === profileId);
    if (!prof) return;
    if (name !== undefined && name.trim()) prof.name = name.trim();
    if (uid !== undefined) prof.uid = String(uid).replace(/\D/g, "");
    if (serverRegion !== undefined) prof.serverRegion = serverRegion;
    save();
  }

  function resetProfileUid(profileId) {
    const st = getState();
    const prof = st.profiles.find((p) => p.id === profileId);
    if (!prof) return;
    prof.uid = "";
    save();
  }

  function resetProfileAllData(profileId) {
    const st = getState();
    const prof = st.profiles.find((p) => p.id === profileId);
    if (!prof) return;
    prof.uid = "";
    prof.timers = createEmptyTimers();
    prof.characters = [];
    prof.teams = [
      { id: makeId("team"), name: "Бездна · 1 половина", purpose: "abyss_1", memberIds: [], notes: "" },
      { id: makeId("team"), name: "Бездна · 2 половина", purpose: "abyss_2", memberIds: [], notes: "" },
    ];
    prof.farmGoals = [];
    prof.wishes = createDefaultWishes();
    save();
  }

  function deleteProfile(profileId) {
    const st = getState();
    if (st.profiles.length <= 1) {
      throw new Error("Нельзя удалить последний профиль. Вы можете сбросить его данные или создать новый.");
    }
    st.profiles = st.profiles.filter((p) => p.id !== profileId);
    if (st.activeProfileId === profileId) {
      st.activeProfileId = st.profiles[0].id;
    }
    save();
  }

  function updateSettings(patch) {
    const st = getState();
    st.settings = Object.assign({}, st.settings, patch);
    save();
  }

  function exportAllJson() {
    return JSON.stringify(getState(), null, 2);
  }

  function importAllJson(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
      throw new Error("Неверный формат резервной копии Genshin CRM.");
    }
    _state = parsed;
    if (!_state.profiles.some((p) => p.id === _state.activeProfileId)) {
      _state.activeProfileId = _state.profiles[0].id;
    }
    save();
  }

  // Listen to storage events across tabs / pop-out widget windows!
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        _state = JSON.parse(e.newValue);
        _listeners.forEach((fn) => fn(_state));
      } catch (_) {}
    }
  });

  CRM.Storage = {
    STORAGE_KEY,
    makeId,
    load,
    save,
    getState,
    getActiveProfile,
    subscribe,
    setActiveProfile,
    addProfile,
    updateProfileMeta,
    resetProfileUid,
    resetProfileAllData,
    deleteProfile,
    updateSettings,
    exportAllJson,
    importAllJson,
  };
})(window);
