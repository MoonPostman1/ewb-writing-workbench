(function () {
  "use strict";

  const EWB = window.EWB = window.EWB || {};
  const Engine = EWB.SceneEngine;
  const { TAU, clamp, mod, rng, linear, radial, disc, ellipse, poly, line, glow, star, flower, petal, snowflake, leaf, pine } = Engine.art;

  function unit(w, h) {
    return Math.max(.35, Math.min(w / 1130, h / 740));
  }

  function place(c, x, y, scale, draw, flip = 1, angle = 0) {
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(scale * flip, scale);
    draw(c);
    c.restore();
  }

  function outline(c, paint, fill, stroke, size = 1) {
    c.beginPath();
    paint(c);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = size; c.stroke(); }
  }

  function swatch(c, x, y, w, h, stops) {
    c.fillStyle = linear(c, x, y, x, y + h, stops);
    c.fillRect(x, y, w, h);
  }

  function pigment(c, w, h, random, lights, darks, count = 1680) {
    c.save();
    for (let i = 0; i < count; i += 1) {
      const x = w * random(), y = h * random(), r = .30 + random() ** 2 * 1.73;
      c.globalAlpha = .032 + random() * .14;
      c.fillStyle = (i % 3 ? lights : darks)[i % 2];
      c.fillRect(x, y, r * (i % 6 ? 1.4 : 2.7), r * .67);
    }
    c.restore();
  }

  function edgeShade(c, w, h, color) {
    c.fillStyle = radial(c, w * .53, h * .44, Math.max(w, h) * .73, [[0, "transparent"], [.6, "transparent"], [1, color]]);
    c.fillRect(0, 0, w, h);
  }

  function mist(c, w, h, x, y, rx, ry, color) {
    c.save(); c.translate(x * w, y * h); c.scale(rx * w, ry * h);
    c.fillStyle = radial(c, 0, 0, 1, [color, "transparent"]); c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  function sprite(env, w, h, draw) {
    return env.sprite(w, h, (c) => {
      c.translate(w / 2, h / 2);
      draw(c);
    });
  }

  function drawSprite(c, card, x, y, w, h, angle = 0, alpha = 1) {
    c.save(); c.translate(x, y); c.rotate(angle); c.globalAlpha *= alpha;
    c.drawImage(card, -w / 2, -h / 2, w, h);
    c.restore();
  }

  function lakeMarks(c, w, top, bottom, random, light, shade, focus) {
    c.save();
    for (let i = 0; i < 925; i += 1) {
      const p = random() ** 1.55, x = w * random(), y = top + (bottom - top) * p;
      const luminous = Math.abs(x / w - focus) < .103 + p * .23;
      c.globalAlpha = (luminous ? .22 : .11) + random() * (luminous ? .27 : .19);
      const length = (.9 + random() ** 2.4 * (w * .039 + 12)) * (.15 + p);
      line(c, x, y, x + length, y + (random() - .5) * p, i % 4 ? light : shade, .35 + p * .97);
    }
    c.restore();
  }

  function shimmer(env, top, focus, tint, count = 84) {
    const { width: w, height: h, random } = env;
    const points = Array.from({ length: count }, (_, i) => {
      const p = random() ** 1.63;
      return {
        x: i % 3 ? w * random() : w * (focus + (random() - .5) * (.27 + p * .57)),
        y: top + p * (h - top), depth: p, phase: random() * TAU, range: 3 + random() ** 1.55 * w * .043
      };
    });
    return (c, t) => {
      c.save(); c.strokeStyle = tint; c.lineCap = "round";
      for (let j = 0; j < 4; j += 1) {
        c.globalAlpha = .12 + j * .09; c.lineWidth = .52 + j * .27; c.beginPath();
        for (let i = j; i < points.length; i += 4) {
          const p = points[i];
          const x = p.x + (4 + p.depth * 11) * Math.sin(t * .82 + p.phase), y = p.y + Math.cos(t * .53 + p.phase) * 2.8 * p.depth;
          const width = p.range * (.16 + .84 * Math.sin(t * (1 + p.depth * .35) + p.phase) ** 2);
          c.moveTo(x, y); c.quadraticCurveTo(x + width * .4, y - 2.2 * p.depth, x + width, y);
        }
        c.stroke();
      }
      c.restore();
    };
  }

  function ring(c, x, y, a, b, color, alpha, width = 1, phase = 0) {
    c.save(); c.globalAlpha *= alpha; c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.ellipse(x, y, a, b, 0, phase, phase + TAU * .81); c.stroke(); c.restore();
  }

  function petals(env, amount, cold = false, colors = [["#FDEFE0", "#DEA2A4"], ["#FFF9EE", "#EDB9B9"]]) {
    const { width: w, height: h, random } = env;
    const atlas = colors.map(([front, back], i) => sprite(env, 38, 38, (c) => {
      if (cold) snowflake(c, 0, 0, 14.5, i * .4, front, i === 0);
      else petal(c, 0, 0, 13, -.2, front, back);
    }));
    const motes = Array.from({ length: amount }, (_, i) => ({
      x: random() * (w + 72), y: random() * (h + 64), phase: random() * TAU,
      r: 3 + random() ** (cold ? 2.12 : 1.48) * (cold ? 25 : 21),
      speed: (cold ? 10 : 17) + random() ** 1.5 * (cold ? 36 : 28), i
    }));
    return (c, t) => {
      for (const p of motes) {
        const y = mod(p.y + t * p.speed, h + 64) - 32;
        const x = mod(p.x + Math.sin(t * .61 + p.phase) * (12 + p.r) + t * (p.i % 3 ? 6 : -3.5), w + 72) - 36;
        const width = p.r * (cold ? 1 : .31 + .69 * Math.abs(Math.cos(t * .81 + p.phase)));
        const alpha = (cold ? .36 : .48) + (p.r / 31) * .53;
        drawSprite(c, atlas[p.i % atlas.length], x, y, width, p.r, p.phase + t * (.28 + (p.i % 3) * .13), alpha);
      }
    };
  }

  function pollen(env, count, theme) {
    const { width: w, height: h, random } = env;
    const lamps = ["#F4C86F", "#FFE7A0", "#F4B36D"].map((color) => sprite(env, 38, 38, (c) => {
      glow(c, 0, 0, 18, color + "83");
      disc(c, 0, 0, 2.15, color); disc(c, -.3, -.5, 1, "#FFF3BA");
    }));
    const motes = Array.from({ length: count }, (_, i) => ({
      x: w * random(), y: h * (theme === "lotus" ? .37 + random() * .58 : .13 + random() * .78),
      depth: .22 + random() ** 2.5 * .78, phase: random() * TAU, i
    }));
    return (c, t) => {
      for (const p of motes) {
        const x = p.x + (7 + p.depth * 26) * Math.sin(t * .44 + p.phase);
        const y = p.y + p.depth * 24 * Math.cos(t * .55 + p.phase * 1.28);
        const size = (8 + p.depth * 30) * (.86 + .17 * Math.sin(t * .95 + p.phase));
        const alpha = .25 + .7 * (.5 + .5 * Math.sin(t * (1 + p.depth * .4) + p.phase)) ** 1.5;
        drawSprite(c, lamps[p.i % lamps.length], x, y, size, size, 0, alpha);
      }
    };
  }

  function silkPaperLantern(c, t, variant = "ivory") {
    const red = variant === "red";
    const wax = variant === "wax";
    const rims = red ? "#6C2931" : wax ? "#725043" : "#8F624B";
    const shine = red ? "#F7B476" : "#FFE9B3";
    c.save(); c.rotate(.125 * Math.sin(t * 1.23) + .025 * Math.sin(t * 2.3));
    line(c, 0, -98, 0, -45, red ? "#C29465" : "#956F54", 1.4);
    if (red) {
      outline(c, (g) => {
        g.moveTo(-19, -39); g.bezierCurveTo(-74, -39, -79, 27, -36, 43);
        g.quadraticCurveTo(0, 57, 36, 43); g.bezierCurveTo(79, 27, 74, -39, 19, -39); g.closePath();
      }, linear(c, -62, -32, 64, 38, ["#82273A", "#BE4145", "#FA855F", "#D95048", "#802638"]), "#A33B40", 1.9);
      for (const j of [-3, -2, -1, 0, 1, 2, 3]) {
        outline(c, (g) => {
          g.moveTo(j * 5.5, -40); g.bezierCurveTo(j * 25, -26, j * 26, 34, j * 6, 46);
        }, null, j % 2 ? "#F7AD778F" : "#9C343D", j % 2 ? 1.04 : .9);
      }
      for (let i = 0; i < 10; i += 1) {
        const y = -24 + i * 6.2;
        line(c, -42 - Math.sin(i * .48) * 5, y, -24, y - 1, "#F4AE7444", .65);
      }
      ellipse(c, -24, -12, 7, 22, "#FFBA8B5A", .35);
    } else {
      outline(c, (g) => {
        g.moveTo(-18, -41); g.quadraticCurveTo(-33, -32, -34, -13);
        g.lineTo(-30, 25); g.quadraticCurveTo(0, 36, 30, 25); g.lineTo(34, -13);
        g.quadraticCurveTo(33, -32, 18, -41); g.closePath();
      }, linear(c, -35, -20, 34, 22, wax ? ["#AC7652", "#F7C57F", "#FFE1A1", "#BE8857"] : ["#BF8E62", "#F9DC96", "#FAE1B4", "#BC8059"]), "#FFE4AF", 1.1);
      for (let i = -2; i <= 2; i += 1) {
        outline(c, (g) => {
          g.moveTo(i * 7, -39); g.quadraticCurveTo(i * 15, -8, i * 9, 28);
        }, null, "#966E54AA", .83);
      }
      for (let i = 0; i < 8; i += 1) {
        const y = -30 + i * 7.7;
        outline(c, (g) => { g.moveTo(-26, y); g.quadraticCurveTo(0, y + 7, 27, y); }, null, "#A777554D", .72);
      }
    }
    const low = red ? 45 : 28;
    for (const y of [-42, low]) {
      c.fillStyle = rims; c.fillRect(-20, y, 40, 6);
      line(c, -21, y + 1, 21, y + 1, shine, 1.5);
    }
    disc(c, 0, low + 11, 3.4, shine);
    for (let i = -4; i <= 4; i += 1) {
      outline(c, (g) => {
        g.moveTo(i * 1.05, low + 11);
        g.quadraticCurveTo(i * 1.85, low + 21, i * 2.4 + Math.sin(t * 1.5) * 3.3, low + 30);
      }, null, i % 2 ? shine : (red ? "#D85D49" : "#C28C5B"), 1);
    }
    c.restore();
  }

  function lakeHills(c, w, h, random) {
    const fills = [["#BAC5B6", "#E6DCC0"], ["#A3B6AD", "#D2CAB2"], ["#799593", "#A6ADA0"], ["#648A85", "#9EAD97"]];
    fills.forEach((colors, i) => {
      const y = h * (.313 + i * .038);
      const points = [];
      for (let j = 0; j <= 80; j += 1) {
        const x = j * w / 80, n = j / 80;
        const contour = (.57 * Math.sin(n * (12 + i * 2.4) + i * 1.2) + .21 * Math.sin(n * 37 + 2 * i) + .12 * Math.sin(n * 59 - i));
        points.push([x, y - contour * h * (.057 - i * .007) + random() * h * .006]);
      }
      poly(c, [...points, [w, h * .505], [0, h * .505]], linear(c, 0, y - h * .06, 0, h * .51, colors));
      mist(c, w, h, .4 + i * .12, y / h + .029, .73, .045, i % 2 ? "#F2E0C680" : "#F6E8CC77");
    });
  }

  function lakeLandmarks(c, w, h, u, random) {
    const tower = (g) => {
      g.fillStyle = "#66766C"; g.fillRect(-26, -6, 52, 6);
      for (let tier = 0; tier < 5; tier += 1) {
        const width = 44 - tier * 5, y = -tier * 14 - 8;
        g.fillStyle = tier % 2 ? "#8D8274" : "#817969"; g.fillRect(-width * .36, y - 12, width * .72, 12);
        for (let i = -1; i <= 1; i += 1) {
          g.fillStyle = "#A69B81"; g.fillRect(i * width * .17 - 1.15, y - 8.3, 2.3, 4.4);
        }
        outline(g, (p) => {
          p.moveTo(-width * .5, y - 10); p.quadraticCurveTo(-width * .3, y - 8, -width * .2, y - 19);
          p.lineTo(width * .19, y - 19); p.quadraticCurveTo(width * .31, y - 8, width * .5, y - 10);
          p.quadraticCurveTo(width * .36, y - 4, 0, y - 7); p.quadraticCurveTo(-width * .36, y - 4, -width * .5, y - 10);
        }, "#666F65", "#9C9982", .73);
      }
      line(g, 0, -93, 0, -75, "#777B69", 1.5); disc(g, 0, -88, 2, "#979379");
    };
    const bridge = (g) => {
      outline(g, (p) => {
        p.moveTo(-88, 0); p.quadraticCurveTo(-61, -6, -39, -18); p.bezierCurveTo(-17, -28, 19, -27, 42, -17);
        p.quadraticCurveTo(68, -5, 88, -2); p.lineTo(86, 7); p.lineTo(37, 7);
        p.bezierCurveTo(25, -16, -23, -16, -36, 7); p.lineTo(-88, 7); p.closePath();
      }, linear(g, 0, -23, 0, 7, ["#B6AB91", "#898B78", "#747D70"]), "#BDB59B", .85);
      for (let i = 0; i < 17; i += 1) {
        const x = -80 + i * 10, y = -23 + Math.abs(x / 88) ** 1.9 * 23;
        line(g, x, y - 6, x, y + 2, "#908C77", 1.44);
      }
      outline(g, (p) => { p.moveTo(-84, -5); p.quadraticCurveTo(-17, -35, 15, -29); p.quadraticCurveTo(43, -25, 87, -5); }, null, "#AFA38B", 1.43);
    };
    const x = w * .693, y = h * .443;
    c.save(); c.globalAlpha = .78;
    ellipse(c, x, y + 2 * u, Math.min(w * .155, 120 * u), 7 * u, "#85947D");
    place(c, x, y, u * .94, tower);
    c.globalAlpha = .79;
    place(c, w * .351, h * .476, u * 1.04, bridge);
    c.restore();
    for (let i = 0; i < 120; i += 1) {
      const px = w * (i / 119), py = h * (.474 + Math.sin(i * .19) * .006 + random() * .008);
      const r = (.4 + random() ** 1.64 * 5.6) * u;
      ellipse(c, px, py, r * 1.75, r, i % 3 ? "#81947E" : "#AAB297");
    }
  }

  function willowCurtain(env) {
    const { width: w, height: h, random } = env;
    const anchors = [[], [], []];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 21; i += 1) {
        const near = i % 3, center = i / 21;
        anchors[near].push({
          x: side < 0 ? w * (.008 + .313 * center) : w * (.988 - .273 * center),
          root: -h * (.06 + random() * .058),
          end: h * (.27 + random() * .19 + (1 - center) * .14),
          tilt: side * (.018 + random() * .053) * w,
          sway: (5.5 + random() * 11.5) * Math.max(.65, w / 1100), phase: random() * TAU,
          size: (5.7 + random() * 4.3) * Math.max(.63, Math.min(1.3, w / 1050))
        });
      }
    }
    function pose(p, v, t) {
      return [
        p.x + p.tilt * v * (.4 + .6 * v) + p.sway * v * Math.sin(t * .89 + p.phase + v * 4.8),
        p.root + (p.end - p.root) * v + v * v * 2.2 * Math.cos(t * .61 + p.phase)
      ];
    }
    const stemColors = ["#89A58B", "#71997E", "#536F60"];
    const leafColors = [
      ["#B8CD9A", "#A6C18D", "#92AD82"],
      ["#A6C68E", "#7FAA7F", "#87B480"],
      ["#9CBB79", "#73A272", "#6E966D"]
    ];
    return (c, t) => {
      c.save(); c.lineCap = "round";
      for (let layer = 0; layer < 3; layer += 1) {
        const branches = anchors[layer];
        c.globalAlpha = [.62, .78, .92][layer];
        c.beginPath();
        for (const p of branches) {
          c.moveTo(...pose(p, 0, t));
          for (let j = 1; j <= 12; j += 1) c.lineTo(...pose(p, j / 12, t));
        }
        c.strokeStyle = stemColors[layer]; c.lineWidth = .65 + .34 * layer; c.stroke();
        for (let shade = 0; shade < 3; shade += 1) {
          c.beginPath();
          for (const p of branches) {
            for (let j = 2 + shade; j < 47; j += 3) {
              const v = j / 48, [x, y] = pose(p, v, t);
              const side = j % 2 ? -1 : 1;
              const twist = (side * .53 + .31 * Math.sin(t * .86 + p.phase + j * .46));
              const length = p.size * (.85 + 1.32 * Math.sin(v * 2.6)) * (.82 + mod(j * .39, .25));
              const dx = Math.sin(twist) * length, dy = Math.cos(twist) * length;
              c.moveTo(x, y);
              c.quadraticCurveTo(x + dx * .84 + side * 2.2, y + dy * .3, x + dx, y + dy);
              c.quadraticCurveTo(x + dx * .2 - side * .6, y + dy * .63, x, y);
            }
          }
          c.fillStyle = leafColors[layer][shade]; c.fill();
        }
      }
      c.restore();
    };
  }

  function duckShape(c, colors) {
    const [light, body, shade, feather, beak] = colors;
    outline(c, (g) => {
      g.moveTo(-33, -2); g.quadraticCurveTo(-40, -4, -46, -17);
      g.quadraticCurveTo(-34, -15, -20, -16);
      g.bezierCurveTo(-1, -35, 20, -22, 32, -10);
      g.bezierCurveTo(39, 1, 18, 11, 0, 11);
      g.quadraticCurveTo(-28, 11, -33, -2); g.closePath();
    }, linear(c, -3, -26, -3, 10, [light, body, shade]), "#826E5A", .8);
    outline(c, (g) => {
      g.moveTo(-27, -10); g.bezierCurveTo(-12, -19, -3, -19, 14, -13);
      g.bezierCurveTo(10, .6, -5, 6, -26, 0); g.quadraticCurveTo(-33, -5, -27, -10);
    }, linear(c, -24, -17, 11, 5, [light, feather, body]), "#A7896B", .68);
    for (let i = 0; i < 5; i += 1) {
      outline(c, (g) => { g.moveTo(-20 + i * 3.9, -9 - i * .44); g.quadraticCurveTo(-30 + i * 5.1, -4.7, -20 + i * 4.8, 1 - i * .44); }, null, i % 2 ? "#D7B995" : "#E8D2AC", .7);
    }
    ellipse(c, 24, -21, 15, 16, linear(c, 20, -34, 30, -7, [light, body, shade]), -.36);
    ellipse(c, 29, -16, 7.6, 5.5, feather + "B8", -.18);
    outline(c, (g) => {
      g.moveTo(34, -20); g.quadraticCurveTo(40, -22, 51, -16); g.quadraticCurveTo(52, -13, 48, -12);
      g.quadraticCurveTo(39, -10, 34, -15); g.closePath();
    }, linear(c, 33, -22, 49, -11, ["#FBD68F", beak]), "#A56A48", .6);
    line(c, 38, -15.1, 49, -14.2, "#986245", .63);
    disc(c, 29.4, -24.9, 2.75, "#50453D"); disc(c, 30.2, -25.8, .92, "#FFF3D1");
    ellipse(c, 19, -29, 4.7, 1.65, "#FFF2D79D", -.3);
  }

  function ducks(env, u) {
    const { width: w, height: h } = env;
    const cards = [
      ["#FFF0CE", "#EACB9D", "#C4A580", "#EACAA2", "#E69D57"],
      ["#DABD97", "#BB986C", "#8F735C", "#C1A27E", "#EBA261"],
      ["#FFF0D0", "#F4D6A6", "#CAAA7B", "#F4D3A6", "#EAAA64"],
      ["#F6E7C5", "#D0B493", "#AD8C75", "#DDC3A3", "#DB935C"]
    ].map((colors) => sprite(env, 108, 57, (c) => { c.translate(-2, 8); duckShape(c, colors); }));
    const swims = [
      [.46, .151, .584, 1.34, .68, .12], [.35, .193, .669, .31, .92, .153],
      [.63, .151, .699, 4.12, .76, .15], [.59, .213, .818, 2.53, 1.04, .118]
    ];
    function pose(p, time) {
      const a = time * p[5] + p[3];
      return [w * (p[0] + Math.sin(a) * p[1]), h * p[2] + Math.sin(a * 1.43 + p[3]) * u * 11, Math.cos(a)];
    }
    return (c, t) => {
      for (let i = 0; i < swims.length; i += 1) {
        const p = swims[i], [x, y, dx] = pose(p, t);
        const scale = u * p[4] * 1.16;
        const direction = Math.sign(dx) || 1, turn = .46 + .54 * clamp(Math.abs(dx) * 3.2);
        for (let wave = 0; wave < 6; wave += 1) {
          const age = mod(t * .51 + wave / 6 + i * .18, 1);
          const [px, py, oldDir] = pose(p, t - age * 2.2);
          const r = (9 + age * 48) * scale;
          ring(c, px - (Math.sign(oldDir) || 1) * 19 * scale, py + 2 * scale, r, r * .235, "#F7F0D8",
            .64 * Math.sin(age * Math.PI) * (1 - age * .77), .66 + scale * .45, age * 2);
        }
        c.save(); c.translate(x, y + 11 * scale); c.scale(direction * turn, -.42); c.globalAlpha = .26;
        c.drawImage(cards[i], -54 * scale, -10 * scale, 108 * scale, 57 * scale);
        c.restore();
        ellipse(c, x, y + 3 * scale, 36 * scale, 4.2 * scale, "#546E626D");
        c.save(); c.translate(x, y); c.scale(direction * turn, 1);
        c.rotate(.027 * Math.sin(t * 2.2 + i));
        c.drawImage(cards[i], -54 * scale, -36 * scale, 108 * scale, 57 * scale);
        c.restore();
      }
    };
  }

  function spring(env) {
    const { width: w, height: h, random, layer } = env;
    const u = unit(w, h);
    const still = layer((c) => {
      swatch(c, 0, 0, w, h, [[0, "#B0BFAC"], [.24, "#D5D6B8"], [.46, "#F6E5C8"], [1, "#A8BFA4"]]);
      mist(c, w, h, .52, .265, .64, .36, "#FFF1CBAD");
      lakeHills(c, w, h, random);
      swatch(c, 0, h * .485, w, h * .515, ["#B0BFAA", "#8EAA9F", "#729682", "#698B78"]);
      mist(c, w, h, .53, .50, .53, .16, "#F7E7BBAA");
      lakeLandmarks(c, w, h, u, random);
      lakeMarks(c, w, h * .486, h, random, "#F1EACE", "#526C65", .56);
      mist(c, w, h, .24, .479, .45, .055, "#F0E7CD75");
      mist(c, w, h, .88, .527, .38, .066, "#E9E2BF6D");
      pigment(c, w, h, random, ["#FDF0D0", "#E8E3C7"], ["#5C7569", "#819684"]);
      edgeShade(c, w, h, "#56695C5A");
    });
    const ribbon = willowCurtain(env), birds = ducks(env, u);
    const ripples = shimmer(env, h * .489, .57, "#FFF4D7");
    const falling = petals(env, 19);
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h);
      ripples(c, t); birds(c, t); ribbon(c, t); falling(c, t);
    };
  }

  function lotusLeaf(c, r, tilt, front) {
    c.save(); c.rotate(tilt); c.scale(1, .58);
    const rim = front ? "#B2BB76" : "#7B9E78";
    const green = front ? ["#9AAB5E", "#648A53", "#305D4E"] : ["#749669", "#48785C", "#2E574F"];
    outline(c, (g) => {
      g.moveTo(0, 0); g.lineTo(r * .86, r * .52);
      g.bezierCurveTo(r * .46, r * 1.15, -r * .51, r * 1.21, -r * .91, r * .46);
      g.bezierCurveTo(-r * 1.24, -r * .12, -r * .81, -r * .91, -r * .28, -r * .99);
      g.bezierCurveTo(r * .36, -r * 1.2, r * 1.02, -r * .68, r, .14 * r);
      g.lineTo(0, 0); g.closePath();
    }, linear(c, -r * .76, -r, r * .86, r * .83, green), rim, Math.max(.75, r / 35));
    const circumference = r * .93;
    for (let i = 0; i < 13; i += 1) {
      const a = .62 + i * (TAU - .54) / 13, x = Math.cos(a) * circumference, y = Math.sin(a) * circumference;
      outline(c, (g) => { g.moveTo(0, 0); g.quadraticCurveTo(x * .6 - .13 * y, y * .52 + .09 * x, x, y); }, null, i % 3 ? "#ADC48D95" : "#D0D49AAC", Math.max(.53, r * .014));
      for (let j = 1; j <= 2; j += 1) {
        const f = .31 + j * .2;
        line(c, x * f, y * f, x * (f + .08) - y * .16, y * (f + .08) + x * .16, "#9CB5877D", .54);
      }
    }
    disc(c, 0, 0, 2.8, "#BBC483");
    for (const [x, y, s] of [[-.32, -.47, .051], [.39, -.24, .062], [-.53, .19, .043]]) {
      ellipse(c, x * r, y * r, s * r, s * r * .67, "#CFF0B58C");
      disc(c, x * r - s * r * .35, y * r - .6, Math.max(.64, s * r * .3), "#F3F2CB");
    }
    c.restore();
  }

  function lotusBlossom(c, r, variant) {
    c.save(); c.scale(r / 50, r / 50);
    const flowers = variant ? ["#FFF4DD", "#EEC5B3", "#CC808E"] : ["#FFDFD5", "#DFA0AB", "#AF697D"];
    for (let band = 0; band < 3; band += 1) {
      const count = band === 2 ? 7 : 9;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count - .5) * (band === 2 ? 2.8 : 3.23);
        c.save(); c.translate(0, 6 + band * 3); c.rotate(angle);
        const height = 43 - band * 8 + (i % 3) * 3.1;
        const width = 10 + band * 2.9 + (i % 2) * 1.4;
        outline(c, (g) => {
          g.moveTo(0, 13); g.bezierCurveTo(-width * .94, 2, -width * 1.3, -height * .57, -width * .49, -height * .77);
          g.quadraticCurveTo(-width * .17, -height * 1.12, width * .2, -height);
          g.bezierCurveTo(width * .87, -height * .72, width * 1.09, -height * .33, 0, 13); g.closePath();
        }, linear(c, 0, -height, 0, 14, [flowers[0], flowers[1], flowers[2]]), "#FDE0D29E", .72);
        outline(c, (g) => { g.moveTo(0, 8); g.quadraticCurveTo(-width * .35, -height * .51, width * .10, -height * .85); }, null, "#E8AAB27E", .61);
        c.restore();
      }
      if (band === 1) {
        ellipse(c, 0, -11, 17, 7, "#CCA053");
        for (let j = 0; j < 26; j += 1) {
          const a = j * 2.399, k = Math.sqrt(j / 26);
          const x = Math.cos(a) * 16 * k, y = -12 + Math.sin(a) * 6.5 * k;
          line(c, x * .85, y + 3.6, x, y, "#F6CF78", .82);
          disc(c, x, y, 1.13, j % 3 ? "#EFBC61" : "#FFF0A4");
        }
      }
    }
    c.restore();
  }

  function boatShape(c) {
    outline(c, (g) => {
      g.moveTo(-130, 5); g.quadraticCurveTo(-78, 15, -24, 12); g.quadraticCurveTo(65, 10, 137, -10);
      g.bezierCurveTo(118, 19, 88, 30, 48, 34); g.bezierCurveTo(-61, 45, -108, 33, -130, 5); g.closePath();
    }, linear(c, 0, -8, 0, 40, ["#A57454", "#674B41", "#3B3535"]), "#C5A071", 1.55);
    for (let row = 0; row < 4; row += 1) {
      outline(c, (g) => {
        g.moveTo(-118 + row * 5, 13 + row * 4);
        g.bezierCurveTo(-53, 29 + row * 3.3, 72, 25 + row * 2.3, 120 - row * 8, 4 + row * 4.5);
      }, null, row % 2 ? "#C08D60" : "#8D614B", .88);
    }
    for (let i = 0; i < 12; i += 1) {
      const x = -103 + i * 18, y = 17 + Math.sin(i * .23) * 9;
      line(c, x, y, x + 7, y + .2, "#D3AA7E7C", .76);
    }
    outline(c, (g) => {
      g.moveTo(-72, 10); g.bezierCurveTo(-72, -28, -56, -55, -18, -57);
      g.bezierCurveTo(9, -59, 31, -29, 33, 9); g.quadraticCurveTo(-20, 18, -72, 10); g.closePath();
    }, linear(c, -65, -46, 32, 10, ["#7D6C58", "#514C42", "#363D39"]), "#A68363", 1.08);
    for (let rib = 0; rib < 11; rib += 1) {
      const x = -65 + rib * 8.95, peak = -52 + ((rib - 5) ** 2) * .53;
      outline(c, (g) => {
        g.moveTo(x, 11); g.quadraticCurveTo(x - 9, peak * .66, x * .62 - 12, peak);
      }, null, rib % 2 ? "#A18A68" : "#84795E", .85);
    }
    for (let i = 0; i < 7; i += 1) {
      const y = -38 + i * 6;
      outline(c, (g) => { g.moveTo(-64 + (6 - i) * 2.5, y); g.quadraticCurveTo(-16, y - 9, 25 - (6 - i) * 1.6, y + 2); }, null, "#ADA07D8A", .68);
    }
    outline(c, (g) => {
      g.moveTo(-3, 8); g.bezierCurveTo(-3, -30, 27, -41, 40, 4); g.lineTo(32, 10); g.closePath();
    }, "#343936", "#84664F", .74);
    line(c, 44, 4, 114, -6, "#C9A173", 2); line(c, -119, 9, 121, -4, "#AC8055", 1);
    outline(c, (g) => { g.moveTo(82, -2); g.lineTo(86, -58); g.quadraticCurveTo(91, -69, 104, -63); }, null, "#92775C", 2.75);
    line(c, -85, 11, -132, 75, "#AF8969", 4);
    poly(c, [[-133, 70], [-154, 92], [-151, 99], [-128, 76]], "#936D56", "#B89574", .75);
  }

  function riverLamp(c, x, y, u, t) {
    place(c, x, y, u, (g) => {
      glow(g, 0, -5, 43, "#FFD48285");
      ellipse(g, 0, 3, 22, 6.1, "#A2845C");
      ellipse(g, 0, -5, 13, 6, "#E39C64");
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i += 1) {
          const a = side * (.24 + i * .259);
          g.save(); g.rotate(a);
          outline(g, (p) => { p.moveTo(0, 5); p.quadraticCurveTo(-11, -5, 0, -17 + i * 2.9); p.quadraticCurveTo(11, -6, 0, 5); },
            linear(g, 0, -14, 0, 6, ["#FFE5A3", "#DF996F", "#AD655D"]), "#FFD394", .71);
          g.restore();
        }
      }
      const flame = 3.5 + .65 * Math.sin(t * 3.2);
      ellipse(g, .5, -8, 2.35, flame, "#FFF3C3", .17 * Math.sin(t * 2.3));
      for (let row = 0; row < 6; row += 1) {
        const width = 2 + row * .99 + Math.sin(t * 2.3 + row) * 2;
        line(g, -width, 8 + row * 2.2, width, 8 + row * 2.2, row % 2 ? "#D5A273A5" : "#EEC683B0", .72);
      }
    });
  }

  function pondDragonfly(c, x, y, u, t, perched, facing) {
    place(c, x, y, u, (g) => {
      const beat = perched ? .84 + .1 * Math.sin(t * 3.1) : .29 + .71 * Math.abs(Math.sin(t * 24));
      for (const side of [-1, 1]) {
        for (const wing of [0, 1]) {
          g.save(); g.scale(side, 1); g.rotate((wing ? -.24 : .27) + beat * (wing ? -.25 : .26));
          ellipse(g, 13.5, wing ? -1 : 3, 17.6, (3.15 + wing) * beat + 1.0, wing ? "#D5E3BFAB" : "#B8DBCBAD", -.13);
          line(g, 1, 0, 27, 1.12, "#E9F0D6D4", .62);
          for (let i = 1; i <= 4; i += 1) line(g, i * 5, .36, i * 5 + 2.4, (wing ? -2 : 3) * beat, "#B3D3BAA5", .51);
          g.restore();
        }
      }
      line(g, 0, -5, 0, 23, "#7C9271", 2.4);
      for (let i = 0; i < 6; i += 1) line(g, -1.1, 4 + i * 2.4, 1.1, 4 + i * 2.4, "#D5CD93", .63);
      disc(g, -1.8, -5.5, 2, "#C6D6A1"); disc(g, 1.8, -5.5, 2, "#C6D6A1");
    }, facing, perched ? -.57 : .52 + .29 * Math.sin(t * 1.3));
  }

  function summer(env) {
    const { width: w, height: h, random, layer } = env;
    const u = unit(w, h), edge = h * .35;
    const still = layer((c) => {
      swatch(c, 0, 0, w, h, [[0, "#26364B"], [.34, "#546C6D"], [.45, "#526D70"], [1, "#2B4949"]]);
      mist(c, w, h, .66, .181, .4, .31, "#CDD6AB58");
      glow(c, w * .667, h * .189, h * .124, "#DFDCB381");
      disc(c, w * .667, h * .189, h * .032, linear(c, w * .667, h * .154, w * .669, h * .231, ["#FBF0C7", "#D7DDB9"]));
      for (let i = 0; i < 62; i += 1) {
        const x = random() * w, y = random() * edge * .91;
        disc(c, x, y, .37 + random() ** 2 * 1.13, i % 3 ? "#C6DAC1A3" : "#E1DFBAAB");
      }
      const bank = [[0, edge * .81], [w * .1, edge * .78], [w * .21, edge * .97], [w * .29, edge * .92], [w * .39, edge * .99], [w * .57, edge * .94], [w * .69, edge * .92], [w * .8, edge * .82], [w, edge * .79], [w, edge + 5], [0, edge + 5]];
      poly(c, bank, linear(c, 0, edge * .77, 0, edge, ["#496364", "#2C4E50"]));
      swatch(c, 0, edge, w, h - edge, ["#536F6D", "#3B6362", "#325652", "#254443"]);
      mist(c, w, h, .665, .405, .36, .26, "#D7D7AC4F");
      lakeMarks(c, w, edge, h, random, "#A3C1AE", "#284948", .67);
      for (let i = 0; i < 97; i += 1) {
        const side = i % 2, x = w * (side ? (.85 + random() * .19) : random() * .17), y = h * (.381 + random() * .11);
        outline(c, (g) => { g.moveTo(x, y); g.quadraticCurveTo(x + (random() - .5) * 20, y - 13, x + (random() - .5) * 22, y - 5 - random() * h * .16); },
          null, i % 3 ? "#567365" : "#799079", .68 + u * random());
      }
      for (let i = 0; i < 44; i += 1) {
        const y = edge + (.02 + random() ** 1.6 * .33) * h, x = w * (i / 44 + .014 * random());
        const depth = (y - edge) / h;
        if (i % 3 === 0 || Math.abs(x / w - .53) > .22) {
          place(c, x, y, u, (g) => lotusLeaf(g, 5 + 43 * depth + random() * 11, (random() - .5) * .79, false));
        }
      }
      pigment(c, w, h, random, ["#DAD9AE", "#BBCEAA"], ["#18343D", "#2A4651"]);
      edgeShade(c, w, h, "#101F3470");
    });
    const foreground = layer((c) => {
      const pads = [
        [-.015, .93, 99, -.21], [.081, .806, 61, .4], [.195, .9, 54, -.36], [.275, .962, 80, .11],
        [.374, .866, 37, .03], [.698, .904, 58, -.14], [.777, .771, 51, .21], [.869, .905, 84, -.26],
        [.968, .811, 68, .21], [1.016, .975, 111, -.32], [.554, .982, 44, .3]
      ];
      for (const [x, y, r, angle] of pads) {
        ellipse(c, w * x, h * y + u * 5, u * r * .97, u * r * .54, "#243E389F", angle);
        place(c, w * x, h * y, u, (g) => lotusLeaf(g, r, angle, true));
      }
      const stems = [[.077, .777, .70, 55], [.157, .847, .794, 38], [.265, .996, .902, 48], [.752, .821, .732, 39], [.899, .914, .78, 59], [.96, .821, .707, 43]];
      for (const [x, foot, bloom, r] of stems) {
        outline(c, (g) => { g.moveTo(x * w, h * foot); g.quadraticCurveTo(x * w - 12 * u, h * (foot + bloom) * .5, x * w + 8 * u, h * bloom); }, null, "#97AD75", 2.3 * u);
        place(c, w * x + 8 * u, h * bloom, u, (g) => lotusBlossom(g, r, x < .24 || x > .92));
      }
    });
    const glitter = shimmer(env, edge, .66, "#DEF1D5", 91);
    const flies = pollen(env, 36, "lotus");
    const hull = env.sprite(334, 175, (c) => {
      c.translate(167, 66);
      boatShape(c);
    });
    const lanternLight = sprite(env, 64, 64, (c) => glow(c, 0, 0, 31, "#FFC9778C"));
    const travelers = [[.266, .576, .43, .21], [.37, .739, .66, 1.9], [.73, .587, .55, 2.7], [.608, .743, .83, .93], [.831, .649, .63, 4.1]];
    function drawBoat(c, t) {
      c.drawImage(hull, -167, -66, 334, 175);
      drawSprite(c, lanternLight, 103, -51, 64, 64, 0, .85 + .14 * Math.sin(t * 1.3));
      place(c, 104, -51, .205, (g) => silkPaperLantern(g, t + 1, "wax"));
    }
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h);
      glitter(c, t);
      const bx = w * .542 + Math.sin(t * .29) * u * 23, by = h * .559 + Math.sin(t * .83) * u * 4.1;
      const lean = -.028 + Math.sin(t * .86) * .034;
      c.save(); c.translate(bx, by + u * 25); c.scale(1, -.27); c.globalAlpha = .23;
      place(c, 0, 0, u * 1.07, (g) => drawBoat(g, t), 1, lean); c.restore();
      place(c, bx, by, u * 1.07, (g) => drawBoat(g, t), 1, lean);
      for (let i = 0; i < 4; i += 1) {
        const p = mod(t * .414 + i / 4, 1);
        ring(c, bx + 68 * u, by + u * 26, u * (52 + p * 81), u * (3 + p * 9), "#BCD5BB", .40 * Math.sin(p * Math.PI), 1, 0);
      }
      for (const [x, y, scale, phase] of travelers) {
        const px = w * x + Math.sin(t * .48 + phase) * 23 * u, py = h * y + Math.cos(t * .68 + phase) * 5 * u;
        riverLamp(c, px, py, u * scale, t + phase);
        const a = mod(t * .58 + phase, 1);
        ring(c, px, py + 4 * u, (13 + a * 21) * u * scale, (4 + a * 6) * u * scale, "#FFE0A6", .38 * Math.sin(a * Math.PI));
      }
      c.drawImage(foreground, 0, 0, w, h);
      flies(c, t);
      const fly = mod(t * .137 + .17, 1);
      const excursion = fly > .42 ? Math.sin((fly - .42) / .58 * Math.PI) : 0;
      pondDragonfly(c, w * (.752 - .17 * excursion) + u * 8, h * (.73 - .18 * excursion) - 18 * u,
        u * .82, t, excursion < .01, 1);
      pondDragonfly(c, w * .233 + Math.sin(t * .94 + 1) * w * .093, h * .63 + Math.sin(t * 1.24) * h * .045,
        u * .56, t + 1.7, false, -1);
    };
  }

  function roofSweep(c, x, y, w, r, skin, rim, snow = false) {
    c.save(); c.translate(x, y);
    function top(g) {
      g.moveTo(-w * .5, -r * .26);
      g.bezierCurveTo(-w * .32, -r * .10, -w * .22, -r * .56, -w * .102, -r);
      g.quadraticCurveTo(0, -r * 1.03, w * .103, -r);
      g.bezierCurveTo(w * .254, -r * .56, w * .37, -r * .091, w * .5, -r * .26);
    }
    outline(c, (g) => {
      top(g);
      g.quadraticCurveTo(w * .49, -r * .03, w * .39, r * .075);
      g.quadraticCurveTo(0, r * .13, -w * .39, r * .075);
      g.quadraticCurveTo(-w * .49, -r * .03, -w * .5, -r * .26); g.closePath();
    }, linear(c, 0, -r, 0, r * .23, skin), rim, Math.max(1, w * .0049));
    for (let i = -14; i <= 14; i += 1) {
      const p = i / 14, farX = p * w * .113, bottomX = p * w * .465;
      const y1 = -r + Math.abs(p) ** 1.37 * r * .29;
      const y2 = Math.abs(p) ** 5 * -r * .135 + r * .045;
      outline(c, (g) => {
        g.moveTo(farX, y1);
        g.bezierCurveTo(farX * 1.62, y1 + r * .32, bottomX * .75, y2 - r * .13, bottomX, y2);
      }, null, rim + (i % 2 ? "89" : "4C"), Math.max(.65, w / (i % 2 ? 483 : 619)));
      if (i % 2 === 0) ellipse(c, bottomX, y2 + w * .008, w * .009, w * .0052, skin[0], p * -.17);
    }
    if (snow) {
      outline(c, (g) => {
        top(g);
        g.bezierCurveTo(w * .374, -r * .02, w * .294, -r * .34, w * .233, -r * .38);
        g.bezierCurveTo(w * .153, -r * .43, w * .159, -r * .68, w * .083, -r * .73);
        g.bezierCurveTo(-w * .03, -r * .89, -w * .106, -r * .71, -w * .143, -r * .63);
        g.bezierCurveTo(-w * .211, -r * .46, -w * .29, -r * .21, -w * .36, -r * .18);
        g.quadraticCurveTo(-w * .43, -r * .18, -w * .5, -r * .26); g.closePath();
      }, linear(c, 0, -r, 0, -r * .26, ["#E9E9DE", "#CEDCDD", "#ACBFC5"]), "#DEE6E5", 1.25);
    }
    outline(c, (g) => {
      g.moveTo(-w * .5, -r * .23); g.quadraticCurveTo(-w * .44, r * .124, 0, r * .11);
      g.quadraticCurveTo(w * .43, r * .13, w * .5, -r * .23);
    }, null, rim, w * .0065);
    c.restore();
  }

  function teaService(c, size, shades) {
    c.save(); c.scale(size, size);
    const [cream, body, dark, trim] = shades;
    ellipse(c, -7, 13, 37, 7.2, "#624A4278");
    ellipse(c, 0, 8, 24, 7.2, trim);
    outline(c, (g) => {
      g.moveTo(14, -10); g.bezierCurveTo(33, -35, 46, 5, 17, 8);
    }, null, dark, 5);
    outline(c, (g) => { g.moveTo(16, -10); g.bezierCurveTo(34, -30, 42, 0, 20, 4); }, null, trim, 1.44);
    outline(c, (g) => {
      g.moveTo(-18, -3); g.bezierCurveTo(-32, -7, -32, -22, -44, -23);
      g.quadraticCurveTo(-38, -18, -38, -12); g.quadraticCurveTo(-39, -4, -17, 6); g.closePath();
    }, linear(c, -36, -22, -20, 6, [cream, body, dark]), trim, .8);
    ellipse(c, -1, -6, 23, 15.6, linear(c, -11, -18, 17, 10, [cream, body, dark]), .039);
    ellipse(c, -2.5, -19.2, 16.3, 4.6, body);
    outline(c, (g) => {
      g.moveTo(-18, -19); g.quadraticCurveTo(-3, -30, 13, -21); g.quadraticCurveTo(0, -16, -18, -19);
    }, linear(c, 0, -28, 0, -18, [cream, body]), dark, .76);
    disc(c, -3, -26, 3.2, body); disc(c, -3.9, -26.8, 1.15, cream);
    for (let i = 0; i < 5; i += 1) {
      outline(c, (g) => {
        const y = -8 + i * 3.1;
        g.moveTo(-19 + i, y); g.quadraticCurveTo(0, y + 2.4, 16 - i * 1.6, y + .1);
      }, null, trim + "84", .58);
    }
    for (const [x, y, r] of [[45, 16, 11], [-43, 20, 9]]) {
      ellipse(c, x, y + 3.5, r * 1.38, 4.1, cream);
      outline(c, (g) => {
        g.moveTo(x - r, y - 4); g.quadraticCurveTo(x - r * .86, y + 5, x, y + 5);
        g.quadraticCurveTo(x + r * .89, y + 5, x + r, y - 4); g.closePath();
      }, linear(c, x - r, y, x + r, y + 4, [cream, body, dark]), trim, .64);
      ellipse(c, x, y - 4, r, 2.95, cream);
      ellipse(c, x, y - 3.85, r * .77, 1.96, "#986E47");
      ellipse(c, x - r * .16, y - 4.14, r * .44, .42, "#D7A76E");
    }
    c.restore();
  }

  function vapor(c, x, y, u, t, variant) {
    const chimney = variant === "chimney";
    const width = chimney ? 67 : 27, climb = chimney ? 105 : 63;
    c.save(); c.translate(x, y); c.scale(u, u); c.lineCap = "round";
    if (chimney) {
      for (let j = 0; j < 10; j += 1) {
        const p = mod(t * .16 + j / 10, 1);
        const px = -10 + p * width * 1.2 + Math.sin(p * 7.2 + t * .65) * (3 + p * 8);
        const py = -p * climb * 1.21;
        const r = 7 + p * 23;
        c.globalAlpha = Math.sin(p * Math.PI) * .4;
        c.save(); c.translate(px, py); c.rotate(p * .7); c.scale(1.34, .72);
        glow(c, 0, 0, r, "#EFF1E1A8"); c.restore();
      }
    }
    for (let i = 0; i < (chimney ? 5 : 7); i += 1) {
      const p = mod(t * (chimney ? .11 : .24) + i * .167, 1);
      const dx = chimney ? p * 61 : p * 11 * Math.sin(i);
      const dy = -p * climb, bend = Math.sin(t * .69 + i * .80 + p * 5.8) * (width * .42 + p * 8);
      c.globalAlpha = Math.sin(p * Math.PI) * (chimney ? .31 : .56);
      outline(c, (g) => {
        g.moveTo(dx * .5, dy * .61);
        g.bezierCurveTo(dx * .7 - bend, dy - climb * .1, dx * 1.14 + bend, dy - climb * .38, dx + Math.sin(t + i + p) * width * .36, dy - climb * .47);
      }, null, linear(c, 0, dy - climb * .49, 0, dy * .61, ["#E3ECE600", "#F6F4E7D8", "#E9E7D04F"]), (chimney ? 5.5 : 3.6) + p * (chimney ? 8.3 : 3.1));
    }
    c.restore();
  }

  function creekPath(c, w, h) {
    c.beginPath(); c.moveTo(w * .674, h * .338);
    c.bezierCurveTo(w * .766, h * .391, w * .791, h * .467, w * .716, h * .544);
    c.bezierCurveTo(w * .646, h * .611, w * .647, h * .67, w * .782, h * .727);
    c.bezierCurveTo(w * .868, h * .762, w * .985, h * .832, w * 1.09, h);
    c.lineTo(w * .10, h);
    c.bezierCurveTo(w * .264, h * .903, w * .554, h * .849, w * .572, h * .759);
    c.bezierCurveTo(w * .581, h * .709, w * .493, h * .662, w * .503, h * .599);
    c.bezierCurveTo(w * .519, h * .52, w * .697, h * .481, w * .641, h * .404);
    c.quadraticCurveTo(w * .619, h * .36, w * .628, h * .337); c.closePath();
  }

  function pavilion(c, x, y, u, random) {
    place(c, x, y, u, (g) => {
      const beam = "#704C40", lit = "#B9845E", dark = "#4A3B38";
      poly(g, [[-242, 44], [52, 52], [208, 117], [-187, 113]], linear(g, -164, 36, 119, 107, ["#99816C", "#C9A47C", "#886E58"]), "#755D4E", 2);
      poly(g, [[-187, 113], [208, 117], [199, 138], [-178, 132]], "#846958", "#755A50", 1);
      for (let rail = 0; rail < 10; rail += 1) {
        line(g, -232 + rail * 28, 51, -180 + rail * 40, 113, "#8B6E5591", 1.38);
      }
      for (const [ax, ay, bx, by] of [[-162, 34, 26, 40], [25, 40, 151, 87]]) {
        line(g, ax, ay - 45, bx, by - 45, lit, 4.6);
        line(g, ax, ay - 12, bx, by - 12, beam, 4);
        for (let i = 0; i < 15; i += 1) {
          const v = i / 15, tx = ax + v * (bx - ax), ty = ay + v * (by - ay);
          const ox = ax + (v + 1 / 15) * (bx - ax);
          line(g, tx, ty - 44, tx, ty - 13, beam, 2.63);
          if (i % 2 === 0) poly(g, [[tx + 1, ty - 33], [(tx + ox) / 2, ty - 42], [ox + 1, ty - 33], [(tx + ox) / 2, ty - 23]], null, "#A27354", .93);
        }
      }
      for (const [px, top, base, width] of [[-188, -158, 93, 22], [114, -141, 104, 18], [-17, -135, 82, 14]]) {
        g.fillStyle = linear(g, px - width, top, px + width, top, [dark, lit, beam, dark]);
        g.fillRect(px - width / 2, top, width, base - top);
        for (let row = 0; row < 9; row += 1) {
          const x = px + (random() - .5) * width * .67, y = top + random() * (base - top - 9);
          line(g, x, y, x + .9, y + 8 + random() * 18, "#E4AE795E", .83);
        }
        g.fillStyle = "#674E42"; g.fillRect(px - width * .7, base - 6, width * 1.4, 10);
        poly(g, [[px - width * .69, top + 13], [px - width * .56, top - 15], [px + width * .56, top - 15], [px + width * .7, top + 13]], beam, lit, 1.1);
      }
      poly(g, [[-246, -163], [2, -183], [187, -128], [-24, -114], [-227, -134]], "#67463B", "#BA8962", 2);
      for (let i = 0; i < 16; i += 1) {
        const v = i / 16, x = -200 + v * 358, y = -144 - Math.sin(v * Math.PI) * 22 + v * 18;
        poly(g, [[x - 6, y], [x + 9, y - 3], [x + 12, y + 9], [x - 3, y + 12]], "#8F5F48", "#C7925E", .82);
      }
      roofSweep(g, -47, -155, 499, 131, ["#9A7A62", "#65584D", "#594B47", "#483D3B"], "#C4946D");
      outline(g, (p) => {
        p.moveTo(-142, -264); p.quadraticCurveTo(-55, -291, 35, -279); p.quadraticCurveTo(86, -295, 110, -314);
        p.quadraticCurveTo(112, -295, 86, -284);
      }, null, "#72564B", 5.5);
      star(g, -51, -289, 6, "#BB9366", 6, .55);
      g.fillStyle = "#744F42"; g.fillRect(-100, 28, 96, 10);
      line(g, -92, 35, -93, 61, "#6B4A40", 4); line(g, -9, 35, -11, 62, "#6B4A40", 4);
      place(g, -52, 26, .38, (t) => teaService(t, 1, ["#F0D7B6", "#AE8266", "#715B50", "#C89B79"]));
    });
  }

  function branch(c, x, y, u, rotation, flip, random, kind) {
    place(c, x, y, u, (g) => {
      const snowy = kind === "plum", golden = kind === "osmanthus";
      const bark = snowy ? "#604D52" : golden ? "#7D6851" : "#654842";
      const highlight = snowy ? "#E6E6DB" : golden ? "#A98961" : "#AB7258";
      const tips = [[22, 113], [54, 90], [93, 106], [132, 109], [183, 107], [224, 72], [249, 64], [287, 41], [319, 72], [363, 58], [401, 21], [309, -12], [197, -8], [170, 43], [96, 46]];
      function stem(a, b, d, e, weight) {
        g.lineCap = "round";
        outline(g, (p) => { p.moveTo(...a); p.bezierCurveTo(...b, ...d, ...e); }, null, bark, weight);
        g.save(); g.translate(0, -weight * .28);
        outline(g, (p) => { p.moveTo(...a); p.bezierCurveTo(...b, ...d, ...e); }, null, highlight, weight * (snowy ? .33 : .21));
        if (snowy && weight > 7) {
          g.globalAlpha = .55; g.translate(0, -weight * .12);
          outline(g, (p) => { p.moveTo(...a); p.bezierCurveTo(...b, ...d, ...e); }, null, "#F3F0E5", weight * .18);
        }
        g.restore();
      }
      stem([-30, 88], [80, 155], [213, 84], [333, 37], 26);
      stem([102, 110], [175, 135], [262, 117], [352, 71], 12);
      stem([48, 117], [66, 74], [101, 44], [188, -.3], 11.5);
      stem([220, 79], [301, 88], [373, 61], [412, 20], 8.2);
      stem([169, 94], [197, 64], [198, 17], [228, -14], 8.6);
      stem([258, 66], [274, 43], [286, 14], [315, -16], 5.7);
      tips.forEach(([tx, ty], index) => {
        const side = index % 3 === 0 ? -1 : 1;
        const ex = tx + 22 + random() * 34, ey = ty + side * (22 + random() * 39);
        stem([tx - 12, ty], [tx + 11, ty + side * 6], [ex - 12, ey - side * 7], [ex, ey], 1.6 + random() * 3.4);
        const amount = snowy ? 10 : golden ? 14 : 21;
        for (let j = 0; j < amount; j += 1) {
          const f = random(), a = random() * TAU, spread = random() ** .71 * (snowy ? 24 : 39);
          const x = tx * (1 - f) + ex * f + Math.cos(a) * spread;
          const y = ty * (1 - f) + ey * f + Math.sin(a) * spread * .68;
          g.globalAlpha = .57 + random() * .43;
          if (snowy) {
            const r = 3.2 + random() ** 1.45 * 9;
            if (j % 4 === 0) {
              ellipse(g, x, y, r * .54, r * .38, j % 2 ? "#B74165" : "#B45863", a);
              line(g, x - 3, y + 3, x, y, "#847060", .65);
            } else {
              const colors = j % 2 ? ["#F0A0A1", "#B94565", "#F7D089"] : ["#F9CBC1", "#CB5C70", "#EAC783"];
              flower(g, x, y, r, a, ...colors);
            }
          } else if (golden) {
            if (j % 4 === 0) {
              leaf(g, x, y, 8 + random() * 7, a, "bamboo", ["#C8AD68", "#778352", "#E0C583"]);
            } else {
              for (let k = 0; k < 3; k += 1) {
                const aa = k * TAU / 3 + a;
                flower(g, x + Math.cos(aa) * 4, y + Math.sin(aa) * 4, 2.7 + random() * 2.1, a, "#FBE3A1", "#DAA250", "#AD7849");
              }
            }
          } else {
            const r = 5 + random() ** 1.3 * 13;
            const colors = j % 3 ? ["#DE845E", "#A9474D", "#EFB08B"] : ["#F4A269", "#BD5C43", "#F3CE98"];
            leaf(g, x, y, r, a, "maple", colors);
          }
        }
        g.globalAlpha = 1;
      });
    }, flip, rotation);
  }

  function autumnFall(env, u) {
    const { width: w, height: h, random } = env;
    const atlas = [
      sprite(env, 42, 42, (c) => leaf(c, 0, 6, 14, 0, "maple", ["#F5A17D", "#BA484E", "#F1BD89"])),
      sprite(env, 42, 42, (c) => leaf(c, 0, 6, 13, -.16, "maple", ["#EA9C5C", "#B3584A", "#EABD85"])),
      sprite(env, 27, 27, (c) => flower(c, 0, 0, 8, .4, "#F8E3A7", "#CE9B54", "#C58B55"))
    ];
    const items = Array.from({ length: 26 }, (_, i) => ({
      x: random(), y: .03 + random() * .2, v: .087 + random() * .04,
      toX: .63 + random() * .18, toY: .763 + random() * .2, i,
      phase: random(), size: u * (7 + random() ** 1.72 * 27), offset: random() * TAU
    }));
    return (c, t) => {
      for (const p of items) {
        const age = mod(t * p.v + p.phase, 1);
        const a = clamp(age / .84), contact = clamp((age - .84) / .16);
        const x = w * (p.x * (1 - a) + p.toX * a) + Math.sin(t * 1.11 + p.offset) * 22 * u * Math.sin(a * Math.PI);
        const y = h * (p.y + (p.toY - p.y) * a) + Math.sin(p.offset + t * 1.55) * 9 * u * Math.sin(a * Math.PI);
        const width = p.size * (.29 + Math.abs(Math.cos(t * 1.6 + p.offset)) * .71);
        if (age < .965) drawSprite(c, atlas[p.i % 3], x, y, width, p.size, t * .59 + p.offset, .91 * (1 - contact));
        if (age > .84 && p.i % 3 !== 2) {
          ring(c, w * p.toX, h * p.toY, (4 + contact * 27) * u, (1.4 + contact * 7) * u, "#F4DAB0", .52 * Math.sin(contact * Math.PI), .91, p.offset);
        }
      }
    };
  }

  function autumn(env) {
    const { width: w, height: h, random, layer, sprite: createSprite } = env;
    const u = unit(w, h), lanternX = w * .269, lanternY = h * .448;
    const ground = layer((c) => {
      swatch(c, 0, 0, w, h, ["#C6A594", "#E4BD8E", "#EFC999", "#A77C62"]);
      mist(c, w, h, .705, .327, .63, .53, "#FFE3AAA6");
      for (let band = 0; band < 4; band += 1) {
        const sy = h * (.302 + band * .068);
        const contour = Array.from({ length: 100 }, (_, i) => {
          const vx = w * i / 99;
          return [vx, sy + Math.sin(i * (.15 + band * .015) + band) * h * .03 - random() * h * .018];
        });
        const shades = [["#BEA18D", "#CDA58A"], ["#B8967C", "#C39A77"], ["#AA876B", "#B9946E"], ["#9B795F", "#B48B69"]][band];
        poly(c, [...contour, [w, h], [0, h]], linear(c, 0, sy - h * .08, 0, h, shades));
      }
      for (let i = 0; i < 270; i += 1) {
        const x = random() * w, y = h * (.31 + random() ** 1.47 * .67), r = u * (1.5 + random() ** 2 * 14);
        ellipse(c, x, y, r * (1.2 + random()), r * .5, ["#C39765", "#955F52", "#AD805D", "#C9A875", "#8F6E5F"][i % 5], (random() - .5) * .6);
      }
      creekPath(c, w, h);
      c.fillStyle = linear(c, 0, h * .34, w * .2, h, ["#C2A98A", "#A8A58A", "#878F84", "#657873"]);
      c.fill(); c.strokeStyle = "#C6AA82"; c.lineWidth = 2.9 * u; c.stroke();
      c.save(); creekPath(c, w, h); c.clip();
      mist(c, w, h, .63, .55, .38, .33, "#F8CE998C");
      lakeMarks(c, w, h * .35, h, random, "#FAD9AA", "#8E6F64", .625);
      c.restore();
      for (let i = 0; i < 98; i += 1) {
        const x = w * random(), y = h * (.59 + random() * .41);
        if ((x > w * .37 && x < w * .86) || (y > h * .85 && x > w * .31 && x < w * .99)) continue;
        const r = u * (3.2 + random() ** 2 * 17);
        ellipse(c, x, y, r * 1.38, r * .49, i % 2 ? "#AA8B71" : "#94775F", -.23 + random() * .56);
        ellipse(c, x - r * .2, y - r * .18, r * .76, r * .17, "#D6AA7E9E");
      }
      pigment(c, w, h, random, ["#F5DABA", "#ECD0AC"], ["#72554E", "#8B655A"]);
      edgeShade(c, w, h, "#6C49466B");
    });
    const foreground = layer((c) => {
      pavilion(c, w * .152, h * .593, u * 1.07, random);
      branch(c, -w * .046, -h * .079, u * 1.18, .12, 1, random, "maple");
      branch(c, w * 1.031, -h * .058, u * 1.12, -.167, -1, random, "maple");
      branch(c, w * .936, h * .143, u * .70, .18, -1, random, "osmanthus");
    });
    const water = shimmer(env, h * .34, .63, "#F9D7A7");
    const leaves = autumnFall(env, u);
    const lanternHalo = createSprite(100, 100, (c) => glow(c, 50, 50, 49, "#FFBF7599"));
    return (c, t) => {
      c.drawImage(ground, 0, 0, w, h);
      c.save(); creekPath(c, w, h); c.clip(); water(c, t); c.restore();
      c.drawImage(foreground, 0, 0, w, h);
      drawSprite(c, lanternHalo, lanternX, lanternY, u * 83, u * 91, 0, .52 + .08 * Math.sin(t * 1.34));
      place(c, lanternX, lanternY, u * .61, (g) => silkPaperLantern(g, t + .7));
      vapor(c, w * .152 - 55 * u, h * .593 + 22 * u, u * .32, t, "tea");
      leaves(c, t);
    };
  }

  function latticeWindow(c, x, y, w, h, tint, lit = true) {
    const trim = tint || "#80594C", inner = "#6E4C47";
    c.save(); c.translate(x, y);
    c.fillStyle = linear(c, 0, -4, w, h + 6, [trim, "#503D43"]);
    c.fillRect(-6, -5, w + 12, h + 11);
    if (lit) {
      c.fillStyle = radial(c, w * .42, h * .43, Math.max(w, h) * .695, ["#FFE2A1", "#F7AE67", "#A96353", "#8B514D"]);
    } else {
      c.fillStyle = linear(c, 0, 0, w, h, ["#9A8880", "#736369", "#504B55"]);
    }
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#D29969"; c.lineWidth = 1.3;
    c.strokeRect(1, 1, w - 2, h - 2);
    for (const x0 of [w * .25, w * .50, w * .75]) {
      line(c, x0, 0, x0, h, inner, Math.max(1.1, w * .024));
      line(c, x0 + w * .012, 0, x0 + w * .012, h, "#BF855C", .81);
    }
    for (const y0 of [h * .22, h * .48, h * .75]) {
      line(c, 0, y0, w, y0, inner, Math.max(1.2, h * .024));
      for (let i = 0; i < 4; i += 1) {
        const cx = w * (i * .25 + .125);
        const r = Math.min(w / 11.5, h / 11.5);
        poly(c, [[cx - r, y0], [cx, y0 - 1.17 * r], [cx + r, y0], [cx, y0 + 1.17 * r]], null, "#815547", Math.max(.66, r * .17));
      }
    }
    c.fillStyle = linear(c, 0, h, 0, h + 7, ["#B07F64", "#755447"]);
    c.fillRect(-7, h, w + 14, 7);
    c.restore();
  }

  function courtyardHouse(c, w, h, u, random) {
    const wallLeft = w * -.065, wallRight = w * .735, wallTop = h * .363, base = h * .732;
    const houseW = wallRight - wallLeft;
    c.fillStyle = linear(c, wallLeft, wallTop, wallRight, base, ["#ACAAA0", "#CCC3AD", "#9D9E95", "#818F91"]);
    c.fillRect(wallLeft, wallTop, houseW, base - wallTop);
    for (let i = 0; i < 185; i += 1) {
      const x = wallLeft + random() * houseW, y = wallTop + random() * (base - wallTop);
      c.fillStyle = i % 3 ? "#928E8554" : "#E3D8B858";
      c.fillRect(x, y, 1 + random() * 4, .72 + random() * 1.35);
    }
    const lower = linear(c, 0, base - 39 * u, 0, base, ["#A4AAA6", "#758789"]);
    c.fillStyle = lower; c.fillRect(wallLeft, base - 38 * u, houseW, 38 * u);
    for (let row = 0; row < 4; row += 1) {
      const y = base - (row + 1) * 9 * u;
      line(c, wallLeft, y, wallRight, y, "#656F747D", .76);
      for (let x = wallLeft + (row % 2) * 17 * u; x < wallRight; x += 34 * u) line(c, x, y, x, y + 9 * u, "#6F797D77", .73);
    }
    const windowsH = .196 * h;
    for (let i = 0; i < 3; i += 1) {
      const x = w * (.08 + i * .16), y = h * (.437 + i * .007), ww = w * .122;
      mist(c, w, h, (x + ww * .5) / w, (y + windowsH * .5) / h, .19, .18, "#F3BA706B");
      latticeWindow(c, x, y, ww, windowsH, "#9A6E59", true);
      line(c, x - 14 * u, y - 25 * u, x - 14 * u, base, "#766057", 2.6 * u);
    }
    const doorX = w * .58, doorW = w * .12;
    c.fillStyle = linear(c, doorX, wallTop, doorX + doorW, base, ["#816254", "#9D7159", "#694D48"]);
    c.fillRect(doorX, h * .419, doorW, base - h * .419);
    for (let i = 1; i < 7; i += 1) line(c, doorX + i * doorW / 7, h * .42, doorX + i * doorW / 7, base - 2, "#614F4B", .83);
    latticeWindow(c, doorX + doorW * .18, h * .461, doorW * .64, h * .118, "#A27860", true);
    disc(c, doorX + doorW * .44, h * .639, 2.5 * u, "#D6B181"); disc(c, doorX + doorW * .55, h * .639, 2.5 * u, "#D6B181");
    c.fillStyle = "#6A6D6C"; c.fillRect(wallLeft, wallTop - 13 * u, houseW, 19 * u);
    for (let i = 0; i < 32; i += 1) {
      const x = wallLeft + (i + .5) * houseW / 32;
      c.fillStyle = "#8E7A69"; c.fillRect(x, wallTop - 12 * u, 8 * u, 12 * u);
    }
    roofSweep(c, w * .267, wallTop - 9 * u, w * .988, Math.min(w * .23, h * .204), ["#748995", "#5F7481", "#4F6574", "#414E61"], "#8797A1", true);
    roofSweep(c, w * .623, h * .338, w * .384, Math.min(w * .1, h * .109), ["#83949B", "#607783", "#456073"], "#899FA8", true);
    const threshold = base + 7 * u;
    for (let level = 0; level < 3; level += 1) {
      const dx = level * 11 * u, y = threshold + level * 9 * u;
      poly(c, [[doorX - dx, y], [doorX + doorW + dx, y], [doorX + doorW + dx + 9 * u, y + 8 * u], [doorX - dx - 9 * u, y + 8 * u]],
        level % 2 ? "#A5AFAB" : "#B8C0B7", "#798D90", .9);
    }
  }

  function stoneTable(c, x, y, u) {
    place(c, x, y, u, (g) => {
      ellipse(g, 0, 62, 81, 14, "#60767D70", -.07);
      poly(g, [[-36, 20], [-24, 13], [23, 13], [36, 20], [31, 58], [-26, 61]],
        linear(g, -35, 24, 35, 54, ["#AAAFA7", "#919E9F", "#697E85"]), "#879796", .93);
      for (let i = 0; i < 13; i += 1) line(g, -25 + i * 4.45, 37 + i % 3 * 4, -24 + i * 4.2, 54, i % 2 ? "#73878A" : "#ABB3AF", .89);
      outline(g, (p) => {
        p.moveTo(-78, -2); p.bezierCurveTo(-72, 29, 73, 33, 79, 0); p.quadraticCurveTo(12, -32, -78, -2);
      }, linear(g, 0, -12, 0, 27, ["#BBC4BF", "#91A2A5", "#657D86"]), "#819398", 1.24);
      ellipse(g, 0, -2, 79, 20, linear(g, -75, -21, 62, 20, ["#E1E4D8", "#B9C6C1", "#98ABAD"]), -.026);
      const specks = rng(741);
      for (let i = 0; i < 80; i += 1) {
        const a = specks() * TAU, r = Math.sqrt(specks());
        disc(g, Math.cos(a) * 72 * r, Math.sin(a) * 16 * r - 2, .25 + specks() * .65, i % 3 ? "#859EA176" : "#E7E8DBA6");
      }
      ellipse(g, -7, -2, 52, 12, "#C4AA857F");
      place(g, 0, -3, .71, (p) => teaService(p, 1, ["#E1C9A5", "#9F7F64", "#645B55", "#D7B58A"]));
    });
  }

  function winter(env) {
    const { width: w, height: h, random, layer } = env;
    const u = unit(w, h), tx = w * .694, ty = h * .806;
    const still = layer((c) => {
      swatch(c, 0, 0, w, h, ["#5D7288", "#9BAAB0", "#C6CDC4", "#D1D7CC"]);
      mist(c, w, h, .65, .369, .62, .52, "#E3E8D179");
      for (let i = 0; i < 16; i += 1) {
        const x = w * (.686 + i / 16 * .31), y = h * (.644 + random() * .055);
        pine(c, x, y, u * (.29 + random() * .65), .83, ["#7E9695", "#8C9E99", "#B0B9AF", "#E2E6D9", "#D3DFD4"], true, 235 + i * 18);
      }
      c.fillStyle = linear(c, 0, h * .573, 0, h, ["#D7DED0", "#C5D1CB", "#ABBEC0", "#8EA6AE"]);
      c.fillRect(0, h * .567, w, h * .433);
      for (let i = 0; i < 32; i += 1) {
        const x = w * random(), y = h * (.611 + random() * .389);
        const a = (.014 + random() ** 2 * .093) * w, b = (.005 + random() * .012) * h;
        ellipse(c, x, y, a, b, ["#ACBEBE90", "#DCE3D288", "#C2D0C687", "#8FA6AE6D"][i % 4], (random() - .5) * .24);
      }
      courtyardHouse(c, w, h, u, random);
      const stepping = [[.55, .772, .034, .009], [.533, .812, .046, .011], [.478, .866, .053, .013], [.408, .925, .068, .017], [.301, .987, .092, .021]];
      stepping.forEach(([x, y, a, b], i) => {
        ellipse(c, x * w, (y + .005) * h, a * w, b * h, "#81979B8F", -.14);
        ellipse(c, x * w, y * h, a * w, b * h, linear(c, x * w, (y - b) * h, x * w, (y + b) * h, ["#D9DED0", "#B0C1BC", "#98ACAC"]), -.14);
        if (i % 2) line(c, (x - a * .25) * w, y * h, (x + a * .5) * w, (y - .005) * h, "#95AAA9", .75);
      });
      mist(c, w, h, .63, .717, .30, .13, "#E8BC7A57");
      stoneTable(c, tx, ty, u * 1.13);
      branch(c, w * 1.058, h * .245, u * 1.34, -.227, -1, random, "plum");
      pigment(c, w, h, random, ["#F2EDDC", "#DCE5DA"], ["#4D6478", "#748B96"]);
      edgeShade(c, w, h, "#50627864");
    });
    const snow = petals(env, 79, true, [["#E9F6EB", "#D5E2E1"], ["#FDF0D8", "#DFE8E1"], ["#CCDFE2", "#E3E9E2"]]);
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h);
      vapor(c, tx - 4 * u, ty - 21 * u, u * 1.07, t + .64, "tea");
      vapor(c, tx + 37 * u, ty + 4 * u, u * .65, t + 2.2, "tea");
      snow(c, t);
    };
  }

  function logCabin(c, random) {
    const face = [[-155, -105], [-34, -231], [85, -105], [85, 0], [-155, 0]];
    const flank = [[85, -105], [170, -127], [170, -27], [85, 0]];
    poly(c, flank, linear(c, 75, -108, 170, -36, ["#9A6756", "#7A564D", "#624854"]), "#644A48", 1.3);
    poly(c, face, linear(c, -160, -164, 90, 0, ["#896552", "#B48060", "#8A6458", "#76534E"]), "#B28565", 1.6);
    c.save();
    outline(c, (g) => {
      g.moveTo(...face[0]); face.slice(1).forEach((p) => g.lineTo(...p)); g.closePath();
    });
    c.clip();
    for (let i = 0; i < 25; i += 1) {
      const y = -221 + i * 9.5;
      c.fillStyle = linear(c, 0, y, 0, y + 8, i % 2 ? ["#C09270", "#96684F", "#8F6351"] : ["#BB8A65", "#A57357", "#85604F"]);
      c.fillRect(-157, y, 245, 8.42);
      line(c, -155, y + 8.8, 87, y + 8.8, "#664A4790", .9);
      for (let grain = 0; grain < 6; grain += 1) {
        const x = -158 + random() * 237;
        line(c, x, y + 2.2 + random() * 3.1, x + 9 + random() * 25, y + 4, grain % 2 ? "#DCAB805E" : "#74554E69", .57);
      }
      if (i % 3 === 0) ellipse(c, -156, y + 4, 5.3, 4.1, "#A5785B");
    }
    c.restore();
    for (let i = 0; i < 12; i += 1) {
      const y = -110 + i * 9.6;
      line(c, 85, y, 170, y - 24.3, i % 2 ? "#B17B62" : "#604A4B", 1.31);
    }
    place(c, 99, -218, 1, (g) => {
      poly(g, [[-14, 82], [-14, -19], [11, -23], [23, -16], [23, 72]], linear(g, -17, -15, 23, 82, ["#9B8673", "#77685E", "#605763"]), "#A18B76", 1.12);
      for (let i = 0; i < 7; i += 1) {
        const y = -13 + i * 8;
        line(g, -13, y, 22, y - 1.8, "#A49581", .83);
        line(g, i % 2 ? -3 : 8, y, i % 2 ? -3 : 8, y + 7, "#8D8379", .73);
      }
      poly(g, [[-20, -20], [-18, -26], [12, -29], [28, -22], [27, -17], [11, -19]], "#5A555C", "#C1BCAB", .93);
      outline(g, (p) => {
        p.moveTo(-20, -23); p.quadraticCurveTo(-13, -31, 1, -31); p.quadraticCurveTo(18, -35, 29, -22);
        p.quadraticCurveTo(17, -20, 11, -24); p.quadraticCurveTo(-4, -20, -20, -23);
      }, "#E2E6DA", "#EDEBDD", 1.2);
    });
    poly(c, [[-171, -104], [-34, -228], [103, -108], [185, -130], [41, -253], [-33, -236]],
      linear(c, -148, -240, 150, -104, ["#7A7A7B", "#626979", "#59606B"]), "#A9ACA7", 1.5);
    outline(c, (g) => {
      g.moveTo(-177, -107); g.bezierCurveTo(-129, -145, -85, -197, -42, -235);
      g.quadraticCurveTo(-18, -250, 42, -257); g.bezierCurveTo(88, -237, 147, -167, 191, -132);
      g.quadraticCurveTo(188, -122, 176, -123);
      g.bezierCurveTo(162, -129, 150, -113, 136, -119);
      g.bezierCurveTo(119, -118, 120, -103, 102, -104);
      g.quadraticCurveTo(73, -121, 52, -156); g.bezierCurveTo(19, -188, -10, -214, -33, -225);
      g.bezierCurveTo(-64, -212, -94, -181, -109, -157);
      g.quadraticCurveTo(-122, -154, -135, -136); g.quadraticCurveTo(-156, -104, -177, -107); g.closePath();
    }, linear(c, -34, -255, 87, -99, ["#EBEADF", "#D8E3E0", "#B3C1C9", "#A7B8BF"]), "#DEE5DD", 1.7);
    outline(c, (g) => {
      g.moveTo(-37, -235); g.quadraticCurveTo(36, -246, 73, -208); g.quadraticCurveTo(115, -172, 169, -130);
    }, null, "#F4EEE1AC", 2.2);
    outline(c, (g) => {
      g.moveTo(-164, -109); g.lineTo(-33, -223); g.lineTo(94, -105); g.lineTo(183, -130);
    }, null, "#5E5050", 4.65);
    for (const [x, y] of [[-152, -107], [-143, -123], [86, -112], [98, -104], [111, -112], [128, -114], [145, -120], [169, -125]]) {
      const len = 7 + random() * 14;
      poly(c, [[x - 1.45, y - 1], [x + 2.9, y - 1], [x + .7, y + len]], "#D8E1DDB0");
    }
    latticeWindow(c, -133, -82, 50, 46, "#9C7058");
    latticeWindow(c, 10, -79, 52, 44, "#A0735B");
    latticeWindow(c, -53, -156, 35, 32, "#9A725E");
    for (const x of [-138, 63]) {
      c.fillStyle = "#5C5E5F";
      c.fillRect(x - 8, -85, 8, 51);
      for (let i = 0; i < 6; i += 1) line(c, x - 7.5, -80 + i * 7, x - .8, -80 + i * 7, "#A19077", .8);
    }
    c.fillStyle = linear(c, -64, -79, -11, 0, ["#73615B", "#79564D", "#5E484D"]);
    c.fillRect(-62, -77, 53, 78);
    latticeWindow(c, -53, -66, 35, 32, "#8B6353", true);
    disc(c, -20, -24, 3.3, "#D0A681");
    for (let i = 0; i < 3; i += 1) {
      poly(c, [[-69 - i * 7, i * 5], [-3 + i * 7, i * 5], [2 + i * 7, 4 + i * 5], [-74 - i * 7, 4 + i * 5]], "#B9C0B6", "#A5ACAA", .74);
    }
    poly(c, [[127, -88], [152, -95], [152, -60], [127, -51]], "#795953", "#97715A", 2);
    poly(c, [[130, -85], [149, -91], [149, -62], [130, -56]], "#E8A56F", "#E4B281", .8);
    line(c, 139, -88, 139, -59, "#74564F", 1.25);
    line(c, 129, -70, 151, -77, "#74564F", 1.25);
  }

  function wrappedGift(c, c1, c2, ribbon) {
    poly(c, [[-26, -11], [5, -23], [29, -13], [-1, -2]], c1, "#EEDCB7", .63);
    poly(c, [[-26, -11], [-1, -2], [-1, 23], [-26, 14]], c1, "#EEDCB7", .63);
    poly(c, [[-1, -2], [29, -13], [29, 12], [-1, 23]], c2, "#D9C09C", .67);
    poly(c, [[-18, -8], [-12, -6], [-12, 19], [-18, 17]], ribbon);
    poly(c, [[10, -6], [16, -8.5], [16, 17], [10, 19]], ribbon);
    poly(c, [[-18, -8], [10, -21], [17, -18], [-12, -6]], ribbon);
    poly(c, [[-11, -17], [10, -6], [16, -8.5], [-5, -19]], ribbon);
    for (const side of [-1, 1]) {
      c.save(); c.translate(1, -15); c.scale(side, 1);
      outline(c, (g) => {
        g.moveTo(0, 0); g.bezierCurveTo(8, -12, 17, -15, 19, -8);
        g.bezierCurveTo(20, -1, 12, 2, 0, 0); g.closePath();
      }, ribbon, "#F7E0AA", .86);
      poly(c, [[1, 0], [10, 3], [19, 8], [12, 9], [11, 12], [4, 5]], ribbon);
      c.restore();
    }
    disc(c, 1, -15, 2.7, "#F6DAA3");
  }

  function cedarTree(c, random) {
    const bulbs = [];
    c.fillStyle = linear(c, -7, -74, 9, 8, ["#66564E", "#927057", "#695451"]);
    c.fillRect(-7, -78, 14, 81);
    for (let tier = 0; tier < 10; tier += 1) {
      const high = -197 + tier * 16.6, span = 12 + tier * 7.69, lift = 24 + tier * 1.8;
      const tips = [[0, high - lift]];
      for (let j = 1; j <= 13; j += 1) {
        const p = j / 13, x = span * p, y = high - lift * (1 - p) ** 1.55 + (j % 2 ? 3 : -2) + random() * 4;
        tips.push([x, y]);
      }
      tips.push([span * .93, high + 6], [span * .65, high + 2], [span * .43, high + 10], [span * .23, high + 5], [0, high + 13]);
      for (let j = 0; j < 7; j += 1) {
        const p = j / 6, x = -span * p * (.94 + tier % 2 * .08);
        tips.push([x, high + (j % 2 ? 6.2 : 11.1) - p * 6 + random() * 2]);
      }
      for (let j = 6; j >= 1; j -= 1) {
        const p = j / 6, x = -span * p;
        tips.push([x, high - lift * (1 - p) ** 1.55 + random() * 5]);
      }
      poly(c, tips, linear(c, 0, high - lift, 0, high + 13, ["#688A77", "#436F64", "#375E58", "#2B514F"]));
      for (const side of [-1, 1]) {
        for (let j = 0; j < 18; j += 1) {
          const p = random() * .96, x = p * span * side, y = high - lift * (1 - p) ** 1.32 + (j % 3) * 3.3;
          line(c, x, y, x + side * (2 + random() * 9), y + 5 + random() * 3.1,
            j % 3 ? "#80A3918D" : "#BCD0A89D", .44 + random() * .67);
        }
        outline(c, (g) => {
          g.moveTo(side * (tier % 3), high - lift + 3);
          g.bezierCurveTo(side * span * .32, high - lift * .79, side * span * .64, high - 8, side * span * .84, high - 6);
          g.bezierCurveTo(side * span * .89, high + 1, side * span * .7, high + 1, side * span * .66, high - 4);
          g.bezierCurveTo(side * span * .51, high - 2, side * span * .41, high - lift * .43,
            side * span * .28, high - lift * .37);
          g.quadraticCurveTo(side * span * .15, high - lift * .65, 0, high - lift + 6);
        }, linear(c, 0, high - lift, 0, high + 3, ["#E6E7D7", "#CBD8CA", "#A8BFB5"]), "#D8E1D3", .59);
      }
      for (let j = 0; j < 6; j += 1) {
        const x = (random() - .5) * 1.79 * span;
        const y = high - lift * (.2 + (1 - Math.abs(x / span)) * .31) + Math.sin(j * .91 + tier) * 6;
        bulbs.push({ x, y, phase: random() * TAU, type: (tier + j) % 3, r: 1.9 + tier * .145 });
        if ((tier + j) % 4 === 0) {
          const r = 4 + random() * 2.1;
          line(c, x, y - 4, x, y + 3, "#B6AD80", .77);
          disc(c, x, y + r + 1, r, radial(c, x - r * .26, y + r * .58, r * 1.67,
            tier % 3 ? ["#E7A586", "#B86B65", "#815361"] : ["#EBD196", "#C7A062", "#8E7459"]));
          ellipse(c, x - r * .23, y + r * .67, r * .29, r * .13, "#F4D9A4B8", -.46);
        }
      }
    }
    glow(c, 0, -225, 27, "#EFC88166");
    star(c, 0, -227, 14, "#E1AF65", 5, .43);
    star(c, 0, -228, 10, "#F6DC90", 5, .46);
    line(c, 0, -238, 0, -215, "#F9E6AE", .84);
    return bulbs;
  }

  function christmas(env) {
    const { width: w, height: h, random, layer } = env;
    const u = unit(w, h), ax = w * .398, ay = h * .727, cs = u * 1.24;
    const bx = w * .744, by = h * .748, bs = u * 1.12;
    let bulbs;
    const still = layer((c) => {
      swatch(c, 0, 0, w, h, [[0, "#263243"], [.32, "#4A5C68"], [.55, "#77898A"], [.73, "#C3CBC0"], [1, "#93ABB1"]]);
      mist(c, w, h, .29, .29, .53, .45, "#C2CDC171");
      glow(c, w * .265, h * .248, h * .161, "#DBE3C68D");
      const moon = h * .037;
      disc(c, w * .265, h * .248, moon, linear(c, w * .265, h * .217, w * .28, h * .286, ["#F2EDD1", "#D9DDBE"]));
      for (const [x, y, r] of [[-.25, .19, .2], [.25, .12, .12], [.36, -.29, .08], [-.3, -.27, .12]]) {
        ellipse(c, w * .265 + x * moon, h * .248 + y * moon, r * moon, r * moon * .63, "#B9C4B049", -.28);
      }
      for (let i = 0; i < 143; i += 1) {
        const x = random() * w, y = h * (.038 + random() * .478), size = .27 + random() ** 2.5 * 1.64;
        if (i % 23 === 0) star(c, x, y, size * 2.6, "#E6E8CC", 4);
        else disc(c, x, y, size, i % 5 ? "#CADDD1A6" : "#F0E7C1");
      }
      for (let layerNo = 0; layerNo < 3; layerNo += 1) {
        const total = [51, 31, 12][layerNo];
        for (let i = 0; i < total; i += 1) {
          const x = w * (i + random() * .8) / total;
          if (layerNo === 2 && x > w * .145 && x < w * .866) continue;
          const y = h * (.59 + layerNo * .06 + random() * .032);
          const colors = [
            ["#657D7E", "#758B8A", "#96AAAA", "#ACBDB4", "#9BAFB0"],
            ["#526C71", "#5C7A7A", "#879B97", "#CCD6C9", "#AABEB5"],
            ["#465F67", "#5E7A76", "#8BA1A1", "#D0D9CC", "#A9B9B1"]
          ][layerNo];
          pine(c, x, y, u * (.22 + layerNo * .61 + random() * (.41 + layerNo * .27)), .64 + random() * .30, colors, true, 668 + i * 8 + layerNo * 53);
        }
      }
      outline(c, (g) => {
        g.moveTo(0, h * .659); g.bezierCurveTo(w * .24, h * .618, w * .53, h * .73, w * .72, h * .667);
        g.quadraticCurveTo(w * .89, h * .626, w, h * .683);
        g.lineTo(w, h); g.lineTo(0, h); g.closePath();
      }, linear(c, 0, h * .656, 0, h, ["#CCD6CB", "#B5C6C4", "#9BAFB5", "#8FA4AC"]));
      for (let i = 0; i < 30; i += 1) {
        const x = w * random(), y = h * (.718 + random() * .272);
        ellipse(c, x, y, u * (25 + random() ** 1.7 * 120), u * (3 + random() * 10),
          ["#DCE1CC66", "#829BA575", "#C9D5C68B"][i % 3], (random() - .5) * .29);
      }
      mist(c, w, h, .389, .748, .24, .17, "#E5AC7784");
      outline(c, (g) => {
        g.moveTo(ax - cs * 51, ay - 4); g.bezierCurveTo(ax - cs * 35, ay + 25 * cs, ax - cs * 127, ay + 51 * cs, ax - cs * 194, h);
        g.lineTo(ax - cs * 121, h); g.bezierCurveTo(ax - cs * 122, ay + 58 * cs, ax + cs * 7, ay + 34 * cs, ax - cs * 18, ay);
      }, linear(c, ax, ay, ax - cs * 80, h, ["#E6CE99A8", "#DAAE7674", "#D7CAB000"]));
      place(c, ax, ay, cs, (g) => logCabin(g, random));
      bulbs = [];
      place(c, bx, by, bs, (g) => { bulbs = cedarTree(g, random); });
      for (const [gx, gy, v, angle, palette] of [
        [-51, -1, .81, -.17, ["#B96C66", "#935B62", "#E8C48C"]],
        [33, 12, .89, .08, ["#939E76", "#678176", "#EDCB8F"]],
        [-20, 18, .93, .04, ["#D29473", "#A7736B", "#ECD39D"]],
        [69, 21, .67, .15, ["#AC8590", "#836778", "#E8C792"]]
      ]) {
        ellipse(c, bx + gx * bs, by + (gy + 18) * bs, 29 * bs * v, 6.7 * bs, "#7C8D9182");
        place(c, bx + gx * bs, by + gy * bs, bs * v, (g) => wrappedGift(g, ...palette), 1, angle);
      }
      pigment(c, w, h, random, ["#EDE9D5", "#DAE6D9"], ["#263B50", "#647E84"]);
      edgeShade(c, w, h, "#34465C71");
    });
    const lights = ["#F39083", "#F5CC77", "#B2D8A2"].map((color) => sprite(env, 34, 34, (c) => {
      glow(c, 0, 0, 16.5, color + "AB"); disc(c, 0, 0, 4.1, color); disc(c, -.65, -.8, 1.45, "#FFF3C7");
    }));
    const snow = petals(env, 68, true, [["#E6F0E4", "#C5D6CF"], ["#FFEFDF", "#DDE6E0"], ["#C8DBDD", "#E8E9DF"]]);
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h);
      vapor(c, ax + 106 * cs, ay - 248 * cs, cs * .94, t, "chimney");
      for (const b of bulbs) {
        const breath = .5 + .5 * Math.sin(t * 1.26 + b.phase + b.type * 2.14);
        const size = (15 + 4.8 * breath) * bs * b.r / 3.0;
        drawSprite(c, lights[b.type], bx + b.x * bs, by + b.y * bs, size, size, 0, .25 + .74 * breath ** 1.8);
      }
      snow(c, t);
    };
  }

  function laneSpace(w, h) {
    const vanX = .605 * w, vanY = .403 * h;
    function depth(z) { return (1 - z) ** 1.82; }
    function ground(z, v) {
      const gain = depth(z);
      return [vanX + (v - .54) * 1.16 * w * gain, vanY + (.683 * h + Math.sin(v * Math.PI) * .019 * h) * gain];
    }
    function side(z, level, right = false, inset = 0) {
      const gain = depth(z);
      const nx = right ? 1.18 : -.091;
      const by = right ? .934 : .951;
      const rise = right ? .998 : 1.18;
      return [vanX + ((nx - .605) + inset) * w * gain, vanY + (by - .403 - rise * level) * h * gain];
    }
    return { depth, ground, side };
  }

  function pairLine(c, a, b, color, amount) {
    line(c, a[0], a[1], b[0], b[1], color, amount);
  }

  function screenDoor(c, space, start, end, right, tint, chosen) {
    const d = (z, level, inset = 0) => space.side(z, level, right, inset);
    const z1 = start + (end - start) * .19, z2 = start + (end - start) * .82, mid = (z1 + z2) / 2;
    const far = space.depth(mid);
    const frame = right ? "#6A4145" : "#744545";
    const points = [d(z1, .11), d(z2, .13), d(z2, .68), d(z1, .66)];
    const light = d(mid, .45);
    if (chosen) glow(c, ...light, Math.max(3, far * 139), "#F3AE7479");
    poly(c, points, linear(c, ...points[3], ...points[1], chosen ? ["#B56B57", "#D49662", "#79504C"] : [tint, "#783F44", "#643B42"]), "#C58863", Math.max(.58, far * 2.75));
    const glass = [d(z1, .345), d(z2, .359), d(z2, .613), d(z1, .592)];
    poly(c, glass, linear(c, ...glass[3], ...glass[1], chosen ? ["#F5C888", "#E7A364", "#A86B5B"] : ["#AE795F", "#996057", "#794A4B"]), "#6E4C45", 1.5 * far);
    for (let i = 0; i <= 8; i += 1) {
      const z = z1 + (z2 - z1) * i / 8;
      pairLine(c, d(z, .144), d(z, .606), i % 2 ? frame : "#94614F", Math.max(.47, far * 1.27));
    }
    for (const y of [.35, .40, .475, .544, .598]) pairLine(c, d(z1, y), d(z2, y + .008), frame, Math.max(.65, far * 2));
    for (let j = 0; j < 3; j += 1) {
      const y = .431 + j * .064, step = (z2 - z1) / 4;
      for (let i = 0; i < 4; i += 1) {
        const z = z1 + step * (i + .5);
        poly(c, [d(z - step * .4, y), d(z, y - .023), d(z + step * .4, y), d(z, y + .023)], null, "#7C5345", .56 + far * .63);
      }
    }
    pairLine(c, d(mid, .013), d(mid, .66), "#6A443F", Math.max(.68, far * 2.2));
    const [fx, fy] = d(mid - (z2 - z1) * .146, .284);
    const a = Math.max(2, far * 20);
    place(c, fx, fy, a / 19, (g) => {
      g.scale(right ? .71 : .87, 1);
      poly(g, [[0, -18], [20, 0], [0, 19], [-20, 0]], linear(g, -14, -14, 14, 16, ["#E9BF7C", "#CE955F", "#AD694E"]), "#E8B87C", 1.02);
      poly(g, [[0, -15], [16, 0], [0, 16], [-16, 0]], "#AE4F46", "#FFD496", .79);
      g.textBaseline = "middle"; g.textAlign = "center"; g.font = '700 18px "Songti SC", serif';
      g.fillStyle = "#F4D789"; g.fillText("福", 0, 1.4);
    }, 1, right ? .16 : -.12);
    for (const z of [mid - .0028, mid + .0028]) {
      const [x, y] = d(z, .204);
      disc(c, x, y, Math.max(.45, far * 1.82), "#D7A570");
    }
  }

  function ceiling(c, space, right) {
    const d = (z, v, inset = 0) => space.side(z, v, right, inset);
    const sign = right ? -1 : 1;
    const edge = sign * .133;
    poly(c, [d(0, .98), d(.97, .96), d(.97, .99, edge), d(0, .99, edge)],
      linear(c, ...d(0, .98), ...d(0, .99, edge), ["#4F3A3E", "#684347", "#855849", "#594344"]), "#986153", 1.15);
    for (let i = 0; i <= 32; i += 1) {
      const z = .968 * (i / 32) ** 1.053;
      const gain = space.depth(z), a = d(z, .972), b = d(z, .977, edge);
      pairLine(c, a, b, i % 4 ? "#926451" : "#C58A62", .47 + gain * (i % 4 ? 1.25 : 3.8));
      if (i % 4 === 0) {
        poly(c, [d(z, .976, edge), d(z + .009, .975, edge), d(z + .009, .935, edge), d(z, .935, edge)],
          "#895649", "#C79162", .56 + gain * .78);
      }
    }
    for (const pos of [.018, .072, .119]) {
      pairLine(c, d(0, .975, sign * pos), d(.985, .969, sign * pos), "#B17C5B", pos < .1 ? 1.39 : 2.1);
    }
    poly(c, [d(0, .952, edge), d(.955, .952, edge), d(.955, .871, edge), d(0, .871, edge)],
      "#6D4242", "#AD7355", 2.6);
    for (let i = 1; i <= 41; i += 1) {
      const z = i / 42 * .95, a = .006 + z * .0058;
      const start = d(z - a, .938, edge), p1 = d(z, .922, edge), p2 = d(z + a, .92, edge), p3 = d(z, .89, edge);
      poly(c, [start, p1, p2, p3], null, i % 2 ? "#C3906B" : "#A8755C", Math.max(.46, space.depth(z) * 1.14));
      if (i < 24) disc(c, ...d(z, .915, edge), Math.max(.62, space.depth(z) * 2.03), "#BA8060");
    }
  }

  function streetWall(c, space, right, random) {
    const d = (z, level, inset = 0) => space.side(z, level, right, inset);
    const sign = right ? -1 : 1;
    const stone = right ? "#795455" : "#986754";
    const trim = right ? "#976753" : "#BF8B65";
    const shades = right ? ["#773F47", "#A45950", "#875150"] : ["#A45049", "#A85A4D", "#82464C"];
    poly(c, [d(0, 0), d(.955, 0), d(.955, 1), d(0, 1)], linear(c, ...d(0, .71), ...d(.66, .23), shades));
    poly(c, [d(0, 0), d(.966, 0), d(.966, .095), d(0, .096)], stone, "#A27664", 1.2);
    for (let i = 1; i < 8; i += 1) {
      const z = i / 8 * .95;
      pairLine(c, d(z, .013), d(z, .093), "#C28E64", Math.max(.61, space.depth(z)));
    }
    for (let i = 0; i < 220; i += 1) {
      const z = random() * .95, v = .11 + random() * .84, gain = space.depth(z);
      pairLine(c, d(z, v), d(z + .007 * (1 + random()), v), i % 3 ? "#D3AE7469" : "#663B4861", .45 + gain * .99);
    }
    const bays = right ? [.11, .235, .365, .485, .59, .692, .785, .86, .93] : [.008, .141, .282, .414, .536, .651, .752, .847, .934];
    for (let i = bays.length - 2; i >= 0; i -= 1) {
      const a = bays[i], b = bays[i + 1];
      screenDoor(c, space, a, b, right, shades[1], i % 3 !== 2);
      const base = d(a, .04), top = d(a, .902);
      const width = Math.max(.7, space.depth(a) * (right ? 17 : 22));
      poly(c, [[top[0] - width * .5, top[1]], [top[0] + width * .5, top[1] + 1.2], [base[0] + width * .56, base[1]], [base[0] - width * .52, base[1]]],
        linear(c, top[0] - width / 2, top[1], top[0] + width / 2, top[1], ["#75474A", "#AD6352", "#965347", "#684044"]), "#825049", .83);
      pairLine(c, [top[0] - width / 3, top[1]], [base[0] - width / 3, base[1]], trim, .77);
      const cap = d(a, .09);
      c.fillStyle = stone; c.fillRect(cap[0] - width * .72, cap[1], width * 1.44, Math.max(1, width * .59));
      const joist = d(a, .851);
      poly(c, [[joist[0] - width, joist[1] - width * .54], [joist[0] + width, joist[1] - width * .48],
        [joist[0] + width * .61, joist[1] + width * .72], [joist[0] - width * .6, joist[1] + width * .7]],
      "#844F45", "#B98961", 1.1);
      for (let j = 0; j < 3; j += 1) {
        const [x, y] = d(a + (b - a) * (.32 + j * .17), .767);
        const r = Math.max(.7, .27 * width);
        // 三瓣卷草纹，分布在柱间的木质额枋。
        outline(c, (g) => {
          g.moveTo(x - r, y); g.bezierCurveTo(x - r, y - r, x + r, y - r, x + r, y); g.quadraticCurveTo(x, y + r * .63, x - r * .28, y);
        }, null, "#CA9569", .49 + width * .035);
      }
      pairLine(c, d(a, .714, sign * .017), d(b, .735, sign * .017), "#BF8D67", Math.max(.52, width * .102));
    }
    ceiling(c, space, right);
  }

  function laneFloor(c, space, w, h, random) {
    const g = (z, v) => space.ground(z, v);
    const corners = [g(0, -.18), g(0, 1.2), g(.98, 1.1), g(.98, 0)];
    poly(c, corners, linear(c, 0, h * .42, 0, h, ["#9B716D", "#AA7B6B", "#A58976", "#8B706F"]));
    for (let i = 0; i < 25; i += 1) {
      const a = i * .039, b = Math.min(.978, a + .039);
      for (let j = -1; j < 10; j += 1) {
        const v = j * .12 + (i % 2) * .053;
        const cells = [g(a, v), g(a, v + .12), g(b, v + .12), g(b, v)];
        const colors = ["#A88A79", "#9C7B70", "#AB8879", "#96756F", "#AE8E79", "#B0927B"];
        poly(c, cells, colors[Math.floor(random() * colors.length)], "#80696A", Math.max(.47, space.depth(a) * .93));
        if (i < 11 && j > 0) {
          const start = g(a + .008, v + .006);
          pairLine(c, start, g(a + .008, v + .084 + random() * .025), "#C69D8095", .64);
        }
      }
    }
    mist(c, w, h, .501, .803, .28, .20, "#F5B47775");
    mist(c, w, h, .755, .635, .21, .15, "#E6A7778F");
  }

  function distantGate(c, w, h, u) {
    mist(c, w, h, .608, .407, .256, .252, "#F4B97C99");
    place(c, w * .605, h * .48, u * .63, (g) => {
      g.fillStyle = "#955857"; g.fillRect(-57, -92, 114, 94);
      g.fillStyle = linear(g, -31, -67, 35, 0, ["#80616B", "#AE7C6A", "#BD8668"]);
      g.fillRect(-29, -65, 59, 65);
      for (let i = -2; i <= 2; i += 1) {
        g.fillStyle = "#DBA66E"; g.fillRect(i * 10 - 2.2, -58, 4.4, 9);
        line(g, i * 10 + 4.2, -92, i * 10 + 4.2, -2, "#7B5454", 1.22);
      }
      roofSweep(g, 0, -102, 158, 54, ["#92655F", "#6F5560", "#554654"], "#CC9467");
    });
  }

  function streetLanterns(env, space, u, halo, lantern) {
    const list = [];
    for (const right of [false, true]) {
      const depths = right ? [.078, .211, .348, .465, .577, .68, .783, .861] : [.104, .252, .381, .49, .61, .725, .821, .902];
      depths.forEach((z, index) => {
        const gain = space.depth(z);
        const x = space.side(z, .86, right, right ? -.173 : .206)[0];
        const y = space.side(z, .761 - .043 * Math.sin(index * .77), right, right ? -.173 : .206)[1];
        const size = u * (.07 + gain * (right ? .82 : .76));
        list.push({ x, y, size, z, right, phase: index * .72 + (right ? 1.6 : 0) });
      });
    }
    list.sort((a, b) => b.z - a.z);
    const { width: w, height: h } = env;
    return (c, t) => {
      for (const a of list) {
        const x = a.x + 3.1 * a.size * Math.sin(t * 1.21 + a.phase);
        const y = Math.max(h * .103, a.y + 3 * a.size * Math.cos(t * 1.61 + a.phase));
        const alpha = .46 + .15 * Math.sin(t * .86 + a.phase);
        drawSprite(c, halo, x, y, a.size * 230, a.size * 213, 0, alpha);
        c.save();
        c.translate(x, y - a.size * 96);
        c.rotate(Math.sin(t * 1.23 + a.phase) * .102 + Math.sin(t * 2.3 + a.phase) * .018);
        c.drawImage(lantern, -82 * a.size, -8 * a.size, 164 * a.size, 198 * a.size);
        c.restore();
        if (a.z < .63) {
          const floorY = h * (.51 + (.31 * (1 - a.z)));
          const paint = radial(c, clamp(x, 0, w), floorY, Math.max(1, a.size * 67), ["#FFC08973", "transparent"]);
          c.save(); c.globalAlpha = .27 + .13 * Math.sin(t + a.phase);
          ellipse(c, x, floorY, a.size * 77, a.size * 11, paint, a.right ? -.22 : .14);
          c.restore();
        }
      }
    };
  }

  function festivalConfetti(env, u) {
    const { width: w, height: h, random } = env;
    const flecks = Array.from({ length: 62 }, (_, i) => ({
      x: random() * (w + 80), y: random() * (h + 85), z: random() ** 1.8, phase: random() * TAU, i,
      r: (2.6 + random() ** 2.26 * 15.3) * Math.max(.62, u)
    }));
    const colors = [["#F5C176", "#FFE09B"], ["#D36B59", "#EB9271"], ["#E39D5F", "#F2D188"]];
    const glints = colors.map((pair) => sprite(env, 40, 40, (c) => {
      glow(c, 0, 0, 16.5, pair[0] + "67"); star(c, 0, 0, 9, pair[1], 4, .31);
      disc(c, 0, 0, 1.85, "#FCE8B0");
    }));
    return (c, t) => {
      for (const p of flecks) {
        const x = mod(p.x + (13 + p.z * 14) * t + Math.sin(t * .62 + p.phase) * (17 + p.z * 29), w + 80) - 40;
        const y = mod(p.y + t * (12 + p.z * 54), h + 85) - 42 + Math.cos(t * 1.11 + p.phase) * 10;
        const shine = Math.abs(Math.cos(t * (1.1 + p.z) + p.phase));
        const angle = t * (.34 + p.z * .81) + p.phase;
        if (p.i % 4 === 0 || p.r < 3.1) {
          const size = p.r * (1.1 + shine * 1.9);
          drawSprite(c, glints[p.i % 3], x, y, size, size, angle, .4 + shine * .55);
        } else {
          const palette = colors[p.i % 3];
          c.save(); c.translate(x, y); c.rotate(angle); c.scale(.21 + .79 * shine, 1);
          c.globalAlpha = .44 + .48 * (1 - p.z * .28);
          poly(c, [[-.59 * p.r, -.31 * p.r], [.36 * p.r, -.42 * p.r], [.50 * p.r, .26 * p.r], [-.12 * p.r, .37 * p.r]],
            shine > .72 ? palette[1] : palette[0]);
          line(c, -.52 * p.r, -.34 * p.r, .37 * p.r, -.40 * p.r, "#F9DDA9", .49);
          c.restore();
        }
      }
    };
  }

  function springFestival(env) {
    const { width: w, height: h, random, layer } = env;
    const u = unit(w, h), space = laneSpace(w, h);
    const still = layer((c) => {
      swatch(c, 0, 0, w, h, [[0, "#423849"], [.31, "#746066"], [.51, "#B17C6C"], [1, "#8C6B6D"]]);
      mist(c, w, h, .605, .35, .57, .42, "#F0B67C95");
      distantGate(c, w, h, u);
      laneFloor(c, space, w, h, random);
      streetWall(c, space, false, random);
      streetWall(c, space, true, random);
      // 临街屋檐呈斜角切进画面，上方留出一线除夕夜色。
      poly(c, [[0, 0], [w * .36, 0], [w * .289, h * .135], [w * .175, h * .205], [0, h * .137]],
        linear(c, 0, 0, w * .28, h * .21, ["#53414A", "#68474D", "#895B53"]), "#AE785B", 1.52);
      pairLine(c, [0, h * .135], [w * .175, h * .205], "#D1976C", 2.1);
      for (let i = 0; i < 21; i += 1) {
        const f = i / 21;
        pairLine(c, [w * (.13 + f * .22), 0], [w * (.013 + f * .213), h * (.139 + f * .072)], i % 3 ? "#9C6D59" : "#BE8664", .94);
      }
      mist(c, w, h, .625, .461, .262, .172, "#F2BB7C58");
      pigment(c, w, h, random, ["#F4CE99", "#D8AB91"], ["#6C424A", "#804C53"]);
      edgeShade(c, w, h, "#4C344971");
    });
    const halo = sprite(env, 114, 114, (c) => glow(c, 0, 0, 56.3, "#F5A270B7"));
    const lantern = env.sprite(164, 198, (c) => {
      c.translate(82, 104);
      silkPaperLantern(c, 0, "red");
    });
    const confetti = festivalConfetti(env, u);
    const lamps = streetLanterns(env, space, u, halo, lantern);
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h);
      lamps(c, t); confetti(c, t);
    };
  }

  const themes = { spring, summer, autumn, winter, christmas, spring_festival: springFestival };
  EWB.EssayScenes = { themes };
  Engine.register("essay", themes);
}());
