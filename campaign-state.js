/* VALDIA campaign persistence foundation
 * Versioned campaign data, deliberately independent of stage/map content.
 * No EXP curve, growth rates, equipment rules, or recovery rules are assumed.
 */
(function(global){
  "use strict";
  const SCHEMA_VERSION = 1;
  const DEFAULT_CLASS_FIELDS = ["job"];
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));

  function fromUnit(unit){
    const stats = {};
    ["maxHp","atk","def","agi","dex","move","range"].forEach(key => {
      if (Number.isFinite(Number(unit[key]))) stats[key] = Number(unit[key]);
    });
    return {
      id: unit.id,
      name: unit.name || "",
      level: 1,
      experience: 0,
      stats,
      classId: unit.classId || unit.job || "",
      skills: Array.isArray(unit.skills) ? clone(unit.skills) : [],
      equipment: {},
      inventory: [],
      records: { victories: 0, defeats: 0, kills: 0 }
    };
  }

  function normalizeCharacter(saved, base){
    const fresh = fromUnit(base);
    if (!saved || typeof saved !== "object") return fresh;
    return {
      ...fresh,
      ...saved,
      id: base.id,
      level: Math.max(1, Number(saved.level) || 1),
      experience: Math.max(0, Number(saved.experience) || 0),
      stats: { ...fresh.stats, ...(saved.stats && typeof saved.stats === "object" ? saved.stats : {}) },
      skills: Array.isArray(saved.skills) ? clone(saved.skills) : fresh.skills,
      equipment: saved.equipment && typeof saved.equipment === "object" ? clone(saved.equipment) : {},
      inventory: Array.isArray(saved.inventory) ? clone(saved.inventory) : [],
      records: { ...fresh.records, ...(saved.records && typeof saved.records === "object" ? saved.records : {}) }
    };
  }

  function create(units, previous){
    const old = previous && previous.characters && typeof previous.characters === "object"
      ? previous.characters : {};
    const characters = {};
    units.filter(unit => unit.side === "ally").forEach(unit => {
      characters[String(unit.id)] = normalizeCharacter(old[String(unit.id)], unit);
    });
    return {
      schemaVersion: SCHEMA_VERSION,
      campaignId: previous && previous.campaignId || null,
      currentStageId: previous && previous.currentStageId || "stage-1",
      clearedStageIds: Array.isArray(previous && previous.clearedStageIds) ? clone(previous.clearedStageIds) : [],
      characters,
      partyInventory: Array.isArray(previous && previous.partyInventory) ? clone(previous.partyInventory) : [],
      updatedAt: new Date().toISOString()
    };
  }

  function applyToUnits(units, campaign){
    if (!campaign || !campaign.characters) return;
    units.filter(unit => unit.side === "ally").forEach(unit => {
      const data = campaign.characters[String(unit.id)];
      if (!data) return;
      Object.keys(data.stats || {}).forEach(key => {
        if (key in unit && Number.isFinite(Number(data.stats[key]))) unit[key] = Number(data.stats[key]);
      });
      if (data.classId) { unit.classId = data.classId; unit.job = data.classId; }
      if (Array.isArray(data.skills)) unit.skills = clone(data.skills);
    });
  }

  function snapshot(units, previous){
    const campaign = create(units, previous);
    units.filter(unit => unit.side === "ally").forEach(unit => {
      const old = campaign.characters[String(unit.id)] || fromUnit(unit);
      const stats = { ...old.stats };
      ["maxHp","atk","def","agi","dex","move","range"].forEach(key => {
        if (Number.isFinite(Number(unit[key]))) stats[key] = Number(unit[key]);
      });
      campaign.characters[String(unit.id)] = {
        ...old,
        name: unit.name || old.name,
        stats,
        classId: unit.classId || unit.job || old.classId,
        skills: Array.isArray(unit.skills) ? clone(unit.skills) : old.skills
      };
    });
    campaign.updatedAt = new Date().toISOString();
    return campaign;
  }

  function migrateSave(save, units){
    if (!save || typeof save !== "object") return save;
    const campaign = create(units, save.campaign || null);
    if (!save.campaign) campaign.migratedFromSaveVersion = Number(save.version) || 1;
    return { ...save, version: Math.max(2, Number(save.version) || 1), campaign };
  }

  global.ValdiaCampaign = Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    create,
    snapshot,
    applyToUnits,
    migrateSave
  });
})(window);
