(function (global) {
  const CRM = (global.GenshinCRM = global.GenshinCRM || {});

  const PROP_LABELS = {
    FIGHT_PROP_CRITICAL: "Крит. шанс %",
    critRate_: "Крит. шанс %",
    FIGHT_PROP_CRITICAL_HURT: "Крит. урон %",
    critDMG_: "Крит. урон %",
    FIGHT_PROP_CHARGE_EFFICIENCY: "Восст. энергии %",
    enerRech_: "Восст. энергии %",
    FIGHT_PROP_ATTACK_PERCENT: "Сила атаки %",
    atk_: "Сила атаки %",
    FIGHT_PROP_HP_PERCENT: "HP %",
    hp_: "HP %",
    FIGHT_PROP_DEFENSE_PERCENT: "Защита %",
    def_: "Защита %",
    FIGHT_PROP_ELEMENT_MASTERY: "Мастерство стихий",
    eleMas: "Мастерство стихий",
    FIGHT_PROP_ATTACK: "Сила атаки",
    atk: "Сила атаки",
    FIGHT_PROP_HP: "HP",
    hp: "HP",
    FIGHT_PROP_DEFENSE: "Защита",
    def: "Защита",
    FIGHT_PROP_HEAL_ADD: "Бонус лечения %",
    heal_: "Бонус лечения %",
    FIGHT_PROP_FIRE_ADD_HURT: "Пиро урон %",
    pyro_dmg_: "Пиро урон %",
    FIGHT_PROP_WATER_ADD_HURT: "Гидро урон %",
    hydro_dmg_: "Гидро урон %",
    FIGHT_PROP_ICE_ADD_HURT: "Крио урон %",
    cryo_dmg_: "Крио урон %",
    FIGHT_PROP_ELEC_ADD_HURT: "Электро урон %",
    electro_dmg_: "Электро урон %",
    FIGHT_PROP_WIND_ADD_HURT: "Анемо урон %",
    anemo_dmg_: "Анемо урон %",
    FIGHT_PROP_ROCK_ADD_HURT: "Гео урон %",
    geo_dmg_: "Гео урон %",
    FIGHT_PROP_GRASS_ADD_HURT: "Дендро урон %",
    dendro_dmg_: "Дендро урон %",
    FIGHT_PROP_PHYSICAL_ADD_HURT: "Физ. урон %",
    physical_dmg_: "Физ. урон %",
  };

  function mapSlot(raw) {
    const m = {
      EQUIP_BRACER: "flower",
      flower: "flower",
      EQUIP_NECKLACE: "plume",
      plume: "plume",
      EQUIP_SHOES: "sands",
      sands: "sands",
      EQUIP_RING: "goblet",
      goblet: "goblet",
      EQUIP_DRESS: "circlet",
      circlet: "circlet",
    };
    return m[raw] || "flower";
  }

  function scoreArtifact(substats) {
    let cr = 0;
    let cd = 0;
    let rvSum = 0;
    let dead = 0;
    (substats || []).forEach((s) => {
      if (s.key === "Крит. шанс %") {
        cr += s.value;
        rvSum += (s.value / 3.89) * 100;
      } else if (s.key === "Крит. урон %") {
        cd += s.value;
        rvSum += (s.value / 7.77) * 100;
      } else if (s.key === "Восст. энергии %") {
        rvSum += (s.value / 6.48) * 100;
      } else if (s.key === "Сила атаки %" || s.key === "HP %") {
        rvSum += (s.value / 5.83) * 100;
      } else if (s.key === "Защита %") {
        rvSum += (s.value / 7.29) * 60;
      } else if (s.key === "Мастерство стихий") {
        rvSum += (s.value / 23.31) * 100;
      } else {
        dead += 1;
      }
    });
    const cv = Math.round((cr * 2 + cd) * 10) / 10;
    const rv = Math.round(Math.min(900, rvSum));
    const strongboxCandidate = dead >= 3 || (cv < 12 && rv < 260);
    return { cv, rv, strongboxCandidate };
  }

  function parseEnkaPayload(json) {
    const list = json && Array.isArray(json.avatarInfoList) ? json.avatarInfoList : null;
    if (!list) {
      throw new Error("Витрина пуста или скрыта в настройках профиля Genshin Impact («Показывать детали персонажа»).");
    }
    const now = Math.floor(Date.now() / 1000);
    const out = [];

    list.forEach((av) => {
      const id = av.avatarId;
      if (!id) return;
      const meta = CRM.Data.CHARACTER_META[id] || {
        name: `Персонаж #${id % 1000}`,
        element: "Anemo",
        rarity: 5,
        icon: null,
        roles: ["subdps"],
        erNeed: 140,
      };

      const level = Number(av.propMap?.["4001"]?.val || 90);
      const constellation = Array.isArray(av.talentIdList) ? av.talentIdList.length : 0;
      const fpm = av.fightPropMap || {};
      const critRate = Math.round((Number(fpm["20"] || 0.05)) * 1000) / 10;
      const critDmg = Math.round((Number(fpm["22"] || 0.5)) * 1000) / 10;
      const erPercent = Math.round((Number(fpm["23"] || 1.0)) * 1000) / 10;

      let weaponName = "Оружие";
      let weaponLevel = 90;
      let weaponRefinement = 1;
      const artifacts = [];

      (av.equipList || []).forEach((eq, idx) => {
        const flat = eq.flat;
        if (!flat) return;
        if (flat.itemType === "ITEM_WEAPON") {
          const ic = flat.icon || "";
          weaponName = ic ? ic.replace("UI_EquipIcon_", "").replace(/_/g, " ") : `Оружие #${eq.itemId}`;
          weaponLevel = Number(eq.weapon?.level || 90);
          const affixVals = eq.weapon?.affixMap ? Object.values(eq.weapon.affixMap) : [];
          weaponRefinement = affixVals.length > 0 ? Number(affixVals[0]) + 1 : 1;
        } else if (flat.itemType === "ITEM_RELIQUARY") {
          const slot = mapSlot(flat.equipType);
          const substats = (flat.reliquarySubstats || []).map((sub) => ({
            key: PROP_LABELS[sub.appendPropId] || "Параметр",
            value: Number(sub.statValue || 0),
          }));
          const scored = scoreArtifact(substats);
          artifacts.push({
            id: `enka-${id}-${slot}-${idx}`,
            slot,
            mainStat: PROP_LABELS[flat.reliquaryMainstat?.mainPropId] || "Параметр",
            level: Math.max(0, Number(eq.reliquary?.level || 21) - 1),
            rarity: Number(flat.rankLevel || 5),
            substats,
            cv: scored.cv,
            rv: scored.rv,
            strongboxCandidate: scored.strongboxCandidate,
          });
        }
      });

      const avgCv = artifacts.length
        ? Math.round((artifacts.reduce((s, a) => s + a.cv, 0) / artifacts.length) * 10) / 10
        : 0;
      const avgRv = artifacts.length
        ? Math.round(artifacts.reduce((s, a) => s + a.rv, 0) / artifacts.length)
        : 0;

      out.push({
        id: `enka-${id}`,
        name: meta.name,
        element: meta.element,
        rarity: meta.rarity,
        level,
        constellation,
        weaponName,
        weaponLevel,
        weaponRefinement,
        erPercent,
        critRate,
        critDmg,
        avgCv,
        avgRv,
        iconName: meta.icon,
        roles: meta.roles,
        erNeed: meta.erNeed,
        source: "enka",
        artifacts,
        updatedAt: now,
      });
    });

    return {
      nickname: json.playerInfo?.nickname || "",
      ar: json.playerInfo?.level || null,
      characters: out,
    };
  }

  /**
   * Smart browser-safe fetch for Enka.Network public UID:
   * 1) If launched via START_WEB.bat (localhost), uses the local Python relay /api/enka/{uid} (0 third-party proxies, 0 CORS errors!)
   * 2) Otherwise tries direct Enka fetch, then optional public read-only CORS relay if allowed.
   */
  async function syncEnkaForProfile(profile, uidOverride) {
    const settings = CRM.Storage.getState().settings;
    if (settings.securityMode === "bunker") {
      throw new Error("Включён режим «Бункер» (100% локально). Переключите режим на «Витрина (Enka)» в Настройках.");
    }

    const cleanUid = String(uidOverride || profile.uid || "").replace(/\D/g, "");
    if (cleanUid.length < 9) {
      throw new Error("Введите корректный 9-значный (или 10-значный) UID.");
    }

    const isLocalhost = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    const candidates = [];

    if (isLocalhost && (settings.enkaRelayMode === "auto" || settings.enkaRelayMode === "local")) {
      candidates.push({ label: "Local Relay", url: `/api/enka/${cleanUid}` });
    }
    if (settings.enkaRelayMode === "auto" || settings.enkaRelayMode === "direct") {
      candidates.push({ label: "Direct Enka", url: `https://enka.network/api/uid/${cleanUid}/` });
    }
if (settings.enkaRelayMode === "auto" || settings.enkaRelayMode === "corsproxy") {
  const target = `https://enka.network/api/uid/${cleanUid}/`;
  candidates.push({
    label: "AllOrigins",
    url: `https://api.allorigins.win/raw?url=${encodeURIComponent(target)}`,
  });
  candidates.push({
    label: "CORS.lol",
    url: `https://api.cors.lol/?url=${encodeURIComponent(target)}`,
  });
  candidates.push({
    label: "ThingProxy",
    url: `https://thingproxy.freeboard.io/fetch/${target}`,
  });
}

    let lastErr = "Не удалось подключиться к Enka.Network.";
    let payload = null;

    for (const c of candidates) {
      try {
        const res = await fetch(c.url, { headers: { Accept: "application/json" } });
        if (!res.ok) {
          lastErr = `Enka (${c.label}) вернул HTTP ${res.status}. Проверьте UID и открытость витрины.`;
          continue;
        }
        payload = await res.json();
        break;
      } catch (err) {
        lastErr = `CORS / Сеть (${c.label}): для идеальной работы Enka в браузере запустите START_WEB.bat (встроенный локальный мост) или загрузите GOOD JSON.`;
      }
    }

    if (!payload) {
      throw new Error(lastErr);
    }

    const parsed = parseEnkaPayload(payload);

    // Save UID and merge characters as permanent snapshots
    profile.uid = cleanUid;
    const detectedServer = CRM.Data.detectServerFromUid(cleanUid);
    if (detectedServer && !profile.serverRegion) {
      profile.serverRegion = detectedServer;
    }

    parsed.characters.forEach((incoming) => {
      const idx = profile.characters.findIndex((c) => c.id === incoming.id);
      if (idx >= 0) profile.characters[idx] = incoming;
      else profile.characters.unshift(incoming);
    });

    CRM.Storage.save();
    return parsed;
  }

  function importGoodJsonForProfile(profile, rawText) {
    const doc = JSON.parse(rawText);
    if (!doc || !Array.isArray(doc.characters)) {
      throw new Error("В JSON файле не найден массив 'characters' (формат GOOD).");
    }
    const now = Math.floor(Date.now() / 1000);
    const weapons = Array.isArray(doc.weapons) ? doc.weapons : [];
    const artifactsAll = Array.isArray(doc.artifacts) ? doc.artifacts : [];
    let count = 0;

    doc.characters.forEach((ch) => {
      const key = String(ch.key || "Unknown");
      const w = weapons.find((x) => x.location === key);
      const arts = artifactsAll
        .filter((a) => a.location === key)
        .map((a, idx) => {
          const substats = (a.substats || [])
            .filter((s) => s.key)
            .map((s) => ({ key: PROP_LABELS[s.key] || s.key, value: Number(s.value || 0) }));
          const scored = scoreArtifact(substats);
          return {
            id: `good-${key}-${idx}`,
            slot: mapSlot(a.slotKey),
            mainStat: PROP_LABELS[a.mainStatKey] || a.mainStatKey || "Параметр",
            level: Number(a.level || 0),
            rarity: Number(a.rarity || 5),
            substats,
            cv: scored.cv,
            rv: scored.rv,
            strongboxCandidate: scored.strongboxCandidate,
          };
        });

      const avgCv = arts.length ? Math.round((arts.reduce((s, a) => s + a.cv, 0) / arts.length) * 10) / 10 : 0;
      const avgRv = arts.length ? Math.round(arts.reduce((s, a) => s + a.rv, 0) / arts.length) : 0;
      const meta = CRM.Data.inferRolesByName(key, "Anemo");

      const rec = {
        id: `good-${key.toLowerCase()}`,
        name: key,
        element: meta.element,
        rarity: 5,
        level: Number(ch.level || 1),
        constellation: Number(ch.constellation || 0),
        weaponName: w ? String(w.key) : "Не назначено",
        weaponLevel: w ? Number(w.level || 1) : 1,
        weaponRefinement: w ? Number(w.refinement || 1) : 1,
        erPercent: 100,
        critRate: 5,
        critDmg: 50,
        avgCv,
        avgRv,
        iconName: `UI_AvatarIcon_${key}`,
        roles: meta.roles,
        erNeed: meta.erNeed,
        source: "good",
        artifacts: arts,
        updatedAt: now,
      };

      const idx = profile.characters.findIndex((c) => c.id === rec.id);
      if (idx >= 0) profile.characters[idx] = rec;
      else profile.characters.push(rec);
      count++;
    });

    CRM.Storage.save();
    return count;
  }

  function detectResonances(members) {
    const counts = {};
    members.forEach((m) => {
      counts[m.element] = (counts[m.element] || 0) + 1;
    });
    const res = [];
    if ((counts.Pyro || 0) >= 2) res.push("Пиро (+25% АТК)");
    if ((counts.Hydro || 0) >= 2) res.push("Гидро (+25% HP)");
    if ((counts.Cryo || 0) >= 2) res.push("Крио (+15% КШ)");
    if ((counts.Electro || 0) >= 2) res.push("Электро (энергия)");
    if ((counts.Anemo || 0) >= 2) res.push("Анемо (-5% КД)");
    if ((counts.Geo || 0) >= 2) res.push("Гео (+15% урона под щитом)");
    if ((counts.Dendro || 0) >= 2) res.push("Дендро (+50–100 МС)");
    if (members.length === 4 && Object.keys(counts).length === 4) {
      res.push("Переплетение (+15% сопр.)");
    }
    return res;
  }

  /**
   * Smart Team Analyzer & Rebuilder:
   * Evaluates current teams (conflicts, ER deficits, sustain, elemental reactions)
   * AND proposes stronger conflict-free team rebuilds from the user's own roster!
   */
  function analyzeTeams(profile) {
    const chars = profile.characters || [];
    const teams = profile.teams || [];

    const charUsage = new Map();
    const weaponUsage = new Map();

    teams.forEach((t) => {
      (t.memberIds || []).forEach((cid) => {
        const ch = chars.find((c) => c.id === cid);
        if (!ch) return;
        const cArr = charUsage.get(cid) || [];
        cArr.push(t.name);
        charUsage.set(cid, cArr);

        if (ch.weaponName && ch.weaponName !== "Не назначено") {
          const wArr = weaponUsage.get(ch.weaponName) || [];
          wArr.push({ teamId: t.id, teamName: t.name, charName: ch.name });
          weaponUsage.set(ch.weaponName, wArr);
        }
      });
    });

    const duplicateChars = Array.from(charUsage.entries())
      .filter(([, arr]) => arr.length > 1)
      .map(([cid, arr]) => ({
        char: chars.find((c) => c.id === cid),
        teams: arr,
      }));

    const duplicateWeapons = Array.from(weaponUsage.entries())
      .filter(([, arr]) => arr.length > 1)
      .map(([weapon, entries]) => ({ weapon, entries }));

    // Per-team deep audit
    const teamDiagnostics = teams.map((t) => {
      const members = (t.memberIds || [])
        .map((id) => chars.find((c) => c.id === id))
        .filter(Boolean);

      const resonances = detectResonances(members);
      const roles = new Set();
      const elems = new Set();
      const erWarnings = [];

      members.forEach((m) => {
        elems.add(m.element);
        const meta = CRM.Data.inferRolesByName(m.name, m.element);
        (m.roles || meta.roles).forEach((r) => roles.add(r));
        const targetEr = m.erNeed || meta.erNeed || 130;
        if (m.erPercent < targetEr - 10) {
          erWarnings.push(`${m.name}: ${Math.round(m.erPercent)}% (нужно ~${targetEr}%)`);
        }
      });

      const tips = [];
      let synergyScore = members.length * 14 + resonances.length * 10;

      // Reaction bonuses
      if (elems.has("Hydro") && elems.has("Pyro")) {
        synergyScore += 18;
      } else if (elems.has("Dendro") && elems.has("Hydro") && elems.has("Electro")) {
        synergyScore += 22;
      } else if (elems.has("Cryo") && elems.has("Hydro")) {
        synergyScore += 15;
      } else if (elems.has("Pyro") && elems.has("Cryo")) {
        synergyScore += 16;
      } else if (elems.has("Dendro") && elems.has("Electro")) {
        synergyScore += 16;
      }

      if (members.length >= 3 && !roles.has("healer") && !roles.has("shielder")) {
        tips.push("Нет хилера или щитовика — в 12-м этаже Бездны команда будет терять темп.");
        synergyScore -= 12;
      }
      if (members.length >= 3 && !roles.has("anemo_shred") && !elems.has("Dendro") && !elems.has("Geo")) {
        tips.push("Нет среза сопротивлений (Кадзуха / Сахароза / Шилонен / Сянь Юнь) — добавление даст +25–35% к урону.");
      }
      if (members.some((m) => m.name === "Фурина") && !roles.has("healer")) {
        tips.push("В пачке с Фуриной критически нужен массовый хилер для стаков Фанфар.");
        synergyScore -= 15;
      }
      if (erWarnings.length > 0) {
        tips.push(`Нехватка ВЭ сломает ротацию: ${erWarnings.join(", ")}.`);
        synergyScore -= erWarnings.length * 6;
      }

      const avgCv = members.length
        ? Math.round((members.reduce((s, m) => s + (m.avgCv || 0), 0) / members.length) * 10) / 10
        : 0;

      return {
        teamId: t.id,
        members,
        resonances,
        erWarnings,
        tips,
        avgCv,
        synergyScore: Math.max(0, Math.min(100, Math.round(synergyScore))),
      };
    });

    // Auto-Rebuild Proposal: build up to 2 conflict-free stronger squads from user's roster!
    const suggestions = buildStrongerSuggestions(chars);

    return {
      charUsage,
      weaponUsage,
      duplicateChars,
      duplicateWeapons,
      teamDiagnostics,
      suggestions,
    };
  }

  function buildStrongerSuggestions(chars) {
    if (chars.length < 4) return [];

    // Sort roster by build power (level + CV + 5* priority)
    const ranked = [...chars].map((c) => {
      const meta = CRM.Data.inferRolesByName(c.name, c.element);
      return {
        ...c,
        roles: c.roles || meta.roles,
        power: (c.level || 1) * 1.2 + (c.avgCv || 0) * 1.5 + (c.rarity === 5 ? 18 : 6),
      };
    }).sort((a, b) => b.power - a.power);

    const usedIds = new Set();
    const proposed = [];

    const dpsCandidates = ranked.filter((c) => c.roles.includes("dps"));
    const anchors = dpsCandidates.length >= 2 ? dpsCandidates.slice(0, 2) : ranked.slice(0, 2);

    anchors.forEach((anchor, idx) => {
      if (usedIds.has(anchor.id)) return;
      const squad = [anchor];
      usedIds.add(anchor.id);

      const pool = () => ranked.filter((c) => !usedIds.has(c.id));

      // 1. Pick best elemental reaction partner
      let reactionTarget = null;
      if (anchor.element === "Pyro") {
        reactionTarget = pool().find((c) => c.element === "Hydro" && (c.roles.includes("subdps") || c.roles.includes("support")))
          || pool().find((c) => c.element === "Cryo" && c.roles.includes("support"));
      } else if (anchor.element === "Hydro") {
        reactionTarget = pool().find((c) => c.element === "Dendro" || c.element === "Pyro" || c.element === "Electro");
      } else if (anchor.element === "Cryo") {
        reactionTarget = pool().find((c) => c.element === "Electro" || c.element === "Hydro" || c.element === "Cryo");
      } else if (anchor.element === "Dendro") {
        reactionTarget = pool().find((c) => c.element === "Electro" || c.element === "Hydro");
      } else if (anchor.element === "Electro") {
        reactionTarget = pool().find((c) => c.element === "Dendro" || c.element === "Hydro" || c.element === "Pyro");
      } else if (anchor.element === "Geo") {
        reactionTarget = pool().find((c) => c.element === "Geo" || c.element === "Pyro" || c.element === "Hydro");
      } else {
        reactionTarget = pool().find((c) => c.roles.includes("subdps") || c.roles.includes("support"));
      }
      if (reactionTarget) {
        squad.push(reactionTarget);
        usedIds.add(reactionTarget.id);
      }

      // 2. Pick shredder / buffer
      const shred = pool().find((c) => c.roles.includes("anemo_shred") || c.roles.includes("support"));
      if (shred && squad.length < 4) {
        squad.push(shred);
        usedIds.add(shred.id);
      }

      // 3. Ensure sustain (healer / shielder)
      const hasSustain = squad.some((c) => c.roles.includes("healer") || c.roles.includes("shielder"));
      if (!hasSustain && squad.length < 4) {
        const sustain = pool().find((c) => c.roles.includes("healer") || c.roles.includes("shielder"));
        if (sustain) {
          squad.push(sustain);
          usedIds.add(sustain.id);
        }
      }

      // 4. Fill remaining slots by highest power
      while (squad.length < 4) {
        const next = pool()[0];
        if (!next) break;
        squad.push(next);
        usedIds.add(next.id);
      }

      if (squad.length >= 3) {
        const elems = new Set(squad.map((m) => m.element));
        let archetype = "Сбалансированный отряд";
        if (elems.has("Dendro") && elems.has("Hydro") && elems.has("Electro")) archetype = "Вегетация (Hyperbloom)";
        else if (elems.has("Pyro") && elems.has("Hydro")) archetype = "Пар (Vaporize)";
        else if (elems.has("Pyro") && elems.has("Cryo")) archetype = "Таяние (Melt)";
        else if (elems.has("Cryo") && elems.has("Electro") && anchor.name === "Эола") archetype = "Сверхпроводник (Физ. керри)";
        else if (elems.has("Cryo") && elems.has("Hydro")) archetype = "Заморозка (Freeze)";
        else if (elems.has("Dendro") && elems.has("Electro")) archetype = "Стимуляция (Aggravate/Spread)";
        else if (elems.has("Geo") && squad.filter((m) => m.element === "Geo").length >= 2) archetype = "Гео-ядро";

        proposed.push({
          title: `Рекомендация #${idx + 1} · ${archetype}`,
          memberIds: squad.map((m) => m.id),
          members: squad,
          reason: `Ядро вокруг ${anchor.name} без пересечений по героям с другим отрядом. Резонансы: ${detectResonances(squad).join(", ") || "Гибкий состав"}.`,
        });
      }
    });

    return proposed;
  }

  CRM.Analyzer = {
    scoreArtifact,
    syncEnkaForProfile,
    importGoodJsonForProfile,
    detectResonances,
    analyzeTeams,
  };
})(window);
