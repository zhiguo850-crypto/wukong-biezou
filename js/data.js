/* 花果山 — 数值与文案。全部为原创设定。 */
(function (global) {
  const SOLDIERS = {
    gun: { key: "gun", char: "棍", name: "棍兵", range: 1.55, interval: 0.52, dmg: 11, style: "staff", tint: "#3d4634" },
    gong: { key: "gong", char: "弓", name: "弓兵", range: 3.4, interval: 0.7, dmg: 12, style: "arrow", tint: "#2c6a4e" },
    qiang: { key: "qiang", char: "枪", name: "枪兵", range: 2.3, interval: 0.74, dmg: 16, style: "spear", tint: "#34557a" },
    dao: { key: "dao", char: "刀", name: "刀兵", range: 1.4, interval: 0.42, dmg: 10, style: "slash", tint: "#8d3b3b" },
  };

  const GENERALS = {
    nezha: {
      key: "nezha", name: "哪吒", a: "哪", b: "吒",
      range: 3.1, interval: 0.4, dmg: 34, style: "wheel",
      skill: "风火轮", skillCd: 7.2, color: "#c4453c", aura: "#f0b0a4",
    },
    yanwang: {
      key: "yanwang", name: "阎王", a: "阎", b: "王",
      range: 2.6, interval: 0.78, dmg: 42, style: "seal",
      skill: "生死簿", skillCd: 8.4, color: "#6b3d8a", aura: "#d2b4ea",
    },
    wukong: {
      key: "wukong", name: "悟空", a: "悟", b: "空",
      range: 3.6, interval: 0.5, dmg: 40, style: "beam",
      skill: "金箍棒", skillCd: 7.6, color: "#b8860b", aura: "#ffe08a",
    },
    xiongdi: {
      key: "xiongdi", name: "熊帝", a: "熊", b: "帝",
      range: 2.2, interval: 0.86, dmg: 46, style: "smash",
      skill: "熊罴震", skillCd: 8.8, color: "#8a5a12", aura: "#f0d48a",
    },
    jianying: {
      key: "jianying", name: "戭营", a: "戭", b: "营",
      range: 3.0, interval: 0.62, dmg: 36, style: "spear",
      skill: "封神出窍", skillCd: 8.0, color: "#8a6a12", aura: "#ffe7a0",
    },
    gunwang: {
      key: "gunwang", name: "棍王", a: "棍", b: "王",
      range: 2.8, interval: 0.48, dmg: 38, style: "staff",
      skill: "棍卷风云", skillCd: 7.4, color: "#3d4634", aura: "#d7e4c8",
      needsFragGun: true,
    },
    jinzha: {
      key: "jinzha", name: "金吒", a: "金", b: "吒",
      range: 2.7, interval: 0.56, dmg: 32, style: "slash",
      skill: "金光斩", skillCd: 8.2, color: "#a67c12", aura: "#ffe08a",
    },
    muzha: {
      key: "muzha", name: "木吒", a: "木", b: "吒",
      range: 2.5, interval: 0.6, dmg: 30, style: "staff",
      skill: "木灵缚", skillCd: 8.6, color: "#3f6a38", aura: "#cfe0b0",
    },
  };

  const FRAG_CHARS = ["哪", "吒", "阎", "王", "悟", "空", "熊", "帝", "戭", "营", "金", "木"];

  const ITEMS = {
    peach: { id: "peach", name: "蟠桃", desc: "回复己方基地生命" },
    arms: { id: "arms", name: "神兵", desc: "己方全体加速攻击" },
    talisman: { id: "talisman", name: "定身符", desc: "冻结来犯猴群" },
    bell: { id: "bell", name: "惊魂铃", desc: "唤醒沉睡兵将并提高伤害" },
    fruit: { id: "fruit", name: "仙桃", desc: "立刻获得桃子" },
  };

  const WAVES = 12;
  const START_PEACH = 40;
  const SUMMON_BASE = 26;
  const BASE_HP = 18;
  const TRAY_SIZE = 5;
  const SOLDIER_MAX = 5;
  const GENERAL_MAX = 5;
  const FENGSHEN_CHARGES = 3;

  function waveSpec(n) {
    const count = 6 + n * 2;
    const hp = Math.round(16 * Math.pow(1.16, n - 1));
    const speed = 28 + n * 1.4;
    const boss = n % 4 === 0;
    return { count: count, hp: hp, speed: speed, boss: boss, reward: 1 };
  }

  global.HGData = {
    COLS: 8,
    ROWS: 5,
    GRID_C0: 1,
    GRID_C1: 6,
    SOLDIERS: SOLDIERS,
    GENERALS: GENERALS,
    FRAG_CHARS: FRAG_CHARS,
    ITEMS: ITEMS,
    WAVES: WAVES,
    START_PEACH: START_PEACH,
    SUMMON_BASE: SUMMON_BASE,
    BASE_HP: BASE_HP,
    TRAY_SIZE: TRAY_SIZE,
    SOLDIER_MAX: SOLDIER_MAX,
    GENERAL_MAX: GENERAL_MAX,
    FENGSHEN_CHARGES: FENGSHEN_CHARGES,
    waveSpec: waveSpec,
    SAVE_KEY: "huaguoshan-v1",
  };
})(window);
