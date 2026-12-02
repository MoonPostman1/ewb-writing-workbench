(function () {
  "use strict";

  const EWB = window.EWB = window.EWB || {};
  const Engine = EWB.SceneEngine;
  const A = Engine.art;
  const { TAU, mod, linear, radial, disc, ellipse, poly, line, glow, star, flower, petal, snowflake, leaf, bird, kite, lantern, pine, firework, sleigh } = A;

  const palettes = {
    spring: {
      sky: [[0, "#48687B"], [.32, "#9BB4B7"], [.57, "#EFD5B2"], [.66, "#F6E7CA"], [1, "#789C9C"]],
      hills: ["#A4B7B7", "#8DA6A9", "#6C9398", "#547C84", "#3B646D"],
      water: ["#B0C6BD", "#769C9F", "#386474"], fog: "#F8EAD3", terrain: "#274C57"
    },
    summer: {
      sky: [[0, "#090E2B"], [.32, "#151B44"], [.58, "#344975"], [.74, "#71969A"], [1, "#253750"]],
      hills: ["#273B5D", "#243958", "#223953", "#1A3348", "#132A3C"],
      water: ["#527B88", "#1E4D67", "#0B253C"], fog: "#9CC6C3", terrain: "#112B33"
    },
    autumn: {
      sky: [[0, "#453450"], [.29, "#84525D"], [.48, "#DA7763"], [.64, "#F6AF63"], [.83, "#F6CD8A"], [1, "#966366"]],
      hills: ["#BC7F78", "#A16E71", "#875963", "#684A5B", "#47384C"],
      water: ["#815F69", "#523C53", "#261F38"], fog: "#FFDAA3", terrain: "#2C2738"
    },
    winter: {
      sky: [[0, "#111C3A"], [.3, "#30415A"], [.52, "#596C83"], [.67, "#ADBCCA"], [1, "#CEE2E5"]],
      hills: ["#8B9DB2", "#748BA6", "#526E8A", "#3E5874", "#2C445F"],
      water: ["#607A92", "#3F5E79", "#203D58"], fog: "#DCEAFB", terrain: "#182E47"
    },
    christmas: {
      sky: [[0, "#080E29"], [.29, "#171936"], [.57, "#38506A"], [.69, "#668CA0"], [1, "#293B54"]],
      hills: ["#455D76", "#3B526C", "#304861", "#253B56", "#192F4B"],
      water: ["#516578", "#465B72", "#293C51"], fog: "#B8DDE2", terrain: "#0D2438"
    },
    spring_festival: {
      sky: [[0, "#101A34"], [.31, "#262644"], [.52, "#522942"], [.68, "#B84B4D"], [.85, "#D46C56"], [1, "#49334D"]],
      hills: ["#924B55", "#794452", "#63394C", "#4A2D43", "#302538"],
      water: ["#603340", "#3D273B", "#201D30"], fog: "#FFD093", terrain: "#241D2C"
    }
  };

  function localScale(w, h) {
    return Math.max(.33, Math.min(w / 1030, h / 680));
  }

  function sky(c, w, h, palette, tint, point = .57) {
    c.fillStyle = linear(c, 0, 0, 0, h, palette.sky);
    c.fillRect(0, 0, w, h);
    c.fillStyle = radial(c, w * point, h * .5, Math.max(w, h) * .48, [tint, "transparent"]);
    c.fillRect(0, 0, w, h);
  }

  function starscape(c, w, h, random, count, tint) {
    c.save();
    for (let i = 0; i < count; i += 1) {
      const x = w * random(), y = h * (.05 + random() * .51);
      const r = .35 + random() ** 3 * 1.66;
      c.globalAlpha = .22 + random() * .66;
      if (i % 19 === 0) star(c, x, y, r * 2.5, tint, 4);
      else disc(c, x, y, r, tint);
    }
    c.restore();
  }

  function cloudScarf(c, w, h, x, y, scale, color) {
    c.save(); c.translate(w * x, h * y); c.scale(w * scale, h * scale);
    c.beginPath(); c.moveTo(-1, .05); c.bezierCurveTo(-.52, -.15, -.22, -.02, .15, -.2);
    c.bezierCurveTo(.6, -.47, .68, -.16, 1, -.05);
    c.bezierCurveTo(.71, -.05, .54, .06, .17, .1);
    c.bezierCurveTo(-.47, .2, -.72, .13, -1, .05);
    c.fillStyle = linear(c, 0, -.28, 0, .2, ["transparent", color, "transparent"]); c.fill(); c.restore();
  }

  function mountainBed(c, w, h, random, palette, snow = false) {
    for (let k = 0; k < 5; k += 1) {
      const horizon = .492 + k * .048;
      const step = Math.max(4, w / 95);
      const rough = .04 + k * .004;
      const points = [];
      for (let px = -step; px <= w + 2 * step; px += step) {
        const u = px / w;
        const peaks = Math.sin(u * (14 + k * 1.8) + k * 2.36) * .47
          + Math.sin(u * (33 + k * 1.3) - k * 2) * .24
          + Math.sin(u * (61 + k * 4.7) + k * 1.6) * .14;
        const valley = Math.sin(u * Math.PI) ** 2 * .039;
        points.push([px, h * (horizon - peaks * rough + valley + random() * (.002 + k * .00035))]);
      }
      const mid = h * (horizon + .025);
      poly(c, [...points, [w + step, h], [-step, h]],
        linear(c, 0, mid - h * .08, 0, mid + h * .16, [palette.hills[k], palette.hills[k], palette.hills[Math.max(0, k - 1)]]));
      if (snow) {
        c.beginPath(); points.forEach(([x, y], idx) => {
          if (idx) c.lineTo(x, y); else c.moveTo(x, y);
        });
        for (let i = points.length - 1; i >= 0; i -= 1) {
          const [x, y] = points[i]; c.lineTo(x, y + h * (.002 + random() * (.017 - k * .0016)));
        }
        c.closePath(); c.fillStyle = linear(c, 0, mid - h * .05, 0, mid + h * .045, ["#E3EEF0", "#B8CBD6B4", "#C7DEE300"]); c.fill();
      }
      c.fillStyle = linear(c, 0, mid - h * .014, 0, mid + h * .056, ["transparent", palette.fog + "44", "transparent"]);
      c.fillRect(0, mid - h * .014, w, h * .07);
    }
  }

  function water(c, w, h, y, palette, random, focal, warm) {
    c.fillStyle = linear(c, 0, y, 0, h, palette.water);
    c.fillRect(0, y, w, h - y);
    c.fillStyle = radial(c, w * focal, y, w * .44, [warm + "78", warm + "18", "transparent"]);
    c.fillRect(0, y, w, h - y);
    const rows = 21;
    for (let i = 0; i < 760; i += 1) {
      const z = random() ** 1.5, v = y + z * (h - y);
      const near = .3 + z * 1.2;
      const x = random() * w;
      const distant = Math.abs(x - focal * w) < (z * .22 + .065) * w;
      c.globalAlpha = (distant ? .26 : .12) + random() * .2;
      line(c, x, v, Math.min(w, x + (1.2 + random() ** 2.6 * w / rows) * near), v,
        distant ? warm : i % 3 ? palette.fog : palette.terrain, .35 + near * random());
    }
    c.globalAlpha = 1;
    cloudScarf(c, w, h, .44, y / h + .027, .46, palette.fog + "48");
  }

  function rippleField(w, h, horizon, focal, random, color) {
    const points = Array.from({ length: 51 }, () => [w * (focal + (random() - .5) * .72), h * (horizon + random() ** 1.7 * (1 - horizon)), random(), random() * TAU]);
    return (c, t) => {
      c.save(); c.strokeStyle = color; c.lineCap = "round";
      for (let group = 0; group < 3; group += 1) {
        c.globalAlpha = .14 + group * .09; c.lineWidth = .65 + group * .22; c.beginPath();
        for (let i = group; i < points.length; i += 3) {
          const [x, y, v, phase] = points[i];
          const dx = 9 * Math.sin(t * .7 + phase), length = 1 + (11 + v * 31) * (.48 + .45 * Math.sin(t * 1.6 + phase));
          c.moveTo(x + dx, y); c.lineTo(x + dx + length, y);
        }
        c.stroke();
      }
      c.restore();
    };
  }

  function bridge(c, x, y, scale, snowy = false) {
    c.save(); c.translate(x, y); c.scale(scale, scale);
    const stone = snowy ? ["#B9C9D2", "#627B90", "#3F556F"] : ["#D3B39D", "#9E8277", "#665D62"];
    const shade = linear(c, 0, -60, 0, 6, stone);
    c.beginPath(); c.moveTo(-144, -4);
    c.bezierCurveTo(-77, -30, -61, -59, 0, -63); c.bezierCurveTo(61, -59, 77, -30, 144, -4);
    c.lineTo(144, 9); c.lineTo(78, 9);
    c.bezierCurveTo(53, -2, 51, -41, 0, -43);
    c.bezierCurveTo(-51, -41, -53, -2, -78, 9); c.lineTo(-144, 9); c.closePath();
    c.fillStyle = shade; c.fill();
    c.strokeStyle = snowy ? "#D6E5E8" : "#EDD4B2"; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-144, -4); c.bezierCurveTo(-77, -30, -61, -59, 0, -63); c.bezierCurveTo(61, -59, 77, -30, 144, -4); c.stroke();
    c.beginPath(); c.moveTo(-78, 9); c.bezierCurveTo(-53, -2, -51, -41, 0, -43); c.bezierCurveTo(51, -41, 53, -2, 78, 9);
    c.strokeStyle = stone[0]; c.lineWidth = 3; c.stroke();
    for (let i = 0; i < 19; i += 1) {
      const px = -135 + i * 15, f = Math.min(1, Math.abs(px) / 144);
      const py = -63 + f ** 1.58 * 57;
      c.fillStyle = stone[2]; c.fillRect(px - 1.45, py - 12, 2.9, 14);
      ellipse(c, px, py - 12, 2.6, 1.6, stone[0]);
      if (i % 2 === 0 && Math.abs(px) > 77) line(c, px - 4, py + 6, px + 5, py + 6, stone[0], .55);
    }
    c.strokeStyle = snowy ? "#DDECF0" : "#D2BFA8"; c.lineWidth = 2.35;
    c.beginPath(); c.moveTo(-137, -16); c.bezierCurveTo(-70, -42, -61, -72, 0, -74); c.bezierCurveTo(61, -72, 70, -42, 137, -16); c.stroke();
    c.restore();
  }

  function bridgeReflection(c, x, y, scale, snowy) {
    c.save(); c.globalAlpha = .25; c.translate(0, y * 1.99); c.scale(1, -.74); bridge(c, x, y / .74, scale, snowy); c.restore();
    bridge(c, x, y, scale, snowy);
  }

  const flowerColors = {
    peach: [["#FFDFD8", "#DF7F91", "#933B68"], ["#FFF0E2", "#E9A0A6", "#AE4A6C"], ["#F9BBC4", "#C75A85", "#F4C4A3"]],
    plum: [["#FD9BA4", "#9A274A", "#F9CE8C"], ["#FAD3CA", "#D6576A", "#F6AA71"], ["#E86B81", "#831D49", "#FFC78B"]]
  };

  function treeFrame(c, x, y, unit, flip, random, style) {
    c.save(); c.translate(x, y); c.scale(unit * flip, unit);
    c.lineCap = "round";
    const plum = style === "plum", fall = style === "maple" || style === "ginkgo";
    const bark = plum ? "#233044" : fall ? "#352735" : "#4D3A4B";
    function branch(x0, y0, x1, y1, x2, y2, x3, y3, weight) {
      c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(x1, y1, x2, y2, x3, y3);
      c.lineWidth = weight; c.strokeStyle = bark; c.stroke();
      c.strokeStyle = plum ? "#E3EDF1" : fall ? "#B47162" : "#A37B76";
      c.lineWidth = weight * (plum ? .29 : .16);
      c.beginPath(); c.moveTo(x0, y0 - weight * .33); c.bezierCurveTo(x1, y1 - weight * .33, x2, y2 - weight * .29, x3, y3 - weight * .25); c.stroke();
    }
    branch(-44, 203, 27, 77, 51, -24, 185, -95, 26);
    branch(27, 82, 88, 19, 170, 27, 264, -26, 10.8);
    branch(66, 10, 54, -38, 120, -111, 151, -157, 10);
    branch(128, -62, 175, -65, 216, -89, 237, -132, 6.7);
    branch(57, 85, 128, 117, 192, 92, 245, 58, 6.5);
    branch(-11, 127, 8, 48, 1, -51, 57, -131, 11);
    const ends = [[149, -153], [187, -96], [237, -132], [265, -27], [242, 58], [57, -131], [124, -112], [201, -74], [176, 94], [101, 27], [23, -57], [96, -31], [169, 21]];
    ends.forEach(([u, v], index) => {
      const sign = index % 3 === 0 ? -1 : 1;
      const ex = u + (11 + random() * 29) * sign, ey = v - 15 - random() * 24;
      branch(u - 17, v + 17, u + 3, v + 2, ex - 6, ey + 12, ex, ey, 2.1 + random() * 2.7);
      for (let i = 0; i < (plum ? 7 : fall ? 21 : 17); i += 1) {
        const direction = random() * TAU, radius = random() ** .55 * (fall ? 45 : plum ? 21 : 36);
        const bx = u * .45 + ex * .55 + Math.cos(direction) * radius;
        const by = v * .45 + ey * .55 + Math.sin(direction) * radius * .74;
        const r = (plum ? 3 : 4.2) + random() ** .63 * (fall ? 10.3 : 7.1);
        c.globalAlpha = .62 + random() * .37;
        if (fall) {
          const colors = style === "ginkgo" ? ["#F5C552", "#CA7534", "#FCE5A0"] : ["#F4865B", "#9B2D49", "#E9A074"];
          leaf(c, bx, by, r, random() * TAU, style, colors);
        } else if (plum && i % 3 === 0) {
          ellipse(c, bx, by, r * .54, r * .36, "#D45470", -.38);
          line(c, bx - 2, by + 2, bx - 6, by + 5, "#6F4556", 1);
        } else {
          const color = flowerColors[plum ? "plum" : "peach"][(i + index) % 3];
          flower(c, bx, by, r, random() * TAU, ...color);
        }
      }
    });
    c.restore();
  }

  function crescent(c, x, y, r, light, edge) {
    c.beginPath(); c.moveTo(x + r * .38, y - r * .94);
    c.bezierCurveTo(x - r * .81, y - r * 1.01, x - r * 1.37, y + r * .15, x - r * .55, y + r * .8);
    c.bezierCurveTo(x + r * .14, y + r * 1.41, x + r * .99, y + r * .34, x + r * .89, y - r * .26);
    c.bezierCurveTo(x + r * .58, y + r * .37, x + r * .05, y + r * .63, x - r * .27, y + r * .16);
    c.bezierCurveTo(x - r * .65, y - r * .36, x - r * .1, y - r * .78, x + r * .38, y - r * .94);
    c.closePath(); c.fillStyle = linear(c, x, y - r, x, y + r, [light, edge]); c.fill();
  }

  function bamboo(c, w, h, u, random) {
    for (const side of [-1, 1]) {
      c.save(); c.translate(side === -1 ? w * -.03 : w * 1.03, h * 1.03); c.scale(-side * u, u);
      for (let stalk = 0; stalk < 13; stalk += 1) {
        const sx = 3 + random() * 173, sy = 13 + random() * 136;
        const dx = 13 + random() * 97, length = h / u * (.58 + random() * .35);
        const thickness = 3 + random() * 12;
        const tint = stalk % 4 === 0 ? "#3E7670" : stalk % 3 === 0 ? "#153B49" : "#254D55";
        c.lineCap = "round"; c.strokeStyle = tint; c.lineWidth = thickness;
        c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx - dx * .19, sy - length * .57, sx + dx, sy - length); c.stroke();
        c.lineWidth = Math.max(1, thickness * .18); c.strokeStyle = "#6E9E81";
        c.beginPath(); c.moveTo(sx - thickness * .26, sy); c.quadraticCurveTo(sx - dx * .19 - thickness * .17, sy - length * .57, sx + dx, sy - length); c.stroke();
        const joints = 7 + stalk % 3;
        for (let j = 1; j < joints; j += 1) {
          const p = j / joints, bx = sx + dx * (p * p - .38 * p * (1 - p)), by = sy - length * (1.14 * p - .14 * p * p);
          line(c, bx - thickness * .57, by, bx + thickness * .58, by - 2, "#7C9E84", 1.02);
          if (j % 2 && j >= 2) {
            const dir = (j + stalk) % 2 ? 1 : -1, branch = 24 + random() * 48;
            line(c, bx, by, bx + dir * branch, by - branch * .42, "#557C72", 1.4);
            for (let i = 0; i < 5; i += 1) {
              const v = (i + 1) / 6;
              leaf(c, bx + dir * branch * v, by - branch * .42 * v, 13 + random() * 16,
                dir * .8 + ((i % 2) - .5) * 1.8, "bamboo", ["#548581", tint, "#87AC8D"]);
            }
          }
        }
      }
      c.restore();
    }
  }

  function glassBell(c, x, y, u, t, shade) {
    const sway = Math.sin(t * 1.44 + x * .022) * .15;
    c.save(); c.translate(x, y); c.rotate(sway); c.scale(u, u);
    line(c, 0, -230, 0, -42, "#A7BFB9", 1.15);
    c.beginPath(); c.moveTo(-28, 3); c.bezierCurveTo(-33, -6, -20, -30, -14, -40);
    c.bezierCurveTo(-7, -54, 8, -56, 16, -40); c.bezierCurveTo(23, -30, 34, -4, 28, 4);
    c.quadraticCurveTo(0, 15, -28, 3); c.closePath();
    c.fillStyle = linear(c, -29, -34, 30, 5, ["#BDF4E89F", "#B5F4E024", shade, "#D3FFED95"]); c.fill();
    c.strokeStyle = "#D4FFF0"; c.lineWidth = 1.2; c.stroke();
    ellipse(c, 0, 3, 27, 5.1, "#101C376D");
    c.beginPath(); c.moveTo(-21, -7); c.bezierCurveTo(-20, -19, -15, -34, -8, -39);
    c.strokeStyle = "#E7FDEDB0"; c.lineWidth = 3; c.stroke();
    line(c, 0, -35, 0, 31, "#DDDDB9", 1.12); disc(c, 0, 6, 3.6, "#FFD68D");
    c.translate(0, 28); c.rotate(Math.sin(t * 2.1) * .21);
    poly(c, [[-8, 0], [8, 0], [11, 44], [3, 49], [-9, 46]], linear(c, -10, 0, 12, 48, ["#E2E4C3", "#A5B9AB"]), "#F1F6D7", .9);
    c.fillStyle = "#536B66"; c.font = '11px "Songti SC", serif'; c.textAlign = "center";
    c.fillText("清", 0, 19); c.fillText("风", 1, 34);
    c.restore();
  }

  function roof(c, x, y, width, rise, tile, trim) {
    const l = x - width / 2, r = x + width / 2;
    c.beginPath(); c.moveTo(x - width * .17, y - rise);
    c.bezierCurveTo(x - width * .2, y - rise * .4, l + width * .08, y - rise * .11, l, y - rise * .52);
    c.quadraticCurveTo(l + width * .07, y + rise * .39, x, y + rise * .23);
    c.quadraticCurveTo(r - width * .07, y + rise * .39, r, y - rise * .52);
    c.bezierCurveTo(r - width * .08, y - rise * .11, x + width * .2, y - rise * .4, x + width * .17, y - rise);
    c.closePath(); c.fillStyle = tile; c.fill();
    c.strokeStyle = trim; c.lineWidth = Math.max(.55, width * .011);
    c.beginPath(); c.moveTo(l, y - rise * .52); c.quadraticCurveTo(l + width * .055, y + rise * .23, x, y + rise * .18);
    c.quadraticCurveTo(r - width * .055, y + rise * .23, r, y - rise * .52); c.stroke();
    line(c, x - width * .176, y - rise, x + width * .176, y - rise, trim, Math.max(.6, width * .013));
    for (let i = -6; i <= 6; i += 1) line(c, x + i * width * .024, y - rise * .9, x + i * width * .064, y + rise * .11, trim + "46", .55);
  }

  function pagoda(c, x, y, u, city = false) {
    c.save(); c.translate(x, y); c.scale(u, u);
    const tile = city ? "#211F32" : "#423245", trim = city ? "#DAA45D" : "#D5906B";
    const walls = city ? "#522B3B" : "#563A48";
    const bottom = city ? 110 : 74;
    c.fillStyle = city ? "#402838" : "#483641"; c.fillRect(-bottom * .54, -12, bottom * 1.08, 12);
    const levels = city ? 3 : 5;
    for (let k = 0; k < levels; k += 1) {
      const w = bottom * (1 - k * (city ? .14 : .112));
      const floor = -12 - k * (city ? 28 : 24);
      const depth = city ? 26 : 22;
      c.fillStyle = linear(c, -w * .45, floor, w * .44, floor, [walls, city ? "#723F46" : "#774B50", walls]);
      c.fillRect(-w * .42, floor - depth, w * .84, depth);
      for (let i = -2; i <= 2; i += 1) {
        const dx = i * w * .135;
        c.fillStyle = trim; c.fillRect(dx - w * .026, floor - depth * .62, w * .052, depth * .39);
        line(c, dx - w * .04, floor - depth + 1, dx - w * .04, floor, walls, 1);
      }
      roof(c, 0, floor - depth + 2, w * 1.21, city ? 19 : 15, tile, trim);
    }
    const top = -12 - (levels - 1) * (city ? 28 : 24) - (city ? 44 : 41);
    line(c, 0, top - 14, 0, top, trim, 1.9); disc(c, 0, top - 13, 2.2, trim);
    c.restore();
  }

  function snowyPines(c, w, h, u, random, baseY, colors, total) {
    for (let i = 0; i < total; i += 1) {
      const x = w * (i + random() * .88) / total;
      const y = h * (baseY + (random() - .5) * .043);
      pine(c, x, y, u * (.12 + random() ** 2.4 * .61), .63 + random() * .36, colors, true, i * 797 + 4);
    }
  }

  function cabin(c, x, y, u, church = false) {
    c.save(); c.translate(x, y); c.scale(u, u);
    const roofTop = church ? -122 : -63;
    const span = church ? 22 : 35;
    const wall = linear(c, -span, -48, span, 0, ["#293953", "#55627A", "#293A55"]);
    poly(c, [[-span, 0], [-span, -41], [0, roofTop + 6], [span, -40], [span, 0]], wall, "#9DC1CB", .8);
    poly(c, [[-span - 6, -38], [0, roofTop], [span + 6, -38], [span - 1, -35], [0, roofTop + 9], [-span + 1, -34]],
      linear(c, 0, roofTop, 0, -34, ["#E0F4F1", "#9AB6CA"]), "#DEE9EF", 1.35);
    if (church) {
      line(c, 0, roofTop - 14, 0, roofTop, "#E4D9B7", 1.8); line(c, -4, roofTop - 10, 4, roofTop - 10, "#E4D9B7", 1.2);
      c.beginPath(); c.moveTo(-6, -48); c.lineTo(-6, -64); c.quadraticCurveTo(0, -80, 6, -63); c.lineTo(6, -48); c.closePath();
      c.fillStyle = "#FCC778"; c.fill(); line(c, 0, -69, 0, -48, "#9A6A68", 1.3);
    } else {
      c.fillStyle = "#526177"; c.fillRect(13, -63, 8, 18); line(c, 12, -63, 22, -63, "#E6EDF0", 2);
    }
    const windows = church ? [-11, 10] : [-22, 0, 22];
    for (const px of windows) {
      glow(c, px, -23, 17, "#F7A15D5F");
      c.fillStyle = linear(c, px - 5, -28, px + 5, -15, ["#FFE39C", "#DB8463"]);
      c.fillRect(px - 4.4, -29, 8.8, 11.5);
      line(c, px, -29, px, -17, "#99636B", 1); line(c, px - 4.5, -23, px + 4.5, -23, "#99636B", 1);
    }
    c.fillStyle = "#2F3A52"; c.fillRect(-4, -12, 8, 12);
    c.restore();
  }

  function grain(c, w, h, random, hue, tone) {
    c.save();
    for (let i = 0; i < 1230; i += 1) {
      const x = random() * w, y = random() * h, d = .24 + random() ** 2 * 1.8;
      c.globalAlpha = .045 + random() * .088; c.fillStyle = i % 3 ? hue : tone;
      c.fillRect(x, y, d * (i % 3 ? 1.2 : 1.9), d * .72);
    }
    c.restore();
  }

  function vignette(c, w, h, color) {
    c.fillStyle = radial(c, w * .51, h * .47, Math.max(w, h) * .68, ["transparent", [ .58, "transparent"], [1, color]]);
    c.fillRect(0, 0, w, h);
  }

  function drift(env, count, type, colors) {
    const { width: w, height: h, random, sprite } = env;
    const cold = type === "snow";
    const leafType = type === "foliage";
    const atlas = Array.from({ length: cold ? 4 : 6 }, (_, i) => sprite(42, 42, (c) => {
      if (cold) snowflake(c, 21, 21, 16 - i * 2.6, i * .53, i % 2 ? "#FEF8F3" : "#D7F2FA", i < 3);
      else if (leafType) leaf(c, 21, 24, 12, -.22, i % 2 ? "ginkgo" : "maple", i % 2 ? colors[1] : colors[0]);
      else petal(c, 21, 21, 13, 0, colors[i % 2][0], colors[i % 2][1]);
    }));
    const particles = Array.from({ length: count }, (_, i) => ({
      x: random() * (w + 90), y: random() * (h + 60), p: random() * TAU,
      speed: 8 + random() ** 1.3 * (cold ? 32 : 61), size: 3 + random() ** 1.75 * (cold ? 24 : 34), i
    }));
    return (c, t) => {
      c.save();
      for (const p of particles) {
        const y = mod(p.y + t * p.speed, h + 65) - 30;
        const x = mod(p.x + Math.sin(t * .62 + p.p) * (16 + p.size) + t * (leafType ? -17 : 8), w + 90) - 42;
        const turn = p.p + t * (leafType ? .64 + p.i % 4 * .3 : .33);
        c.save(); c.translate(x, y); c.rotate(turn);
        c.globalAlpha = (.40 + (p.size / 40) * .57) * (.85 + .14 * Math.sin(t + p.p));
        const lean = cold ? 1 : .4 + Math.abs(Math.cos(t * .9 + p.p)) * .6;
        c.drawImage(atlas[p.i % atlas.length], -p.size / 2 * lean, -p.size / 2, p.size * lean, p.size);
        c.restore();
      }
      c.restore();
    };
  }

  function dragonfly(c, x, y, u, t) {
    c.save(); c.translate(x, y); c.scale(u, u); c.rotate(Math.sin(t * .9) * .42 - .44);
    const flutter = .41 + .55 * Math.abs(Math.sin(t * 23));
    for (const side of [-1, 1]) {
      ellipse(c, side * 18, -4, 18, 3.6 * flutter, "#D2FAE6B5", side * .19);
      ellipse(c, side * 16, 4, 16, 3.2 * flutter, "#B5E7E5AC", side * -.37);
      line(c, 0, 0, side * 31, -5, "#E9FFF1", .6);
    }
    line(c, 0, -6, 0, 21, "#679E87", 2.6);
    for (let i = 0; i < 6; i += 1) line(c, -1.3, 3 + i * 2.4, 1.3, 3 + i * 2.4, "#A2D3AC", .63);
    disc(c, 0, -8, 2.6, "#C6D998");
    c.restore();
  }

  function summerLamps(env) {
    const { width: w, height: h, random, sprite } = env;
    const halo = sprite(42, 42, (c) => {
      glow(c, 21, 21, 20, "#F1D97499"); disc(c, 21, 21, 2, "#FFF1A6");
    });
    const items = Array.from({ length: 61 }, (_, id) => ({ x: (.045 + random() * .9) * w, y: (.34 + random() * .57) * h, p: random() * TAU, id, size: 6 + random() ** 1.5 * 28 }));
    return (c, t) => {
      for (const f of items) {
        const x = f.x + Math.sin(t * .75 + f.p) * (12 + f.size * .7);
        const y = f.y + Math.cos(t * .62 + f.p * 1.9) * 18;
        const size = f.size * (1 + Math.sin(t * 1.8 + f.p) * .25);
        c.globalAlpha = .26 + .71 * (.5 + .5 * Math.sin(t * (1.3 + f.id % 5 * .11) + f.p)) ** 1.8;
        c.drawImage(halo, x - size / 2, y - size / 2, size, size);
      }
      c.globalAlpha = 1;
    };
  }

  function aurora(c, w, h, t, offset, colors) {
    const band = (x) => h * (.242 + offset + .057 * Math.sin(x / w * 5.9 + t * .17 + offset * 9) + .026 * Math.sin(x / w * 11.5 - t * .21));
    c.save(); c.globalCompositeOperation = "screen";
    const grad = linear(c, 0, h * (.095 + offset), 0, h * (.42 + offset), colors);
    const step = Math.max(10, w / 75);
    c.beginPath(); c.moveTo(-step, band(-step));
    for (let x = -step; x <= w + step * 2; x += step) c.lineTo(x, band(x));
    for (let x = w + step * 2; x >= -step; x -= step) {
      const f = .07 + .065 * Math.sin(x / w * 3.7 + t * .28) ** 2;
      c.lineTo(x, band(x) - h * f);
    }
    c.closePath(); c.fillStyle = grad; c.globalAlpha = .8; c.fill();
    for (let layer = 0; layer < 3; layer += 1) {
      c.beginPath();
      for (let x = -step; x <= w + step * 2; x += step) {
        const y = band(x) - h * (.006 + layer * .013) + Math.sin(x / w * 23 - t * .53) * h * .003;
        if (x === -step) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.lineWidth = Math.max(1, h * (.009 - layer * .0014)); c.strokeStyle = grad;
      c.globalAlpha = .49 - layer * .12; c.stroke();
    }
    c.beginPath();
    for (let x = 0; x < w; x += Math.max(6, w / 123)) {
      const yy = band(x) - h * .014, peak = .018 + .1 * (.5 + .5 * Math.sin(x / w * 30 + t * .45));
      c.moveTo(x, yy); c.lineTo(x + w * .014, yy - h * peak);
    }
    c.globalAlpha = .26; c.lineWidth = 1; c.strokeStyle = grad; c.stroke(); c.restore();
  }

  function evergreenGarland(c, x, y, u, flip, random) {
    c.save(); c.translate(x, y); c.scale(u * flip, u);
    for (let b = 0; b < 13; b += 1) {
      const span = 39 + random() * 108, angle = -.25 + b * .15;
      c.save(); c.translate(b * 15, Math.sin(b * .26) * 28); c.rotate(angle);
      line(c, 0, 0, span, 0, "#3F635D", 4);
      for (let i = 1; i < 24; i += 1) {
        const f = i / 24, dx = f * span;
        for (const dir of [-1, 1]) {
          const len = (1 - f * .54) * (12 + random() * 21);
          line(c, dx, 0, dx - len * .39, dir * len, i % 4 ? "#3E786D" : "#9BBBA3", .7 + random() * 1.35);
        }
      }
      c.restore();
    }
    for (let i = 0; i < 6; i += 1) {
      const ox = 28 + i * 30, oy = 28 + random() * 51, r = 6 + random() * 8.5;
      line(c, ox, 0, ox, oy - r, "#CBA66C", 1);
      disc(c, ox, oy, r, radial(c, ox - r * .33, oy - r * .34, r * 1.46, i % 2 ? ["#F4E0A0", "#DC9350", "#773D4A"] : ["#FFC0A3", "#D24F63", "#70243F"]));
      c.fillStyle = "#F4D199"; c.fillRect(ox - 2.65, oy - r - 2.5, 5.3, 3.7);
      ellipse(c, ox - r * .25, oy - r * .28, r * .25, r * .11, "#FFE8C6B0", -.41);
    }
    c.restore();
  }

  function cloudScroll(c, x, y, u, tint) {
    c.save(); c.translate(x, y); c.scale(u, u);
    c.strokeStyle = tint; c.lineWidth = 1.2; c.lineCap = "round";
    c.beginPath(); c.moveTo(-68, 13); c.lineTo(44, 13);
    c.bezierCurveTo(79, 12, 69, -18, 49, -16); c.bezierCurveTo(36, -18, 30, -5, 38, 1);
    c.bezierCurveTo(42, 6, 53, 2, 50, -4);
    c.moveTo(-56, 4); c.lineTo(23, 4);
    c.bezierCurveTo(42, 0, 34, -16, 24, -19); c.bezierCurveTo(14, -42, -15, -34, -19, -16);
    c.bezierCurveTo(-43, -22, -43, -9, -36, -4); c.moveTo(-84, 20); c.lineTo(-3, 20);
    c.stroke(); c.restore();
  }

  function spring(env) {
    const { width: w, height: h, random, layer } = env;
    const p = palettes.spring, u = localScale(w, h), horizon = h * .682;
    const still = layer((c) => {
      sky(c, w, h, p, "#FFF0BEA6", .57);
      glow(c, w * .59, h * .397, h * .184, "#FFF3C2A6"); disc(c, w * .59, h * .397, h * .026, "#FFEDCB");
      cloudScarf(c, w, h, .31, .355, .38, "#F0EBD288");
      cloudScarf(c, w, h, .65, .473, .43, "#F2E8CA87");
      mountainBed(c, w, h, random, p);
      water(c, w, h, horizon, p, random, .57, "#FFF0C8");
      bridgeReflection(c, w * .52, horizon + h * .045, u * 1.39, false);
      c.fillStyle = linear(c, 0, horizon + h * .035, 0, h * .92, ["#EAF0D741", "transparent"]);
      c.fillRect(0, horizon + h * .042, w, h * .24);
      treeFrame(c, w * -.018, h * .593, u * 1.36, 1, random, "peach");
      treeFrame(c, w * 1.025, h * .657, u * 1.4, -1, random, "peach");
      grain(c, w, h, random, "#F8F0DD", "#35445C"); vignette(c, w, h, "#142C475B");
    });
    const ripples = rippleField(w, h, .72, .55, random, "#FFF1D7");
    const petals = drift(env, 30, "petals", [["#F9D2D6", "#E28092"], ["#FFEAE1", "#D288A0"]]);
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h); ripples(c, t);
      const x1 = w * .386 + u * 17 * Math.sin(t * .53), y1 = h * .326 + u * 8 * Math.sin(t * .78);
      const x2 = w * .646 + u * 13 * Math.sin(t * .43 + 1), y2 = h * .264 + u * 13 * Math.cos(t * .68);
      kite(c, x1, y1, u * 37, t, "swallow", ["#FFC784", "#D35269", "#683F5D"]);
      kite(c, x2, y2, u * 27, t + 2, "diamond", ["#FBE2A8", "#5C91A0", "#474F70"]);
      for (let i = 0; i < 4; i += 1) {
        const x = mod(w * (.13 + i * .065) + t * (27 + i * 2.8), w * .84) + w * .06;
        bird(c, x, h * (.492 + i * .022) + 6 * Math.sin(t * 1.3 + i), u * (7.3 + i), t * 9 + i, "#283F55", true);
      }
      petals(c, t);
    };
  }

  function summer(env) {
    const { width: w, height: h, random, layer } = env;
    const p = palettes.summer, u = localScale(w, h);
    const moonX = w * .645, moonY = h * .308;
    const still = layer((c) => {
      sky(c, w, h, p, "#90C7CB48", .62); starscape(c, w, h, random, 155, "#EEF6D9");
      glow(c, moonX, moonY, h * .185, "#A7D8C964");
      crescent(c, moonX, moonY, h * .046, "#F8F3CF", "#B0DDDA");
      cloudScarf(c, w, h, .56, .434, .44, "#A7CCD84C");
      mountainBed(c, w, h, random, p);
      water(c, w, h, h * .682, p, random, .62, "#C9DFCA");
      c.fillStyle = linear(c, 0, h * .666, 0, h, ["#315866", "#122E45", "#0D2935"]);
      c.beginPath(); c.moveTo(0, h * .655); c.bezierCurveTo(w * .22, h * .621, w * .31, h * .741, w * .25, h * .774);
      c.quadraticCurveTo(w * .24, h * .91, 0, h); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(w, h * .65); c.bezierCurveTo(w * .75, h * .634, w * .79, h * .72, w * .86, h * .76);
      c.quadraticCurveTo(w * .82, h * .82, w, h * .9); c.closePath(); c.fill();
      bamboo(c, w, h, u, random);
      for (let i = 0; i < 16; i += 1) {
        const x = w * (.01 + i * .014), y = h * (.76 + random() * .16);
        ellipse(c, x, y, 7 + random() * 23, 2.5 + random() * 5, i % 2 ? "#2E545A" : "#1F3A48", -.19);
      }
      for (const side of [-1, 1]) {
        const origin = side < 0 ? 0 : w;
        poly(c, [[origin, 0], [origin - side * w * .23, 0], [origin - side * w * .19, h * .04], [origin, h * .11]], "#121E38");
        line(c, origin, h * .11, origin - side * w * .19, h * .04, "#60807C", 2);
      }
      grain(c, w, h, random, "#A0C8CE", "#020B24"); vignette(c, w, h, "#040D2584");
    });
    const ripples = rippleField(w, h, .685, .63, random, "#BCE3D4");
    const flies = summerLamps(env);
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h); ripples(c, t); flies(c, t);
      glassBell(c, w * .186, h * .253, u * .88, t, "#438EAB83");
      glassBell(c, w * .83, h * .274, u * .96, t + 1.5, "#5585998F");
      dragonfly(c, w * .495 + w * .12 * Math.sin(t * .52), h * .65 + h * .047 * Math.sin(t * 1.46), u * .66, t);
      dragonfly(c, w * .65 + w * .074 * Math.sin(t * .95 + 2), h * .74 + h * .034 * Math.cos(t * 1.6), u * .51, t + 1.4);
    };
  }

  function autumn(env) {
    const { width: w, height: h, random, layer } = env;
    const p = palettes.autumn, u = localScale(w, h), center = [.45 * w, .474 * h];
    const still = layer((c) => {
      sky(c, w, h, p, "#FFB77593", .48);
      glow(c, ...center, h * .24, "#FFAA666C");
      disc(c, ...center, h * .081, linear(c, center[0], center[1] - h * .081, center[0], center[1] + h * .081, ["#FFAA74", "#EF615D", "#C84957"]));
      cloudScarf(c, w, h, .43, .465, .40, "#FFC893B0"); cloudScarf(c, w, h, .65, .383, .44, "#F5B78A59");
      mountainBed(c, w, h, random, p);
      const ridgeX = w * .73, ridgeY = h * .647;
      poly(c, [[w * .53, h * .73], [w * .63, h * .672], [ridgeX - u * 62, ridgeY - 1], [ridgeX + u * 49, ridgeY], [w * .87, h * .574], [w, h * .6], [w, h], [w * .5, h]],
        linear(c, 0, ridgeY, 0, h, ["#4A364A", "#392E44", "#302638"]));
      pagoda(c, ridgeX, ridgeY, u * 1.06);
      const colors = ["#432E41", "#563749", "#AC664D"];
      for (let i = 0; i < 28; i += 1) {
        const x = w * (.55 + i * .0159);
        const y = h * (.716 - i / 29 * .119 + random() * .025);
        pine(c, x, y, u * (.13 + random() * .15), .84, colors, false, i + 730);
      }
      cloudScarf(c, w, h, .41, .784, .36, "#DA8A747F");
      treeFrame(c, -.014 * w, h * .629, u * 1.21, 1, random, "maple");
      treeFrame(c, w * 1.027, h * .613, u * 1.1, -1, random, "ginkgo");
      grain(c, w, h, random, "#FFF2CA", "#281B2D"); vignette(c, w, h, "#211A317B");
    });
    const leaves = drift(env, 30, "foliage", [["#F68663", "#A43248", "#FFD095"], ["#F4C358", "#BE7338", "#F9E5A3"]]);
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h);
      const head = w * .582 + Math.sin(t * .33) * w * .122, y = h * .358 + h * .012 * Math.cos(t * .49);
      for (let i = 0; i < 11; i += 1) {
        const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
        bird(c, head - rank * u * 16, y + side * rank * u * 11 + u * 3 * Math.sin(t * 1.23 + i), u * (9.6 - rank * .54), t * 6.8 - rank * .43, "#473043");
      }
      leaves(c, t);
    };
  }

  function winter(env) {
    const { width: w, height: h, random, layer } = env;
    const p = palettes.winter, u = localScale(w, h), horizon = h * .69;
    const still = layer((c) => {
      sky(c, w, h, p, "#C7EBEF69", .56); starscape(c, w, h, random, 85, "#CEE7F1");
      glow(c, w * .572, h * .347, h * .178, "#C7ECFF69");
      disc(c, w * .572, h * .347, h * .031, "#D9EDF2");
      cloudScarf(c, w, h, .58, .351, .4, "#C6DBF29C");
      mountainBed(c, w, h, random, p, true);
      snowyPines(c, w, h, u, random, .705, ["#466783", "#536B83", "#7E96AE", "#C4D6DB", "#A7BCC9"], 51);
      water(c, w, h, horizon, p, random, .55, "#CCE5EC");
      c.fillStyle = linear(c, 0, h * .663, 0, h * .79, ["#D2E2E8", "#8FADC2", "#6B8DA4"]);
      c.beginPath(); c.moveTo(0, h * .654); c.bezierCurveTo(w * .09, h * .641, w * .21, h * .672, w * .33, h * .68);
      c.bezierCurveTo(w * .25, h * .741, w * .12, h * .72, 0, h * .756); c.closePath(); c.fill();
      for (const [px, py, scale] of [[.19, .69, .32], [.245, .688, .38], [.286, .699, .27], [.738, .677, .31], [.779, .682, .33]]) {
        glow(c, px * w, py * h - 9 * u, 27 * u, "#FEBA6880"); cabin(c, px * w, py * h, scale * u);
      }
      bridgeReflection(c, w * .535, h * .722, u * .88, true);
      treeFrame(c, w * -.026, h * .579, u * 1.23, 1, random, "plum");
      treeFrame(c, w * 1.035, h * .651, u * 1.28, -1, random, "plum");
      grain(c, w, h, random, "#F7FFFF", "#0F213A"); vignette(c, w, h, "#131C3890");
    });
    const flakes = drift(env, 72, "snow", []);
    const ripples = rippleField(w, h, .72, .55, random, "#C7F1FD");
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h);
      c.globalAlpha = .34 + Math.sin(t * .36) * .06;
      cloudScarf(c, w, h, .38 + Math.sin(t * .16) * .085, .624, .42, "#CFEBFE94");
      c.globalAlpha = 1;
      ripples(c, t); flakes(c, t);
    };
  }

  function christmas(env) {
    const { width: w, height: h, random, layer } = env;
    const p = palettes.christmas, u = localScale(w, h);
    const still = layer((c) => {
      sky(c, w, h, p, "#689CC05C", .6); starscape(c, w, h, random, 224, "#E6F9FF");
      mountainBed(c, w, h, random, p, true);
      snowyPines(c, w, h, u, random, .705, ["#224454", "#2E5267", "#76A3B4", "#C0D8DD", "#9FBDCE"], 59);
      c.fillStyle = linear(c, 0, h * .665, 0, h, ["#8AAABB", "#66849A", "#263E5C"]);
      c.beginPath(); c.moveTo(0, h * .732); c.bezierCurveTo(w * .23, h * .65, w * .35, h * .755, w * .58, h * .702);
      c.bezierCurveTo(w * .8, h * .656, w * .9, h * .708, w, h * .718); c.lineTo(w, h); c.lineTo(0, h); c.fill();
      c.strokeStyle = "#CCDBD6"; c.lineWidth = 3.1 * u;
      c.beginPath(); c.moveTo(w * .24, h * .785); c.bezierCurveTo(w * .41, h * .777, w * .54, h * .73, w * .77, h * .71); c.stroke();
      for (let i = 0; i < 13; i += 1) {
        const x = w * (.185 + i * .054), y = h * (.736 + Math.sin(i * 1.28) * .025);
        cabin(c, x, y, u * (i === 6 ? 1.11 : .49 + random() * .39), i === 6);
      }
      const colors = ["#183D4C", "#28535B", "#47717B", "#E4EEEB", "#AFCBD3"];
      for (const side of [-1, 1]) {
        for (let j = 0; j < 6; j += 1) {
          const x = w * (.5 + side * (.48 - j * .041)), y = h * (.835 - j * .022);
          pine(c, x, y, u * (1.92 - j * .22), .74 + random() * .16, colors, true, 760 + j * 16 + side);
        }
      }
      evergreenGarland(c, -w * .036, h * .103, u * .86, 1, random);
      evergreenGarland(c, w * 1.036, h * .1, u * .91, -1, random);
      grain(c, w, h, random, "#E8FFF4", "#0F1C3D"); vignette(c, w, h, "#08112761");
    });
    const flakes = drift(env, 59, "snow", []);
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h);
      aurora(c, w, h, t, .063, ["transparent", "#69B27A18", "#5BE7AEAF", "#84F2B844", "transparent"]);
      aurora(c, w, h, t + 4, -.008, ["transparent", "#5F50A02B", "#B08CEC8A", "#A48EDD48", "transparent"]);
      const sweep = mod(t * .058 + .48, 1), x = -w * .27 + sweep * w * 1.55;
      sleigh(c, x, h * (.433 - .081 * Math.sin(sweep * Math.PI)) + Math.sin(t * 1.22) * u * 6, u * 1.04, t, ["#774A55", "#FFD596", "#B33157"]);
      flakes(c, t);
    };
  }

  function palaceCity(c, w, h, u, random) {
    const base = h * .758;
    const col = linear(c, 0, base - h * .102, 0, h, ["#6E3846", "#43293D", "#241F32"]);
    poly(c, [[0, base + h * .063], [w * .26, base + h * .035], [w * .74, base + h * .035], [w, base + h * .062], [w, h], [0, h]], "#201D2E");
    c.fillStyle = col; c.fillRect(0, base - h * .012, w, h * .09);
    line(c, 0, base - h * .012, w, base - h * .012, "#C7865F", 2);
    for (let i = 0; i < 52; i += 1) {
      const x = w * i / 52;
      c.fillStyle = i % 2 ? "#583346" : "#432A3D"; c.fillRect(x, base - h * .028, w / 78, h * .017);
      if (i % 3 !== 0) {
        const dy = h * .013 * random();
        c.fillStyle = "#F8BD62"; c.fillRect(x, base + dy, 2.9 * u, 2 * u);
      }
    }
    for (const [x, scale] of [[.12, .77], [.25, .9], [.373, 1.1], [.5, 1.54], [.627, 1.1], [.75, .9], [.88, .77]]) {
      pagoda(c, x * w, base, u * scale, true);
    }
    c.strokeStyle = "#B87956"; c.lineWidth = 1.7 * u;
    c.beginPath(); c.moveTo(w * .47, base + h * .079); c.lineTo(w * .47, base + h * .022); c.quadraticCurveTo(w * .5, base - h * .036, w * .53, base + h * .022); c.lineTo(w * .53, base + h * .079); c.stroke();
    for (let i = 0; i < 16; i += 1) {
      const v = (i + 1) / 17, side = i % 2 ? -1 : 1;
      const x = w * (.5 + side * (.027 + v * .34)), y = base + h * (.051 + v * .116);
      glow(c, x, y, u * (9 + v * 14), "#E9764866"); disc(c, x, y, u * (1.3 + v * 1.7), "#FFC064");
    }
  }

  function springFestival(env) {
    const { width: w, height: h, random, layer, sprite } = env;
    const p = palettes.spring_festival, u = localScale(w, h);
    const still = layer((c) => {
      sky(c, w, h, p, "#E870683F", .49); starscape(c, w, h, random, 92, "#F8D8A8");
      mountainBed(c, w, h, random, p);
      palaceCity(c, w, h, u, random);
      cloudScarf(c, w, h, .42, .578, .46, "#E29A7463");
      for (const side of [-1, 1]) {
        const edge = side === -1 ? w * .04 : w * .96;
        glow(c, edge, h * .38, h * .25, "#EB594841");
        line(c, edge, h * .026, edge - side * w * .19, h * .113, "#AD603C", 1.4);
        cloudScroll(c, edge, h * .59, u * 1.19, "#E6A67595");
      }
      grain(c, w, h, random, "#F7BD99", "#120D24"); vignette(c, w, h, "#200B2B72");
    });
    const warmHalo = sprite(70, 70, (c) => glow(c, 35, 35, 35, "#FF903C77"));
    const bursts = [
      { x: .391, y: .33, radius: .139, wait: 2.17, period: 7.35, type: "chrysanthemum", colors: ["#FFE0A7", "#F68591", "#FFD36D"], count: 69 },
      { x: .599, y: .277, radius: .135, wait: .43, period: 7.83, type: "willow", colors: ["#FFDE94", "#F9A55E", "#FFE8C1"], count: 66 },
      { x: .746, y: .43, radius: .089, wait: 2.73, period: 8.6, type: "ring", colors: ["#F594AA", "#FFCD88", "#BD98CC"], count: 47 },
      { x: .253, y: .483, radius: .082, wait: 4.16, period: 6.58, type: "chrysanthemum", colors: ["#FFDFA5", "#F88987"], count: 45 },
      { x: .52, y: .475, radius: .072, wait: 5.9, period: 8.7, type: "ring", colors: ["#FCE1B7", "#A8C9C3"], count: 32 }
    ].map((b) => ({ ...b, x: b.x * w, y: b.y * h, radius: Math.min(w * .18, h * b.radius), launch: h * .685 }));
    const skyLights = Array.from({ length: 24 }, () => ({ x: .15 + .7 * random(), p: random(), size: 3.5 + random() * 8, speed: .021 + random() * .018 }));
    return (c, t) => {
      c.drawImage(still, 0, 0, w, h);
      for (const b of bursts) firework(c, b, t);
      for (const f of skyLights) {
        const progress = mod(f.p + t * f.speed, 1);
        const x = f.x * w + Math.sin(progress * 6 + f.p * 13) * u * 26, y = h * (.7 - progress * .42);
        const s = u * f.size * (1 - progress * .39);
        c.globalAlpha = .25 + .63 * Math.sin(progress * Math.PI);
        c.drawImage(warmHalo, x - s * 2.4, y - s * 2.4, s * 4.8, s * 4.8);
        lantern(c, x, y, s, t + f.p, "paper");
      }
      c.globalAlpha = 1;
      cloudScroll(c, w * (.21 + .054 * Math.sin(t * .19)), h * .556, u * .87, "#F8C3818A");
      cloudScroll(c, w * (.83 - .05 * Math.sin(t * .17)), h * .53, u * 1.09, "#F8BE858C");
      for (const [px, py, size] of [[.073, .292, 47], [.15, .369, 31], [.927, .292, 50], [.85, .371, 33]]) {
        const x = w * px, y = h * py, s = u * size;
        c.drawImage(warmHalo, x - 1.85 * s, y - 1.85 * s, 3.7 * s, 3.7 * s);
        lantern(c, x, y, s, t + px * 4);
      }
    };
  }

  const themes = { spring, summer, autumn, winter, christmas, spring_festival: springFestival };
  EWB.EntryScenes = { themes };
  Engine.register("entry", themes);
}());
