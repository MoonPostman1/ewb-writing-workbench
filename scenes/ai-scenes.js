(function () {
  "use strict";

  const EWB = window.EWB = window.EWB || {};
  const Engine = EWB.SceneEngine;
  const A = Engine.art;
  const { TAU, mod, linear, disc, ellipse, poly, line, glow, star, flower, petal, snowflake, leaf, bird, kite, lantern, pine, firework, sleigh } = A;

  const colorways = {
    spring: ["#080F21", "#13283C", "#9ABBD1", "#FC8EBB", "#9EE9DA", "#B04A8180"],
    summer: ["#060F1D", "#0B3140", "#7CA9B8", "#73DCCD", "#FFD96D", "#1B998678"],
    autumn: ["#140B20", "#271E30", "#C4AAA8", "#FFA46E", "#FFCE7C", "#F1844766"],
    winter: ["#070F20", "#162D46", "#8FB5DB", "#93D9FE", "#F48A9D", "#3975C587"],
    christmas: ["#0A1022", "#103039", "#8EBAB4", "#67DDB6", "#FFBE77", "#227B777B"],
    spring_festival: ["#120A1B", "#361B2F", "#D69992", "#FF7A72", "#FFD370", "#C7384E83"]
  };

  function bracket(c, x, y, size, dirX, dirY, color) {
    c.save(); c.translate(x, y); c.scale(dirX, dirY);
    c.beginPath(); c.moveTo(0, size); c.lineTo(0, 5); c.lineTo(5, 0); c.lineTo(size, 0);
    c.lineWidth = 1; c.strokeStyle = color; c.stroke();
    line(c, 8, 5, size + 6, 5, color, .45);
    disc(c, size + 5, 0, 1.4, color);
    c.restore();
  }

  function controlSurface(env, id, render) {
    const { width: w, height: h, layer, sprite, random } = env;
    const [dark, middle, grid, accent, signal, halo] = colorways[id];
    const u = Math.max(.43, Math.min(w / 1250, h / 820));
    const sideL = .127 * w, sideR = .873 * w;
    const plate = layer((c) => {
      c.fillStyle = linear(c, 0, h, w, 0, [dark, middle, dark]); c.fillRect(0, 0, w, h);
      for (const [x, y, spread] of [[0, h * .29, h * .51], [w, h * .75, h * .64], [w * .49, h, h * .7]]) {
        glow(c, x, y, spread, halo);
      }
      const spacing = Math.max(20, Math.round(31 * u));
      let pass = 0;
      for (const major of [false, true]) {
        c.beginPath();
        for (let x = .5; x < w; x += spacing) {
          if ((pass++ % 5 === 0) !== major) continue;
          c.moveTo(x, 0); c.lineTo(x, h);
        }
        pass = 0;
        for (let y = .5; y < h; y += spacing) {
          if ((pass++ % 5 === 0) !== major) continue;
          c.moveTo(0, y); c.lineTo(w, y);
        }
        pass = 0;
        c.strokeStyle = grid + (major ? "35" : "19"); c.lineWidth = major ? .78 : .54; c.stroke();
      }
      for (let i = 0; i < 19; i += 1) {
        const side = i % 2 ? 1 : -1;
        const x = side === -1 ? w * .036 : w * .964;
        const y = h * (.107 + i / 22 * .825), span = u * (9 + random() * 26);
        line(c, x, y, x + span * -side, y, grid + "45", .65);
        if (i % 4 === 1) disc(c, x - side * (span + 4), y, 1.15, accent + "82");
      }
      for (const [x, y, sx, sy] of [[.025, .04, 1, 1], [.975, .04, -1, 1], [.025, .956, 1, -1], [.975, .956, -1, -1]]) {
        bracket(c, x * w, y * h, 27 * u, sx, sy, grid + "A0");
      }
      c.setLineDash([3 * u, 7 * u]);
      c.beginPath();
      c.ellipse(w * .5, h * .48, w * .383, h * .346, 0, 0, TAU);
      c.ellipse(w * .5, h * .48, w * .416, h * .398, 0, 0, TAU);
      c.strokeStyle = grid + "24"; c.lineWidth = .72; c.stroke(); c.setLineDash([]);
      for (let i = 0; i < 400; i += 1) {
        c.globalAlpha = .08 + .18 * random();
        disc(c, w * random(), h * random(), .2 + random() * .61, i % 5 ? signal : grid);
      }
      c.globalAlpha = 1;
    });
    const breathing = sprite(170, 170, (c) => glow(c, 85, 85, 83, halo));
    const dust = Array.from({ length: 25 }, (_, i) => ({
      x: w * (i % 2 ? .79 + random() * .19 : .02 + random() * .18), y: random() * h,
      p: random() * TAU, r: .65 + random() ** 1.7 * 2.35
    }));
    const paint = render({ ...env, w, h, u, sideL, sideR, accent, signal });
    return (c, t) => {
      c.drawImage(plate, 0, 0, w, h);
      for (const [x, y, r, phase] of [[.14, .32, .75, 0], [.87, .69, .88, 2.1], [.55, .02, .72, 3.8]]) {
        const size = h * r * (.95 + .052 * Math.sin(t * .72 + phase));
        c.globalAlpha = .46 + .26 * (.5 + .5 * Math.sin(t * .82 + phase));
        c.drawImage(breathing, x * w - size / 2, y * h - size / 2, size, size);
      }
      c.globalAlpha = 1;
      paint(c, t);
      for (const p of dust) {
        c.globalAlpha = .65 + .2 * Math.sin(t + p.p) ** 2;
        disc(c, p.x + Math.cos(t * .41 + p.p) * 10 * u, mod(p.y + Math.sin(p.p) * 9 * t, h), p.r * u, signal);
      }
      c.globalAlpha = 1;
    };
  }

  function ornament(c, x, y, u, rotation, alpha, paint) {
    c.save(); c.translate(x, y); c.rotate(rotation); c.scale(u, u); c.globalAlpha *= alpha;
    paint(c);
    c.restore();
  }

  function makeSprite(env, size, paint) {
    return env.sprite(size, size, (c) => {
      c.translate(size / 2, size / 2);
      paint(c);
    });
  }

  function placeSprite(c, sprite, x, y, size, rotate, alpha, widthScale = 1) {
    c.save(); c.translate(x, y); c.rotate(rotate); c.globalAlpha *= alpha;
    c.drawImage(sprite, -size * widthScale / 2, -size / 2, size * widthScale, size);
    c.restore();
  }

  function drift(env, sprites, n, { rate = 25, edge = .31, min = 11, max = 38, wobble = 20, alpha = .72, rising = false, rotate = .6 } = {}) {
    const { w, h, u, random } = env;
    const items = Array.from({ length: n }, (_, i) => ({
      x: (i % 2 ? 1 - edge * random() : edge * random()) * w,
      y: random() * (h + max), phase: random() * TAU,
      size: u * (min + random() ** 1.5 * (max - min)), speed: (.56 + random() * 1.07) * rate, i
    }));
    return (c, time) => items.forEach((p) => {
      const x = p.x + Math.sin(time * .72 + p.phase) * u * wobble;
      const y = mod(p.y + time * p.speed * (rising ? -1 : 1), h + max) - max * .5;
      placeSprite(c, sprites[p.i % sprites.length], x, y, p.size, p.phase + time * rotate * (p.i % 2 ? 1 : -1),
        Math.min(.92, alpha + .15 * Math.sin(time * .83 + p.phase) ** 2), .6 + .4 * Math.abs(Math.cos(p.phase + time * .64)));
    });
  }

  function willow(c, bend) {
    c.save(); c.rotate(bend);
    const stem = "#A7E5C2", edge = "#BDF7D0";
    c.lineCap = "round";
    for (let k = 0; k < 7; k += 1) {
      const reach = 55 + k * 9, drop = 72 + 10 * Math.sin(k * 1.4);
      c.strokeStyle = stem; c.lineWidth = 2.5 - k * .16; c.beginPath(); c.moveTo(-68, -56);
      c.bezierCurveTo(-45, -51, 13 + k * 9, -63 + k * 5, -68 + reach, -56 + drop); c.stroke();
      for (let i = 1; i < 9; i += 1) {
        const v = i / 9, x = -68 + reach * (1 - (1 - v) ** 1.5), y = -56 + drop * v ** 2.27 - Math.sin(v * Math.PI) * (5 - k) * 3.5;
        leaf(c, x, y, 9 - v * 2.4, (i % 2 ? 1 : -1) * (.67 + v * .57) + Math.PI, "bamboo", [edge, k % 2 ? "#3F9682" : "#578E65", "#C9F6D0"]);
      }
    }
    c.restore();
  }

  function dandelion(c) {
    c.translate(-4, -22);
    line(c, 0, 8, 11, 70, "#DCE8AC", 2);
    disc(c, 0, 0, 3, "#FFEDC6");
    for (let i = 0; i < 24; i += 1) {
      const a = i * TAU / 24;
      const length = 17 + i % 4 * 4.2;
      const x2 = Math.cos(a) * length, y2 = Math.sin(a) * length;
      line(c, 0, 0, x2, y2, "#F1FEE8", .68);
      for (const da of [-.38, -.13, .14, .35]) {
        const z = a + da;
        line(c, x2, y2, x2 + Math.cos(z) * 7, y2 + Math.sin(z) * 7, "#CEF4E0", .62);
      }
    }
  }

  function seedTuft(c, x, y, size, turn) {
    ornament(c, x, y, size, turn, .83, (g) => {
      line(g, 0, -6, 0, 14, "#E9D1A1", .8);
      ellipse(g, 0, 14, 1.9, 3.1, "#F5D6AA");
      for (const a of [-1.3, -1.03, -.72, -.39, 0, .39, .72, 1.03, 1.3]) {
        const dx = Math.sin(a) * 10, dy = -Math.cos(a) * 8;
        line(g, 0, -5, dx, -5 + dy, "#E9FEEC", .54);
      }
      g.beginPath(); g.ellipse(0, -6, 10, 4.1, 0, Math.PI, TAU); g.strokeStyle = "#F8FFF7"; g.lineWidth = .55; g.stroke();
    });
  }

  function spring(env) {
    return controlSurface(env, "spring", (e) => {
      const { w, h, u, sideL, sideR } = e;
      const blossoms = [
        makeSprite(e, 64, (c) => flower(c, 0, 0, 27, .22, "#FFE2E9", "#ED78AB", "#9D3E73")),
        makeSprite(e, 64, (c) => flower(c, 0, 0, 25, .42, "#FFD8E1", "#E85890", "#FFE4A3")),
        makeSprite(e, 64, (c) => flower(c, 0, 0, 24, .69, "#FFB8D6", "#CC5292", "#FFF0AF"))
      ];
      const falling = drift(e, [
        makeSprite(e, 48, (c) => petal(c, 0, 0, 18, .47, "#FFD4DF", "#E7629B")),
        makeSprite(e, 48, (c) => petal(c, 0, 0, 17, -.43, "#FFABCF", "#B74683"))
      ], 26, { rate: 25, min: 9, max: 35, alpha: .68 });
      const branch = makeSprite(e, 225, (c) => willow(c, 0));
      const puff = makeSprite(e, 114, dandelion);
      const tuft = makeSprite(e, 42, (c) => seedTuft(c, 0, 0, 1, 0));
      return (c, t) => {
        placeSprite(c, branch, sideL * .61, h * .181, u * 247, Math.sin(t * .78) * .105, .83);
        ornament(c, sideR, h * .247 + Math.sin(t * .64) * 13 * u, u, 0, .88,
          (g) => kite(g, 0, 0, 37, t, "swallow", ["#F4CE77", "#FF7CAB", "#C8BAF2"]));
        for (let i = 0; i < 5; i += 1) {
          const p = mod(t * .031 + .19 + i * .055, 1);
          const x = w * (.052 + p * .88), y = h * (.382 + i * .019) + Math.sin(t * .76 + i) * u * 14;
          ornament(c, x, y, u, 0, .89, (g) => bird(g, 0, 0, 8 + i * 1.25, t * 8 + i, "#98E2DD", true));
        }
        for (let i = 0; i < 7; i += 1) {
          const x = w * (i < 4 ? .046 + i * .044 : .815 + (i - 4) * .057), y = h * (i < 4 ? .695 + Math.sin(i * 1.6) * .093 : .78 - (i - 4) * .036);
          placeSprite(c, blossoms[i % 3], x, y, u * (30 + i % 3 * 13), i * 1.16 + t * .19, .78 + (i % 3) * .06);
        }
        placeSprite(c, puff, w * .914, h * .651, u * 107, Math.sin(t * .61) * .26, .79);
        for (let i = 0; i < 6; i += 1) {
          const z = mod(i * .173 + t * .12, 1);
          placeSprite(c, tuft, w * (.93 - .212 * z), h * (.604 - .15 * z) + Math.sin(z * 9 + i) * 11 * u, u * (30 + z * 6), z * 2 + t * .14, .92);
        }
        falling(c, t);
      };
    });
  }

  function lotus(c, open) {
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      for (let i = 0; i < 5; i += 1) {
        const x = (8 + i * 6.5) * open, y = -20 + i * 4.45;
        c.beginPath(); c.moveTo(0, 24);
        c.bezierCurveTo(x + 9, 25, x + 20, y - 8, x + 3, y - 18);
        c.bezierCurveTo(x - 11, y - 4, x - 16, y + 3, 0, 24);
        c.fillStyle = linear(c, x + 1, y - 18, 0, 24, i % 2 ? ["#FFC9DE", "#F17FB0", "#AD478F"] : ["#FFE0E4", "#F295B9", "#9B4586"]);
        c.fill(); c.strokeStyle = "#FFC9E1"; c.lineWidth = .66; c.stroke();
        line(c, x + 2, y - 10, x * .43, 16, "#FFD6D9B0", .61);
      }
      c.restore();
    }
    ellipse(c, 0, -14, 14, 7, "#EAB555");
    for (let i = 0; i < 10; i += 1) {
      const x = Math.cos(i * 2.4) * (3 + i % 4 * 3), y = -14 + Math.sin(i * 2.4) * 4.2;
      disc(c, x, y, 1.3, "#FFF1A2");
    }
    c.beginPath(); c.moveTo(-17, 19); c.bezierCurveTo(-10, 29, 10, 27, 17, 18);
    c.strokeStyle = "#DC686F"; c.lineWidth = 3; c.stroke();
  }

  function lilyPad(c, turn) {
    c.save(); c.rotate(turn);
    c.beginPath(); c.moveTo(0, 0); c.ellipse(0, 0, 46, 27, 0, .29, TAU - .34); c.closePath();
    c.fillStyle = linear(c, -38, -26, 45, 29, ["#A5F1AC", "#5ABD8E", "#227F72"]); c.fill();
    c.strokeStyle = "#B0EB9D"; c.lineWidth = 1.2; c.stroke();
    for (let i = 0; i < 12; i += 1) {
      const a = .36 + i * (TAU - .78) / 12;
      const x = Math.cos(a) * 42, y = Math.sin(a) * 24;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(x * .43 - 5, y * .53, x, y);
      c.strokeStyle = "#C5EB9C99"; c.lineWidth = .69; c.stroke();
    }
    for (const [x, y, r] of [[19, -8, 4], [-17, 4, 5], [-6, -12, 3]]) {
      disc(c, x, y, r, "#D3FFEF8B"); disc(c, x - 1, y - 1.4, r * .28, "#F1FFF1");
    }
    c.restore();
  }

  function dragonfly(c, t) {
    const a = .16 + Math.abs(Math.sin(t * 26)) * .79;
    for (const side of [-1, 1]) {
      for (const offset of [-1, 1]) {
        c.save(); c.scale(side, 1); c.rotate(offset * (.24 + a * .28));
        ellipse(c, 18, offset * 4, 22, 4.2 + a * 1.8, offset > 0 ? "#A3EBDFB9" : "#F0FFCDDB", -.1);
        line(c, 3, 1, 33, offset * 2, "#F3FFDE", .67);
        for (let j = 0; j < 4; j += 1) line(c, 9 + j * 5, 1, 15 + j * 5, -3, "#BFF1E180", .55);
        c.restore();
      }
    }
    line(c, 0, -8, 0, 24, "#55C7AC", 3.5);
    for (let i = 0; i < 7; i += 1) line(c, -1.5, i * 2.8 + 4, 1.5, i * 2.8 + 4, "#E7E797", .65);
    disc(c, -1.65, -7, 2.2, "#E7F1B8"); disc(c, 1.65, -7, 2.2, "#E7F1B8");
  }

  function foldingFan(c, t) {
    const width = 1.15 + Math.sin(t * 1.1) * .15, R = 57;
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, -Math.PI / 2 - width, -Math.PI / 2 + width); c.closePath();
    c.fillStyle = linear(c, -R, -R, R, 0, ["#6EBDC4", "#D1EDC1", "#E8D7A3", "#83CCC4"]); c.fill();
    c.strokeStyle = "#E5E7A7"; c.lineWidth = 1.3; c.stroke();
    for (let i = 0; i <= 14; i += 1) {
      const angle = -Math.PI / 2 - width + i * width * 2 / 14;
      line(c, 0, 0, Math.cos(angle) * (R + .4), Math.sin(angle) * (R + .4), i % 2 ? "#9A9471" : "#B9AA81", i % 2 ? .73 : .53);
    }
    c.strokeStyle = "#50807B"; c.lineWidth = 1.12;
    c.beginPath(); c.moveTo(-26, -17); c.quadraticCurveTo(0, -35, 23, -44); c.stroke();
    for (let i = 0; i < 6; i += 1) {
      leaf(c, -17 + i * 7, -23 - i * 3.5, 9 + i % 3 * 2, i % 2 ? .42 : -1.32, "bamboo", ["#357973", "#20545A", "#75A995"]);
    }
    disc(c, 0, 0, 4, "#C49265"); disc(c, 0, 0, 1.5, "#FCF0B4");
  }

  function summer(env) {
    return controlSurface(env, "summer", (e) => {
      const { w, h, u, sideL, sideR, random } = e;
      const lamp = makeSprite(e, 50, (c) => { glow(c, 0, 0, 24, "#FFE28F9C"); disc(c, 0, 0, 3.1, "#FFF5BA"); });
      const bubble = makeSprite(e, 56, (c) => {
        glow(c, 0, 0, 26, "#63D7F06D");
        c.beginPath(); c.arc(0, 0, 19, 0, TAU); c.strokeStyle = "#A7ECE8"; c.lineWidth = 1.9; c.stroke();
        ellipse(c, -6, -9, 5, 2.5, "#ECFFF2", -.41); ellipse(c, 8, 10, 2.5, 1.3, "#92E6F0", -.4);
      });
      const bubbles = drift(e, [bubble], 20, { edge: .23, rate: 22, min: 12, max: 55, rising: true, alpha: .67, rotate: .07 });
      const flies = Array.from({ length: 21 }, (_, i) => [w * (i % 2 ? .76 + random() * .217 : .013 + random() * .238), h * (.24 + random() * .59), random() * TAU, u * (10 + random() * 25)]);
      return (c, t) => {
        ornament(c, sideL, h * .551, u, -.14, .86, (g) => {
          for (let i = 0; i < 3; i += 1) {
            const p = mod(t * .57 + i * .333, 1);
            g.beginPath(); g.ellipse(4, 35, 46 + p * 26, 10 + p * 14, 0, 0, TAU);
            g.lineWidth = 1.2; g.strokeStyle = p < .5 ? "#B0F9DF" : "#68C8CA"; g.stroke();
          }
          lilyPad(g, -.24 + Math.sin(t * .57) * .11);
        });
        ornament(c, sideL - .018 * w, h * .514 + 8 * Math.sin(t * .74) * u, u * .92, .06, .9, (g) => lotus(g, .93 + Math.sin(t) * .075));
        ornament(c, sideR, h * .748, u * .8, Math.sin(t * .83) * .32, .89, (g) => foldingFan(g, t));
        ornament(c, w * .81 + 33 * Math.sin(t * 1.24) * u, h * .329 + 29 * Math.cos(t * .93) * u, u * .77, t * .23 + .5, .91, (g) => dragonfly(g, t));
        for (const [x, y, phase, size] of flies) {
          placeSprite(c, lamp, x + Math.sin(t * .73 + phase) * 21 * u, y + Math.cos(t * .56 + phase) * 16 * u, size * (1 + .21 * Math.sin(t * 1.8 + phase)), 0,
            .65 + .26 * Math.sin(t * 1.65 + phase) ** 2);
        }
        bubbles(c, t);
      };
    });
  }

  function grainStalk(c, wind, version) {
    for (let i = 0; i < 6; i += 1) {
      const x = i * 9.2 - 27.6, dx = 14 + Math.sin(wind + i * .78) * 15;
      const height = 59 + i % 3 * 12;
      c.beginPath(); c.moveTo(x * .41, 48); c.quadraticCurveTo(x - 6, 0, x + dx, -height);
      c.strokeStyle = version ? "#FBDE93" : "#D6B083"; c.lineWidth = 1.7; c.stroke();
      for (let j = 0; j < 8; j += 1) {
        const n = .64 + j * .052, bx = x + dx * n * n, by = -height + (1 - n) * height * 1.17;
        if (version) {
          for (const side of [-1, 1]) {
            ellipse(c, bx + side * 4.5, by, 2.5, 5.7, j % 2 ? "#FFD883" : "#C7914D", side * -.64);
            line(c, bx + side * 5.5, by - 2, bx + side * 7, by - 8, "#FFE9AA", .55);
          }
        } else {
          for (let k = 0; k < 3; k += 1) disc(c, bx + Math.cos(k * TAU / 3) * 4, by + Math.sin(k * TAU / 3) * 3.8, 1.9, "#F9C66A");
        }
      }
    }
  }

  function moonSlice(c) {
    glow(c, 0, 0, 64, "#FFD68C63");
    c.beginPath(); c.arc(0, 0, 34, .18 * Math.PI, 1.42 * Math.PI);
    c.bezierCurveTo(-16, -20, -15, 11, 7, 25); c.quadraticCurveTo(17, 30, 29, 18);
    c.closePath();
    c.fillStyle = linear(c, -28, -31, 30, 29, ["#FFE8B9", "#E5A568", "#B37870"]); c.fill();
    for (const [x, y, s] of [[-22, -10, 4.9], [-19, 5, 3], [-12, 17, 3], [-24, 13, 2.1], [-16, -17, 2.4]]) {
      ellipse(c, x, y, s, s * .67, "#D9956865", .35);
    }
    star(c, 34, -23, 8, "#F6CE83"); star(c, 47, -4, 4, "#F5E1B1");
  }

  function autumn(env) {
    return controlSurface(env, "autumn", (e) => {
      const { w, h, u, sideL, sideR, random } = e;
      const ginkgo = makeSprite(e, 77, (c) => leaf(c, 0, 14, 27, -.07, "ginkgo", ["#FFE499", "#E89439", "#FFF4B2"]));
      const maple = makeSprite(e, 77, (c) => leaf(c, 0, 13, 26, .17, "maple", ["#FF8A73", "#BB3557", "#FFD197"]));
      const leafFall = drift(e, [ginkgo, maple], 32, { edge: .31, rate: 28, min: 12, max: 44, alpha: .72, wobble: 34 });
      const moon = makeSprite(e, 132, moonSlice);
      const wheat = makeSprite(e, 156, (c) => { c.translate(0, 21); grainStalk(c, .85, true); });
      const osmanthus = makeSprite(e, 156, (c) => { c.translate(0, 21); grainStalk(c, 2.4, false); });
      const gold = makeSprite(e, 36, (c) => {
        glow(c, 0, 0, 17, "#FFD17C75"); star(c, 0, 0, 6.5, "#FFE1A0"); disc(c, 0, 0, 1.3, "#FFF2CB");
      });
      const flecks = Array.from({ length: 16 }, (_, i) => [w * (i % 2 ? .72 + random() * .24 : .04 + random() * .23), h * random(), u * (7 + random() * 22), random() * TAU]);
      return (c, t) => {
        placeSprite(c, moon, sideR, h * .22, u * (147 + 4 * Math.sin(t * .55)), -.032, .88);
        placeSprite(c, wheat, sideL * .98, h * .69, u * 156, Math.sin(t * .83) * .13, .91);
        placeSprite(c, osmanthus, sideR * .99, h * .692, u * 136, .37 + Math.sin(t * .73) * .14, .88);
        for (let i = 0; i < 11; i += 1) {
          const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
          const x = w * (.594 + .112 * Math.sin(t * .31)) - rank * u * 18;
          const y = h * .34 + side * rank * u * 8.7 + Math.sin(t + i * .29) * 4 * u;
          ornament(c, x, y, u, 0, .89, (g) => bird(g, 0, 0, 11 - rank * .56, t * 7.3 + i * .34, i % 3 ? "#F4A27D" : "#FBE6B0"));
        }
        placeSprite(c, ginkgo, w * .11, h * .324 + 14 * u * Math.sin(t * .76), u * 92, t * .41, .9);
        placeSprite(c, maple, w * .91, h * .471 + 17 * u * Math.sin(t * .68), u * 84, t * -.49 + .7, .91);
        for (const [x, y, size, phase] of flecks) placeSprite(c, gold, x + Math.sin(t * .65 + phase) * u * 14, mod(y - t * u * (8 + phase), h), size, t * .19 + phase, .67 + Math.sin(t + phase) ** 2 * .22);
        leafFall(c, t);
      };
    });
  }

  function plumTwig(c) {
    c.lineCap = "round";
    function stem(x, y, x1, y1, x2, y2, x3, y3, r) {
      for (const [stroke, dy, weight] of [["#996078", 0, r], ["#D9DFF0", -r * .33, r * .32]]) {
        c.beginPath(); c.moveTo(x, y + dy); c.bezierCurveTo(x1, y1 + dy, x2, y2 + dy, x3, y3 + dy);
        c.strokeStyle = stroke; c.lineWidth = weight; c.stroke();
      }
    }
    stem(-89, 67, -38, 40, -42, 12, 27, -40, 10);
    stem(-44, 35, -3, 28, 39, 12, 77, -23, 5.4);
    stem(-12, 0, -10, -18, -8, -48, 10, -62, 4.9);
    stem(14, 21, 44, 27, 63, 18, 78, 5, 3.5);
    for (const [x, y, r] of [[-39, 22, 9], [-29, 12, 7], [-17, -12, 11], [1, -26, 8], [9, -49, 11], [24, -38, 11], [42, -11, 9], [61, -13, 12], [70, 10, 8], [31, 23, 7], [77, -23, 5], [-10, 23, 7]]) {
      flower(c, x, y, r, x * .19, "#FFC3D2", "#DF597A", "#FFD275");
    }
    for (const [x, y] of [[-17, -21], [2, -58], [67, -20], [77, 0], [83, 4], [24, -45]]) {
      ellipse(c, x, y, 3.7, 2.5, "#F0799D", -.58);
    }
  }

  function stoveAndSteam(c, t) {
    glow(c, 0, 22, 50, "#FFAB655C");
    c.fillStyle = linear(c, -23, 5, 22, 43, ["#C8625B", "#773F5C", "#432D4F"]);
    c.beginPath(); c.moveTo(-24, 14); c.quadraticCurveTo(-22, 39, -14, 44); c.lineTo(14, 44);
    c.quadraticCurveTo(24, 39, 24, 14); c.closePath(); c.fill();
    ellipse(c, 0, 12, 24, 8, "#BF6E69"); ellipse(c, 0, 11, 18, 4.8, "#FFD389");
    ellipse(c, 0, -5, 16, 12, "#C59270");
    c.beginPath(); c.moveTo(11, -9); c.bezierCurveTo(29, -20, 34, -4, 16, 3); c.strokeStyle = "#E8B08B"; c.lineWidth = 2.4; c.stroke();
    poly(c, [[-13, -8], [-25, -18], [-24, -8], [-12, -3]], "#D1A580");
    ellipse(c, 0, -15, 12, 3.8, "#E6B892"); disc(c, 0, -19, 3, "#FCE3A1");
    for (let i = 0; i < 4; i += 1) {
      const shift = i * 5.8 - 8, p = mod(t * .29 + i * .24, 1), d = 53 * p;
      c.beginPath(); c.moveTo(shift * .52, -20 - d * .35);
      c.bezierCurveTo(shift - 15 + Math.sin(t * .66 + i) * 7, -33 - d * .55,
        shift + 19 * Math.cos(p * 4.7), -53 - d * .65, shift + 18 * Math.sin(t * .7 + i), -58 - d * .68);
      c.strokeStyle = linear(c, 0, -72 - d * .6, 0, -19, ["#CEEFFF00", "#D8F2F984", "#FFF0D648"]);
      c.lineCap = "round"; c.lineWidth = 5.2 - i * .79; c.stroke();
    }
  }

  function winter(env) {
    return controlSurface(env, "winter", (e) => {
      const { w, h, u, sideL, sideR, random } = e;
      const crystals = Array.from({ length: 4 }, (_, i) => makeSprite(e, 72, (c) => snowflake(c, 0, 0, 28, i * .21, i % 2 ? "#E3F9FF" : "#A4DDF9", i !== 2)));
      const flakes = drift(e, crystals, 31, { edge: .41, rate: 18, min: 7, max: 39, alpha: .68, rotate: .25 });
      const powder = drift(e, [makeSprite(e, 30, (c) => { glow(c, 0, 0, 12, "#9DCAFF85"); disc(c, 0, 0, 3.6, "#EEF5FF"); })],
        22, { edge: .4, rate: 27, min: 7, max: 23, alpha: .65, rotate: 0 });
      const plum = makeSprite(e, 199, plumTwig);
      const pineTree = makeSprite(e, 173, (c) => pine(c, 0, 58, 1.14, 1.04, ["#4F938E", "#286573", "#85B0B6", "#E0F8F9", "#ADD6E6"], true, 271));
      const lampGlow = makeSprite(e, 104, (c) => glow(c, 0, 0, 50, "#FEA95CA8"));
      const flakesFixed = Array.from({ length: 5 }, (_, i) => [w * (i % 2 ? .093 + random() * .14 : .77 + random() * .18), h * (.24 + random() * .59), random() * TAU]);
      return (c, t) => {
        placeSprite(c, plum, w * .094, h * .232, u * 203, Math.sin(t * .66) * .15, .91);
        placeSprite(c, pineTree, w * .91, h * .655, u * 188, Math.sin(t * .53) * .04, .9);
        placeSprite(c, pineTree, w * .83, h * .714, u * 136, -.095, .74);
        placeSprite(c, lampGlow, sideL, h * .539, u * (123 + 8 * Math.sin(t * 1.45)), 0, .84);
        ornament(c, sideL, h * .539, u * 25, .04, .91, (g) => lantern(g, 0, 0, 1, t, "round"));
        ornament(c, w * .19, h * .754, u * .91, .035, .87, (g) => stoveAndSteam(g, t));
        for (let i = 0; i < flakesFixed.length; i += 1) {
          const [x, y, phase] = flakesFixed[i];
          placeSprite(c, crystals[i % 4], x + u * Math.sin(t * .69 + phase) * 15, y + Math.cos(t * .49 + phase) * u * 12, u * (43 + (i % 3) * 11), t * .29 + phase, .79 + .115 * Math.sin(t + phase) ** 2);
        }
        flakes(c, t); powder(c, t);
      };
    });
  }

  function ornamentBell(c, x, y, rotation) {
    c.save(); c.translate(x, y); c.rotate(rotation);
    c.beginPath(); c.moveTo(-21, 15);
    c.bezierCurveTo(-17, 8, -14, -16, -8, -24); c.quadraticCurveTo(0, -30, 8, -24);
    c.bezierCurveTo(14, -16, 17, 8, 21, 15); c.quadraticCurveTo(0, 23, -21, 15);
    c.fillStyle = linear(c, -21, 0, 21, 0, ["#A66D40", "#FFE49B", "#D99655", "#9F6247"]);
    c.fill(); c.strokeStyle = "#FFDC88"; c.lineWidth = 1.1; c.stroke();
    ellipse(c, 0, 15, 20, 5.7, "#935750"); ellipse(c, 0, 16, 16, 3.5, "#7A434B");
    disc(c, 0, 19, 4.2, "#FDD78A");
    c.beginPath(); c.moveTo(-9, -17); c.quadraticCurveTo(-12, 3, -13, 8); c.strokeStyle = "#FFF0BD"; c.lineWidth = 2; c.stroke();
    disc(c, 0, -26, 3.6, "#FEE3A0");
    c.restore();
  }

  function bow(c, x, y, size, shades) {
    c.save(); c.translate(x, y); c.scale(size, size);
    for (const side of [-1, 1]) {
      c.save(); c.scale(side, 1);
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(10, -13, 16, -12, 18, -6);
      c.bezierCurveTo(19, 2, 15, 5, 0, 1); c.fillStyle = shades[0]; c.fill();
      c.strokeStyle = shades[1]; c.lineWidth = 1; c.stroke();
      poly(c, [[1, 1], [11, 6], [15, 15], [9, 13], [7, 18]], shades[0], shades[1], .62);
      c.restore();
    }
    disc(c, 0, 0, 3.5, shades[1]);
    c.restore();
  }

  function wreath(c) {
    const green = ["#549981", "#75C49F", "#A4D5A4", "#337A79"];
    for (let i = 0; i < 47; i += 1) {
      const a = i * TAU / 47, r = 31 + (i % 4) * 1.25;
      leaf(c, Math.cos(a) * r, Math.sin(a) * r, 12 + i % 4 * 2.15, a + (i % 2 ? .67 : 1.62), "bamboo", [green[i % 4], "#225F58", "#ABDBAC"]);
      if (i % 5 === 0) {
        const x = Math.cos(a) * (r + 1), y = Math.sin(a) * (r + 1);
        disc(c, x, y, 3, "#FF675E"); disc(c, x + 3, y + 3, 2.5, "#B44361");
        disc(c, x - .7, y - .9, .9, "#FFD6A3");
      }
      if (i % 8 === 0) star(c, Math.cos(a) * 40, Math.sin(a) * 40, 3.1, "#FFD07E");
    }
    bow(c, 1, 36, .91, ["#D54F62", "#FF9F97"]);
  }

  function gift(c, main, dark, ribbon) {
    poly(c, [[-26, -15], [7, -26], [30, -15], [-2, -5]], main, "#FAD9AF", .8);
    poly(c, [[-26, -15], [-2, -5], [-2, 29], [-26, 18]], main, "#FAD9AF", .8);
    poly(c, [[-2, -5], [30, -15], [30, 17], [-2, 29]], dark, "#FAD9AF", .8);
    poly(c, [[-16, -11], [-11, -9], [-11, 24], [-16, 22]], ribbon);
    poly(c, [[12, -9], [17, -11], [17, 21], [12, 23]], ribbon);
    poly(c, [[-16, -11], [15, -22], [21, -19], [-11, -9]], ribbon);
    poly(c, [[-11, -20], [12, -9], [17, -11], [-5, -22]], ribbon);
    bow(c, 3, -16, .72, ["#E77975", "#FFE9AC"]);
  }

  function christmas(env) {
    return controlSurface(env, "christmas", (e) => {
      const { w, h, u, sideL, sideR, random } = e;
      const tree = makeSprite(e, 200, (c) => pine(c, 0, 63, 1.32, 1.08, ["#317D78", "#53A087", "#8FC3A1", "#D2F0DA", "#9BC9BA"], true, 902));
      const wreathImage = makeSprite(e, 113, wreath);
      const gifts = [["#F58B85", "#A84668", "#F8D27A"], ["#80D4BD", "#377E83", "#F6C685"], ["#C09CDF", "#6F5B9D", "#F3DB90"]]
        .map((color) => makeSprite(e, 85, (c) => gift(c, ...color)));
      const flake = makeSprite(e, 62, (c) => snowflake(c, 0, 0, 25, .16, "#F1FCFF"));
      const falling = drift(e, [flake], 29, { edge: .4, rate: 19, min: 8, max: 32, alpha: .65, rotate: .22 });
      const lamps = Array.from({ length: 29 }, (_, i) => {
        const y = 108 - random() ** .75 * 125, x = Math.max(6, (y + 48) * .235) * (random() - .5) * 2;
        return [x, y - 71, random() * TAU, ["#FFD889", "#FF8889", "#B9FAD2", "#A6DFFF"][i % 4]];
      });
      const stars = makeSprite(e, 55, (c) => {
        glow(c, 0, 0, 26, "#FFE29279"); star(c, 0, 0, 20, "#FFD271", 5, .48); star(c, 0, 0, 11, "#FFF0AC", 5, .4);
      });
      return (c, t) => {
        const treeX = sideL, treeY = h * .647, treeScale = u * 1.19;
        placeSprite(c, tree, treeX, treeY, treeScale * 200, 0, .9);
        for (const [x, y, phase, color] of lamps) {
          const posX = treeX + x * treeScale, posY = treeY + y * treeScale;
          c.globalAlpha = .65 + .27 * Math.sin(t * 1.84 + phase) ** 2;
          disc(c, posX, posY, treeScale * (2.2 + .9 * Math.sin(t * 1.83 + phase) ** 2), color);
          disc(c, posX - .65, posY - .7, treeScale * .76, "#FFF6C8");
        }
        c.globalAlpha = 1;
        placeSprite(c, stars, treeX, treeY - 87 * treeScale, treeScale * 29, .05 * Math.sin(t * .76), .92);
        const flight = mod(.48 + t * .052, 1);
        c.save(); c.globalAlpha = .86;
        sleigh(c, w * (-.22 + 1.4 * flight), h * (.366 + .061 * Math.sin(flight * TAU)), u * .71, t, ["#E6B082", "#FFDFA9", "#DE6D76"]);
        c.restore();
        ornament(c, sideR, h * .284, u * .87, .15 * Math.sin(t * 1.28), .89, (g) => {
          line(g, 0, -70, 0, -17, "#F4D4A9", 1.5);
          ornamentBell(g, -14, 4, .37 + .12 * Math.sin(t * 1.49));
          ornamentBell(g, 14, 6, -.43 + .09 * Math.cos(t * 1.46));
          bow(g, 0, -20, .73, ["#D85B65", "#FFA49A"]);
        });
        placeSprite(c, wreathImage, sideR, h * .569, u * 119, Math.sin(t * .86) * .16, .86);
        for (let i = 0; i < gifts.length; i += 1) {
          placeSprite(c, gifts[i], w * (.793 + i * .058), h * (.787 + Math.sin(t * .74 + i) * .011), u * (62 + (i % 2) * 12), (i - 1) * .29 + t * .05 % .09, .9);
        }
        for (const [i, x, y] of [[0, .075, .14], [1, .936, .15], [2, .073, .875], [3, .928, .864]]) {
          placeSprite(c, stars, w * x, h * y, u * (34 + 7 * Math.sin(t * 1.24 + i) ** 2), i * .21 + t * .18, .72 + .18 * Math.sin(t + i) ** 2);
        }
        falling(c, t);
      };
    });
  }

  function knot(c, t) {
    const red = "#E94761", rim = "#FFD093";
    for (const y of [-30, -10, 10, 30]) {
      for (const side of [-1, 1]) {
        c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(side * 9, y - 8, side * 22, y - 18, side * 28, y - 10);
        c.bezierCurveTo(side * 36, y + 3, side * 16, y + 9, 0, y + 1);
        c.strokeStyle = rim; c.lineWidth = 4.8; c.stroke();
        c.strokeStyle = red; c.lineWidth = 3.05; c.stroke();
      }
    }
    for (const side of [-1, 1]) {
      c.beginPath(); c.moveTo(-side * 10.5, -41); c.lineTo(side * 18, -16); c.lineTo(-side * 18, 12); c.lineTo(side * 11, 35);
      c.strokeStyle = "#FFD087"; c.lineWidth = 6; c.stroke();
      c.strokeStyle = "#C23359"; c.lineWidth = 3.5; c.stroke();
    }
    disc(c, 0, 42, 4.9, "#FFD48B");
    for (let j = -4; j <= 4; j += 1) {
      const x = j * 1.08, shift = Math.sin(t * 1.8 + j * .23) * 6;
      c.beginPath(); c.moveTo(x, 45); c.quadraticCurveTo(x * 1.7, 62, x * 2.1 + shift, 75);
      c.strokeStyle = j % 2 ? "#FAD184" : "#F37476"; c.lineWidth = 1.3; c.stroke();
    }
  }

  function fuEnvelope(c, kind) {
    if (kind === "diamond") {
      poly(c, [[0, -31], [31, 0], [0, 31], [-31, 0]], "#BF3F55", "#FADA97", 1.7);
      poly(c, [[0, -25], [25, 0], [0, 25], [-25, 0]], "#CB465F", "#F58C6C", .65);
      for (const y of [-18, 18]) disc(c, 0, y, 1.6, "#FFE4A2");
    } else {
      poly(c, [[-20, -28], [20, -28], [21, 25], [-20, 27]], "#C64258", "#F3BA7B", 1.38);
      poly(c, [[-20, -28], [0, -9], [20, -28]], "#E05B62", "#F5BC7B", 1.03);
      disc(c, 0, -8, 4.8, "#FFD976");
      line(c, -15, 19, 15, 18, "#F4AC6F", .7);
    }
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = kind === "diamond" ? '700 23px "Songti SC", serif' : '700 17px "Songti SC", serif';
    c.fillStyle = "#FFE19B"; c.fillText("福", 0, kind === "diamond" ? 2 : 6);
  }

  function auspiciousCloud(c) {
    c.beginPath(); c.moveTo(-70, 13); c.lineTo(53, 13);
    c.bezierCurveTo(81, 12, 84, -9, 65, -17); c.bezierCurveTo(52, -22, 43, -13, 45, -6);
    c.bezierCurveTo(29, -10, 25, -28, 8, -29); c.bezierCurveTo(-11, -34, -24, -18, -21, -12);
    c.bezierCurveTo(-39, -23, -58, -16, -52, -2); c.bezierCurveTo(-74, -6, -87, 8, -70, 13);
    c.fillStyle = linear(c, 0, -31, 0, 13, ["#E77B69", "#A63858", "#662843"]); c.fill();
    c.strokeStyle = "#FFD083"; c.lineWidth = 1.4; c.stroke();
    c.beginPath(); c.moveTo(-64, 7); c.lineTo(54, 7); c.bezierCurveTo(76, 6, 71, -13, 61, -11); c.quadraticCurveTo(54, -10, 59, -4);
    c.moveTo(-35, 1); c.lineTo(25, 1); c.bezierCurveTo(44, -1, 20, -23, 9, -20); c.quadraticCurveTo(-8, -17, -2, -6);
    c.strokeStyle = "#FEC47B"; c.lineWidth = .77; c.stroke();
  }

  function springFestival(env) {
    return controlSurface(env, "spring_festival", (e) => {
      const { w, h, u, sideL, sideR, random } = e;
      const squares = [
        makeSprite(e, 90, (c) => fuEnvelope(c, "diamond")),
        makeSprite(e, 90, (c) => fuEnvelope(c, "envelope"))
      ];
      const gifts = drift(e, squares, 13, { edge: .23, min: 21, max: 55, rate: 25, rotate: .24, alpha: .73 });
      const cloud = makeSprite(e, 178, auspiciousCloud);
      const flakes = Array.from({ length: 35 }, (_, i) => ({
        x: w * (i % 2 ? .72 + random() * .27 : .012 + random() * .265), y: h * random(),
        phase: random() * TAU, size: u * (2.4 + random() ** 2 * 9)
      }));
      const bursts = [
        { x: .186, y: .284, radius: .115, wait: 2.6, period: 6.8, type: "chrysanthemum", colors: ["#FFD487", "#FC8A8D", "#FDE6A4"], count: 63 },
        { x: .817, y: .409, radius: .111, wait: 1.79, period: 7.24, type: "willow", colors: ["#FFE299", "#FF9C75", "#FFDE8A"], count: 54 },
        { x: .48, y: .244, radius: .092, wait: 2.98, period: 8.33, type: "ring", colors: ["#FFBF89", "#FBA6B0"], count: 46 }
      ].map((b) => ({ ...b, x: b.x * w, y: b.y * h, radius: Math.min(w * .15, h * b.radius), launch: h * .62 }));
      return (c, t) => {
        c.save(); c.globalAlpha = .92;
        bursts.forEach((b) => firework(c, b, t));
        c.restore();
        for (const [i, x, y, s] of [[0, .079, .31, 39], [1, .21, .435, 24], [2, .917, .22, 39], [3, .804, .314, 27]]) {
          c.save(); c.globalAlpha = .89;
          lantern(c, x * w, y * h, u * s, t + i * .72, i % 2 ? "round" : "palace");
          c.restore();
        }
        ornament(c, sideL, h * .659, u * .81, Math.sin(t * .88) * .19, .91, (g) => knot(g, t));
        ornament(c, sideR, h * .607, u * .69, .14 + Math.sin(t * .73 + 1) * .17, .86, (g) => knot(g, t + 1.1));
        placeSprite(c, cloud, w * (.165 + .033 * Math.sin(t * .39)), h * .785, u * 184, 0, .89);
        placeSprite(c, cloud, w * (.85 - .024 * Math.sin(t * .45)), h * .737, u * 197, -.07, .87);
        placeSprite(c, squares[0], w * .126, h * .483, u * 63, Math.sin(t * .72) * .21, .91);
        for (const [i, p] of flakes.entries()) {
          const x = p.x + Math.sin(t * .83 + p.phase) * u * 24, y = mod(p.y + t * (11 + p.phase) * u, h);
          const angle = p.phase + t * (1 + p.phase * .13);
          ornament(c, x, y, p.size, angle, .66 + .25 * Math.abs(Math.sin(t * .91 + p.phase)), (g) => {
            if (i % 6 === 0) star(g, 0, 0, .72, "#FFF1AF");
            else poly(g, [[-.62, -.26], [.38, -.4], [.72, .04], [.15, .46], [-.62, .25]], i % 2 ? "#F2B854" : "#FFE196");
          });
        }
        gifts(c, t);
      };
    });
  }

  const themes = { spring, summer, autumn, winter, christmas, spring_festival: springFestival };
  EWB.AIScenes = { themes };
  Engine.register("ai", themes);
}());
