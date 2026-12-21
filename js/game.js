/* 悟空别走 — 对局、合成、波次与界面。 */
(function () {
  const D = window.WKData;
  const R = window.WKRender;
  const A = window.WKAudio;

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");

  const el = {
    hud: document.getElementById("hud"),
    dock: document.getElementById("dock"),
    menu: document.getElementById("screen-menu"),
    help: document.getElementById("screen-help"),
    codex: document.getElementById("screen-codex"),
    buff: document.getElementById("screen-buff"),
    pause: document.getElementById("screen-pause"),
    end: document.getElementById("screen-end"),
    incense: document.getElementById("incense-val"),
    incenseBox: document.getElementById("incense-box"),
    wave: document.getElementById("wave-label"),
    hearts: document.getElementById("hearts"),
    pills: document.getElementById("buff-pills"),
    bar: document.getElementById("wave-bar-fill"),
    status: document.getElementById("status-line"),
    summon: document.getElementById("btn-summon"),
    summonCost: document.getElementById("summon-cost"),
    dig: document.getElementById("btn-dig"),
    digCost: document.getElementById("dig-cost"),
    fight: document.getElementById("btn-fight"),
    banner: document.getElementById("banner"),
    buffChoices: document.getElementById("buff-choices"),
    buffConfirm: document.getElementById("btn-buff-confirm"),
    mute: document.getElementById("btn-mute"),
    menuBest: document.getElementById("menu-best"),
    endTitle: document.getElementById("end-title"),
    endBody: document.getElementById("end-body"),
    endRecord: document.getElementById("end-record"),
    retry: document.getElementById("btn-retry"),
    toEndless: document.getElementById("btn-to-endless"),
    codexList: document.getElementById("codex-list"),
  };

  const params = new URLSearchParams(location.search);
  const speedMul = Math.max(1, Math.min(8, Number(params.get("speed") || 1) || 1));
  const seedParam = params.get("seed");

  let rng = Math.random;
  let layout = null;
  let path = [];
  let state = null;
  let save = loadSave();
  let lastTs = 0;
  let bannerTimer = 0;
  let drag = null;
  let selectedUid = null;
  let helpFrom = "menu";
  let codexFrom = "menu";

  A.setMuted(!!save.mute);
  el.mute.textContent = save.mute ? "静" : "音";
  refreshMenuBest();

  function loadSave() {
    try {
      const raw = localStorage.getItem(D.SAVE_KEY);
      if (!raw) return { bestEndless: 0, mute: false, codex: {} };
      const data = JSON.parse(raw);
      return {
        bestEndless: Number(data.bestEndless) || 0,
        mute: !!data.mute,
        codex: data.codex && typeof data.codex === "object" ? data.codex : {},
      };
    } catch (err) {
      return { bestEndless: 0, mute: false, codex: {} };
    }
  }

  function persist() {
    localStorage.setItem(D.SAVE_KEY, JSON.stringify(save));
  }

  function refreshMenuBest() {
    el.menuBest.textContent = save.bestEndless > 0
      ? "无尽最高：第 " + save.bestEndless + " 波"
      : "无尽最高：尚未留下纪录";
  }

  function mulberry32(seed) {
    let s = seed >>> 0;
    return function () {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rand() { return rng(); }
  function randInt(n) { return Math.floor(rand() * n); }
  function pick(arr) { return arr[randInt(arr.length)]; }

  function makeCells() {
    const cells = [];
    for (let r = 0; r < D.ROWS; r++) {
      const row = [];
      for (let c = 0; c < D.COLS; c++) {
        const ch = D.MAP_ROWS[r][c];
        const type = ch === "p" ? "path" : ch === "x" ? "locked" : ch === "b" ? "base" : "open";
        row.push({ type: type, col: c, row: r });
      }
      cells.push(row);
    }
    return cells;
  }

  function newRun(mode) {
    const seed = seedParam != null && seedParam !== ""
      ? (Number(seedParam) || 1) + (mode === "endless" ? 97 : 0)
      : (Math.random() * 1e9) >>> 0;
    rng = seedParam != null && seedParam !== "" ? mulberry32(seed) : Math.random;

    state = {
      mode: mode,
      phase: "buff",
      prevPhase: "prep",
      cells: makeCells(),
      units: [],
      enemies: [],
      projectiles: [],
      beams: [],
      floaters: [],
      particles: [],
      incense: D.START_INCENSE,
      hearts: 3,
      wave: 0,
      pendingWave: 1,
      afterBuff: "prep",
      summonCount: 0,
      digCount: 0,
      digMode: false,
      buffs: [],
      generalsFormed: 0,
      blessChance: D.BLESS_CHANCE,
      spawnQueue: [],
      spawnTimer: 0,
      waveTotal: 0,
      waveSpawned: 0,
      interlude: 0,
      uid: 1,
      eid: 1,
      time: 0,
      shake: 0,
      mantraUntil: 0,
      selectedBuff: null,
      offered: [],
      ended: false,
      kills: 0,
    };
    selectedUid = null;
    drag = null;
    offerBuffs();
    showGameChrome(true);
    hideAllScreens();
    el.buff.classList.remove("hidden");
    resize();
    syncHud();
    setStatus("先选一项本局机缘");
  }

  function hasBuff(id) {
    return state && state.buffs.indexOf(id) >= 0;
  }

  function offerBuffs() {
    const owned = state.buffs;
    const pool = D.BUFFS.filter((b) => owned.indexOf(b.id) < 0);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    state.offered = pool.slice(0, Math.min(2, pool.length));
    state.selectedBuff = state.offered.length === 1 ? state.offered[0].id : null;
    renderBuffChoices();
  }

  function renderBuffChoices() {
    el.buffChoices.innerHTML = "";
    state.offered.forEach((b) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "buff-choice" + (state.selectedBuff === b.id ? " selected" : "");
      btn.dataset.buffId = b.id;
      btn.innerHTML = "<strong>" + b.name + "</strong><span>" + b.desc + "</span>";
      btn.addEventListener("click", function () {
        A.click();
        state.selectedBuff = b.id;
        renderBuffChoices();
      });
      el.buffChoices.appendChild(btn);
    });
    el.buffConfirm.disabled = !state.selectedBuff;
  }

  function confirmBuff() {
    if (!state || !state.selectedBuff) return;
    const id = state.selectedBuff;
    if (state.buffs.indexOf(id) < 0) state.buffs.push(id);
    if (id === "bless") applyBlessBuff();
    A.click();
    el.buff.classList.add("hidden");
    if (state.afterBuff === "prep") startPrep();
    else startWave(state.pendingWave);
    syncHud();
  }

  function applyBlessBuff() {
    state.blessChance = D.BLESS_CHANCE_BUFF;
    const candidates = [];
    for (let r = 0; r < D.ROWS; r++) {
      for (let c = 0; c < D.COLS; c++) {
        if (state.cells[r][c].type === "open") candidates.push(state.cells[r][c]);
      }
    }
    if (!candidates.length) return;
    const empty = candidates.filter((cell) => !unitAt(cell.col, cell.row));
    const cell = pick(empty.length ? empty : candidates);
    cell.type = "bless";
    const p = R.cellCenter(layout, cell.col, cell.row);
    burst(p.x, p.y, "#ffe08a", 16);
    floatText(p.x, p.y - 10, "洞天福地", "#ffe08a", 16);
    A.bless();
  }

  function startPrep() {
    state.phase = "prep";
    state.wave = 0;
    state.interlude = 10;
    state.pendingWave = 1;
    showBanner("布阵");
    setStatus("先征召兵牌，摆到路边。点「迎战」可提前开战");
    syncHud();
  }

  function startWave(n) {
    state.phase = "combat";
    state.wave = n;
    state.spawnQueue = D.buildWave(n);
    state.spawnTimer = 0.35;
    state.waveTotal = state.spawnQueue.length;
    state.waveSpawned = 0;
    state.digMode = false;
    showBanner("第 " + n + " 波");
    A.wave();
    setStatus(state.mode === "endless" ? "无尽妖山，守住这一波" : "妖怪来了，别让它们靠近山门");
    syncHud();
  }

  function onWaveClear() {
    const bonus = 12 + state.wave * 3;
    addIncense(bonus);
    if (state.mode === "normal" && state.wave >= D.NORMAL_WAVES) {
      finish(true);
      return;
    }
    state.phase = "interlude";
    state.interlude = 2.8;
    state.pendingWave = state.wave + 1;
    showBanner("第 " + state.wave + " 波已守住");
    setStatus("获得香火 " + bonus + "，准备下一波");
    syncHud();
  }

  function shouldOfferAfter(clearedWave) {
    if (state.buffs.length >= D.BUFFS.length) return false;
    if (state.mode === "normal") return clearedWave === 2 || clearedWave === 5 || clearedWave === 8;
    return clearedWave > 0 && clearedWave % 3 === 0;
  }

  function advanceAfterInterlude() {
    if (shouldOfferAfter(state.wave)) {
      state.afterBuff = "wave";
      state.phase = "buff";
      offerBuffs();
      el.buff.classList.remove("hidden");
      setStatus("选择一项机缘");
      return;
    }
    startWave(state.pendingWave);
  }

  function finish(won) {
    if (!state || state.ended) return;
    state.ended = true;
    state.phase = won ? "victory" : "defeat";
    state.digMode = false;
    drag = null;
    let record = false;
    if (state.mode === "endless") {
      const reached = state.wave;
      if (reached > save.bestEndless) {
        save.bestEndless = reached;
        persist();
        record = true;
        refreshMenuBest();
      }
    }
    el.end.classList.remove("hidden");
    el.endRecord.classList.add("hidden");
    el.toEndless.classList.add("hidden");
    if (won) {
      el.endTitle.textContent = "取经成功";
      el.endBody.textContent = "山门未破，十波妖怪尽数退散。";
      el.retry.textContent = "再走一程";
      el.toEndless.classList.remove("hidden");
      A.win();
    } else {
      el.endTitle.textContent = "山门失守";
      el.endBody.textContent = "妖怪冲破了山门。你守到第 " + Math.max(1, state.wave) + " 波。";
      el.retry.textContent = "再试一次";
      if (state.mode === "endless") {
        el.endRecord.textContent = record
          ? "无尽新纪录：第 " + state.wave + " 波"
          : "无尽最高：第 " + save.bestEndless + " 波";
        el.endRecord.classList.remove("hidden");
      }
      A.lose();
    }
  }

  function summonCost() {
    return D.SUMMON_BASE + state.summonCount * D.SUMMON_STEP;
  }

  function digCost() {
    return D.DIG_BASE + state.digCount * D.DIG_STEP;
  }

  function placeable(cell) {
    return cell && (cell.type === "open" || cell.type === "bless");
  }

  function unitAt(col, row) {
    for (let i = 0; i < state.units.length; i++) {
      const u = state.units[i];
      if (u.col === col && u.row === row) return u;
    }
    return null;
  }

  function emptyCells() {
    const list = [];
    for (let r = 0; r < D.ROWS; r++) {
      for (let c = 0; c < D.COLS; c++) {
        if (placeable(state.cells[r][c]) && !unitAt(c, r)) list.push({ col: c, row: r });
      }
    }
    return list;
  }

  function nearPath(col, row) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = col + dc;
        const r = row + dr;
        if (c < 0 || r < 0 || c >= D.COLS || r >= D.ROWS) continue;
        const t = state.cells[r][c].type;
        if (t === "path" || t === "base") return true;
      }
    }
    return false;
  }

  function fragmentsOnBoard() {
    const set = {};
    state.units.forEach((u) => {
      if (u.kind === "fragment") set[u.key] = true;
    });
    return set;
  }

  function rollSummon() {
    const wanxian = hasBuff("wanxian") && state.generalsFormed >= 3;
    if (!wanxian && rand() < 0.64) {
      return { kind: "soldier", key: pick(["dao", "qiang", "gong", "qi"]) };
    }
    const have = fragmentsOnBoard();
    const keys = Object.keys(D.FRAGMENTS);
    const weights = keys.map((k) => {
      const def = D.FRAGMENTS[k];
      const pairHere = !!have[def.pair];
      const selfHere = !!have[k];
      if (pairHere && !selfHere) return 9;
      if (!selfHere && !pairHere) return 3;
      if (selfHere && !pairHere) return 2;
      return 1;
    });
    let total = 0;
    weights.forEach((w) => { total += w; });
    let roll = rand() * total;
    for (let i = 0; i < keys.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return { kind: "fragment", key: keys[i] };
    }
    return { kind: "fragment", key: keys[keys.length - 1] };
  }

  function makeUnit(kind, key, col, row) {
    const unit = {
      uid: state.uid++,
      kind: kind,
      key: key,
      col: col,
      row: row,
      level: 1,
      xp: 0,
      cooldown: 0.2,
      spellCd: 2.5,
      weaponTier: 0,
      pop: 0.28,
      blessed: false,
    };
    state.units.push(unit);
    return unit;
  }

  function doSummon() {
    if (!canAct()) return;
    const empties = emptyCells();
    if (!empties.length) {
      setStatus("没有空位，先合成或挖地");
      return;
    }
    const cost = summonCost();
    if (state.incense < cost) {
      setStatus("香火不足");
      return;
    }
    const near = empties.filter((c) => nearPath(c.col, c.row));
    const spot = pick(near.length ? near : empties);
    const rolled = rollSummon();
    state.incense -= cost;
    state.summonCount += 1;
    const unit = makeUnit(rolled.kind, rolled.key, spot.col, spot.row);
    const p = R.cellCenter(layout, spot.col, spot.row);
    burst(p.x, p.y, rolled.kind === "fragment" ? "#f0c14b" : "#f6efe2", 8);
    A.summon();
    if (rolled.kind === "fragment") {
      const def = D.FRAGMENTS[rolled.key];
      const mate = D.FRAGMENTS[def.pair];
      setStatus("得到神字「" + def.char + "」，再找到「" + mate.char + "」可请出" + D.GENERALS[def.general].name);
    } else {
      setStatus("征召到" + D.SOLDIERS[rolled.key].name + "，拖到相同兵牌上可升级");
    }
    selectedUid = unit.uid;
    syncHud();
  }

  function doDig(col, row) {
    const cell = state.cells[row] && state.cells[row][col];
    if (!cell || cell.type !== "locked") {
      setStatus("请点未开垦的土地");
      return;
    }
    const cost = digCost();
    if (state.incense < cost) {
      setStatus("香火不足，挖不动");
      return;
    }
    state.incense -= cost;
    state.digCount += 1;
    const blessed = rand() < state.blessChance;
    cell.type = blessed ? "bless" : "open";
    const p = R.cellCenter(layout, col, row);
    burst(p.x, p.y, blessed ? "#ffe08a" : "#cbb892", 14);
    if (blessed) {
      floatText(p.x, p.y - 8, "洞天福地", "#ffe08a", 15);
      A.bless();
      setStatus("挖出洞天福地！站在上面升级快一倍");
    } else {
      A.dig();
      setStatus("土地已开垦，可以布阵");
    }
    syncHud();
  }

  function canMerge(a, b) {
    if (!a || !b || a.uid === b.uid) return false;
    if (a.kind === "soldier" && b.kind === "soldier") {
      return a.key === b.key && a.level === b.level && a.level < D.SOLDIER_MAX;
    }
    if (a.kind === "general" && b.kind === "general") {
      return a.key === b.key && a.level === b.level && a.level < D.GENERAL_MAX;
    }
    if (a.kind === "fragment" && b.kind === "fragment") {
      return D.FRAGMENTS[a.key].pair === b.key;
    }
    return false;
  }

  function removeUnit(uid) {
    state.units = state.units.filter((u) => u.uid !== uid);
    if (selectedUid === uid) selectedUid = null;
  }

  function grantXp(unit, amount) {
    if (!unit || unit.kind === "fragment") return;
    const max = unit.kind === "general" ? D.GENERAL_MAX : D.SOLDIER_MAX;
    if (unit.level >= max) return;
    const cell = state.cells[unit.row][unit.col];
    const mul = cell && cell.type === "bless" ? 2 : 1;
    unit.xp += amount * mul;
    let need = unit.kind === "general" ? D.generalXpNeed(unit.level) : D.soldierXpNeed(unit.level);
    while (unit.level < max && unit.xp >= need) {
      unit.xp -= need;
      unit.level += 1;
      unit.pop = 0.25;
      const p = R.cellCenter(layout, unit.col, unit.row);
      floatText(p.x, p.y - 16, "升级", "#ffe08a", 14);
      need = unit.kind === "general" ? D.generalXpNeed(unit.level) : D.soldierXpNeed(unit.level);
    }
    if (unit.level >= max) unit.xp = 0;
  }

  function resolveDrop(from, toCol, toRow) {
    const targetCell = state.cells[toRow] && state.cells[toRow][toCol];
    if (!placeable(targetCell)) {
      setStatus("这里放不下");
      return;
    }
    const target = unitAt(toCol, toRow);
    if (!target) {
      from.col = toCol;
      from.row = toRow;
      selectedUid = from.uid;
      return;
    }
    if (target.uid === from.uid) return;

    if (canMerge(from, target)) {
      mergeUnits(from, target);
      return;
    }

    if (from.kind === "soldier" && target.kind === "soldier" && from.key === target.key && from.level !== target.level) {
      setStatus("等级相同才能合成");
    } else if (from.kind === "fragment" && target.kind === "fragment" && from.key === target.key) {
      setStatus("相同神字不能合成，去找另一半");
    } else if (from.kind === "fragment" || target.kind === "fragment") {
      setStatus("神字要和对应的另一半合在一起");
    } else if (
      (from.kind === "soldier" && target.kind === "soldier" && from.level >= D.SOLDIER_MAX && from.key === target.key) ||
      (from.kind === "general" && target.kind === "general" && from.key === target.key && from.level >= D.GENERAL_MAX)
    ) {
      setStatus("已经升到最高");
    }

    const fc = from.col;
    const fr = from.row;
    from.col = target.col;
    from.row = target.row;
    target.col = fc;
    target.row = fr;
    selectedUid = from.uid;
  }

  function mergeUnits(from, target) {
    const p = R.cellCenter(layout, target.col, target.row);
    if (from.kind === "fragment") {
      const generalKey = D.FRAGMENTS[from.key].general;
      removeUnit(from.uid);
      removeUnit(target.uid);
      const general = makeUnit("general", generalKey, target.col, target.row);
      if (hasBuff("weapon")) general.weaponTier = 1;
      state.generalsFormed += 1;
      save.codex[generalKey] = true;
      persist();
      general.pop = 0.4;
      burst(p.x, p.y, "#ffe08a", 22);
      floatText(p.x, p.y - 18, D.GENERALS[generalKey].name + "降临", "#ffe08a", 16);
      A.general();
      selectedUid = general.uid;
      if (hasBuff("wanxian") && state.generalsFormed === 3) {
        setStatus("三名神将已齐，万仙来朝：此后征召皆为神字");
      } else {
        setStatus(D.GENERALS[generalKey].name + "已就位，" + D.GENERALS[generalKey].blurb);
      }
      syncHud();
      return;
    }

    const nextLevel = target.level + 1;
    const xp = Math.floor((from.xp + target.xp) * 0.35);
    const weapon = Math.max(from.weaponTier || 0, target.weaponTier || 0) + (target.kind === "general" && hasBuff("weapon") ? 1 : 0);
    removeUnit(from.uid);
    target.level = nextLevel;
    target.xp = xp;
    target.weaponTier = weapon;
    target.cooldown = 0.1;
    target.pop = 0.32;
    grantXp(target, 0);
    burst(p.x, p.y, "#fff4cc", 12);
    const label = target.kind === "general" ? D.GENERALS[target.key].name : D.SOLDIERS[target.key].name;
    floatText(p.x, p.y - 16, label + " " + target.level + "级", "#fff6d8", 14);
    A.merge();
    selectedUid = target.uid;
    setStatus(label + "升到 " + target.level + " 级");
    syncHud();
  }

  function unitDef(unit) {
    if (unit.kind === "soldier") return D.SOLDIERS[unit.key];
    if (unit.kind === "general") return D.GENERALS[unit.key];
    return null;
  }

  function pitch() {
    return layout.cs + layout.gap;
  }

  function auraMul(unit) {
    let best = 1;
    const uc = R.cellCenter(layout, unit.col, unit.row);
    state.units.forEach((other) => {
      if (other.kind !== "general" || other.key !== "tangseng") return;
      if (other.uid === unit.uid) return;
      const oc = R.cellCenter(layout, other.col, other.row);
      const dist = Math.hypot(uc.x - oc.x, uc.y - oc.y);
      if (dist <= pitch() * 2.5) {
        const power = D.GENERALS.tangseng.auraPower * (1 + (other.level - 1) * 0.35);
        best = Math.max(best, 1 + power);
      }
    });
    if (state.time < state.mantraUntil) best *= 1.3;
    return best;
  }

  function statsOf(unit) {
    const def = unitDef(unit);
    if (!def) return null;
    const growth = unit.kind === "soldier" ? 1.68 : 1.85;
    let dmg = def.dmg * Math.pow(growth, unit.level - 1);
    if (unit.weaponTier) dmg *= 1 + 0.55 * unit.weaponTier;
    if (hasBuff("brothers") && (unit.key === "wukong" || unit.key === "nezha")) dmg *= 2;
    let interval = def.interval * Math.pow(0.94, unit.level - 1);
    if (hasBuff("taiyi")) interval *= 0.8;
    interval /= auraMul(unit);
    return {
      dmg: dmg,
      interval: interval,
      range: def.range * pitch(),
      splash: (def.splash || 0) * pitch(),
      pierce: def.pierce || 1,
      style: def.style,
      stun: def.stun || 0,
      slow: def.slow || 0,
      execute: def.execute || 0,
      trueDmg: !!def.trueDmg,
      spell: def.spell,
      spellCd: def.spellCd || 8,
    };
  }

  function enemyPos(enemy) {
    const a = path[enemy.seg];
    const b = path[Math.min(enemy.seg + 1, path.length - 1)];
    if (!a || !b) return { x: 0, y: 0 };
    return {
      x: a.x + (b.x - a.x) * enemy.segT,
      y: a.y + (b.y - a.y) * enemy.segT,
    };
  }

  function spawnEnemy(spec) {
    const def = D.ENEMIES[spec.type];
    state.enemies.push({
      id: state.eid++,
      type: spec.type,
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed,
      reward: spec.reward,
      xp: spec.xp,
      seg: 0,
      segT: 0,
      stunUntil: 0,
      slowUntil: 0,
      slow: 0,
      flash: 0,
      r: def.r,
      mark: 0,
    });
    state.waveSpawned += 1;
  }

  function damageEnemy(enemy, amount, killer, opts) {
    if (!enemy || enemy.hp <= 0) return;
    let dmg = amount;
    if (enemy.mark > 0 && !(opts && opts.spell)) dmg *= 1.3;
    if (opts && opts.execute && enemy.hp / enemy.maxHp <= opts.execute) dmg = enemy.hp;
    enemy.hp -= dmg;
    enemy.flash = 0.08;
    if (enemy.mark > 0) enemy.mark -= 1;
    const pos = enemyPos(enemy);
    floatText(pos.x, pos.y - 12, String(Math.round(dmg)), "#fff4d0", 11);
    if (opts && opts.stun) enemy.stunUntil = Math.max(enemy.stunUntil, state.time + opts.stun);
    if (opts && opts.slow) {
      enemy.slow = Math.max(enemy.slow, opts.slow);
      enemy.slowUntil = Math.max(enemy.slowUntil, state.time + 2.2);
    }
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.dead = true;
      state.kills += 1;
      addIncense(enemy.reward);
      if (killer) grantXp(killer, enemy.xp);
      burst(pos.x, pos.y, "#f0c14b", 7);
    }
  }

  function addIncense(n) {
    state.incense += n;
    el.incenseBox.classList.remove("bump");
    void el.incenseBox.offsetWidth;
    el.incenseBox.classList.add("bump");
  }

  function enemiesInRange(unit, range) {
    const c = R.cellCenter(layout, unit.col, unit.row);
    const list = [];
    state.enemies.forEach((e) => {
      if (e.dead || e.hp <= 0) return;
      const p = enemyPos(e);
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d <= range + e.r) list.push({ e: e, d: d, p: p });
    });
    list.sort((a, b) => a.d - b.d);
    return list;
  }

  function fireAt(unit, st, target) {
    const c = R.cellCenter(layout, unit.col, unit.row);
    const instant = st.style === "slash" || st.style === "smash" || st.style === "rake" || st.style === "beam" || st.style === "staffhit";
    if (st.style === "beam") {
      const dx = target.p.x - c.x;
      const dy = target.p.y - c.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      let far = target.p;
      state.enemies.forEach((e) => {
        if (e.dead || e.hp <= 0) return;
        const p = enemyPos(e);
        const vx = p.x - c.x;
        const vy = p.y - c.y;
        const proj = vx * ux + vy * uy;
        if (proj < 0 || proj > st.range + 8) return;
        const dist = Math.abs(vx * uy - vy * ux);
        if (dist <= 22 + e.r * 0.3) {
          damageEnemy(e, st.dmg, unit, {});
          if (proj > Math.hypot(far.x - c.x, far.y - c.y)) far = p;
        }
      });
      state.beams.push({
        x1: c.x, y1: c.y,
        x2: c.x + ux * Math.min(st.range, Math.hypot(far.x - c.x, far.y - c.y) + 16),
        y2: c.y + uy * Math.min(st.range, Math.hypot(far.x - c.x, far.y - c.y) + 16),
        life: 0.16, maxLife: 0.16,
      });
      A.hit();
      return;
    }

    if (instant) {
      const hitOpts = { stun: st.stun, slow: st.slow, execute: st.execute };
      damageEnemy(target.e, st.dmg, unit, hitOpts);
      if (st.splash > 0) {
        state.enemies.forEach((e) => {
          if (e === target.e || e.dead || e.hp <= 0) return;
          const p = enemyPos(e);
          if (Math.hypot(p.x - target.p.x, p.y - target.p.y) <= st.splash) {
            damageEnemy(e, st.dmg * 0.55, unit, { stun: st.stun * 0.6 });
          }
        });
      }
      if (st.pierce > 1) {
        const extra = enemiesInRange(unit, st.range).filter((it) => it.e !== target.e).slice(0, st.pierce - 1);
        extra.forEach((it) => damageEnemy(it.e, st.dmg * 0.7, unit, {}));
      }
      state.beams.push({ x1: c.x, y1: c.y, x2: target.p.x, y2: target.p.y, life: 0.1, maxLife: 0.1 });
      A.hit();
      return;
    }

    state.projectiles.push({
      x: c.x,
      y: c.y,
      tx: target.e.id,
      speed: st.style === "arrow" ? 420 : 340,
      dmg: st.dmg,
      style: st.style,
      splash: st.splash,
      stun: st.stun,
      slow: st.slow,
      execute: st.execute,
      pierce: st.pierce,
      killer: unit.uid,
      ang: Math.atan2(target.p.y - c.y, target.p.x - c.x),
      hitIds: {},
    });
  }

  function castSpell(unit, st) {
    const c = R.cellCenter(layout, unit.col, unit.row);
    const spell = st.spell;
    A.spell();
    floatText(c.x, c.y - layout.cs * 0.6, "法相", "#ffe08a", 14);
    burst(c.x, c.y, "#ffe08a", 18);

    if (spell === "staff") {
      const list = enemiesInRange(unit, st.range * 1.15);
      if (!list.length) return;
      const target = list[0];
      const dx = target.p.x - c.x;
      const dy = target.p.y - c.y;
      const len = Math.hypot(dx, dy) || 1;
      state.enemies.forEach((e) => {
        if (e.dead || e.hp <= 0) return;
        const p = enemyPos(e);
        const vx = p.x - c.x;
        const vy = p.y - c.y;
        const proj = (vx * dx + vy * dy) / len;
        const dist = Math.abs(vx * dy - vy * dx) / len;
        if (proj > -10 && proj < st.range * 1.2 && dist < 36) damageEnemy(e, st.dmg * 2.1, unit, { spell: true });
      });
      state.beams.push({ x1: c.x, y1: c.y, x2: target.p.x, y2: target.p.y, life: 0.28, maxLife: 0.28 });
    } else if (spell === "ring") {
      enemiesInRange(unit, st.range * 1.2).slice(0, 6).forEach((it) => {
        damageEnemy(it.e, st.dmg * 1.35, unit, { spell: true });
      });
    } else if (spell === "shout") {
      enemiesInRange(unit, st.range * 1.35).forEach((it) => {
        damageEnemy(it.e, st.dmg * 0.8, unit, { spell: true, stun: 1.6 });
      });
    } else if (spell === "reap") {
      enemiesInRange(unit, st.range * 1.15).forEach((it) => {
        if (it.e.hp / it.e.maxHp <= 0.34) damageEnemy(it.e, it.e.hp, unit, { spell: true });
        else damageEnemy(it.e, st.dmg * 0.7, unit, { spell: true });
      });
    } else if (spell === "eye") {
      state.enemies.forEach((e) => {
        if (e.dead || e.hp <= 0) return;
        e.mark = 3;
        damageEnemy(e, st.dmg * 0.55, unit, { spell: true });
      });
    } else if (spell === "mantra") {
      state.mantraUntil = state.time + 4;
      state.enemies.forEach((e) => {
        if (e.dead || e.hp <= 0) return;
        e.slow = Math.max(e.slow, 0.48);
        e.slowUntil = Math.max(e.slowUntil, state.time + 4);
      });
    }
  }

  function updateCombat(dt) {
    if (state.phase === "combat") {
      state.spawnTimer -= dt;
      if (state.spawnQueue.length && state.spawnTimer <= 0) {
        spawnEnemy(state.spawnQueue.shift());
        state.spawnTimer = state.mode === "endless" && state.wave > D.NORMAL_WAVES
          ? 0.42
          : (state.wave % 5 === 0 ? 0.62 : 0.7);
      }

      state.enemies.forEach((enemy) => {
        if (enemy.dead) return;
        if (enemy.flash > 0) enemy.flash -= dt;
        let speed = enemy.speed;
        if (state.time < enemy.stunUntil) speed = 0;
        else if (state.time < enemy.slowUntil) speed *= 1 - enemy.slow;
        let remain = speed * dt;
        while (remain > 0 && enemy.seg < path.length - 1) {
          const a = path[enemy.seg];
          const b = path[enemy.seg + 1];
          const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const left = (1 - enemy.segT) * segLen;
          if (remain >= left) {
            remain -= left;
            enemy.seg += 1;
            enemy.segT = 0;
          } else {
            enemy.segT += remain / segLen;
            remain = 0;
          }
        }
        if (enemy.seg >= path.length - 1) {
          enemy.dead = true;
          enemy.leaked = true;
          state.hearts -= 1;
          state.shake = 0.28;
          A.leak();
          const base = path[path.length - 1];
          floatText(base.x, base.y - 24, "失守", "#ff8d84", 14);
        }
      });

      state.units.forEach((unit) => {
        if (unit.kind === "fragment") return;
        const st = statsOf(unit);
        if (!st) return;
        unit.cooldown -= dt;
        unit.spellCd -= dt;
        const golden = unit.kind === "general" && unit.level >= D.GENERAL_MAX;
        if (golden && hasBuff("yuanshen") && unit.spellCd <= 0) {
          const nearby = enemiesInRange(unit, st.range * 1.2);
          if (nearby.length || st.spell === "eye" || st.spell === "mantra") {
            if (nearby.length || state.enemies.some((e) => !e.dead && e.hp > 0)) {
              castSpell(unit, st);
              let cd = st.spellCd;
              if (hasBuff("taiyi")) cd *= 0.8;
              unit.spellCd = cd;
            }
          }
        }
        if (unit.cooldown > 0) return;
        const list = enemiesInRange(unit, st.range);
        if (!list.length) return;
        let target = list[0];
        if (st.execute) {
          const weak = list.find((it) => it.e.hp / it.e.maxHp <= st.execute);
          if (weak) target = weak;
        }
        fireAt(unit, st, target);
        unit.cooldown = st.interval;
      });

      state.projectiles.forEach((p) => {
        const target = state.enemies.find((e) => e.id === p.tx && !e.dead && e.hp > 0);
        let tx;
        let ty;
        if (target) {
          const pos = enemyPos(target);
          tx = pos.x;
          ty = pos.y;
        } else {
          tx = p.x + Math.cos(p.ang) * 40;
          ty = p.y + Math.sin(p.ang) * 40;
        }
        const dx = tx - p.x;
        const dy = ty - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const step = p.speed * dt;
        p.ang = Math.atan2(dy, dx);
        if (dist <= step + 8) {
          p.x = tx;
          p.y = ty;
          if (target) {
            const killer = state.units.find((u) => u.uid === p.killer) || null;
            damageEnemy(target, p.dmg, killer, { stun: p.stun, slow: p.slow, execute: p.execute });
            if (p.splash > 0) {
              state.enemies.forEach((e) => {
                if (e.id === target.id || e.dead || e.hp <= 0) return;
                const ep = enemyPos(e);
                if (Math.hypot(ep.x - p.x, ep.y - p.y) <= p.splash) {
                  damageEnemy(e, p.dmg * 0.6, killer, {});
                }
              });
            }
          }
          p.dead = true;
        } else {
          p.x += (dx / dist) * step;
          p.y += (dy / dist) * step;
        }
      });

      state.enemies = state.enemies.filter((e) => !e.dead);
      state.projectiles = state.projectiles.filter((p) => !p.dead);

      if (state.hearts <= 0) {
        state.hearts = 0;
        finish(false);
        return;
      }
      if (!state.spawnQueue.length && !state.enemies.length) onWaveClear();
    }

    if (state.phase === "prep" || state.phase === "interlude") {
      state.interlude -= dt;
      if (state.interlude <= 0) {
        if (state.phase === "prep") startWave(1);
        else advanceAfterInterlude();
      }
    }
  }

  function updateFx(dt) {
    state.beams.forEach((b) => { b.life -= dt; });
    state.beams = state.beams.filter((b) => b.life > 0);
    state.floaters.forEach((f) => {
      f.life -= dt;
      f.y -= 22 * dt;
    });
    state.floaters = state.floaters.filter((f) => f.life > 0);
    state.particles.forEach((p) => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 30 * dt;
    });
    state.particles = state.particles.filter((p) => p.life > 0);
    state.units.forEach((u) => {
      if (u.pop > 0) u.pop -= dt;
      const cell = state.cells[u.row] && state.cells[u.row][u.col];
      u.blessed = !!(cell && cell.type === "bless");
    });
    if (state.shake > 0) state.shake -= dt;
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) el.banner.classList.add("hidden");
    }
  }

  function floatText(x, y, text, color, size) {
    if (!state) return;
    state.floaters.push({ x: x, y: y, text: text, color: color, size: size, life: 0.8, maxLife: 0.8 });
    if (state.floaters.length > 40) state.floaters.shift();
  }

  function burst(x, y, color, n) {
    if (!state) return;
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const sp = 30 + rand() * 70;
      state.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        r: 1.5 + rand() * 2.2,
        color: color,
        life: 0.35 + rand() * 0.25,
        maxLife: 0.6,
      });
    }
    if (state.particles.length > 180) state.particles.splice(0, state.particles.length - 180);
  }

  function showBanner(text) {
    el.banner.textContent = text;
    el.banner.classList.remove("hidden");
    bannerTimer = 1.15;
  }

  function setStatus(text) {
    el.status.textContent = text;
  }

  function canAct() {
    return state && (state.phase === "prep" || state.phase === "combat" || state.phase === "interlude");
  }

  let hudSig = "";

  function syncHud() {
    if (!state) return;
    el.incense.textContent = String(state.incense);
    el.summonCost.textContent = String(summonCost());
    el.digCost.textContent = String(digCost());
    if (state.phase === "buff" && state.wave === 0) {
      el.wave.textContent = state.mode === "endless" ? "无尽 · 待选机缘" : "待选机缘";
    } else if (state.phase === "buff") {
      el.wave.textContent = (state.mode === "endless" ? "无尽 · " : "") + "第 " + state.wave + " 波后 · 机缘";
    } else if (state.phase === "prep") {
      el.wave.textContent = state.mode === "endless" ? "无尽 · 布阵" : "布阵 · 第 1 波将至";
    } else if (state.mode === "endless") {
      el.wave.textContent = "无尽 · 第 " + Math.max(1, state.wave) + " 波";
    } else {
      el.wave.textContent = "第 " + Math.max(1, state.wave) + " / " + D.NORMAL_WAVES + " 波";
    }

    const sig = state.hearts + "|" + state.buffs.join(",");
    if (sig !== hudSig) {
      hudSig = sig;
      el.hearts.innerHTML = "";
      for (let i = 0; i < 3; i++) {
        const span = document.createElement("span");
        span.className = "heart";
        span.innerHTML = '<svg viewBox="0 0 18 16" width="18" height="16"><path d="M9 14 C2 9 1 4 5 2.5 C7 1.7 8.4 3 9 4.2 C9.6 3 11 1.7 13 2.5 C17 4 16 9 9 14 Z" fill="' + (i < state.hearts ? "#e23b45" : "#5c5458") + '"/></svg>';
        el.hearts.appendChild(span);
      }

      el.pills.innerHTML = "";
      state.buffs.forEach((id) => {
        const def = D.BUFFS.find((b) => b.id === id);
        if (!def) return;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pill";
        b.textContent = def.name;
        b.addEventListener("click", function () { setStatus(def.name + "：" + def.desc); });
        el.pills.appendChild(b);
      });
    }

    const fighting = state.phase === "combat";
    const left = state.spawnQueue.length + state.enemies.length;
    const total = Math.max(1, state.waveTotal);
    el.bar.style.width = fighting ? Math.round((1 - left / total) * 100) + "%" : "0%";

    const acting = canAct();
    el.summon.disabled = !acting || state.incense < summonCost() || emptyCells().length === 0;
    el.dig.disabled = !acting || state.incense < digCost();
    el.dig.classList.toggle("active", !!state.digMode);
    el.fight.classList.toggle("hidden", state.phase !== "prep");
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pad = 8;
    const gap = 3;
    const cs = Math.floor(Math.min(
      (w - pad * 2 - gap * (D.COLS - 1)) / D.COLS,
      (h - pad * 2 - gap * (D.ROWS - 1)) / D.ROWS
    ));
    const gridW = D.COLS * cs + gap * (D.COLS - 1);
    const gridH = D.ROWS * cs + gap * (D.ROWS - 1);
    layout = {
      w: w,
      h: h,
      cs: Math.max(28, cs),
      gap: gap,
      ox: Math.floor((w - gridW) / 2),
      oy: Math.floor((h - gridH) / 2),
    };
    path = [];
    const first = R.cellCenter(layout, D.ROUTE[0][0], D.ROUTE[0][1]);
    path.push({ x: first.x, y: first.y - layout.cs * 0.7 });
    D.ROUTE.forEach((pt) => path.push(R.cellCenter(layout, pt[0], pt[1])));
  }

  function draw() {
    if (!layout) return;
    const t = state ? state.time : performance.now() / 1000;
    ctx.save();
    if (state && state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    }
    R.drawBackground(ctx, layout.w, layout.h, t);

    if (state) {
      for (let r = 0; r < D.ROWS; r++) {
        for (let c = 0; c < D.COLS; c++) {
          const cell = state.cells[r][c];
          const o = R.cellOrigin(layout, c, r);
          if (cell.type === "path") R.drawPath(ctx, o.x, o.y, layout.cs);
          else if (cell.type === "locked") R.drawBrick(ctx, o.x, o.y, layout.cs, true);
          else if (cell.type === "bless") R.drawBless(ctx, o.x, o.y, layout.cs, t);
          else if (cell.type === "base") R.drawPath(ctx, o.x, o.y, layout.cs);
          else R.drawBrick(ctx, o.x, o.y, layout.cs, false);

          if (state.digMode && cell.type === "locked") {
            ctx.strokeStyle = "rgba(255, 224, 138, 0.9)";
            ctx.lineWidth = 2;
            R.roundRect(ctx, o.x + 2, o.y + 2, layout.cs - 4, layout.cs - 4, 8);
            ctx.stroke();
          }
        }
      }

      const selected = state.units.find((u) => u.uid === selectedUid);
      const showRange = state.phase === "prep" || state.phase === "combat" || state.phase === "interlude" || state.phase === "paused";
      if (showRange && selected && selected.kind !== "fragment") {
        const st = statsOf(selected);
        if (st) R.drawRange(ctx, layout, selected, st.range);
      }

      const base = R.cellCenter(layout, 5, 7);
      R.drawPavilion(ctx, base.x, base.y, layout.cs, state.hearts, t);

      state.units.forEach((unit) => {
        if (drag && drag.uid === unit.uid) return;
        const scale = unit.pop > 0 ? 1 + unit.pop * 0.45 : 1;
        R.drawUnit(ctx, unit, layout, t, { scale: scale });
      });

      state.enemies.forEach((enemy) => {
        R.drawEnemy(ctx, enemy, enemyPos(enemy), state.time);
      });
      state.beams.forEach((b) => R.drawBeam(ctx, b));
      state.projectiles.forEach((p) => R.drawProjectile(ctx, p));
      state.particles.forEach((p) => R.drawParticle(ctx, p));
      state.floaters.forEach((f) => R.drawFloater(ctx, f));

      if (drag) {
        const ghost = Object.assign({}, drag.unit, { col: 0, row: 0 });
        ctx.save();
        ctx.translate(drag.x - layout.cs / 2, drag.y - layout.cs / 2);
        const fakeLayout = { ox: 0, oy: 0, cs: layout.cs, gap: 0 };
        R.drawUnit(ctx, ghost, fakeLayout, t, { scale: 1.08, alpha: 0.92 });
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    let dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    dt *= speedMul;
    if (state && !state.ended) {
      const frozen = state.phase === "buff" || state.phase === "paused" || state.phase === "victory" || state.phase === "defeat";
      if (!frozen) {
        state.time += dt;
        updateCombat(dt);
        updateFx(dt);
        syncHud();
      } else {
        updateFx(Math.min(dt, 0.05));
      }
    }
    draw();
    requestAnimationFrame(loop);
  }

  function cellFromPoint(x, y) {
    if (!layout) return null;
    const col = Math.floor((x - layout.ox) / (layout.cs + layout.gap));
    const row = Math.floor((y - layout.oy) / (layout.cs + layout.gap));
    if (col < 0 || row < 0 || col >= D.COLS || row >= D.ROWS) return null;
    const o = R.cellOrigin(layout, col, row);
    if (x < o.x || y < o.y || x > o.x + layout.cs || y > o.y + layout.cs) return null;
    return { col: col, row: row };
  }

  function pointerPos(ev) {
    const rect = canvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  }

  function onPointerDown(ev) {
    if (!canAct()) return;
    A.unlock();
    const p = pointerPos(ev);
    const cell = cellFromPoint(p.x, p.y);
    if (!cell) return;
    canvas.setPointerCapture(ev.pointerId);
    const unit = unitAt(cell.col, cell.row);
    drag = {
      pointerId: ev.pointerId,
      uid: unit ? unit.uid : null,
      unit: unit,
      startX: p.x,
      startY: p.y,
      x: p.x,
      y: p.y,
      moved: false,
      cell: cell,
    };
  }

  function onPointerMove(ev) {
    if (!drag || drag.pointerId !== ev.pointerId) return;
    const p = pointerPos(ev);
    drag.x = p.x;
    drag.y = p.y;
    if (Math.hypot(p.x - drag.startX, p.y - drag.startY) > 8) drag.moved = true;
  }

  function onPointerUp(ev) {
    if (!drag || drag.pointerId !== ev.pointerId) return;
    const p = pointerPos(ev);
    const cell = cellFromPoint(p.x, p.y);
    const current = drag;
    drag = null;

    if (!current.moved) {
      if (state.digMode && cell && state.cells[cell.row][cell.col].type === "locked") {
        doDig(cell.col, cell.row);
        return;
      }
      if (current.unit) {
        selectedUid = current.unit.uid;
        describeUnit(current.unit);
      } else if (cell && state.cells[cell.row][cell.col].type === "locked") {
        setStatus("先点「挖地」，再点这块未开垦的土地");
      } else {
        selectedUid = null;
      }
      return;
    }

    if (!current.unit || !cell) {
      setStatus("拖到空地或相同的兵牌上");
      return;
    }
    const live = state.units.find((u) => u.uid === current.unit.uid);
    if (!live) return;
    resolveDrop(live, cell.col, cell.row);
    syncHud();
  }

  function describeUnit(unit) {
    if (unit.kind === "fragment") {
      const def = D.FRAGMENTS[unit.key];
      const mate = D.FRAGMENTS[def.pair];
      setStatus("神字「" + def.char + "」：与「" + mate.char + "」相合，请出" + D.GENERALS[def.general].name);
      return;
    }
    const st = statsOf(unit);
    const name = unit.kind === "general" ? D.GENERALS[unit.key].name : D.SOLDIERS[unit.key].name;
    const bless = unit.blessed ? " · 福地加持" : "";
    setStatus(name + " " + unit.level + "级 · 伤害 " + Math.round(st.dmg) + bless);
  }

  function showGameChrome(on) {
    el.hud.classList.toggle("hidden", !on);
    el.dock.classList.toggle("hidden", !on);
  }

  function hideAllScreens() {
    el.menu.classList.add("hidden");
    el.help.classList.add("hidden");
    el.codex.classList.add("hidden");
    el.buff.classList.add("hidden");
    el.pause.classList.add("hidden");
    el.end.classList.add("hidden");
  }

  function goMenu() {
    state = null;
    drag = null;
    selectedUid = null;
    hideAllScreens();
    showGameChrome(false);
    el.menu.classList.remove("hidden");
    el.banner.classList.add("hidden");
    refreshMenuBest();
    resize();
  }

  function renderCodex() {
    el.codexList.innerHTML = "";
    Object.keys(D.GENERALS).forEach((key) => {
      const g = D.GENERALS[key];
      const known = !!save.codex[key];
      const item = document.createElement("div");
      item.className = "codex-item" + (known ? "" : " locked");
      item.innerHTML = known
        ? "<strong>" + g.name + "</strong><span>" + g.recipe + " · " + g.blurb + "</span>"
        : "<strong>尚未请出</strong><span>合成对应神字后记入图鉴</span>";
      el.codexList.appendChild(item);
    });
  }

  function bind() {
    document.getElementById("btn-normal").addEventListener("click", function () {
      A.unlock(); A.click(); newRun("normal");
    });
    document.getElementById("btn-endless").addEventListener("click", function () {
      A.unlock(); A.click(); newRun("endless");
    });
    document.getElementById("btn-help").addEventListener("click", function () {
      A.click();
      helpFrom = "menu";
      el.help.classList.remove("hidden");
    });
    document.getElementById("btn-help-close").addEventListener("click", function () {
      A.click();
      el.help.classList.add("hidden");
      if (helpFrom === "pause") el.pause.classList.remove("hidden");
    });
    document.getElementById("btn-codex").addEventListener("click", function () {
      A.click();
      codexFrom = "menu";
      renderCodex();
      el.codex.classList.remove("hidden");
    });
    document.getElementById("btn-codex-close").addEventListener("click", function () {
      A.click();
      el.codex.classList.add("hidden");
    });
    el.buffConfirm.addEventListener("click", confirmBuff);
    el.summon.addEventListener("click", function () { A.unlock(); doSummon(); });
    el.dig.addEventListener("click", function () {
      if (!canAct()) return;
      A.click();
      state.digMode = !state.digMode;
      setStatus(state.digMode ? "挖地中：点未开垦的土地" : "已取消挖地");
      syncHud();
    });
    el.fight.addEventListener("click", function () {
      if (!state || state.phase !== "prep") return;
      A.click();
      startWave(1);
    });
    document.getElementById("btn-pause").addEventListener("click", function () {
      if (!state || state.ended) return;
      if (state.phase === "buff") return;
      A.click();
      state.prevPhase = state.phase;
      state.phase = "paused";
      el.pause.classList.remove("hidden");
    });
    document.getElementById("btn-resume").addEventListener("click", function () {
      if (!state) return;
      A.click();
      state.phase = state.prevPhase || "combat";
      el.pause.classList.add("hidden");
    });
    document.getElementById("btn-restart-pause").addEventListener("click", function () {
      A.click();
      newRun(state.mode);
    });
    document.getElementById("btn-menu-pause").addEventListener("click", function () {
      A.click();
      goMenu();
    });
    el.retry.addEventListener("click", function () {
      A.click();
      newRun(state.mode);
    });
    el.toEndless.addEventListener("click", function () {
      A.click();
      newRun("endless");
    });
    document.getElementById("btn-menu-end").addEventListener("click", function () {
      A.click();
      goMenu();
    });
    el.mute.addEventListener("click", function () {
      save.mute = !save.mute;
      A.setMuted(save.mute);
      el.mute.textContent = save.mute ? "静" : "音";
      persist();
      if (!save.mute) A.click();
    });

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", function () { drag = null; });
    canvas.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });

    window.addEventListener("resize", resize);
    window.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && state && !state.ended && state.phase !== "buff" && state.phase !== "paused") {
        document.getElementById("btn-pause").click();
      }
    });
  }

  function snapshot() {
    if (!state) {
      return { phase: "menu", bestEndless: save.bestEndless };
    }
    return {
      phase: state.phase,
      mode: state.mode,
      wave: state.wave,
      hearts: state.hearts,
      incense: state.incense,
      summonCost: summonCost(),
      digCost: digCost(),
      digMode: state.digMode,
      buffs: state.buffs.slice(),
      offered: state.offered.map((b) => b.id),
      generalsFormed: state.generalsFormed,
      kills: state.kills,
      enemies: state.enemies.length,
      spawnLeft: state.spawnQueue.length,
      ended: state.ended,
      bestEndless: save.bestEndless,
      units: state.units.map((u) => ({
        uid: u.uid, kind: u.kind, key: u.key, level: u.level, col: u.col, row: u.row,
        weaponTier: u.weaponTier, xp: u.xp, blessed: !!u.blessed,
      })),
      cells: state.cells.map((row) => row.map((c) => c.type)),
      empty: emptyCells(),
      locked: state.cells.flat().filter((c) => c.type === "locked").map((c) => ({ col: c.col, row: c.row })),
    };
  }

  function cellClient(col, row) {
    const rect = canvas.getBoundingClientRect();
    const c = R.cellCenter(layout, col, row);
    return { x: rect.left + c.x, y: rect.top + c.y };
  }

  window.__WK = {
    getState: snapshot,
    cellClient: cellClient,
    nearPath: function (col, row) { return state ? nearPath(col, row) : false; },
  };

  bind();
  resize();
  requestAnimationFrame(loop);

  // 菜单背后也画一帧空场景，避免画布未就绪。
  showGameChrome(false);
})();
