(function () {
  "use strict";

  const EWB = window.EWB = window.EWB || {};
  const TAU = 2 * Math.PI;
  const names = {
    spring: ["春日", "桃枝向水，春风放鸢。"],
    summer: ["夏夜", "竹露轻响，流萤照溪。"],
    autumn: ["金秋", "雁过霜林，晚照满山。"],
    winter: ["冬雪", "雪落无声，梅香近窗。"],
    christmas: ["圣诞", "极光初起，灯窗正暖。"],
    spring_festival: ["春节", "万灯照夜，岁岁逢春。"]
  };
  const themes = Object.keys(names);
  const festival = {
    2025: [122, 212], 2026: [210, 303], 2027: [130, 220],
    2028: [119, 209], 2029: [206, 227], 2030: [126, 216]
  };
  const days = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
  const registries = new Map();
  const assets = new Map();
  const loadedAssets = Object.create(null);
  const unknown = Symbol("unknown");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const daytime = { selection: "auto", theme: null, mode: "entry", motion: !reducedMotion?.matches, scenery: false };
  let canvas, ctx, clock, dateOutput, greeting, select, buttons = [];
  let width = 1, height = 1, ratio = 1;
  let scene = null, factoryUsed = unknown, sceneKey = "";
  let frameId = 0, lastFrame = 0, elapsed = 0;
  let dirtySize = false, clockTimer = 0, initialized = false;

  function themeFor(date = new Date()) {
    const month = date.getMonth() + 1;
    const md = month * 100 + date.getDate();
    const windowRange = festival[date.getFullYear()];
    if (windowRange && md >= windowRange[0] && md <= windowRange[1]) return "spring_festival";
    if (md >= 1220 && md <= 1226) return "christmas";
    if (month >= 3 && month <= 5) return "spring";
    if (month >= 6 && month <= 8) return "summer";
    if (month >= 9 && month <= 11) return "autumn";
    return "winter";
  }

  const pad = (number) => String(number).padStart(2, "0");
  const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
  const mod = (n, max) => ((n % max) + max) % max;

  function updateClock(now = new Date()) {
    const dateKey = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
    const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join(":");
    const longDate = now.getFullYear() + "年" + (now.getMonth() + 1) + "月" + now.getDate() + "日 " + days[now.getDay()];
    const theme = daytime.selection === "auto" ? themeFor(now) : daytime.selection;
    if (clock) {
      if (clock.textContent !== time) clock.textContent = time;
      clock.dateTime = now.toISOString();
    }
    if (dateOutput) {
      if (dateOutput.textContent !== longDate) dateOutput.textContent = longDate;
      dateOutput.dateTime = dateKey;
    }
    if (greeting && greeting.textContent !== names[theme][1]) greeting.textContent = names[theme][1];
    if (daytime.theme !== theme) {
      daytime.theme = theme;
      document.body.dataset.sceneTheme = theme;
      syncControls();
      redraw();
    }
    return { time, date: longDate, theme, greeting: names[theme][1] };
  }

  function rng(seed) {
    let value = seed >>> 0 || 0x4d5457;
    return () => {
      value ^= value << 13;
      value ^= value >>> 17;
      value ^= value << 5;
      return (value >>> 0) / 4294967296;
    };
  }

  function seedFor(name) {
    let seed = 2166136261;
    for (const char of name) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
    return seed >>> 0;
  }

  function gradient(ctx, kind, points, colors) {
    const paint = kind === "linear" ? ctx.createLinearGradient(...points) : ctx.createRadialGradient(...points);
    colors.forEach((stop, index) => {
      if (Array.isArray(stop)) paint.addColorStop(stop[0], stop[1]);
      else paint.addColorStop(index / Math.max(1, colors.length - 1), stop);
    });
    return paint;
  }

  const linear = (c, x1, y1, x2, y2, stops) => gradient(c, "linear", [x1, y1, x2, y2], stops);
  const radial = (c, x, y, radius, stops) => gradient(c, "radial", [x, y, 0, x, y, Math.max(.01, radius)], stops);

  function disc(c, x, y, radius, color) {
    c.fillStyle = color; c.beginPath(); c.arc(x, y, Math.max(.01, radius), 0, TAU); c.fill();
  }

  function ellipse(c, x, y, width, height, color, rotation = 0) {
    c.fillStyle = color; c.beginPath(); c.ellipse(x, y, Math.max(.01, width), Math.max(.01, height), rotation, 0, TAU); c.fill();
  }

  function poly(c, points, fill, stroke, line = 1) {
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) c.lineTo(points[i][0], points[i][1]);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = line; c.stroke(); }
  }

  function line(c, x1, y1, x2, y2, stroke, size = 1) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = stroke; c.lineWidth = size; c.stroke();
  }

  function glow(c, x, y, radius, color) {
    const paint = radial(c, x, y, radius, [color, "transparent"]);
    c.fillStyle = paint; c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function star(c, x, y, size, fill, points = 4, inner = .32) {
    const xy = [];
    for (let i = 0; i < points * 2; i += 1) {
      const a = i * Math.PI / points - Math.PI / 2;
      const r = i % 2 ? size * inner : size;
      xy.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
    poly(c, xy, fill);
  }

  function flower(c, x, y, r, rotation, light, shade, center) {
    c.save(); c.translate(x, y); c.rotate(rotation);
    const paint = linear(c, 0, -r, 0, r * .15, [light, shade]);
    for (let i = 0; i < 5; i += 1) {
      c.rotate(TAU / 5);
      c.beginPath(); c.moveTo(0, 1); c.bezierCurveTo(-r * .84, -r * .64, -r * .35, -r * 1.27, 0, -r * .83);
      c.bezierCurveTo(r * .35, -r * 1.27, r * .84, -r * .64, 0, 1);
      c.fillStyle = paint; c.fill();
      line(c, 0, -r * .09, 0, -r * .52, center, Math.max(.35, r * .05));
      disc(c, 0, -r * .55, r * .085, center);
    }
    disc(c, 0, 0, r * .19, center);
    c.restore();
  }

  function petal(c, x, y, r, angle, front, back, lean = 1) {
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(lean, 1);
    c.beginPath(); c.moveTo(0, r); c.bezierCurveTo(-1.2 * r, .15 * r, -r, -.92 * r, 0, -.83 * r);
    c.bezierCurveTo(.95 * r, -1.26 * r, r * 1.32, .15 * r, 0, r);
    c.fillStyle = linear(c, -r, -r, r, r, [front, back]); c.fill();
    c.restore();
  }

  function snowflake(c, x, y, r, rotation, color, ornate = true) {
    c.save(); c.translate(x, y); c.rotate(rotation);
    c.strokeStyle = color; c.lineWidth = Math.max(.45, r * .065); c.lineCap = "round";
    c.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = i * TAU / 6, ux = Math.cos(a), uy = Math.sin(a);
      c.moveTo(0, 0); c.lineTo(r * ux, r * uy);
      for (const off of ornate ? [.43, .68] : [.61]) {
        const bx = r * off * ux, by = r * off * uy;
        c.moveTo(bx, by); c.lineTo(bx + r * .26 * Math.cos(a + .67), by + r * .26 * Math.sin(a + .67));
        c.moveTo(bx, by); c.lineTo(bx + r * .26 * Math.cos(a - .67), by + r * .26 * Math.sin(a - .67));
      }
    }
    c.stroke();
    if (ornate) poly(c, Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6) * r * .23, Math.sin(i * TAU / 6) * r * .23]), null, color, c.lineWidth);
    c.restore();
  }

  function leaf(c, x, y, r, turn, kind, palette) {
    c.save(); c.translate(x, y); c.rotate(turn);
    c.fillStyle = linear(c, -r, -r, r, r * .7, [palette[0], palette[1]]);
    const stem = palette[2] || "#D9A75C";
    c.beginPath(); c.moveTo(0, 0);
    if (kind === "ginkgo") {
      c.bezierCurveTo(-r * .7, -r * .18, -r * 1.3, -r * .67, -r * .95, -r);
      for (let i = 0; i < 7; i += 1) {
        const ax = -r * .95 + i * r * .265;
        const ay = -r * (1 + Math.sin((i + .5) * Math.PI / 7) * .23);
        c.quadraticCurveTo(ax + r * .16, ay - r * .17, ax + r * .265, ay);
      }
      c.bezierCurveTo(r * 1.23, -.72 * r, .65 * r, -.1 * r, 0, 0);
    } else if (kind === "maple") {
      const lobes = [[-.49, -.07], [-.88, -.24], [-.73, -.43], [-1, -.74], [-.6, -.62], [-.57, -.96], [-.3, -.72], [-.23, -1.23], [-.05, -1.07], [0, -1.46], [.24, -1.09], [.35, -.73], [.69, -1.02], [.63, -.65], [1, -.78], [.78, -.44], [.91, -.29], [.51, -.13]];
      lobes.forEach(([u, v]) => c.lineTo(u * r, v * r));
    } else {
      c.bezierCurveTo(-r * .37, -r * .48, -r * .15, -r, r * .28, -r * 1.33);
      c.bezierCurveTo(r * .44, -r * .73, r * .52, -r * .16, 0, 0);
    }
    c.closePath(); c.fill();
    c.strokeStyle = stem; c.lineWidth = Math.max(.38, r * .035);
    c.beginPath(); c.moveTo(-r * .06, r * .28); c.quadraticCurveTo(0, .01 * r, kind === "bamboo" ? r * .23 : 0, -r * 1.1);
    for (const i of [-2, -1, 1, 2]) {
      c.moveTo(0, -r * (.16 + Math.abs(i) * .13));
      c.quadraticCurveTo(i * r * .23, -r * .52, i * r * (kind === "bamboo" ? .095 : .33), -r * (.83 + (2 - Math.abs(i)) * .13));
    }
    c.stroke(); c.restore();
  }

  function bird(c, x, y, size, flap, color, swallow = false) {
    c.save(); c.translate(x, y); c.scale(size, size); c.rotate(-.12);
    const rise = Math.sin(flap) * .36;
    c.fillStyle = color; c.beginPath(); c.moveTo(-.14, .12);
    c.bezierCurveTo(-.43, -.14, -.74, -.41 + rise, -1.38, -.52 + rise);
    c.bezierCurveTo(-.83, -.06 + rise, -.79, .3, -.21, .34);
    c.lineTo(swallow ? -.68 : -.25, .65); c.lineTo(-.05, .48);
    c.lineTo(swallow ? .24 : .3, .63); c.lineTo(.16, .34);
    c.bezierCurveTo(.61, .21, .96, -.2 + rise, 1.27, -.72 + rise);
    c.bezierCurveTo(.81, -.49 + rise, .37, -.17, .19, .06);
    c.quadraticCurveTo(.23, -.13, .51, -.08); c.lineTo(.22, -.24); c.quadraticCurveTo(-.02, -.27, -.14, .12);
    c.fill(); c.restore();
  }

  function kite(c, x, y, size, t, form = "diamond", colors = ["#F2AF55", "#C94960", "#613954"]) {
    c.save(); c.translate(x, y); c.rotate(Math.sin(t * .9) * .15 + .18); c.scale(size, size);
    const [light, deep, edge] = colors;
    c.strokeStyle = edge; c.lineWidth = .022; c.beginPath(); c.moveTo(0, .64);
    c.bezierCurveTo(-.21, .96, .42 + Math.sin(t * 1.15) * .16, 1.41, .16, 2.02); c.stroke();
    for (let i = 0; i < 3; i += 1) {
      const v = .99 + i * .32, u = Math.sin(i + t * 1.4) * .17;
      poly(c, [[u, v], [u - .21, v - .09], [u - .16, v + .12], [u + .19, v - .05], [u + .21, v + .12]], i % 2 ? light : deep);
    }
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(side * .57, -.08);
      c.bezierCurveTo(side * (.85 + Math.sin(t + side) * .21), .34, side * .35, .9, side * .72, 1.34);
      c.strokeStyle = side === -1 ? deep : light; c.lineWidth = .06; c.stroke();
    }
    if (form === "swallow") {
      poly(c, [[0, -.75], [.25, -.44], [1.03, -.37], [.66, .17], [.28, .22], [.45, .84], [0, .56], [-.45, .84], [-.28, .22], [-.66, .17], [-1.03, -.37], [-.25, -.44]], deep, edge, .032);
      poly(c, [[0, -.49], [.85, -.32], [.56, .07], [.15, .2], [0, .48], [-.15, .2], [-.56, .07], [-.85, -.32]], light);
      for (const side of [-1, 1]) {
        ellipse(c, side * .49, -.18, .16, .09, edge, side * -.23);
        disc(c, side * .18, -.28, .045, "#FFF4D0");
      }
    } else {
      poly(c, [[0, -.79], [.7, -.06], [0, .87], [-.7, -.06]], light, edge, .035);
      poly(c, [[0, -.79], [.7, -.06], [0, .87]], deep);
      line(c, -.69, -.06, .69, -.06, edge, .024); line(c, 0, -.78, 0, .86, edge, .024);
      star(c, 0, -.03, .29, "#FFF1C8");
    }
    c.restore();
  }

  function lantern(c, x, y, size, t, variant = "palace") {
    c.save(); c.translate(x, y); c.rotate(.095 * Math.sin(t * 1.5 + x * .009)); c.scale(size, size);
    if (variant === "paper") {
      poly(c, [[-.45, -.58], [.45, -.61], [.51, .32], [.28, .53], [-.36, .49], [-.51, .29]],
        linear(c, 0, -.6, 0, .54, ["#B84839", "#ED7138", "#FFD36A"]), "#FFDA88", .024);
      ellipse(c, 0, .42, .23, .07, "#FFF3AF");
      line(c, -.38, -.51, -.37, .35, "#FFD67F", .024);
      c.restore(); return;
    }
    line(c, 0, -2.45, 0, -.66, "#D9AB60", .025);
    if (variant === "round") {
      ellipse(c, 0, 0, .68, .55, linear(c, -.65, -.18, .58, .36, ["#A42634", "#FB6645", "#AA2340"]));
      for (let i = -2; i <= 2; i += 1) {
        c.beginPath(); c.ellipse(0, 0, .12 + Math.abs(i) * .17, .53, 0, (i < 0 ? .5 : -.5) * Math.PI, (i < 0 ? 1.5 : .5) * Math.PI);
        c.strokeStyle = "#F8AB58"; c.lineWidth = .016; c.stroke();
      }
    } else {
      poly(c, [[-.51, -.54], [.52, -.54], [.69, -.22], [.54, .53], [-.54, .53], [-.69, -.22]],
        linear(c, -.64, 0, .65, 0, ["#922340", "#E14D40", "#FD9850", "#AA2635"]), "#FFD485", .025);
      poly(c, [[-.29, -.49], [.26, -.49], [.38, -.2], [.27, .47], [-.26, .47], [-.38, -.21]], "#B83048", "#FFE0A3", .018);
      star(c, 0, 0, .21, "#FFE09A", 8, .54);
      for (const vx of [-.53, -.3, .3, .53]) line(c, vx, -.21, vx * .82, .48, "#E89B58", .018);
    }
    for (const k of [-.55, .52]) {
      poly(c, [[-.3, k - .055], [.31, k - .055], [.42, k + .04], [-.42, k + .04]], "#EEB956", "#FFF0AC", .018);
    }
    line(c, 0, .56, 0, .79, "#FFD383", .032);
    const breeze = Math.sin(t * 2.1 + y * .02) * .075;
    for (let k = -4; k <= 4; k += 1) {
      c.beginPath(); c.moveTo(k * .017, .72); c.quadraticCurveTo(k * .026, .98, k * .037 + breeze, 1.16 + (4 - Math.abs(k)) * .015);
      c.strokeStyle = k % 2 ? "#EA563F" : "#FFD28D"; c.lineWidth = .019; c.stroke();
    }
    disc(c, 0, .76, .073, "#F08D4E"); c.restore();
  }

  function pine(c, x, y, size, widthScale, colors, snow = false, seed = 320) {
    c.save(); c.translate(x, y); c.scale(size * widthScale, size);
    const random = rng(seed);
    c.fillStyle = colors[2]; c.fillRect(-2, -83, 4, 83);
    for (let tier = 0; tier < 7; tier += 1) {
      const height = -99 + tier * 11, span = 5.8 + tier * 3.9;
      const points = [[0, height - 15]];
      for (let i = 1; i <= 5; i += 1) points.push([span * i / 5, height - 13 + i * 4.5 + random() * 3]);
      points.push([span * .37, height + 6], [2, height + 12], [-span * .42, height + 6]);
      for (let i = 5; i > 0; i -= 1) points.push([-span * i / 5, height - 14 + i * 4.4 + random() * 3]);
      poly(c, points, tier % 2 ? colors[0] : colors[1]);
      line(c, 0, height - 11, 0, height + 7, colors[2], .6);
      if (snow) {
        poly(c, [[0, height - 14], [span * .8, height + 3], [span * .36, height + 1.2], [1, height + 5], [-span * .33, height + 2], [-span * .88, height + 6]],
          tier % 2 ? colors[3] : colors[4]);
      } else {
        for (let i = 0; i < 4; i += 1) {
          const ox = (random() - .5) * span * 1.35;
          line(c, ox * .58, height - 5, ox, height + 3, colors[2], .38);
        }
      }
    }
    c.restore();
  }

  function firework(c, burst, t) {
    const wait = burst.wait ?? 0;
    const age = mod(t + wait, burst.period || 7);
    const r = burst.radius;
    const rise = burst.rise || 1.22;
    if (age < rise) {
      const p = age / rise;
      const y = burst.y + (burst.launch - burst.y) * (1 - p) ** 1.45;
      for (let i = 5; i >= 1; i -= 1) disc(c, burst.x + Math.sin((t - i * .027) * 19) * i * .37, y + i * (3 + (1 - p) * 4), (6 - i) * .51, burst.trail || "#F4BD7D");
      disc(c, burst.x, y, 2.3, "#FFF0B8");
      return;
    }
    const b = (age - rise) / (burst.life || 2.9);
    if (b >= 1) return;
    const opacity = (1 - b) ** .69;
    const expansion = 1 - (1 - b) ** (burst.type === "willow" ? 1.65 : 2.3);
    const gravity = r * b * b * (burst.type === "willow" ? .71 : .28);
    const shape = burst.type;
    const total = burst.count || 48;
    c.save(); c.globalAlpha *= opacity;
    for (let color = 0; color < burst.colors.length; color += 1) {
      c.beginPath();
      for (let i = color; i < total; i += burst.colors.length) {
        const a = i / total * TAU + (shape === "ring" ? 0 : Math.sin(i * 391.75) * .13);
        const tier = shape === "ring" ? .96 : .24 + mod(i * .618, .76);
        const rr = r * tier;
        const vertical = shape === "ring" ? .57 : 1;
        const x = burst.x + Math.cos(a) * rr * expansion, y = burst.y + Math.sin(a) * rr * expansion * vertical + gravity;
        const trail = (shape === "willow" ? .21 : .12) * (1 - .36 * b);
        c.moveTo(x - Math.cos(a) * rr * trail, y - Math.sin(a) * rr * trail * vertical - gravity * .24);
        c.quadraticCurveTo(x - Math.cos(a) * rr * trail * .35, y - gravity * .2, x, y);
        if (i % 3 === 0 && shape !== "ring") {
          c.moveTo(x + 2.7, y + 1); c.lineTo(x + 2.9, y + 1.9);
        }
      }
      c.strokeStyle = burst.colors[color]; c.lineWidth = 1 + (1 - b) * .65; c.lineCap = "round"; c.stroke();
    }
    if (b < .16) glow(c, burst.x, burst.y, r * .4, "#FFE98DA5");
    c.restore();
  }

  function sleigh(c, x, y, scale, t, colors = ["#92603F", "#F8C879", "#A72848"], trail = true) {
    const [fur, light, runner] = colors;
    c.save(); c.translate(x, y); c.scale(scale, scale); c.rotate(-.065 + Math.sin(t * .65) * .042);
    const opacity = c.globalAlpha;
    if (trail) {
      for (let i = 0; i < 26; i += 1) {
        const age = mod(i / 26 + t * .19, 1);
        c.globalAlpha = opacity * (1 - age) * .9;
        const dx = -105 - age * 149, dy = 4 + Math.sin(i * 7.19 + age * 6) * (5 + age * 23);
        if (i % 5 === 0) star(c, dx, dy, 1.2 + (1 - age) * 2.7, light);
        else disc(c, dx, dy, .45 + (1 - age), light);
      }
      c.globalAlpha = opacity;
    }
    c.beginPath(); c.moveTo(-95, 3); c.bezierCurveTo(-59, 11, 36, 9, 170, -8); c.strokeStyle = light; c.lineWidth = 1.1; c.stroke();
    for (let i = 0; i < 4; i += 1) {
      const px = -15 + i * 58, bounce = Math.sin(t * 8 - i * .79) * 4;
      c.save(); c.translate(px, -5 - i * 4 + bounce);
      const cycle = t * 8 - i * .8;
      for (const pair of [[-12, 1], [10, -1]]) {
        for (let j = 0; j < 2; j += 1) {
          const start = pair[0] + j * 4, bend = Math.sin(cycle + j * 1.65) * (9 + j);
          c.beginPath(); c.moveTo(start, 3); c.quadraticCurveTo(start + pair[1] * 7 + bend, 10, start + bend - pair[1] * 8, 21 + Math.cos(cycle + j) * 4);
          c.strokeStyle = j ? fur : light; c.lineWidth = j ? 2 : 1.25; c.stroke();
        }
      }
      ellipse(c, -1, 0, 16, 7, fur, -.13);
      poly(c, [[6, 1], [11, -14], [19, -19], [23, -14], [15, -3], [11, 5]], fur, light, .55);
      ellipse(c, 22, -16, 7, 3.1, fur, -.22);
      disc(c, 28.7, -16.6, i === 3 ? 2.2 : 1.2, i === 3 ? "#FF7963" : light);
      poly(c, [[15, -14], [7, -20], [12, -21], [17, -18]], fur, light, .45);
      for (const shift of [-2, 3]) {
        const ax = 17 + shift;
        c.beginPath(); c.moveTo(ax, -18); c.quadraticCurveTo(ax - 8, -28, ax - 5, -36);
        c.moveTo(ax - 6, -27); c.lineTo(ax - 13, -29); c.moveTo(ax - 5, -31); c.lineTo(ax + 1, -35);
        c.strokeStyle = light; c.lineWidth = .85; c.stroke();
      }
      line(c, -14, -1, -23, -5, light, 1.5); line(c, 8, -8, 14, 3, light, 1.28);
      c.restore();
    }
    c.beginPath(); c.moveTo(-128, -3); c.quadraticCurveTo(-103, 5, -55, -7); c.lineTo(-61, 1);
    c.bezierCurveTo(-73, 20, -107, 22, -124, 11); c.closePath(); c.fillStyle = runner; c.fill();
    c.strokeStyle = light; c.lineWidth = 1.8; c.stroke();
    c.beginPath(); c.moveTo(-129, 18); c.bezierCurveTo(-115, 26, -80, 25, -58, 15); c.quadraticCurveTo(-42, 7, -51, 4);
    c.stroke(); line(c, -109, 14, -105, 23, light, 1.4); line(c, -78, 13, -74, 21, light, 1.4);
    poly(c, [[-114, 0], [-113, -19], [-90, -15], [-89, 3]], "#A94B55", light, .9);
    poly(c, [[-97, -1], [-98, -26], [-77, -25], [-77, 2]], "#B4774E", light, .9);
    line(c, -89, -26, -88, 4, light, 2);
    ellipse(c, -69, -2, 8, 13, "#B3314E", -.19); disc(c, -67, -17, 5.2, "#FFD0AD");
    poly(c, [[-75, -19], [-68, -32], [-61, -18]], "#BB3352", light, .7); disc(c, -68, -31, 2.7, "#FDF0DE");
    c.restore();
  }

  const art = { TAU, clamp, mod, rng, linear, radial, disc, ellipse, poly, line, glow, star, flower, petal, snowflake, leaf, bird, kite, lantern, pine, firework, sleigh };

  function makeSurface(w, h, dpr, painter) {
    const surface = document.createElement("canvas");
    surface.width = Math.max(1, Math.round(w * dpr));
    surface.height = Math.max(1, Math.round(h * dpr));
    const context = surface.getContext("2d");
    if (context) {
      context.setTransform(surface.width / w, 0, 0, surface.height / h, 0, 0);
      painter(context);
    }
    return surface;
  }

  function currentFactory() {
    const global = { entry: EWB.EntryScenes, ai: EWB.AIScenes, essay: EWB.EssayScenes }[daytime.mode];
    const sceneSet = global?.themes || global;
    const direct = registries.get(daytime.mode)?.[daytime.theme] || sceneSet?.[daytime.theme];
    if (typeof direct === "function") return direct;
    const entry = EWB.EntryScenes?.themes || EWB.EntryScenes;
    return registries.get("entry")?.[daytime.theme] || entry?.[daytime.theme] || null;
  }

  function ensureScene() {
    const factory = currentFactory();
    const key = daytime.mode + ":" + daytime.theme;
    if (key !== sceneKey || factory !== factoryUsed) {
      elapsed = 0;
      lastFrame = 0;
      sceneKey = key;
    } else if (scene && !dirtySize) return;
    factoryUsed = factory;
    dirtySize = false;
    scene = factory ? factory({
      width, height, ratio, theme: daytime.theme, mode: daytime.mode, art,
      random: rng(seedFor(key)), assets: loadedAssets,
      layer: (paint) => makeSurface(width, height, Math.min(ratio, 2), paint),
      sprite: (w, h, paint) => makeSurface(w, h, Math.min(ratio, 2), paint)
    }) : null;
  }

  function resize() {
    if (!ctx) return;
    const bounds = canvas.getBoundingClientRect();
    const w = Math.max(1, bounds.width || window.innerWidth || 1);
    const h = Math.max(1, bounds.height || window.innerHeight || 1);
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    if (width === w && height === h && ratio === dpr && canvas.width === Math.round(w * dpr) && canvas.height === Math.round(h * dpr)) return;
    width = w; height = h; ratio = dpr;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    dirtySize = true;
  }

  function fallback(c) {
    c.fillStyle = linear(c, 0, 0, 0, height, ["#101B2A", "#34475A", "#101B2A"]);
    c.fillRect(0, 0, width, height);
    glow(c, width * .56, height * .41, Math.min(width, height) * .49, "#9DB7C33F");
  }

  function draw() {
    if (!ctx || !daytime.theme) return;
    ensureScene();
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, width, height);
    if (typeof scene === "function") scene(ctx, elapsed);
    else if (scene?.paint) scene.paint(ctx, elapsed);
    else fallback(ctx);
  }

  function tick(now) {
    frameId = 0;
    if (document.hidden || !daytime.motion || !ctx) { lastFrame = 0; return; }
    if (ratio !== Math.max(1, window.devicePixelRatio || 1)) resize();
    if (lastFrame) elapsed += Math.min(.07, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    draw();
    frameId = window.requestAnimationFrame(tick);
  }

  function stop() {
    if (frameId) window.cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrame = 0;
  }

  function redraw() {
    if (!initialized || !ctx) return;
    resize();
    draw();
    if (daytime.motion && !document.hidden && !frameId) frameId = window.requestAnimationFrame(tick);
    if (!daytime.motion || document.hidden) stop();
  }

  function syncControls() {
    if (select) select.value = daytime.selection;
    buttons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.themeId === daytime.selection));
      if (daytime.selection === "auto" && button.dataset.themeId === daytime.theme) button.title = "当前日历主题";
      else button.removeAttribute("title");
    });
    for (const id of ["entry-motion", "workbench-motion"]) {
      document.getElementById(id)?.setAttribute("aria-pressed", String(daytime.motion));
    }
  }

  function applyState(detail) {
    daytime.mode = detail.mode === "workbench" ? (detail.track === "essay" ? "essay" : "ai") : (["entry", "ai", "essay"].includes(detail.mode) ? detail.mode : daytime.mode);
    if (detail.theme === "auto" || themes.includes(detail.theme)) daytime.selection = detail.theme;
    if (typeof detail.motion === "boolean") daytime.motion = detail.motion;
    if (typeof detail.scenery === "boolean") daytime.scenery = detail.scenery;
    updateClock();
    syncControls();
    redraw();
  }

  function setTheme(selection = "auto") {
    if (selection !== "auto" && !themes.includes(selection)) return false;
    if (select && EWB.App) {
      select.value = selection;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      applyState({ theme: selection });
    }
    return true;
  }

  function toggleMotion(force = !daytime.motion) {
    const next = Boolean(force);
    if (next !== daytime.motion) {
      const control = document.getElementById(daytime.mode === "entry" ? "entry-motion" : "workbench-motion");
      if (control && EWB.App) control.click();
      else applyState({ motion: next });
    }
    return daytime.motion;
  }

  function register(mode, entries) {
    if (!["entry", "ai", "essay"].includes(mode) || !entries || typeof entries !== "object") return false;
    registries.set(mode, { ...registries.get(mode), ...entries });
    if (currentFactory() !== factoryUsed) redraw();
    return true;
  }

  function assetPath(name) {
    if (typeof name !== "string") return "";
    const parts = name.replace(/^assets\//, "").split("/");
    if (parts.some((part) => !part || part === "." || part === ".." || /[:\\?#\u0000-\u001f]/.test(part))) return "";
    if (!/\.(?:png|webp|jpe?g|avif|gif)$/i.test(parts.at(-1))) return "";
    return "assets/" + parts.map(encodeURIComponent).join("/");
  }

  function detectAssets(entries = {}) {
    const pairs = Array.isArray(entries) ? entries.map((path) => [path, path]) : Object.entries(entries);
    return Promise.all(pairs.map(([key, path]) => {
      const url = assetPath(path);
      if (!url) return Promise.resolve([key, false]);
      if (assets.get(key) === url && loadedAssets[key]) return Promise.resolve([key, true]);
      assets.set(key, url);
      return new Promise((resolve) => {
        const image = new Image();
        image.onload = () => {
          if (assets.get(key) === url) {
            loadedAssets[key] = image;
            // 刷新缓存图层，让扩展渲染器取得刚加载的图片。
            dirtySize = true;
            redraw();
          }
          resolve([key, true]);
        };
        image.onerror = () => {
          if (assets.get(key) === url) { delete loadedAssets[key]; dirtySize = true; redraw(); }
          resolve([key, false]);
        };
        image.src = url;
      });
    })).then(Object.fromEntries);
  }

  function loadAssetDirectory(files) {
    return Promise.all(Array.from(files || [], (file) => {
      const path = file.webkitRelativePath || file.name;
      const key = path.split("/").slice(path.includes("/") ? 1 : 0).join("/");
      if (!assetPath(key) || !/^image\//.test(file.type)) return Promise.resolve([key, false]);
      return new Promise((resolve) => {
        const url = URL.createObjectURL(file);
        assets.set(key, url);
        const image = new Image();
        const finish = (ok) => {
          URL.revokeObjectURL(url);
          if (assets.get(key) === url) {
            if (ok) loadedAssets[key] = image;
            else delete loadedAssets[key];
            dirtySize = true;
            redraw();
          }
          resolve([key, ok]);
        };
        image.onload = () => finish(true);
        image.onerror = () => finish(false);
        image.src = url;
      });
    })).then(Object.fromEntries);
  }

  function configure(config = {}) {
    Object.entries(config.renderers || {}).forEach(([mode, scenes]) => register(mode, scenes));
    return config.assets ? detectAssets(config.assets) : Promise.resolve({});
  }

  function prepareControls() {
    select = document.getElementById("entry-theme");
    if (select) {
      select.replaceChildren(...["auto", ...themes].map((id) => {
        const option = document.createElement("option");
        option.value = id;
        option.textContent = id === "auto" ? "随日历" : names[id][0];
        return option;
      }));
      select.value = "auto";
      select.addEventListener("change", () => { if (!EWB.App) applyState({ theme: select.value }); });
    }
    const switcher = document.getElementById("workbench-themes");
    if (!switcher) return;
    buttons = Array.from(switcher.querySelectorAll("[data-theme-id]"));
    buttons.forEach((button, index) => {
      const theme = themes[index];
      if (!theme) return;
      button.dataset.themeId = theme;
      button.textContent = names[theme][0];
    });
    const auto = document.createElement("button");
    auto.type = "button"; auto.className = "theme-option"; auto.dataset.themeId = "auto"; auto.textContent = "随日历";
    switcher.prepend(auto);
    buttons.unshift(auto);
    buttons.forEach((button) => button.addEventListener("click", () => {
      if (!EWB.App) applyState({ theme: button.dataset.themeId });
    }));
  }

  function init() {
    if (initialized) return;
    canvas = document.getElementById("bg-canvas");
    if (!canvas) return;
    initialized = true;
    ctx = canvas.getContext("2d", { alpha: false });
    clock = document.getElementById("entry-clock");
    dateOutput = document.getElementById("entry-date");
    if (dateOutput) {
      greeting = document.createElement("span");
      greeting.id = "entry-greeting";
      greeting.style.cssText = "flex-basis:100%;font-size:.8125rem;line-height:1.25;";
      dateOutput.after(greeting);
    }
    prepareControls();
    updateClock();
    clockTimer = window.setInterval(() => updateClock(), 1000);
    // 已交付的工作台脚本也会写旧版时钟，观察文本并在绘制前同步回秒级格式。
    if (clock && dateOutput && window.MutationObserver) {
      const observer = new MutationObserver(() => {
        if (!/^\d{2}:\d{2}:\d{2}$/.test(clock.textContent) || !dateOutput.textContent.includes("年")) updateClock();
      });
      const options = { subtree: true, childList: true, characterData: true };
      observer.observe(clock, options); observer.observe(dateOutput, options);
    }
    window.addEventListener("ewb:scene-change", (event) => applyState(event.detail || {}));
    window.addEventListener("resize", redraw, { passive: true });
    window.visualViewport?.addEventListener("resize", redraw, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(redraw).observe(canvas);
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else { updateClock(); redraw(); } });
    window.addEventListener("pagehide", () => { stop(); window.clearInterval(clockTimer); });
    window.addEventListener("pageshow", () => {
      window.clearInterval(clockTimer);
      updateClock(); redraw();
      clockTimer = window.setInterval(() => updateClock(), 1000);
    });
    redraw();
  }

  EWB.SceneEngine = { init, applyState, themeFor, updateClock, setTheme, toggleMotion, register, configure, detectAssets, loadAssetDirectory, art };
  init();
  if (!initialized) document.addEventListener("DOMContentLoaded", init, { once: true });
  if (EWB.SceneConfig) configure(EWB.SceneConfig);
}());
