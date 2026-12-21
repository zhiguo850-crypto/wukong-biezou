/* 花果山 — 双方对垒、召唤、合成、神将与波次。 */
(function () {
  const D = window.HGData;
  const A = window.HGAudio;

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const FONT = '"WenQuanYi Micro Hei", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';

  const el = {
    peach: document.getElementById("peach-val"),
    peachBox: document.getElementById("peach-box"),
    wave: document.getElementById("wave-label"),
    tray: document.getElementById("tray"),
    inkstone: document.getElementById("inkstone"),
    summon: document.getElementById("btn-summon"),
    summonCost: document.getElementById("summon-cost"),
    fengshen: document.getElementById("btn-fengshen"),
    fengshenBadge: document.getElementById("fengshen-badge"),
    miaoshou: document.getElementById("btn-miaoshou"),
    banner: document.getElementById("banner"),
    toast: document.getElementById("toast"),
    menu: document.getElementById("screen-menu"),
    help: document.getElementById("screen-help"),
    fengshenScreen: document.getElementById("screen-fengshen"),
    fengshenList: document.getElementById("fengshen-list"),
    fengshenHint: document.getElementById("fengshen-hint"),
    pause: document.getElementById("screen-pause"),
    end: document.getElementById("screen-end"),
    endTitle: document.getElementById("end-title"),
    endBody: document.getElementById("end-body"),
    music: document.getElementById("btn-music"),
    sound: document.getElementById("btn-sound"),
  };

  const params = new URLSearchParams(location.search);
  const speedMul = Math.max(1, Math.min(8, Number(params.get("speed") || 1) || 1));
  const seedParam = params.get("seed");

  let rng = Math.random;
  let layout = null;
  let state = null;
  let lastTs = 0;
  let bannerTimer = 0;
  let toastTimer = 0;
  let drag = null;
  let ghost = null;
  let uidSeq = 1;
  let eidSeq = 1;
  let traySig = "";

  const save = loadSave();
  A.setMuted(!!save.mute);
  A.setMusic(!save.musicOff);
  syncToggles();

  function loadSave() {
    try {
      const raw = localStorage.getItem(D.SAVE_KEY);
      if (!raw) return { mute: false, musicOff: false };
      const data = JSON.parse(raw);
      return { mute: !!data.mute, musicOff: !!data.musicOff };
    } catch (err) {
      return { mute: false, musicOff: false };
    }
  }

  function persist() {
    localStorage.setItem(D.SAVE_KEY, JSON.stringify(save));
  }

  function syncToggles() {
    el.sound.classList.toggle("off", !!save.mute);
    el.music.classList.toggle("off", !!save.musicOff);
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

  function makeSide(id) {
    const cells = [];
    for (let r = 0; r < D.ROWS; r++) {
      const row = [];
      for (let c = 0; c < D.COLS; c++) {
        const path = c === 0 || c === D.COLS - 1;
        let locked = false;
        if (!path) {
          if (id === "player") locked = (c >= 5 && r <= 1) || (c === 6 && r === 2);
          else locked = (c <= 2 && r <= 1) || (c === 1 && r === 2);
        }
        row.push({ locked: locked, path: path, uid: 0 });
      }
      cells.push(row);
    }
    return {
      id: id,
      cells: cells,
      units: [],
      tray: [null, null, null, null, null],
      peaches: D.START_PEACH,
      summonCount: 0,
      hp: D.BASE_HP,
      maxHp: D.BASE_HP,
      hurt: 0,
      speedUntil: 0,
      freezeUntil: 0,
      rageUntil: 0,
      fengshen: D.FENGSHEN_CHARGES,
      items: { peach: 2, arms: 2, talisman: 2, bell: 1, fruit: 2 },
      aiWait: 0.6,
      kills: 0,
    };
  }

  function newRun() {
    const seed = seedParam != null && seedParam !== ""
      ? (Number(seedParam) || 1)
      : (Math.random() * 1e9) >>> 0;
    rng = seedParam != null && seedParam !== "" ? mulberry32(seed) : Math.random;
    uidSeq = 1;
    eidSeq = 1;
    traySig = "";
    state = {
      phase: "combat",
      prevPhase: "combat",
      wave: 0,
      pendingWave: 1,
      interlude: 0,
      time: 0,
      player: makeSide("player"),
      foe: makeSide("foe"),
      enemies: [],
      shots: [],
      fx: [],
      floaters: [],
      spawnQ: [],
      spawnTimer: 0,
      ended: false,
      won: false,
      miaoshouCd: 0,
    };
    placeStarter(state.player);
    placeStarter(state.foe);
    startWave(1);
    hideAllScreens();
    el.menu.classList.add("hidden");
    drag = null;
    hideGhost();
    resize();
    syncHud();
    showToast("召唤字牌，拖到空格上守山");
  }

  function placeStarter(side) {
    const spots = side.id === "player"
      ? [[3, 1, "gun"], [4, 2, "gong"], [3, 3, "qiang"], [2, 2, "dao"]]
      : [[4, 1, "gun"], [3, 2, "dao"], [4, 3, "gong"], [5, 2, "qiang"]];
    spots.forEach((s) => {
      addUnit(side, { kind: "soldier", key: s[2], char: D.SOLDIERS[s[2]].char, level: 1 }, s[0], s[1]);
    });
  }

  function startWave(n) {
    state.phase = "combat";
    state.wave = n;
    const spec = D.waveSpec(n);
    state.spawnQ = [];
    for (let i = 0; i < spec.count; i++) {
      state.spawnQ.push({
        hp: spec.hp,
        speed: spec.speed,
        boss: false,
        path: i % 2 === 0 ? "L" : "R",
        reward: spec.reward,
      });
    }
    if (spec.boss) {
      state.spawnQ.push({
        hp: Math.round(spec.hp * 4.2),
        speed: spec.speed * 0.72,
        boss: true,
        path: "L",
        reward: 3,
      });
      state.spawnQ.push({
        hp: Math.round(spec.hp * 4.2),
        speed: spec.speed * 0.72,
        boss: true,
        path: "R",
        reward: 3,
      });
    }
    state.spawnTimer = 0.25;
    showBanner("第 " + n + " 波");
    A.wave();
    syncHud();
  }

  function summonCost(side) {
    return D.SUMMON_BASE + side.summonCount;
  }

  function trayFree(side) {
    const idx = [];
    side.tray.forEach((p, i) => { if (!p) idx.push(i); });
    return idx;
  }

  function rollPiece(side) {
    const roll = rand();
    if (roll < 0.12 && !side.tray.some((p) => p && p.kind === "shovel")) {
      return { kind: "shovel", char: "铲", level: 1 };
    }
    if (roll < 0.4) {
      if (rand() < 0.12) return { kind: "frag", char: "棍", level: 1, fragGun: true };
      return { kind: "frag", char: pick(D.FRAG_CHARS), level: 1 };
    }
    const key = pick(["gun", "gong", "qiang", "dao"]);
    return { kind: "soldier", key: key, char: D.SOLDIERS[key].char, level: 1 };
  }

  function doSummon(side) {
    if (!canAct() || !side) return false;
    const free = trayFree(side);
    if (!free.length) {
      if (side.id === "player") showToast("卷轴已满，先把字牌摆上阵");
      return false;
    }
    const cost = summonCost(side);
    if (side.peaches < cost) {
      if (side.id === "player") showToast("桃子不足");
      return false;
    }
    side.peaches -= cost;
    side.summonCount += 1;
    free.forEach((i) => { side.tray[i] = rollPiece(side); });
    if (side.id === "player") {
      A.summon();
      bumpPeach();
      showToast("召唤完成，把字牌拖到空格");
    }
    syncHud();
    return true;
  }

  function addUnit(side, piece, col, row, col2, row2) {
    const unit = {
      uid: uidSeq++,
      kind: piece.kind,
      key: piece.key || "",
      char: piece.char,
      fragGun: !!piece.fragGun,
      level: piece.level || 1,
      col: col,
      row: row,
      col2: col2 == null ? col : col2,
      row2: row2 == null ? row : row2,
      cooldown: 0.15,
      skillCd: 2.2,
      pop: 0.25,
      face: 1,
    };
    side.units.push(unit);
    occupy(side, unit);
    return unit;
  }

  function occupy(side, unit) {
    const a = side.cells[unit.row] && side.cells[unit.row][unit.col];
    if (a) a.uid = unit.uid;
    if (unit.kind === "general") {
      const b = side.cells[unit.row2] && side.cells[unit.row2][unit.col2];
      if (b) b.uid = unit.uid;
    }
  }

  function clearOccupy(side, unit) {
    side.units.forEach(() => {});
    for (let r = 0; r < D.ROWS; r++) {
      for (let c = 0; c < D.COLS; c++) {
        if (side.cells[r][c].uid === unit.uid) side.cells[r][c].uid = 0;
      }
    }
  }

  function unitByUid(side, uid) {
    return side.units.find((u) => u.uid === uid) || null;
  }

  function unitAt(side, col, row) {
    const cell = side.cells[row] && side.cells[row][col];
    if (!cell || !cell.uid) return null;
    return unitByUid(side, cell.uid);
  }

  function removeUnit(side, uid) {
    const unit = unitByUid(side, uid);
    if (!unit) return;
    clearOccupy(side, unit);
    side.units = side.units.filter((u) => u.uid !== uid);
  }

  function inGrid(col, row) {
    return col >= D.GRID_C0 && col <= D.GRID_C1 && row >= 0 && row < D.ROWS;
  }

  function canPlaceCell(side, col, row, ignoreUid) {
    if (!inGrid(col, row)) return false;
    const cell = side.cells[row][col];
    if (cell.path || cell.locked) return false;
    if (cell.uid && cell.uid !== ignoreUid) return false;
    return true;
  }

  function sameSoldier(a, b) {
    return a && b && a.kind === "soldier" && b.kind === "soldier" && a.key === b.key && a.level === b.level && a.level < D.SOLDIER_MAX;
  }

  function generalByChars(a, b) {
    const keys = Object.keys(D.GENERALS);
    for (let i = 0; i < keys.length; i++) {
      const g = D.GENERALS[keys[i]];
      if (g.a === a.char && g.b === b.char) {
        if (g.needsFragGun && !a.fragGun) continue;
        if (a.kind !== "frag" || b.kind !== "frag") continue;
        return g;
      }
    }
    return null;
  }

  function tryFormGenerals(side) {
    let formed = false;
    const frags = side.units.filter((u) => u.kind === "frag");
    for (let i = 0; i < frags.length; i++) {
      const a = frags[i];
      if (!unitByUid(side, a.uid)) continue;
      const dirs = [[1, 0], [0, 1]];
      for (let d = 0; d < dirs.length; d++) {
        const b = unitAt(side, a.col + dirs[d][0], a.row + dirs[d][1]);
        if (!b || b.kind !== "frag") continue;
        const g = generalByChars(a, b);
        if (!g) continue;
        const col = a.col;
        const row = a.row;
        const col2 = b.col;
        const row2 = b.row;
        removeUnit(side, a.uid);
        removeUnit(side, b.uid);
        const gen = addUnit(side, { kind: "general", key: g.key, char: g.name, level: 1 }, col, row, col2, row2);
        gen.pop = 0.4;
        formed = true;
        const p = unitCenter(side, gen);
        floatText(p.x, p.y - 16, g.name, g.color, 16);
        burst(p.x, p.y, g.aura, 16);
        if (side.id === "player") {
          A.general();
          showToast(g.name + "出阵，" + g.skill);
        }
        break;
      }
    }
    return formed;
  }

  function placePiece(side, piece, col, row) {
    const target = unitAt(side, col, row);
    if (piece.kind === "shovel") {
      const cell = side.cells[row] && side.cells[row][col];
      if (!cell || !cell.locked) return false;
      cell.locked = false;
      const p = cellCenter(side.id, col, row);
      burst(p.x, p.y, "#d7e4c8", 12);
      if (side.id === "player") {
        A.dig();
        showToast("土地已开垦");
      }
      return true;
    }
    if (target && sameSoldier(piece, target)) {
      target.level += 1;
      target.pop = 0.3;
      const p = unitCenter(side, target);
      floatText(p.x, p.y - 14, target.char + target.level, "#fff6d8", 14);
      if (side.id === "player") A.merge();
      return true;
    }
    if (!canPlaceCell(side, col, row, 0)) return false;
    addUnit(side, piece, col, row);
    tryFormGenerals(side);
    return true;
  }

  function moveUnit(side, unit, col, row) {
    if (unit.kind === "general") {
      const dc = unit.col2 - unit.col;
      const dr = unit.row2 - unit.row;
      const c2 = col + dc;
      const r2 = row + dr;
      if (!canPlaceCell(side, col, row, unit.uid) || !canPlaceCell(side, c2, r2, unit.uid)) return false;
      clearOccupy(side, unit);
      unit.col = col;
      unit.row = row;
      unit.col2 = c2;
      unit.row2 = r2;
      occupy(side, unit);
      return true;
    }
    const target = unitAt(side, col, row);
    if (target && target.uid !== unit.uid && sameSoldier(unit, target)) {
      removeUnit(side, unit.uid);
      target.level += 1;
      target.pop = 0.3;
      const p = unitCenter(side, target);
      floatText(p.x, p.y - 14, target.char + target.level, "#fff6d8", 14);
      if (side.id === "player") A.merge();
      return true;
    }
    if (target && target.uid !== unit.uid) {
      if (unit.kind === "frag" || target.kind === "frag") {
        if (!canPlaceCell(side, unit.col, unit.row, unit.uid)) return false;
        const tc = target.col;
        const tr = target.row;
        if (target.kind === "general") return false;
        clearOccupy(side, unit);
        clearOccupy(side, target);
        const uc = unit.col;
        const ur = unit.row;
        unit.col = tc;
        unit.row = tr;
        target.col = uc;
        target.row = ur;
        occupy(side, unit);
        occupy(side, target);
        tryFormGenerals(side);
        return true;
      }
      return false;
    }
    if (!canPlaceCell(side, col, row, unit.uid)) return false;
    clearOccupy(side, unit);
    unit.col = col;
    unit.row = row;
    unit.col2 = col;
    unit.row2 = row;
    occupy(side, unit);
    tryFormGenerals(side);
    return true;
  }

  function discardUnit(side, unit) {
    removeUnit(side, unit.uid);
    if (side.id === "player") showToast("已弃入砚台");
  }

  function cellW(col) {
    return (col === 0 || col === D.COLS - 1) ? layout.pathW : layout.cs;
  }

  function cellCenter(sideId, col, row) {
    const o = cellOrigin(sideId, col, row);
    return { x: o.x + cellW(col) / 2, y: o.y + layout.cs / 2 };
  }

  function cellOrigin(sideId, col, row) {
    const cs = layout.cs;
    let x;
    if (col === 0) x = layout.ox;
    else if (col === D.COLS - 1) x = layout.ox + layout.boardW - layout.pathW;
    else {
      const idx = col - 1;
      x = layout.ox + layout.pathW + layout.gap;
      x += idx * (cs + layout.gap);
      if (idx >= 2) x += layout.clusterGap;
      if (idx >= 4) x += layout.clusterGap;
    }
    const rr = sideId === "player" ? row : (D.ROWS - 1 - row);
    const oy = sideId === "player" ? layout.playerOy : layout.oppOy;
    let y = oy + rr * (cs + layout.gap);
    if (rr >= 4) y += layout.bottomGap;
    return { x: x, y: y };
  }

  function unitCenter(side, unit) {
    const a = cellCenter(side.id, unit.col, unit.row);
    if (unit.kind !== "general") return a;
    const b = cellCenter(side.id, unit.col2, unit.row2);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  function pathPoint(sideId, path, t) {
    const col = path === "L" ? 0 : D.COLS - 1;
    const u = Math.max(0, Math.min(1, t));
    const rowF = u * (D.ROWS - 1);
    const r0 = Math.floor(rowF);
    const r1 = Math.min(D.ROWS - 1, r0 + 1);
    const f = rowF - r0;
    const a = cellCenter(sideId, col, r0);
    const b = cellCenter(sideId, col, r1);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }

  function statsOf(unit, side) {
    let def = null;
    if (unit.kind === "soldier") def = D.SOLDIERS[unit.key];
    else if (unit.kind === "general") def = D.GENERALS[unit.key];
    if (!def) return null;
    const growth = unit.kind === "soldier" ? 1.55 : 1.42;
    let dmg = def.dmg * Math.pow(growth, unit.level - 1);
    let interval = def.interval * Math.pow(0.94, unit.level - 1);
    if (state.time < side.speedUntil) interval *= 0.62;
    if (state.time < side.rageUntil) dmg *= 1.35;
    return {
      dmg: dmg,
      interval: interval,
      range: def.range * layout.cs,
      style: def.style,
      skill: def.skill,
      skillCd: def.skillCd || 8,
    };
  }

  function enemiesOf(sideId) {
    return state.enemies.filter((e) => e.side === sideId && e.hp > 0 && !e.dead);
  }

  function inRange(side, unit, range) {
    const c = unitCenter(side, unit);
    const list = [];
    enemiesOf(side.id).forEach((e) => {
      const p = pathPoint(side.id, e.path, e.t);
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d <= range + 10) list.push({ e: e, d: d, p: p });
    });
    list.sort((a, b) => a.d - b.d);
    return list;
  }

  function damageEnemy(enemy, amount, side) {
    if (!enemy || enemy.hp <= 0) return;
    enemy.hp -= amount;
    enemy.flash = 0.08;
    const p = pathPoint(enemy.side, enemy.path, enemy.t);
    floatText(p.x, p.y - 10, String(Math.round(amount)), "#fff4d0", 11);
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.dead = true;
      side.kills += 1;
      side.peaches += enemy.reward;
      burst(p.x, p.y, "#f0c14b", 6);
      if (side.id === "player") bumpPeach();
    }
  }

  function fireAt(side, unit, st, target) {
    const c = unitCenter(side, unit);
    unit.face = target.p.x >= c.x ? 1 : -1;
    if (st.style === "arrow" || st.style === "wheel") {
      state.shots.push({
        x: c.x, y: c.y, tx: target.e.id, side: side.id,
        speed: st.style === "arrow" ? 380 : 300,
        dmg: st.dmg, style: st.style,
        ang: Math.atan2(target.p.y - c.y, target.p.x - c.x),
      });
    } else {
      damageEnemy(target.e, st.dmg, side);
      state.fx.push({
        kind: "swing",
        x1: c.x, y1: c.y, x2: target.p.x, y2: target.p.y,
        life: 0.12, maxLife: 0.12, style: st.style,
      });
      A.hit();
    }
    unit.cooldown = st.interval;
  }

  function castSkill(side, unit, st) {
    const def = D.GENERALS[unit.key];
    const c = unitCenter(side, unit);
    const list = inRange(side, unit, st.range * 1.25);
    if (!list.length) return false;
    A.skill();
    floatText(c.x, c.y - layout.cs * 0.7, def.skill, def.color, 13);
    burst(c.x, c.y, def.aura, 14);
    if (unit.key === "wukong" || unit.key === "gunwang") {
      list.forEach((it) => damageEnemy(it.e, st.dmg * 1.6, side));
    } else if (unit.key === "yanwang" || unit.key === "jianying") {
      list.slice(0, 4).forEach((it) => damageEnemy(it.e, st.dmg * 1.8, side));
    } else if (unit.key === "xiongdi" || unit.key === "muzha") {
      list.forEach((it) => {
        damageEnemy(it.e, st.dmg * 0.9, side);
        it.e.stunUntil = state.time + 1.1;
      });
    } else {
      list.slice(0, 6).forEach((it) => damageEnemy(it.e, st.dmg * 1.35, side));
    }
    let cd = st.skillCd;
    if (state.time < side.speedUntil) cd *= 0.75;
    unit.skillCd = cd;
    return true;
  }

  function spawnEnemy(spec, sideId) {
    state.enemies.push({
      id: eidSeq++,
      side: sideId,
      path: spec.path,
      t: 0,
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed,
      boss: !!spec.boss,
      reward: spec.reward,
      flash: 0,
      stunUntil: 0,
    });
  }

  function leak(enemy) {
    const side = enemy.side === "player" ? state.player : state.foe;
    enemy.dead = true;
    const dmg = enemy.boss ? 2 : 1;
    side.hp = Math.max(0, side.hp - dmg);
    side.hurt = 0.8;
    A.leak();
    const base = basePos(side.id);
    floatText(base.x, base.y - 18, "危机", "#ff8d84", 14);
  }

  function basePos(sideId) {
    if (sideId === "player") return cellCenter("player", D.COLS - 1, D.ROWS - 1);
    return cellCenter("foe", 0, D.ROWS - 1);
  }

  function updateCombat(dt) {
    if (state.phase === "interlude") {
      state.interlude -= dt;
      if (state.interlude <= 0) {
        if (state.wave >= D.WAVES) finish(true, "waves");
        else startWave(state.wave + 1);
      }
      return;
    }
    if (state.phase !== "combat") return;

    state.spawnTimer -= dt;
    if (state.spawnQ.length && state.spawnTimer <= 0) {
      const spec = state.spawnQ.shift();
      spawnEnemy(spec, "player");
      spawnEnemy({
        hp: spec.hp, speed: spec.speed, boss: spec.boss, path: spec.path, reward: spec.reward,
      }, "foe");
      state.spawnTimer = state.wave >= 8 ? 0.42 : 0.55;
    }

    state.enemies.forEach((enemy) => {
      if (enemy.dead) return;
      if (enemy.flash > 0) enemy.flash -= dt;
      const side = enemy.side === "player" ? state.player : state.foe;
      let spd = enemy.speed;
      if (state.time < enemy.stunUntil) spd = 0;
      if (state.time < side.freezeUntil) spd = 0;
      const pathLen = layout.cs * (D.ROWS - 1);
      enemy.t += (spd * dt) / Math.max(1, pathLen);
      if (enemy.t >= 1) leak(enemy);
    });

    [state.player, state.foe].forEach((side) => {
      side.units.forEach((unit) => {
        if (unit.kind === "frag") return;
        const st = statsOf(unit, side);
        if (!st) return;
        unit.cooldown -= dt;
        unit.skillCd -= dt;
        const list = inRange(side, unit, st.range);
        unit.sleep = list.length === 0;
        if (unit.kind === "general" && unit.skillCd <= 0 && list.length) castSkill(side, unit, st);
        if (unit.cooldown > 0 || !list.length) return;
        fireAt(side, unit, st, list[0]);
      });
    });

    state.shots.forEach((p) => {
      const target = state.enemies.find((e) => e.id === p.tx && !e.dead && e.hp > 0);
      let tx;
      let ty;
      if (target) {
        const pos = pathPoint(target.side, target.path, target.t);
        tx = pos.x;
        ty = pos.y;
      } else {
        tx = p.x + Math.cos(p.ang) * 30;
        ty = p.y + Math.sin(p.ang) * 30;
      }
      const dx = tx - p.x;
      const dy = ty - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = p.speed * dt;
      p.ang = Math.atan2(dy, dx);
      if (dist <= step + 8) {
        if (target) {
          const side = target.side === "player" ? state.player : state.foe;
          damageEnemy(target, p.dmg, side);
        }
        p.dead = true;
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    });

    state.enemies = state.enemies.filter((e) => !e.dead);
    state.shots = state.shots.filter((p) => !p.dead);

    if (state.player.hp <= 0) {
      finish(false, "base");
      return;
    }
    if (state.foe.hp <= 0) {
      finish(true, "foe");
      return;
    }
    if (!state.spawnQ.length && !state.enemies.length) {
      state.player.peaches += 4;
      state.foe.peaches += 4;
      if (state.wave >= D.WAVES) {
        finish(true, "waves");
        return;
      }
      state.phase = "interlude";
      state.interlude = 1.5;
      showBanner("第 " + state.wave + " 波已过");
    }
  }

  function updateAi(dt) {
    const side = state.foe;
    side.aiWait -= dt;
    if (side.aiWait > 0) return;
    side.aiWait = 0.55 + rand() * 0.45;
    aiAct(side);
  }

  function emptyCells(side) {
    const list = [];
    for (let r = 0; r < D.ROWS; r++) {
      for (let c = D.GRID_C0; c <= D.GRID_C1; c++) {
        if (canPlaceCell(side, c, r, 0)) list.push({ col: c, row: r });
      }
    }
    return list;
  }

  function lockedCells(side) {
    const list = [];
    for (let r = 0; r < D.ROWS; r++) {
      for (let c = D.GRID_C0; c <= D.GRID_C1; c++) {
        if (side.cells[r][c].locked) list.push({ col: c, row: r });
      }
    }
    return list;
  }

  function aiAct(side) {
    // merge identical soldiers on board
    for (let i = 0; i < side.units.length; i++) {
      const a = side.units[i];
      if (a.kind !== "soldier") continue;
      const b = side.units.find((u) => u.uid !== a.uid && sameSoldier(a, u));
      if (b) {
        moveUnit(side, a, b.col, b.row);
        return;
      }
    }
    // place tray
    for (let i = 0; i < side.tray.length; i++) {
      const piece = side.tray[i];
      if (!piece) continue;
      if (piece.kind === "shovel") {
        const locks = lockedCells(side);
        if (locks.length) {
          const spot = locks[0];
          if (placePiece(side, piece, spot.col, spot.row)) {
            side.tray[i] = null;
            return;
          }
        }
        continue;
      }
      if (piece.kind === "soldier") {
        const mate = side.units.find((u) => sameSoldier(piece, u));
        if (mate && placePiece(side, piece, mate.col, mate.row)) {
          side.tray[i] = null;
          return;
        }
      }
      if (piece.kind === "frag") {
        const partner = findPartnerSpot(side, piece);
        if (partner && placePiece(side, piece, partner.col, partner.row)) {
          side.tray[i] = null;
          return;
        }
      }
      const empties = emptyCells(side);
      if (empties.length) {
        const spot = empties[randInt(empties.length)];
        if (placePiece(side, piece, spot.col, spot.row)) {
          side.tray[i] = null;
          return;
        }
      }
    }
    if (trayFree(side).length && side.peaches >= summonCost(side)) {
      doSummon(side);
      return;
    }
    if (side.hp < side.maxHp * 0.55 && side.items.peach > 0) useItem(side, "peach");
    else if (enemiesOf("foe").length > 6 && side.items.arms > 0) useItem(side, "arms");
  }

  function findPartnerSpot(side, piece) {
    const incoming = { kind: "frag", char: piece.char, fragGun: !!piece.fragGun };
    const frags = side.units.filter((u) => u.kind === "frag");
    for (let i = 0; i < frags.length; i++) {
      const a = frags[i];
      const rights = [[1, 0], [0, 1]];
      for (let d = 0; d < rights.length; d++) {
        if (generalByChars(a, incoming)) {
          const col = a.col + rights[d][0];
          const row = a.row + rights[d][1];
          if (canPlaceCell(side, col, row, 0)) return { col: col, row: row };
        }
        if (generalByChars(incoming, a)) {
          const col = a.col - rights[d][0];
          const row = a.row - rights[d][1];
          if (canPlaceCell(side, col, row, 0)) return { col: col, row: row };
        }
      }
    }
    return null;
  }

  function useItem(side, id) {
    if (!canAct() || !side || side.items[id] <= 0) return false;
    side.items[id] -= 1;
    if (id === "peach") {
      side.hp = Math.min(side.maxHp, side.hp + 4);
      const p = basePos(side.id);
      floatText(p.x, p.y - 16, "+4", "#9be07a", 14);
    } else if (id === "arms") {
      side.speedUntil = state.time + 6;
      const p = basePos(side.id);
      floatText(p.x, p.y - 20, "加速", "#7dcea0", 14);
    } else if (id === "talisman") {
      side.freezeUntil = state.time + 3.2;
    } else if (id === "bell") {
      side.rageUntil = state.time + 5;
      side.units.forEach((u) => { u.sleep = false; u.cooldown = 0; });
    } else if (id === "fruit") {
      side.peaches += 12;
      if (side.id === "player") bumpPeach();
    }
    if (side.id === "player") {
      A.click();
      showToast(D.ITEMS[id].name + "：" + D.ITEMS[id].desc);
    }
    syncHud();
    return true;
  }

  function doMiaoshou() {
    if (!canAct()) return;
    if (state.miaoshouCd > 0) {
      showToast("妙手仙人尚在歇息");
      return;
    }
    const side = state.player;
    let changed = 0;
    side.tray.forEach((p, i) => {
      if (!p) return;
      side.tray[i] = rollPiece(side);
      changed += 1;
    });
    if (!changed) {
      showToast("卷轴是空的，先召唤");
      return;
    }
    state.miaoshouCd = 9;
    A.summon();
    showToast("妙手仙人重随了卷轴");
    syncHud();
  }

  function missingChar(side, g) {
    const have = {};
    side.units.forEach((u) => {
      if (u.kind === "frag") have[u.char + (u.fragGun ? "*" : "")] = true;
    });
    side.tray.forEach((p) => {
      if (p && p.kind === "frag") have[p.char + (p.fragGun ? "*" : "")] = true;
    });
    const aKey = g.a + (g.needsFragGun ? "*" : "");
    const bKey = g.b;
    if (!have[aKey]) return { char: g.a, fragGun: !!g.needsFragGun };
    if (!have[bKey]) return { char: g.b, fragGun: false };
    return { char: g.a, fragGun: !!g.needsFragGun };
  }

  function recruitGeneral(key) {
    if (!canAct()) return false;
    const side = state.player;
    const g = D.GENERALS[key];
    if (!g) return false;
    if (side.fengshen <= 0) {
      showToast("封神榜次数用尽");
      return false;
    }
    const free = trayFree(side);
    if (!free.length) {
      showToast("卷轴已满");
      return false;
    }
    const miss = missingChar(side, g);
    side.tray[free[0]] = { kind: "frag", char: miss.char, level: 1, fragGun: !!miss.fragGun };
    side.fengshen -= 1;
    A.general();
    showToast("封神榜赐下「" + miss.char + "」");
    renderFengshen();
    syncHud();
    return true;
  }

  function renderFengshen() {
    el.fengshenList.innerHTML = "";
    el.fengshenHint.textContent = "剩余榜文 " + state.player.fengshen + " 次。点选神将，把所缺之字送入卷轴。";
    Object.keys(D.GENERALS).forEach((key) => {
      const g = D.GENERALS[key];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.general = key;
      btn.innerHTML = "<strong>" + g.name + "</strong><span>" + g.a + " + " + g.b + " · " + g.skill + "</span>";
      btn.disabled = state.player.fengshen <= 0;
      btn.addEventListener("click", function () { recruitGeneral(key); });
      el.fengshenList.appendChild(btn);
    });
  }

  function finish(won, reason) {
    if (!state || state.ended) return;
    state.ended = true;
    state.won = won;
    state.phase = won ? "victory" : "defeat";
    drag = null;
    hideGhost();
    el.end.classList.remove("hidden");
    if (won) {
      el.endTitle.textContent = reason === "foe" ? "攻破对岸" : "守住花果山";
      el.endBody.textContent = reason === "foe"
        ? "对方基地被猴群踏破，这一局你胜了。"
        : "十二波猴群已过，桃园仍在。";
      A.win();
    } else {
      el.endTitle.textContent = "桃园失守";
      el.endBody.textContent = "猴子冲垮了基地。你守到第 " + Math.max(1, state.wave) + " 波。";
      A.lose();
    }
  }

  function canAct() {
    return state && !state.ended && (state.phase === "combat" || state.phase === "interlude");
  }

  function bumpPeach() {
    el.peachBox.classList.remove("bump");
    void el.peachBox.offsetWidth;
    el.peachBox.classList.add("bump");
  }

  function showBanner(text) {
    el.banner.textContent = text;
    el.banner.classList.remove("hidden");
    bannerTimer = 1.1;
  }

  function showToast(text) {
    el.toast.textContent = text;
    el.toast.classList.remove("hidden");
    toastTimer = 1.6;
  }

  function syncHud() {
    if (!state) return;
    el.peach.textContent = String(state.player.peaches);
    el.summonCost.textContent = String(summonCost(state.player));
    el.wave.textContent = "第" + Math.max(1, state.wave) + "波";
    el.fengshenBadge.textContent = String(state.player.fengshen);
    el.summon.disabled = !canAct() || state.player.peaches < summonCost(state.player) || trayFree(state.player).length === 0;
    el.miaoshou.disabled = !canAct() || state.miaoshouCd > 0;
    el.fengshen.disabled = !canAct();
    Object.keys(state.player.items).forEach((id) => {
      const btn = document.getElementById("item-" + id);
      if (!btn) return;
      btn.querySelector("em").textContent = String(state.player.items[id]);
      btn.disabled = !canAct() || state.player.items[id] <= 0;
    });
    renderTray();
  }

  function renderTray() {
    const sig = state.player.tray.map((p) => p ? [p.kind, p.char, p.level, p.fragGun ? 1 : 0].join(":") : "-").join("|");
    if (sig === traySig && el.tray.childElementCount === D.TRAY_SIZE) return;
    traySig = sig;
    el.tray.innerHTML = "";
    state.player.tray.forEach((piece, i) => {
      const slot = document.createElement("div");
      slot.className = "slot" + (piece ? " filled" : "");
      slot.dataset.slot = String(i);
      if (piece) {
        if (piece.kind === "frag") slot.classList.add("frag");
        if (piece.kind === "shovel") slot.classList.add("shovel");
        slot.innerHTML = '<span class="ch">' + (piece.kind === "shovel" ? "铲" : piece.char) + "</span>" +
          (piece.kind === "soldier" ? '<span class="lv">' + piece.level + "</span>" : "");
      }
      el.tray.appendChild(slot);
    });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gap = 2;
    const clusterGap = 12;
    const bottomGap = 10;
    const pathW0 = 28;
    const cs = Math.floor(Math.min(
      (w - 10 - pathW0 * 2 - gap * 5 - clusterGap * 2) / 6,
      (h - 16 - gap * 8 - bottomGap * 2) / (D.ROWS * 2)
    ));
    const tile = Math.max(22, cs);
    const pathW = Math.max(24, Math.floor(tile * 0.78));
    const boardW = pathW * 2 + tile * 6 + gap * 5 + clusterGap * 2;
    const halfH = tile * D.ROWS + gap * (D.ROWS - 1) + bottomGap;
    const river = Math.max(18, Math.floor(tile * 0.7));
    const totalH = halfH * 2 + river;
    layout = {
      w: w,
      h: h,
      cs: tile,
      gap: gap,
      clusterGap: clusterGap,
      bottomGap: bottomGap,
      pathW: pathW,
      boardW: boardW,
      halfH: halfH,
      ox: Math.floor((w - boardW) / 2),
      oppOy: Math.floor((h - totalH) / 2),
      riverY: 0,
      playerOy: 0,
      riverH: river,
    };
    layout.riverY = layout.oppOy + halfH;
    layout.playerOy = layout.riverY + river;
  }

  function roundRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawBackground() {
    ctx.fillStyle = "#cfc6a0";
    ctx.fillRect(0, 0, layout.w, layout.h);
    ctx.fillStyle = "rgba(120, 132, 84, 0.16)";
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(20 + i * 58, 10 + (i % 3) * 6, 28, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayfield(sideId) {
    const oy = sideId === "player" ? layout.playerOy : layout.oppOy;
    const x = layout.ox;
    const y = oy - 3;
    const w = layout.boardW;
    const h = layout.halfH + 6;
    roundRect(x - 2, y, w + 4, h, 8);
    ctx.fillStyle = "#e4d7b4";
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 74, 42, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // darker edge paths
    ctx.fillStyle = "#b7a57a";
    ctx.fillRect(x, oy, layout.pathW, layout.halfH);
    ctx.fillRect(x + layout.boardW - layout.pathW, oy, layout.pathW, layout.halfH);

    // parchment pads under each tile cluster
    const clusters = [
      [1, 2, 0, 3],
      [3, 4, 0, 3],
      [5, 6, 0, 3],
      [1, 6, 4, 4],
    ];
    clusters.forEach((cl) => {
      const a = cellOrigin(sideId, cl[0], cl[2]);
      const b = cellOrigin(sideId, cl[1], cl[3]);
      const left = Math.min(a.x, b.x) - 3;
      const top = Math.min(a.y, b.y) - 3;
      const right = Math.max(a.x, b.x) + layout.cs + 3;
      const bot = Math.max(a.y, b.y) + layout.cs + 3;
      roundRect(left, top, right - left, bot - top, 6);
      ctx.fillStyle = "rgba(244, 236, 210, 0.72)";
      ctx.fill();
    });
  }

  function drawSide(side) {
    drawPlayfield(side.id);
    for (let r = 0; r < D.ROWS; r++) {
      for (let c = D.GRID_C0; c <= D.GRID_C1; c++) {
        const cell = side.cells[r][c];
        const o = cellOrigin(side.id, c, r);
        const cs = layout.cs;
        if (cell.locked) {
          roundRect(o.x + 1, o.y + 1, cs - 2, cs - 2, 4);
          ctx.fillStyle = "#8eaa6c";
          ctx.fill();
          ctx.strokeStyle = "rgba(50, 70, 40, 0.4)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = "rgba(236, 244, 214, 0.95)";
          ctx.font = "700 " + Math.floor(cs * 0.42) + "px " + FONT;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("+", o.x + cs / 2, o.y + cs / 2 + 1);
        } else if (!cell.uid) {
          roundRect(o.x + 1, o.y + 1, cs - 2, cs - 2, 4);
          ctx.fillStyle = "#f3ead2";
          ctx.fill();
          ctx.strokeStyle = "rgba(110, 96, 64, 0.35)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }

    side.units.forEach((unit) => {
      if (drag && drag.kind === "board" && drag.uid === unit.uid) return;
      drawUnit(side, unit);
    });

    drawBase(side);
    if (state.time < side.speedUntil) {
      const p = cellCenter(side.id, 3, 1);
      ctx.fillStyle = "#2f7a52";
      ctx.font = "700 12px " + FONT;
      ctx.textAlign = "center";
      ctx.fillText("加速", p.x, p.y - layout.cs * 0.72);
    }
  }

  function drawUnit(side, unit) {
    const cs = layout.cs;
    const scale = unit.pop > 0 ? 1 + unit.pop * 0.25 : 1;
    const parts = unit.kind === "general"
      ? [
          { col: unit.col, row: unit.row, char: D.GENERALS[unit.key].a },
          { col: unit.col2, row: unit.row2, char: D.GENERALS[unit.key].b },
        ]
      : [{ col: unit.col, row: unit.row, char: unit.char }];

    if (unit.kind === "general") {
      const a = cellOrigin(side.id, unit.col, unit.row);
      const b = cellOrigin(side.id, unit.col2, unit.row2);
      const x = Math.min(a.x, b.x) + 1;
      const y = Math.min(a.y, b.y) + 1;
      const w = Math.abs(b.x - a.x) + cs - 2;
      const h = Math.abs(b.y - a.y) + cs - 2;
      const g = D.GENERALS[unit.key];
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(scale, scale);
      ctx.translate(-(x + w / 2), -(y + h / 2));
      roundRect(x, y, w, h, 5);
      ctx.fillStyle = "#fff8ea";
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = g.color;
      ctx.stroke();
      ctx.restore();
    }

    parts.forEach((part, idx) => {
      const o = cellOrigin(side.id, part.col, part.row);
      const x = o.x + 1;
      const y = o.y + 1;
      const w = cs - 2;
      const h = cs - 2;
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(scale, scale);
      ctx.translate(-(x + w / 2), -(y + h / 2));

      let fill = "#fffaf0";
      let stroke = "#5c5646";
      let ink = "#1e1c16";
      if (unit.kind === "frag") {
        fill = "#fff6d4";
        stroke = "#a67c12";
        ink = "#8a5a10";
      } else if (unit.kind === "general") {
        fill = "rgba(255, 248, 234, 0.15)";
        stroke = "rgba(0,0,0,0)";
        ink = D.GENERALS[unit.key].color;
      }
      if (unit.kind !== "general") {
        roundRect(x, y, w, h, 4);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = stroke;
        ctx.stroke();
      }

      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "800 " + Math.floor(cs * 0.52) + "px " + FONT;
      ctx.fillText(part.char, x + w / 2, y + h / 2 + 1);

      if (idx === parts.length - 1 && unit.kind !== "frag") {
        ctx.fillStyle = unit.kind === "general" ? D.GENERALS[unit.key].color : "#5a4a20";
        ctx.font = "800 " + Math.max(9, Math.floor(cs * 0.22)) + "px " + FONT;
        ctx.textAlign = "right";
        ctx.fillText(String(unit.level), x + w - 2, y + 8);
      }

      if (idx === 0 && unit.sleep && unit.kind !== "frag") {
        ctx.fillStyle = "#6a7a88";
        ctx.font = "800 " + Math.max(10, Math.floor(cs * 0.26)) + "px " + FONT;
        ctx.textAlign = "left";
        ctx.fillText("Z", x + w - 1, y - 1);
      }
      ctx.restore();
    });
  }

  function drawBase(side) {
    const p = basePos(side.id);
    const cs = layout.cs;
    const ratio = Math.max(0, side.hp / side.maxHp);
    const danger = side.hp / side.maxHp <= 0.4 || side.hurt > 0;
    // small illustrated tree / shrine
    ctx.fillStyle = "#6a4a28";
    ctx.fillRect(p.x - 2, p.y - 2, 4, 12);
    ctx.fillStyle = side.id === "player" ? "#6f8f52" : "#c47a62";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 8, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f0d2a0";
    ctx.fillRect(p.x - 6, p.y + 6, 12, 6);

    const hx = p.x;
    const hy = p.y - 20;
    ctx.fillStyle = "#e23b45";
    ctx.beginPath();
    ctx.moveTo(hx, hy + 5);
    ctx.bezierCurveTo(hx - 7, hy - 2, hx - 6, hy - 8, hx, hy - 3);
    ctx.bezierCurveTo(hx + 6, hy - 8, hx + 7, hy - 2, hx, hy + 5);
    ctx.fill();
    const bw = cs * 1.05;
    const bx = side.id === "player" ? hx - bw - 8 : hx + 8;
    const by = hy - 2;
    ctx.fillStyle = "rgba(40, 30, 24, 0.4)";
    roundRect(bx, by, bw, 5, 2);
    ctx.fill();
    ctx.fillStyle = danger ? "#e25b4a" : "#7dcea0";
    roundRect(bx, by, Math.max(0, bw * ratio), 5, 2);
    ctx.fill();
    if (danger) {
      ctx.fillStyle = "#d23b3b";
      ctx.font = "800 12px " + FONT;
      ctx.textAlign = "center";
      ctx.fillText("危机", hx, hy - 10);
    }
  }

  function drawEnemy(enemy) {
    const p = pathPoint(enemy.side, enemy.path, enemy.t);
    const cs = layout.cs;
    const bob = Math.sin(state.time * 8 + enemy.id) * 1.2;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = enemy.flash > 0 ? "#fff" : (enemy.boss ? "#6a4030" : "#4a4438");
    ctx.font = "800 " + Math.floor(cs * (enemy.boss ? 0.5 : 0.46)) + "px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(enemy.boss ? "猿" : "猴", 0, 0);
    const bw = cs * 0.7;
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = "rgba(20, 12, 12, 0.4)";
    ctx.fillRect(-bw / 2, -cs * 0.38, bw, 3);
    ctx.fillStyle = enemy.boss ? "#f0c14b" : "#e25b4a";
    ctx.fillRect(-bw / 2, -cs * 0.38, bw * ratio, 3);
    ctx.restore();
  }

  function drawRiver() {
    const y = layout.riverY;
    const h = layout.riverH;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, "#8fd4cf");
    g.addColorStop(0.5, "#6fbfba");
    g.addColorStop(1, "#8fd4cf");
    ctx.fillStyle = g;
    ctx.fillRect(0, y, layout.w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x < layout.w; x += 16) {
      ctx.moveTo(x, y + h * 0.45);
      ctx.quadraticCurveTo(x + 8, y + h * 0.25, x + 16, y + h * 0.45);
    }
    ctx.stroke();
  }

  function drawPreview() {
    const fake = makeSide("player");
    const foe = makeSide("foe");
    // preview uses a tiny stub so drawSide can read cells; units stay empty
    const saved = state;
    state = { time: 0, player: fake, foe: foe, enemies: [], shots: [], fx: [], floaters: [] };
    drawSide(foe);
    drawRiver();
    drawSide(fake);
    state = saved;
  }

  function draw() {
    if (!layout) return;
    ctx.clearRect(0, 0, layout.w, layout.h);
    drawBackground();
    if (!state) {
      drawPreview();
      return;
    }

    drawSide(state.foe);
    drawRiver();
    drawSide(state.player);

    state.enemies.forEach(drawEnemy);
    state.shots.forEach((p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang || 0);
      ctx.strokeStyle = p.style === "arrow" ? "#3d4634" : "#e36b8a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(7, 0);
      ctx.stroke();
      ctx.restore();
    });
    state.fx.forEach((f) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.strokeStyle = "#3d4634";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
      ctx.restore();
    });
    state.floaters.forEach((f) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color || "#fff6d8";
      ctx.font = "800 " + (f.size || 13) + "px " + FONT;
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    });
  }

  function updateFx(dt) {
    state.fx.forEach((f) => { f.life -= dt; });
    state.fx = state.fx.filter((f) => f.life > 0);
    state.floaters.forEach((f) => {
      f.life -= dt;
      f.y -= 22 * dt;
    });
    state.floaters = state.floaters.filter((f) => f.life > 0);
    [state.player, state.foe].forEach((side) => {
      if (side.hurt > 0) side.hurt -= dt;
      side.units.forEach((u) => { if (u.pop > 0) u.pop -= dt; });
    });
    if (state.miaoshouCd > 0) state.miaoshouCd -= dt;
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) el.banner.classList.add("hidden");
    }
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) el.toast.classList.add("hidden");
    }
  }

  function floatText(x, y, text, color, size) {
    if (!state) return;
    state.floaters.push({ x: x, y: y, text: text, color: color, size: size, life: 0.75, maxLife: 0.75 });
    if (state.floaters.length > 36) state.floaters.shift();
  }

  function burst(x, y, color, n) {
    if (!state) return;
    for (let i = 0; i < n; i++) {
      state.fx.push({
        kind: "dot",
        x1: x, y1: y, x2: x, y2: y,
        life: 0.2, maxLife: 0.2,
      });
    }
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    let dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    dt *= speedMul;
    if (state && !state.ended) {
      const frozen = state.phase === "paused";
      if (!frozen) {
        state.time += dt;
        updateCombat(dt);
        if (!state.ended) updateAi(dt);
        updateFx(dt);
        syncHud();
      }
    }
    draw();
    requestAnimationFrame(loop);
  }

  function pointerPos(ev) {
    return { x: ev.clientX, y: ev.clientY };
  }

  function canvasPoint(ev) {
    const rect = canvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  }

  function cellFromCanvas(x, y) {
    if (!layout || !state) return null;
    const trySide = (sideId) => {
      for (let r = 0; r < D.ROWS; r++) {
        for (let c = 0; c < D.COLS; c++) {
          const o = cellOrigin(sideId, c, r);
          const w = cellW(c);
          if (x >= o.x && x <= o.x + w && y >= o.y && y <= o.y + layout.cs) {
            return { side: sideId, col: c, row: r };
          }
        }
      }
      return null;
    };
    return trySide("player") || trySide("foe");
  }

  function hitInkstone(x, y) {
    const r = el.inkstone.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }

  function showGhost(piece, x, y) {
    if (!ghost) {
      ghost = document.createElement("div");
      ghost.id = "ghost";
      document.body.appendChild(ghost);
    }
    ghost.textContent = piece.kind === "shovel" ? "铲" : (piece.char || "");
    ghost.style.left = x + "px";
    ghost.style.top = y + "px";
    ghost.style.display = "flex";
  }

  function hideGhost() {
    if (ghost) ghost.style.display = "none";
  }

  function onPointerDown(ev) {
    if (!canAct()) return;
    A.unlock();
    const t = ev.target;
    const slot = t.closest && t.closest(".slot");
    if (slot && slot.dataset.slot != null) {
      const i = Number(slot.dataset.slot);
      const piece = state.player.tray[i];
      if (!piece) return;
      drag = { kind: "tray", slot: i, piece: piece, x: ev.clientX, y: ev.clientY, moved: false, sx: ev.clientX, sy: ev.clientY };
      slot.classList.add("dragging");
      showGhost(piece, ev.clientX, ev.clientY);
      ev.preventDefault();
      return;
    }
    if (t === canvas || canvas.contains(t)) {
      const p = canvasPoint(ev);
      const cell = cellFromCanvas(p.x, p.y);
      if (!cell || cell.side !== "player") return;
      const unit = unitAt(state.player, cell.col, cell.row);
      if (!unit) return;
      drag = {
        kind: "board",
        uid: unit.uid,
        piece: unit,
        x: ev.clientX,
        y: ev.clientY,
        moved: false,
        sx: ev.clientX,
        sy: ev.clientY,
      };
      canvas.setPointerCapture(ev.pointerId);
      showGhost(unit.kind === "general" ? { char: D.GENERALS[unit.key].name } : unit, ev.clientX, ev.clientY);
    }
  }

  function onPointerMove(ev) {
    if (!drag) return;
    drag.x = ev.clientX;
    drag.y = ev.clientY;
    if (Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) > 7) drag.moved = true;
    showGhost(drag.piece.kind === "general" ? { char: D.GENERALS[drag.piece.key].name } : drag.piece, ev.clientX, ev.clientY);
    el.inkstone.classList.toggle("hot", hitInkstone(ev.clientX, ev.clientY));
  }

  function onPointerUp(ev) {
    if (!drag) return;
    const current = drag;
    drag = null;
    hideGhost();
    el.inkstone.classList.remove("hot");
    document.querySelectorAll(".slot.dragging").forEach((n) => n.classList.remove("dragging"));

    const side = state.player;
    if (hitInkstone(ev.clientX, ev.clientY)) {
      if (current.kind === "tray") {
        side.tray[current.slot] = null;
        showToast("已弃入砚台");
      } else {
        const unit = unitByUid(side, current.uid);
        if (unit) discardUnit(side, unit);
      }
      syncHud();
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const cell = cellFromCanvas(ev.clientX - rect.left, ev.clientY - rect.top);
    if (!cell || cell.side !== "player") {
      if (current.moved) showToast("拖到己方空格、相同兵牌或砚台");
      syncHud();
      return;
    }

    if (current.kind === "tray") {
      const piece = side.tray[current.slot];
      if (piece && placePiece(side, piece, cell.col, cell.row)) {
        side.tray[current.slot] = null;
      } else if (piece && piece.kind === "shovel") {
        showToast("铲子要拖到带＋的锁格");
      } else {
        showToast("这里放不下");
      }
    } else {
      const unit = unitByUid(side, current.uid);
      if (unit) {
        if (!current.moved) {
          showToast(describe(unit));
        } else if (!moveUnit(side, unit, cell.col, cell.row)) {
          showToast("这里放不下");
        }
      }
    }
    syncHud();
  }

  function describe(unit) {
    if (unit.kind === "frag") return "神将字「" + unit.char + "」，按名字顺序相邻摆放";
    if (unit.kind === "general") {
      const g = D.GENERALS[unit.key];
      return g.name + " " + unit.level + "级 · " + g.skill;
    }
    const def = D.SOLDIERS[unit.key];
    return def.name + " " + unit.level + "级";
  }

  function hideAllScreens() {
    el.help.classList.add("hidden");
    el.fengshenScreen.classList.add("hidden");
    el.pause.classList.add("hidden");
    el.end.classList.add("hidden");
  }

  function goMenu() {
    state = null;
    drag = null;
    hideGhost();
    hideAllScreens();
    el.menu.classList.remove("hidden");
    el.banner.classList.add("hidden");
    resize();
  }

  function bind() {
    document.getElementById("btn-start").addEventListener("click", function () {
      A.unlock(); A.click(); newRun();
    });
    document.getElementById("btn-help").addEventListener("click", function () {
      A.click();
      helpFrom = "menu";
      el.help.classList.remove("hidden");
    });
    document.getElementById("btn-help-close").addEventListener("click", function () {
      A.click();
      el.help.classList.add("hidden");
    });
    el.summon.addEventListener("click", function () {
      A.unlock();
      doSummon(state && state.player);
    });
    el.fengshen.addEventListener("click", function () {
      if (!state) return;
      A.click();
      renderFengshen();
      el.fengshenScreen.classList.remove("hidden");
    });
    document.getElementById("btn-fengshen-close").addEventListener("click", function () {
      A.click();
      el.fengshenScreen.classList.add("hidden");
    });
    el.miaoshou.addEventListener("click", function () {
      A.unlock();
      doMiaoshou();
    });
    document.querySelectorAll(".item").forEach((btn) => {
      btn.addEventListener("click", function () {
        if (!state) return;
        useItem(state.player, btn.dataset.item);
      });
    });
    document.getElementById("btn-pause").addEventListener("click", function () {
      if (!state || state.ended) return;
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
      newRun();
    });
    document.getElementById("btn-menu-pause").addEventListener("click", function () {
      A.click();
      goMenu();
    });
    document.getElementById("btn-retry").addEventListener("click", function () {
      A.click();
      newRun();
    });
    document.getElementById("btn-menu-end").addEventListener("click", function () {
      A.click();
      goMenu();
    });
    el.music.addEventListener("click", function () {
      save.musicOff = !save.musicOff;
      A.setMusic(!save.musicOff);
      persist();
      syncToggles();
    });
    el.sound.addEventListener("click", function () {
      save.mute = !save.mute;
      A.setMuted(save.mute);
      persist();
      syncToggles();
      if (!save.mute) A.click();
    });

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", function () {
      drag = null;
      hideGhost();
    });
    canvas.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    window.addEventListener("resize", resize);
  }

  function snapshot() {
    if (!state) return { phase: "menu" };
    const pack = (side) => ({
      hp: side.hp,
      peaches: side.peaches,
      summonCount: side.summonCount,
      summonCost: summonCost(side),
      fengshen: side.fengshen,
      items: Object.assign({}, side.items),
      tray: side.tray.map((p) => p ? { kind: p.kind, key: p.key || "", char: p.char, level: p.level, fragGun: !!p.fragGun } : null),
      units: side.units.map((u) => ({
        uid: u.uid, kind: u.kind, key: u.key, char: u.char, level: u.level,
        col: u.col, row: u.row, col2: u.col2, row2: u.row2, sleep: !!u.sleep, fragGun: !!u.fragGun,
      })),
      locked: side.cells.flatMap((row, r) => row.map((c, col) => c.locked ? { col: col, row: r } : null).filter(Boolean)),
      kills: side.kills,
    });
    return {
      phase: state.phase,
      wave: state.wave,
      ended: state.ended,
      won: state.won,
      time: state.time,
      enemies: state.enemies.length,
      playerEnemies: enemiesOf("player").length,
      foeEnemies: enemiesOf("foe").length,
      spawnLeft: state.spawnQ.length,
      miaoshouCd: state.miaoshouCd,
      player: pack(state.player),
      foe: pack(state.foe),
    };
  }

  function cellClient(sideId, col, row) {
    const rect = canvas.getBoundingClientRect();
    const c = cellCenter(sideId, col, row);
    return { x: rect.left + c.x, y: rect.top + c.y };
  }

  function trayClient(slot) {
    const node = el.tray.querySelector('[data-slot="' + slot + '"]');
    if (!node) return null;
    const r = node.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  window.__HG = {
    getState: snapshot,
    start: newRun,
    summon: function () { return doSummon(state && state.player); },
    placeFromTray: function (slot, col, row) {
      if (!state) return false;
      const piece = state.player.tray[slot];
      if (!piece) return false;
      const ok = placePiece(state.player, piece, col, row);
      if (ok) state.player.tray[slot] = null;
      syncHud();
      return ok;
    },
    moveUnit: function (uid, col, row) {
      if (!state) return false;
      const unit = unitByUid(state.player, uid);
      if (!unit) return false;
      const ok = moveUnit(state.player, unit, col, row);
      syncHud();
      return ok;
    },
    useItem: function (id) { return state ? useItem(state.player, id) : false; },
    recruit: recruitGeneral,
    miaoshou: doMiaoshou,
    cellClient: cellClient,
    trayClient: trayClient,
    inkstoneClient: function () {
      const r = el.inkstone.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    debug: {
      giveTray: function (piece, slot) {
        if (!state) return false;
        const i = slot == null ? trayFree(state.player)[0] : slot;
        if (i == null || i < 0) return false;
        state.player.tray[i] = piece;
        syncHud();
        return i;
      },
      givePeaches: function (n) {
        if (!state) return;
        state.player.peaches += n;
        state.foe.peaches += n;
        syncHud();
      },
      hurt: function (who, n) {
        if (!state) return;
        const side = who === "foe" ? state.foe : state.player;
        side.hp = Math.max(0, side.hp - (n || 1));
        side.hurt = 0.8;
        if (side.hp <= 0) finish(who === "foe", who === "foe" ? "foe" : "base");
        syncHud();
      },
      unlock: function (col, row) {
        if (!state) return;
        state.player.cells[row][col].locked = false;
      },
    },
  };

  bind();
  resize();
  requestAnimationFrame(loop);
})();
