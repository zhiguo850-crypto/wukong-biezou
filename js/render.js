/* 原创画布绘制：砖墙、土路、兵牌、神将、妖怪与山门。 */
(function (global) {
  const FONT = '"WenQuanYi Micro Hei", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
  const D = () => global.WKData;

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function cellOrigin(layout, col, row) {
    return {
      x: layout.ox + col * (layout.cs + layout.gap),
      y: layout.oy + row * (layout.cs + layout.gap),
    };
  }

  function cellCenter(layout, col, row) {
    const o = cellOrigin(layout, col, row);
    return { x: o.x + layout.cs / 2, y: o.y + layout.cs / 2 };
  }

  function drawBackground(ctx, w, h, t) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#2a2344");
    g.addColorStop(0.45, "#3c3348");
    g.addColorStop(1, "#241c28");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(255, 214, 150, 0.16)";
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.08, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#2c3548";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.22);
    ctx.quadraticCurveTo(w * 0.2, h * 0.12, w * 0.38, h * 0.2);
    ctx.quadraticCurveTo(w * 0.62, h * 0.3, w, h * 0.16);
    ctx.lineTo(w, h * 0.34);
    ctx.lineTo(0, h * 0.34);
    ctx.fill();

    ctx.fillStyle = "rgba(244, 239, 228, 0.18)";
    for (let i = 0; i < 3; i++) {
      const x = ((t * 12 + i * 140) % (w + 80)) - 40;
      const y = 18 + i * 16;
      ctx.beginPath();
      ctx.ellipse(x, y, 26, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 16, y + 2, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBrick(ctx, x, y, cs, locked) {
    const g = ctx.createLinearGradient(x, y, x, y + cs);
    if (locked) {
      g.addColorStop(0, "#3a4450");
      g.addColorStop(1, "#242c36");
    } else {
      g.addColorStop(0, "#b7c6d2");
      g.addColorStop(1, "#8496a6");
    }
    roundRect(ctx, x, y, cs, cs, Math.max(6, cs * 0.14));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = locked ? "rgba(20, 24, 30, 0.45)" : "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.strokeStyle = locked ? "rgba(255, 255, 255, 0.06)" : "rgba(40, 52, 64, 0.18)";
    ctx.beginPath();
    ctx.moveTo(x + cs * 0.18, y + cs * 0.5);
    ctx.lineTo(x + cs * 0.82, y + cs * 0.5);
    ctx.moveTo(x + cs * 0.5, y + cs * 0.16);
    ctx.lineTo(x + cs * 0.5, y + cs * 0.42);
    ctx.stroke();

    if (locked) {
      ctx.strokeStyle = "rgba(30, 36, 28, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + cs * 0.28, y + cs * 0.3);
      ctx.lineTo(x + cs * 0.46, y + cs * 0.52);
      ctx.lineTo(x + cs * 0.38, y + cs * 0.7);
      ctx.stroke();
      ctx.fillStyle = "rgba(90, 120, 70, 0.7)";
      ctx.beginPath();
      ctx.ellipse(x + cs * 0.7, y + cs * 0.68, cs * 0.12, cs * 0.06, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(214, 196, 150, 0.55)";
      ctx.beginPath();
      ctx.ellipse(x + cs * 0.32, y + cs * 0.7, cs * 0.1, cs * 0.05, -0.3, 0, Math.PI * 2);
      ctx.ellipse(x + cs * 0.5, y + cs * 0.62, cs * 0.08, cs * 0.04, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPath(ctx, x, y, cs) {
    const g = ctx.createLinearGradient(x, y, x + cs, y + cs);
    g.addColorStop(0, "#c9a36e");
    g.addColorStop(1, "#a67c4e");
    roundRect(ctx, x + 1, y + 1, cs - 2, cs - 2, Math.max(5, cs * 0.12));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = "rgba(90, 60, 30, 0.18)";
    ctx.beginPath();
    ctx.ellipse(x + cs * 0.35, y + cs * 0.62, cs * 0.08, cs * 0.04, 0.3, 0, Math.PI * 2);
    ctx.ellipse(x + cs * 0.62, y + cs * 0.4, cs * 0.07, cs * 0.035, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBless(ctx, x, y, cs, t) {
    const g = ctx.createRadialGradient(x + cs / 2, y + cs / 2, 4, x + cs / 2, y + cs / 2, cs * 0.7);
    g.addColorStop(0, "#fff3c4");
    g.addColorStop(1, "#e2b85a");
    roundRect(ctx, x, y, cs, cs, Math.max(6, cs * 0.14));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 236, 170, 0.9)";
    ctx.lineWidth = 2;
    ctx.stroke();

    const pulse = 0.55 + Math.sin(t * 3) * 0.2;
    ctx.strokeStyle = "rgba(255, 248, 220," + pulse + ")";
    ctx.beginPath();
    ctx.arc(x + cs / 2, y + cs / 2, cs * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 250, 230, 0.85)";
    for (let i = 0; i < 5; i++) {
      const a = t * 0.8 + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.ellipse(
        x + cs / 2 + Math.cos(a) * cs * 0.22,
        y + cs / 2 + Math.sin(a) * cs * 0.16,
        cs * 0.08,
        cs * 0.045,
        a,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.fillStyle = "#8a5a12";
    ctx.font = "700 " + Math.max(10, cs * 0.22) + "px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("福", x + cs / 2, y + cs * 0.78);
  }

  function drawHeart(ctx, x, y, s, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-6, -3, -10, 3, 0, 10);
    ctx.bezierCurveTo(10, 3, 6, -3, 0, 3);
    ctx.fillStyle = filled ? "#e23b45" : "rgba(80, 70, 74, 0.7)";
    ctx.fill();
    ctx.restore();
  }

  function drawPavilion(ctx, cx, cy, cs, hearts, t) {
    const w = cs * 1.55;
    const h = cs * 1.7;
    const x = cx - w / 2;
    const y = cy - h * 0.68;

    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + cs * 0.42, w * 0.48, cs * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#6d6258";
    roundRect(ctx, x + w * 0.12, y + h * 0.62, w * 0.76, h * 0.28, 4);
    ctx.fill();

    ctx.fillStyle = "#8d3a32";
    ctx.fillRect(x + w * 0.22, y + h * 0.4, w * 0.08, h * 0.28);
    ctx.fillRect(x + w * 0.7, y + h * 0.4, w * 0.08, h * 0.28);

    ctx.fillStyle = "#f3e6c8";
    roundRect(ctx, x + w * 0.3, y + h * 0.46, w * 0.4, h * 0.2, 3);
    ctx.fill();

    ctx.fillStyle = "#b4332c";
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y + h * 0.42);
    ctx.quadraticCurveTo(cx, y + h * 0.18, x + w * 0.92, y + h * 0.42);
    ctx.lineTo(x + w * 0.84, y + h * 0.5);
    ctx.quadraticCurveTo(cx, y + h * 0.3, x + w * 0.16, y + h * 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#d4543c";
    ctx.beginPath();
    ctx.moveTo(x + w * 0.18, y + h * 0.28);
    ctx.quadraticCurveTo(cx, y + h * 0.02, x + w * 0.82, y + h * 0.28);
    ctx.lineTo(x + w * 0.74, y + h * 0.36);
    ctx.quadraticCurveTo(cx, y + h * 0.16, x + w * 0.26, y + h * 0.36);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#f0c14b";
    ctx.beginPath();
    ctx.arc(cx, y + h * 0.08, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#6a4310";
    ctx.font = "700 " + Math.max(9, cs * 0.16) + "px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("山门", cx, y + h * 0.56);

    for (let i = 0; i < 3; i++) {
      const hx = cx + (i - 1) * 16;
      const hy = y - 8 + Math.sin(t * 3 + i) * 1.2;
      drawHeart(ctx, hx, hy, 1.05, i < hearts);
    }
  }

  function drawWeaponMark(ctx, style, x, y, s, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.4, s * 0.12);
    ctx.lineCap = "round";
    if (style === "slash" || style === "rake") {
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, s * 0.35);
      ctx.lineTo(s * 0.35, -s * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.05, -s * 0.15);
      ctx.lineTo(s * 0.42, -s * 0.05);
      ctx.stroke();
    } else if (style === "spear" || style === "staffhit" || style === "beam") {
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, s * 0.42);
      ctx.lineTo(s * 0.4, -s * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.18, -s * 0.42);
      ctx.lineTo(s * 0.46, -s * 0.18);
      ctx.lineTo(s * 0.28, -s * 0.08);
      ctx.closePath();
      ctx.fill();
    } else if (style === "arrow") {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.38, -0.8, 0.8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, 0);
      ctx.lineTo(s * 0.42, 0);
      ctx.stroke();
    } else if (style === "smash" || style === "wheel") {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawUnit(ctx, unit, layout, t, opts) {
    const o = cellOrigin(layout, unit.col, unit.row);
    const cs = layout.cs;
    const pad = Math.max(3, cs * 0.08);
    const x = o.x + pad;
    const y = o.y + pad;
    const s = cs - pad * 2;
    const bob = unit.kind === "fragment" ? 0 : Math.sin(t * 3 + unit.uid) * 0.6;
    const scale = opts && opts.scale ? opts.scale : 1;
    const alpha = opts && opts.alpha != null ? opts.alpha : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(o.x + cs / 2, o.y + cs / 2 + bob);
    ctx.scale(scale, scale);
    ctx.translate(-(o.x + cs / 2), -(o.y + cs / 2));

    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    roundRect(ctx, x + 1, y + 3, s, s, s * 0.16);
    ctx.fill();

    if (unit.kind === "soldier") {
      const def = D().SOLDIERS[unit.key];
      const g = ctx.createLinearGradient(x, y, x, y + s);
      g.addColorStop(0, "#fff8ea");
      g.addColorStop(1, "#f0e0c0");
      roundRect(ctx, x, y, s, s, s * 0.16);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = def.tint;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#2a241c";
      ctx.font = "700 " + Math.floor(s * 0.52) + "px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(def.char, x + s / 2, y + s * 0.48);
    } else if (unit.kind === "fragment") {
      const def = D().FRAGMENTS[unit.key];
      const g = ctx.createLinearGradient(x, y, x + s, y + s);
      g.addColorStop(0, "#ffe9a8");
      g.addColorStop(1, "#e0a63a");
      roundRect(ctx, x, y, s, s, s * 0.16);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "#8a5410";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#7a1f1a";
      ctx.font = "700 " + Math.floor(s * 0.52) + "px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(def.char, x + s / 2, y + s * 0.48);
    } else {
      const def = D().GENERALS[unit.key];
      const golden = unit.level >= D().GENERAL_MAX;
      ctx.beginPath();
      ctx.arc(x + s / 2, y + s / 2, s * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = golden ? "rgba(255, 214, 90, 0.28)" : "rgba(255, 255, 255, 0.08)";
      ctx.fill();
      const g = ctx.createLinearGradient(x, y, x, y + s);
      g.addColorStop(0, golden ? "#fff4c8" : "#fff6df");
      g.addColorStop(1, golden ? "#f0c14b" : "#f3ddb0");
      roundRect(ctx, x, y, s, s, s * 0.2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = golden ? "#fff1b0" : def.aura;
      ctx.lineWidth = golden ? 3 : 2.4;
      ctx.stroke();
      ctx.fillStyle = "#5a220e";
      ctx.font = "700 " + Math.floor(s * (def.short.length > 1 ? 0.32 : 0.46)) + "px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(def.short, x + s / 2, y + s * 0.44);
      if (unit.weaponTier > 0) {
        ctx.fillStyle = "#8a4b10";
        ctx.font = "700 " + Math.max(9, s * 0.16) + "px " + FONT;
        ctx.fillText("兵" + unit.weaponTier, x + s * 0.28, y + s * 0.78);
      }
    }

    if (unit.kind !== "fragment") {
      const max = unit.kind === "general" ? D().GENERAL_MAX : D().SOLDIER_MAX;
      ctx.fillStyle = "#3a2a18";
      roundRect(ctx, x + s * 0.62, y - 2, s * 0.34, s * 0.28, 6);
      ctx.fill();
      ctx.fillStyle = "#ffe7b0";
      ctx.font = "700 " + Math.max(10, s * 0.2) + "px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(unit.level), x + s * 0.79, y + s * 0.12);

      const need = unit.kind === "general" ? D().generalXpNeed(unit.level) : D().soldierXpNeed(unit.level);
      if (unit.level < max && need > 0) {
        const bw = s * 0.72;
        const bx = x + s * 0.14;
        const by = y + s - 5;
        ctx.fillStyle = "rgba(40, 30, 20, 0.35)";
        roundRect(ctx, bx, by, bw, 3.5, 2);
        ctx.fill();
        ctx.fillStyle = unit.blessed ? "#f0c14b" : "#7dcea0";
        roundRect(ctx, bx, by, bw * Math.max(0, Math.min(1, unit.xp / need)), 3.5, 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawEnemy(ctx, enemy, pos, t) {
    const def = D().ENEMIES[enemy.type];
    const r = def.r * (def.boss ? 1.2 : 1.18);
    const bob = Math.sin(t * 8 + enemy.id) * 1.4;
    const x = pos.x;
    const y = pos.y + bob;
    const flash = enemy.flash > 0;

    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
    ctx.beginPath();
    ctx.ellipse(0, r * 0.85, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    if (def.kind === "imp") {
      ctx.fillStyle = flash ? "#fff" : "#6fbf62";
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3f7a38";
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.4);
      ctx.lineTo(-r * 0.85, -r * 1.15);
      ctx.lineTo(-r * 0.15, -r * 0.55);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.55, -r * 0.4);
      ctx.lineTo(r * 0.85, -r * 1.15);
      ctx.lineTo(r * 0.15, -r * 0.55);
      ctx.fill();
    } else if (def.kind === "wolf") {
      ctx.fillStyle = flash ? "#fff" : "#8d6a4e";
      ctx.beginPath();
      ctx.ellipse(0, 2, r * 1.05, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.4, -2);
      ctx.lineTo(r * 1.25, 2);
      ctx.lineTo(r * 0.35, 8);
      ctx.fill();
      ctx.fillStyle = "#6d4e38";
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.4);
      ctx.lineTo(-r * 0.55, -r * 1.15);
      ctx.lineTo(0, -r * 0.45);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.45);
      ctx.lineTo(r * 0.4, -r * 1.1);
      ctx.lineTo(r * 0.55, -r * 0.3);
      ctx.fill();
    } else if (def.kind === "tiger") {
      ctx.fillStyle = flash ? "#fff" : "#e08a32";
      ctx.beginPath();
      ctx.ellipse(0, 1, r * 1.05, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8a4510";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.2);
      ctx.lineTo(-r * 0.15, r * 0.15);
      ctx.moveTo(0, -r * 0.35);
      ctx.lineTo(r * 0.1, 0);
      ctx.moveTo(r * 0.25, -r * 0.15);
      ctx.lineTo(r * 0.45, r * 0.2);
      ctx.stroke();
      ctx.fillStyle = "#c46a22";
      ctx.beginPath();
      ctx.arc(-r * 0.55, -r * 0.7, r * 0.28, 0, Math.PI * 2);
      ctx.arc(r * 0.55, -r * 0.7, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.kind === "spider") {
      ctx.strokeStyle = flash ? "#fff" : "#5c3a68";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const yy = -4 + i * 5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, yy);
        ctx.lineTo(-r * 1.25, yy - 4 + i);
        ctx.moveTo(r * 0.4, yy);
        ctx.lineTo(r * 1.25, yy - 4 + i);
        ctx.stroke();
      }
      ctx.fillStyle = flash ? "#fff" : "#7b4b8a";
      ctx.beginPath();
      ctx.ellipse(0, 1, r * 0.85, r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.kind === "bone") {
      ctx.fillStyle = flash ? "#fff" : "#f2ebe0";
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.85, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2a2420";
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.1, r * 0.16, r * 0.22, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.28, -r * 0.1, r * 0.16, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2a2420";
      ctx.beginPath();
      ctx.moveTo(-r * 0.25, r * 0.4);
      ctx.lineTo(r * 0.25, r * 0.4);
      ctx.stroke();
    } else if (def.kind === "bull") {
      ctx.fillStyle = flash ? "#fff" : "#8b3a2a";
      ctx.beginPath();
      ctx.ellipse(0, 2, r * 1.05, r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f0e2c8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.3);
      ctx.quadraticCurveTo(-r * 1.3, -r * 1.1, -r * 0.2, -r * 0.85);
      ctx.moveTo(r * 0.7, -r * 0.3);
      ctx.quadraticCurveTo(r * 1.3, -r * 1.1, r * 0.2, -r * 0.85);
      ctx.stroke();
      ctx.strokeStyle = "#f0c14b";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, r * 0.35, r * 0.22, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else if (def.kind === "flame") {
      ctx.fillStyle = flash ? "#fff" : "#e23b3b";
      ctx.beginPath();
      ctx.ellipse(0, 2, r * 0.8, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffb347";
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.4);
      ctx.quadraticCurveTo(0, -r * 1.5 - Math.sin(t * 10) * 2, r * 0.45, -r * 0.35);
      ctx.quadraticCurveTo(0, -r * 0.7, -r * 0.4, -r * 0.4);
      ctx.fill();
    } else if (def.kind === "monkey") {
      ctx.fillStyle = flash ? "#fff" : "#d4a017";
      ctx.beginPath();
      ctx.ellipse(0, 1, r * 0.9, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f0d48a";
      ctx.beginPath();
      ctx.ellipse(0, r * 0.15, r * 0.45, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b8860b";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(-r * 0.95, -r * 0.15 + i * 5, r * 0.22, r * 0.16, 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.95, -r * 0.15 + i * 5, r * 0.22, r * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = flash ? "#fff" : "#6a4a3a";
      ctx.beginPath();
      ctx.ellipse(0, 2, r, r * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.horn || "#e0b43a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * 0.5);
      ctx.lineTo(-r * 0.7, -r * 1.2);
      ctx.moveTo(r * 0.35, -r * 0.5);
      ctx.lineTo(r * 0.7, -r * 1.2);
      ctx.stroke();
    }

    if (def.kind !== "bone") {
      ctx.fillStyle = "#1c1612";
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.08, Math.max(1.4, r * 0.12), 0, Math.PI * 2);
      ctx.arc(r * 0.28, -r * 0.08, Math.max(1.4, r * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }

    if (enemy.stunUntil > t) {
      ctx.strokeStyle = "#ffe08a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -r * 1.15, 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    const bw = r * 2.1;
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = "rgba(20, 12, 12, 0.55)";
    roundRect(ctx, -bw / 2, -r - 10, bw, 4, 2);
    ctx.fill();
    ctx.fillStyle = def.boss ? "#f0c14b" : "#e25b4a";
    roundRect(ctx, -bw / 2, -r - 10, bw * ratio, 4, 2);
    ctx.fill();

    if (def.boss) {
      ctx.fillStyle = "#ffe7b0";
      ctx.font = "700 10px " + FONT;
      ctx.textAlign = "center";
      ctx.fillText(def.name, 0, -r - 14);
    }

    ctx.restore();
  }

  function drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ang || 0);
    if (p.style === "arrow") {
      ctx.strokeStyle = "#f3e6c8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(7, 0);
      ctx.stroke();
      ctx.fillStyle = "#c4453c";
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(4, -3);
      ctx.lineTo(4, 3);
      ctx.fill();
    } else if (p.style === "wheel") {
      ctx.strokeStyle = "#ff8a5c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 6);
      ctx.stroke();
    } else if (p.style === "chant") {
      ctx.strokeStyle = "rgba(255, 224, 138, 0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#f6efe2";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBeam(ctx, beam) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, beam.life / beam.maxLife);
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();
    ctx.strokeStyle = "#fff8e0";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawRange(ctx, layout, unit, rangePx) {
    const c = cellCenter(layout, unit.col, unit.row);
    ctx.save();
    ctx.strokeStyle = "rgba(255, 224, 138, 0.55)";
    ctx.fillStyle = "rgba(255, 224, 138, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c.x, c.y, rangePx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawFloater(ctx, f) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color || "#fff6d8";
    ctx.font = "700 " + (f.size || 13) + "px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  function drawParticle(ctx, p) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  global.WKRender = {
    FONT,
    roundRect,
    cellOrigin,
    cellCenter,
    drawBackground,
    drawBrick,
    drawPath,
    drawBless,
    drawPavilion,
    drawUnit,
    drawEnemy,
    drawProjectile,
    drawBeam,
    drawRange,
    drawFloater,
    drawParticle,
    drawHeart,
  };
})(window);
