/* 悟空别走 — 数值与文案。全部为原创设定。 */
(function (global) {
  const MAP_ROWS = [
    "opppox",
    "oxxpxx",
    "opppox",
    "opxxox",
    "oppppo",
    "xxxxpx",
    "xooppp",
    "xxxxob",
  ];

  const ROUTE = [
    [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [2, 2], [1, 2],
    [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [4, 5], [4, 6],
    [5, 6], [5, 7],
  ];

  const SOLDIERS = {
    dao: {
      key: "dao", char: "刀", name: "刀兵",
      range: 1.45, interval: 0.46, dmg: 10,
      splash: 0, pierce: 1, style: "slash",
      tint: "#8d3b3b", blurb: "近身快斩",
    },
    qiang: {
      key: "qiang", char: "枪", name: "枪兵",
      range: 2.45, interval: 0.76, dmg: 17,
      splash: 0, pierce: 2, style: "spear",
      tint: "#34557a", blurb: "中距贯穿",
    },
    gong: {
      key: "gong", char: "弓", name: "弓兵",
      range: 3.7, interval: 0.66, dmg: 13,
      splash: 0, pierce: 1, style: "arrow",
      tint: "#2c6a4e", blurb: "远程点射",
    },
    qi: {
      key: "qi", char: "骑", name: "骑兵",
      range: 1.8, interval: 0.92, dmg: 24,
      splash: 0.75, pierce: 1, style: "smash",
      tint: "#8a5a12", blurb: "重击溅射",
    },
  };

  const FRAGMENTS = {
    wu: { key: "wu", char: "悟", pair: "kong", general: "wukong" },
    kong: { key: "kong", char: "空", pair: "wu", general: "wukong" },
    na: { key: "na", char: "哪", pair: "zha", general: "nezha" },
    zha: { key: "zha", char: "吒", pair: "na", general: "nezha" },
    ba: { key: "ba", char: "八", pair: "jie", general: "bajie" },
    jie: { key: "jie", char: "戒", pair: "ba", general: "bajie" },
    sha: { key: "sha", char: "沙", pair: "jing", general: "shaseng" },
    jing: { key: "jing", char: "净", pair: "sha", general: "shaseng" },
    yang: { key: "yang", char: "杨", pair: "jian", general: "erlang" },
    jian: { key: "jian", char: "戬", pair: "yang", general: "erlang" },
    tang: { key: "tang", char: "唐", pair: "zang", general: "tangseng" },
    zang: { key: "zang", char: "藏", pair: "tang", general: "tangseng" },
  };

  const GENERALS = {
    wukong: {
      key: "wukong", name: "孙悟空", short: "悟空", recipe: "悟 + 空",
      range: 4.3, interval: 0.58, dmg: 72,
      splash: 0, pierce: 99, style: "beam",
      aura: "#f0b429", spell: "staff", spellCd: 8.5,
      blurb: "金箍棒贯穿一路妖怪",
    },
    nezha: {
      key: "nezha", name: "哪吒", short: "哪吒", recipe: "哪 + 吒",
      range: 3.2, interval: 0.4, dmg: 46,
      splash: 0.9, pierce: 1, style: "wheel",
      aura: "#e36b8a", spell: "ring", spellCd: 7.5,
      blurb: "风火轮连打多名妖怪",
    },
    bajie: {
      key: "bajie", name: "猪八戒", short: "八戒", recipe: "八 + 戒",
      range: 1.95, interval: 0.86, dmg: 64,
      splash: 0.7, pierce: 1, style: "rake", stun: 0.75,
      aura: "#d9846a", spell: "shout", spellCd: 9,
      blurb: "钉耙砸地，短暂定身",
    },
    shaseng: {
      key: "shaseng", name: "沙悟净", short: "沙僧", recipe: "沙 + 净",
      range: 3.0, interval: 0.72, dmg: 58,
      splash: 0, pierce: 1, style: "staffhit", execute: 0.24,
      aura: "#4f8fbf", spell: "reap", spellCd: 8.5,
      blurb: "专斩残血妖怪",
    },
    erlang: {
      key: "erlang", name: "杨戬", short: "杨戬", recipe: "杨 + 戬",
      range: 4.1, interval: 0.68, dmg: 54,
      splash: 0, pierce: 1, style: "spear", trueDmg: true,
      aura: "#c9d4e8", spell: "eye", spellCd: 9.5,
      blurb: "三尖两刃，无视护体",
    },
    tangseng: {
      key: "tangseng", name: "唐三藏", short: "唐僧", recipe: "唐 + 藏",
      range: 3.3, interval: 1.05, dmg: 12,
      splash: 0, pierce: 1, style: "chant", slow: 0.38,
      auraPower: 0.2, aura: "#e7c56a", spell: "mantra", spellCd: 10,
      support: true,
      blurb: "诵经迟滞妖怪，并加快邻近同伴",
    },
  };

  const ENEMIES = {
    xiaoyao: { key: "xiaoyao", name: "小妖", hp: 34, speed: 54, reward: 6, xp: 5, r: 13, kind: "imp" },
    lang: { key: "lang", name: "狼妖", hp: 52, speed: 70, reward: 8, xp: 6, r: 14, kind: "wolf" },
    hu: { key: "hu", name: "虎妖", hp: 96, speed: 50, reward: 11, xp: 8, r: 16, kind: "tiger" },
    zhizhu: { key: "zhizhu", name: "蜘蛛精", hp: 74, speed: 62, reward: 10, xp: 7, r: 14, kind: "spider" },
    baigu: { key: "baigu", name: "白骨精", hp: 460, speed: 42, reward: 30, xp: 22, r: 18, kind: "bone", boss: true },
    niumo: { key: "niumo", name: "牛魔王", hp: 1080, speed: 36, reward: 52, xp: 36, r: 22, kind: "bull", boss: true },
    honghai: { key: "honghai", name: "红孩儿", hp: 1500, speed: 46, reward: 64, xp: 42, r: 17, kind: "flame", boss: true },
    liuer: { key: "liuer", name: "六耳猕猴", hp: 1900, speed: 58, reward: 74, xp: 48, r: 17, kind: "monkey", boss: true },
    jinjiao: { key: "jinjiao", name: "金角大王", hp: 2300, speed: 40, reward: 84, xp: 54, r: 20, kind: "horn", boss: true, horn: "#e0b43a" },
    yinjiao: { key: "yinjiao", name: "银角大王", hp: 2600, speed: 42, reward: 90, xp: 58, r: 20, kind: "horn", boss: true, horn: "#d5dde8" },
  };

  const BUFFS = [
    { id: "brothers", name: "兄弟齐心", desc: "孙悟空与哪吒的攻击力翻倍。" },
    { id: "weapon", name: "天降神兵", desc: "每合成或升级一名神将，其神兵升一阶，伤害大增。" },
    { id: "taiyi", name: "太乙加持", desc: "所有攻击与法术的冷却缩短两成。" },
    { id: "bless", name: "洞天福地", desc: "立刻点化一块空地为洞天福地。此后挖地更容易遇见福地。站在福地上的单位升级快一倍。" },
    { id: "wanxian", name: "万仙来朝", desc: "合成三名神将之后，后续征召全部变为神将字符。" },
    { id: "yuanshen", name: "元神法相", desc: "升到金色的神将可以施展法术。" },
  ];

  const NORMAL_WAVES = 10;
  const START_INCENSE = 120;
  const SUMMON_BASE = 12;
  const SUMMON_STEP = 3;
  const DIG_BASE = 18;
  const DIG_STEP = 5;
  const BLESS_CHANCE = 0.2;
  const BLESS_CHANCE_BUFF = 0.55;
  const SOLDIER_MAX = 5;
  const GENERAL_MAX = 3;

  function soldierXpNeed(level) {
    return [0, 40, 88, 150, 230][level] || 99999;
  }

  function generalXpNeed(level) {
    return [0, 80, 180][level] || 99999;
  }

  function waveScale(n) {
    const early = Math.pow(1.16, n - 1);
    if (n <= NORMAL_WAVES) return early;
    return Math.pow(1.16, NORMAL_WAVES - 1) * Math.pow(1.46, n - NORMAL_WAVES);
  }

  function bossForWave(n) {
    const order = ["baigu", "niumo", "honghai", "liuer", "jinjiao", "yinjiao"];
    const idx = Math.max(0, Math.floor(n / 5) - 1) % order.length;
    return order[idx];
  }

  function buildWave(n) {
    const scale = waveScale(n);
    const groups = [];
    if (n % 5 === 0) {
      const extra = n > NORMAL_WAVES ? Math.floor((n - NORMAL_WAVES) * 1.2) : 0;
      groups.push({ type: n <= 2 ? "xiaoyao" : n <= 6 ? "lang" : "hu", count: 4 + Math.floor(n / 2) + extra, hpMul: scale });
      groups.push({ type: bossForWave(n), count: 1, hpMul: scale * (n > NORMAL_WAVES ? 1.45 : 1) });
    } else if (n <= 2) {
      groups.push({ type: "xiaoyao", count: 5 + n, hpMul: scale });
    } else if (n <= 4) {
      groups.push({ type: "xiaoyao", count: 5, hpMul: scale });
      groups.push({ type: "lang", count: 2 + n, hpMul: scale });
    } else if (n <= 7) {
      groups.push({ type: "lang", count: 4, hpMul: scale });
      groups.push({ type: "zhizhu", count: 3 + (n - 5), hpMul: scale });
      groups.push({ type: "hu", count: 2, hpMul: scale });
    } else {
      const extra = n > NORMAL_WAVES ? Math.floor((n - NORMAL_WAVES) * 1.8) : 0;
      groups.push({ type: "zhizhu", count: 4 + Math.floor(extra / 2), hpMul: scale });
      groups.push({ type: "hu", count: 3 + Math.floor((n - 8) / 2) + Math.floor(extra / 3), hpMul: scale });
      groups.push({ type: "lang", count: 4 + Math.floor(extra / 2), hpMul: scale });
    }
    const queue = [];
    groups.forEach((g) => {
      const def = ENEMIES[g.type];
      for (let i = 0; i < g.count; i++) {
        queue.push({
          type: g.type,
          hp: Math.round(def.hp * g.hpMul),
          speed: def.speed * (n > NORMAL_WAVES
            ? (1 + Math.min(1.7, 0.3 + (n - NORMAL_WAVES) * 0.07))
            : (1 + Math.min(0.28, (n - 1) * 0.02))),
          reward: def.reward + Math.floor(n / 3),
          xp: def.xp,
        });
      }
    });
    return queue;
  }

  global.WKData = {
    COLS: 6,
    ROWS: 8,
    MAP_ROWS,
    ROUTE,
    SOLDIERS,
    FRAGMENTS,
    GENERALS,
    ENEMIES,
    BUFFS,
    NORMAL_WAVES,
    START_INCENSE,
    SUMMON_BASE,
    SUMMON_STEP,
    DIG_BASE,
    DIG_STEP,
    BLESS_CHANCE,
    BLESS_CHANCE_BUFF,
    SOLDIER_MAX,
    GENERAL_MAX,
    soldierXpNeed,
    generalXpNeed,
    buildWave,
    SAVE_KEY: "wukong-biezou-v1",
  };
})(window);
