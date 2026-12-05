/* LEGACY — CharacterSystem renderer: stylized procedural characters with pseudo-3D turning */
'use strict';
L.Char = (function () {
  const U = L.util;
  const C = {};
  C.SKINS = ['#F7DCC6', '#EFC6A4', '#DDA67E', '#BF8058', '#93603F', '#64402A'];
  C.HAIR_COLORS = ['#1F1A17', '#47301F', '#7A4A2A', '#B27843', '#DDBA7E', '#9A958F', '#6B2C36'];
  C.HAIR = {
    m: [{ ru: 'Помпадур', en: 'Pompadour' }, { ru: 'Зачёс назад', en: 'Slick back' }, { ru: 'Кудри', en: 'Curls' }, { ru: 'Короткая', en: 'Crop' }],
    f: [{ ru: 'Длинные волны', en: 'Long waves' }, { ru: 'Каре', en: 'Bob' }, { ru: 'Пучок', en: 'Chignon' }, { ru: 'Хвост', en: 'Ponytail' }]
  };
  // garment colors: main, second (shirt/top), trousers, shoes, accent
  C.OUTFITS = {
    m: [
      { type: 'shirt', name: { ru: 'Ривьера', en: 'Riviera' }, main: '#702F3C', shirt: '#702F3C', pants: '#E9DCC3', shoes: '#6A4330', acc: '#C5A36A' },
      { type: 'suit', name: { ru: 'Классика', en: 'Classic' }, main: '#22344B', shirt: '#F4EFE6', pants: '#22344B', shoes: '#1F1A17', acc: '#702F3C', tie: '#702F3C' },
      { type: 'vest', name: { ru: 'Жилет', en: 'Waistcoat' }, main: '#4E2A2E', shirt: '#F3ECDF', pants: '#3B3233', shoes: '#2E1F18', acc: '#C5A36A', tie: '#A3262E' },
      { type: 'double', name: { ru: 'Двубортный', en: 'Double-breasted' }, main: '#2A2F36', shirt: '#F4EFE6', pants: '#2A2F36', shoes: '#1F1A17', acc: '#C5A36A', tie: '#C5A36A', lock: 'cl1' },
      { type: 'coat', name: { ru: 'Пальто', en: 'Overcoat' }, main: '#8A6A4A', shirt: '#F1E7D5', pants: '#22344B', shoes: '#3A2418', acc: '#702F3C', tie: '#22344B', lock: 'cl2' },
      { type: 'tux', name: { ru: 'Вечерний', en: 'Dinner jacket' }, main: '#F1E7D5', shirt: '#FFFFFF', pants: '#171C22', shoes: '#111111', acc: '#171C22', tie: '#171C22', lock: 'cl3' },
      { type: 'suit', name: { ru: 'Бархат', en: 'Velvet' }, main: '#4A1F2A', shirt: '#F1E7D5', pants: '#171C22', shoes: '#111111', acc: '#C5A36A', tie: '#C5A36A', velvet: true, premium: true }
    ],
    f: [
      { type: 'vest', name: { ru: 'Деловой', en: 'Business' }, main: '#4E2A2E', shirt: '#F3ECDF', pants: '#33292B', shoes: '#2E1F18', acc: '#C5A36A', tie: '#A3262E' },
      { type: 'jacket', name: { ru: 'Бордо', en: 'Bordeaux' }, main: '#702F3C', shirt: '#F1E7D5', pants: '#E9DCC3', shoes: '#3A2418', acc: '#C5A36A' },
      { type: 'dress', name: { ru: 'Платье', en: 'Dress' }, main: '#163B32', shirt: '#163B32', pants: '#163B32', shoes: '#171C22', acc: '#C5A36A' },
      { type: 'jacket', name: { ru: 'Кремовый', en: 'Cream suit' }, main: '#EDE2CD', shirt: '#171C22', pants: '#EDE2CD', shoes: '#795640', acc: '#C5A36A', lock: 'cl1' },
      { type: 'coat', name: { ru: 'Пальто', en: 'Coat' }, main: '#B08A5E', shirt: '#F1E7D5', pants: '#171C22', shoes: '#171C22', acc: '#702F3C', lock: 'cl2' },
      { type: 'dress', name: { ru: 'Вечернее', en: 'Evening' }, main: '#5A1F2C', shirt: '#5A1F2C', pants: '#5A1F2C', shoes: '#C5A36A', acc: '#C5A36A', long: true, lock: 'cl3' },
      { type: 'jacket', name: { ru: 'Бархат', en: 'Velvet' }, main: '#163B32', shirt: '#F1E7D5', pants: '#171C22', shoes: '#111111', acc: '#C5A36A', velvet: true, premium: true }
    ]
  };
  C.PALETTES = [
    { name: { ru: 'Исходная', en: 'Original' } },
    { name: { ru: 'Изумруд', en: 'Emerald' }, main: '#1E4D40' },
    { name: { ru: 'Графит', en: 'Graphite' }, main: '#2B3038' },
    { name: { ru: 'Табак', en: 'Tobacco' }, main: '#795640' },
    { name: { ru: 'Сапфир', en: 'Sapphire' }, main: '#2C4A73', plus: true },
    { name: { ru: 'Слоновая кость', en: 'Ivory' }, main: '#E8DCC4', plus: true }
  ];
  C.LOOKS = [
    { name: { ru: 'Молодой основатель', en: 'Young founder' }, m: { hair: 3, outfit: 0, palette: 0 }, f: { hair: 3, outfit: 1, palette: 0 } },
    { name: { ru: 'Старые деньги', en: 'Old money' }, m: { hair: 0, outfit: 2, palette: 0 }, f: { hair: 2, outfit: 0, palette: 0 } },
    { name: { ru: 'Средиземноморье', en: 'Mediterranean' }, m: { hair: 2, outfit: 0, palette: 3 }, f: { hair: 0, outfit: 2, palette: 0 } },
    { name: { ru: 'Сити', en: 'The City' }, m: { hair: 1, outfit: 1, palette: 2 }, f: { hair: 1, outfit: 0, palette: 2 } }
  ];

  C.outfitOf = function (app) {
    const list = C.OUTFITS[app.gender] || C.OUTFITS.m;
    const o = Object.assign({}, list[U.clamp(app.outfit | 0, 0, list.length - 1)]);
    const p = C.PALETTES[app.palette | 0];
    if (p && p.main && app.palette) {
      if (o.type === 'shirt') { o.main = p.main; o.shirt = p.main; }
      else if (o.type === 'dress') { o.main = p.main; o.shirt = p.main; o.pants = p.main; }
      else { o.main = p.main; if (o.pants === list[app.outfit | 0].main) o.pants = p.main; }
    }
    return o;
  };

  /* ---------- drawing helpers ---------- */
  function lg(ctx, x0, y0, x1, y1, c, light, dark) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, U.shade(c, light == null ? 0.14 : light));
    g.addColorStop(0.55, c);
    g.addColorStop(1, U.shade(c, dark == null ? -0.2 : dark));
    return g;
  }
  function fs(ctx, fill, stroke, lw) {
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2.2; ctx.stroke(); }
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function line(ctx, pts, w, col, cap) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = cap || 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function limb(ctx, x0, y0, x1, y1, x2, y2, w, col) {
    // outlined limb: dark outline then fill then highlight
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x1, y1, x2, y2);
    ctx.strokeStyle = U.shade(col, -0.45); ctx.lineWidth = w + 4; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0 - w * 0.18, y0 + 2); ctx.quadraticCurveTo(x1 - w * 0.22, y1, x2 - w * 0.2, y2 - 3);
    ctx.strokeStyle = U.rgba('#ffffff', 0.13); ctx.lineWidth = w * 0.32; ctx.stroke();
  }

  /**
   * Draw a full character. Origin = feet center. Units ≈ px at scale 1 (height ≈ 210).
   * opts: { yaw (rad), t (sec), pose: 'stand'|'table', expr: 'neutral'|'happy'|'annoyed'|'think'|'surprised', lean, watch, blink }
   */
  C.draw = function (ctx, app, x, y, scale, opts) {
    opts = opts || {};
    const t = opts.t || 0;
    const yaw = opts.yaw || 0;
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    const back = cs < -0.05;
    const kx = 0.74 + 0.26 * Math.abs(cs);
    const fem = app.gender === 'f';
    const skin = C.SKINS[app.skin | 0] || C.SKINS[1];
    const hairC = C.HAIR_COLORS[app.hairColor | 0] || C.HAIR_COLORS[0];
    const o = C.outfitOf(app);
    const breath = Math.sin(t * 2.1) * 1;
    const sway = Math.sin(t * 0.8) * 0.025 + (opts.tilt || 0);
    const ol = (c) => U.shade(c, -0.45);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // contact shadow
    if (opts.pose !== 'table') {
      const sg = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
      sg.addColorStop(0, 'rgba(10,14,18,0.38)'); sg.addColorStop(1, 'rgba(10,14,18,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 0, 48, 12, 0, 0, Math.PI * 2); ctx.fill();
    }

    const SW = (fem ? 24 : 29) * kx; // shoulder half-width
    const HW = (fem ? 22 : 21) * kx; // hip half-width
    const shY = -124 + breath * 0.6, hipY = -64;
    const lean = opts.lean || 0;

    /* ---- legs & shoes ---- */
    const dress = o.type === 'dress';
    const coat = o.type === 'coat';
    if (opts.pose !== 'table') {
      const legW = fem ? 13 : 15;
      const lx = 9 * kx, legOff = sn * 3;
      const legCol = dress ? U.shade(skin, -0.04) : o.pants;
      [[-1], [1]].forEach(([sgn]) => {
        const xx = sgn * lx + legOff;
        limb(ctx, xx, hipY + 4, xx + sgn * 0.5, -36, xx, -12, legW, legCol);
      });
      if (!dress && !back) { // trouser crease
        ctx.strokeStyle = U.rgba('#000000', 0.12); ctx.lineWidth = 1.2;
        [-1, 1].forEach((sgn) => { ctx.beginPath(); ctx.moveTo(sgn * lx + legOff, hipY + 10); ctx.lineTo(sgn * lx + legOff, -16); ctx.stroke(); });
      }
      // shoes
      [-1, 1].forEach((sgn) => {
        const xx = sgn * lx + legOff + sn * 4;
        ctx.beginPath();
        if (fem) {
          ctx.moveTo(xx - 7, -10); ctx.quadraticCurveTo(xx - 8, -2, xx - 4 + sgn * 2 + sn * 5, -1);
          ctx.lineTo(xx + 6 + sn * 6, -1); ctx.quadraticCurveTo(xx + 8, -6, xx + 6, -11); ctx.closePath();
        } else {
          ctx.ellipse(xx + sn * 4, -5, 11 + Math.abs(sn) * 4, 6.5, 0, 0, Math.PI * 2);
        }
        fs(ctx, lg(ctx, xx - 10, -12, xx + 10, 0, o.shoes, 0.2, -0.3), ol(o.shoes), 2);
        ctx.fillStyle = U.rgba('#ffffff', 0.25); ctx.beginPath(); ctx.ellipse(xx - 3 + sn * 4, -8, 4, 1.6, -0.2, 0, Math.PI * 2); ctx.fill();
        if (fem) { ctx.fillStyle = U.shade(o.shoes, -0.3); ctx.fillRect(xx - 7, -6, 3, 6); }
      });
    }

    ctx.save();
    ctx.translate(lean * 6, 0);

    /* ---- back hair (behind body) ---- */
    const headY = -160 + breath * 0.9 + (opts.pose === 'table' ? 0 : 0);
    const R = fem ? 29 : 30;
    const faceX = sn * R * 0.5;
    if (fem && !back) drawHairBack(ctx, app, hairC, headY, R, sn, t);

    /* ---- far arm (behind torso) ---- */
    const sleeveCol = (o.type === 'shirt' || o.type === 'vest') ? o.shirt : o.main;
    const farSide = sn >= 0 ? 1 : -1; // screen side that's farther
    const armW = fem ? 12 : 14;
    function arm(side, isFar) {
      const sx = side * (SW - 4), sy = shY + 8;
      let ex, ey, hx, hy;
      if (opts.pose === 'table') {
        ex = side * (SW + 8); ey = -82; hx = side * 12 + sn * 6; hy = -60;
      } else {
        const sw = Math.sin(t * 2.1 + side) * 1.5;
        ex = side * (SW + 4); ey = -92; hx = side * (SW + 1) + sw; hy = -60 + Math.abs(sw) * 0.3;
      }
      const col = isFar ? U.shade(sleeveCol, -0.12) : sleeveCol;
      limb(ctx, sx, sy, ex, ey, hx, hy - 4, armW, col);
      // cuff
      if (o.type !== 'shirt') { ctx.beginPath(); ctx.arc(hx, hy - 5, armW * 0.45, 0, Math.PI * 2); fs(ctx, o.shirt === o.main ? U.shade(o.main, 0.2) : '#F4EFE6', ol('#cccccc'), 1.2); }
      else { // rolled sleeve: forearm skin
        limb(ctx, (sx + hx) / 2 + side * 2, (sy + hy) / 2 + 4, hx + side, hy - 10, hx, hy - 4, armW * 0.75, skin);
        ctx.beginPath(); ctx.ellipse((sx + hx) / 2 + side * 3, (sy + hy) / 2 + 2, armW * 0.58, 4, side * 0.3, 0, Math.PI * 2); fs(ctx, U.shade(o.main, 0.1), ol(o.main), 1.5);
      }
      // hand
      ctx.beginPath(); ctx.ellipse(hx, hy, 7, 8, 0, 0, Math.PI * 2); fs(ctx, lg(ctx, hx - 7, hy - 7, hx + 7, hy + 7, skin), ol(skin), 1.8);
      ctx.beginPath(); ctx.ellipse(hx - side * 5, hy - 3, 3, 4.5, side * 0.5, 0, Math.PI * 2); fs(ctx, skin, ol(skin), 1.4);
      if (opts.watch && side === -1 && !isFar) {
        ctx.fillStyle = opts.watch; rr(ctx, hx - 6, hy - 12, 12, 4, 2); ctx.fill();
        ctx.fillStyle = '#fff8e0'; ctx.beginPath(); ctx.arc(hx, hy - 10, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (!back) arm(farSide, true);

    /* ---- torso ---- */
    const waistW = (fem ? 17 : 22) * kx;
    const hemY = coat ? -26 : (o.type === 'suit' || o.type === 'double' || o.type === 'tux' || o.type === 'jacket') ? -54 : hipY + 2;
    const torsoCol = (o.type === 'shirt') ? o.shirt : (o.type === 'vest' ? o.shirt : o.main);
    // hips/trousers top
    if (!dress && opts.pose !== 'table') {
      ctx.beginPath(); ctx.moveTo(-HW, hipY - 8); ctx.lineTo(HW, hipY - 8); ctx.lineTo(HW + 1, hipY + 12); ctx.lineTo(-HW - 1, hipY + 12); ctx.closePath();
      fs(ctx, lg(ctx, -HW, 0, HW, 0, o.pants), ol(o.pants), 2);
    }
    if (dress) {
      const skirtB = o.long ? -8 : -28;
      const fl = Math.sin(t * 1.3) * 1.2;
      ctx.beginPath(); ctx.moveTo(-waistW, -78); ctx.lineTo(waistW, -78);
      ctx.quadraticCurveTo(HW + 10, -50, HW + 14 + fl, skirtB); ctx.quadraticCurveTo(0, skirtB + 6, -HW - 14 + fl, skirtB);
      ctx.quadraticCurveTo(-HW - 10, -50, -waistW, -78); ctx.closePath();
      fs(ctx, lg(ctx, -HW - 14, 0, HW + 14, 0, o.main, 0.16, -0.28), ol(o.main));
      ctx.strokeStyle = U.rgba('#000', 0.12); ctx.lineWidth = 1.4;
      [-8, 6].forEach((dx) => { ctx.beginPath(); ctx.moveTo(dx * kx, -70); ctx.quadraticCurveTo(dx * 1.6, -46, dx * 2.1 + fl, skirtB + 2); ctx.stroke(); });
    }
    ctx.beginPath();
    ctx.moveTo(-SW + 3, shY);
    ctx.quadraticCurveTo(0, shY - 7, SW - 3, shY);
    ctx.quadraticCurveTo(SW + 3, shY + 4, SW + 1, shY + 16);
    ctx.quadraticCurveTo(waistW + 3, -88, waistW + (hemY > -60 ? 2 : 6), hemY);
    if (coat) ctx.lineTo(waistW + 8, hemY);
    ctx.quadraticCurveTo(0, hemY + 5, -waistW - (hemY > -60 ? 2 : 6) - (coat ? 8 : 0), hemY);
    ctx.quadraticCurveTo(-waistW - 3, -88, -SW - 1, shY + 16);
    ctx.quadraticCurveTo(-SW - 3, shY + 4, -SW + 3, shY);
    ctx.closePath();
    const tc = back ? (o.type === 'vest' ? o.main : torsoCol) : torsoCol;
    fs(ctx, lg(ctx, -SW, 0, SW, 0, tc, 0.15, -0.24), ol(tc));
    if (o.velvet) {
      const vg = ctx.createRadialGradient(-SW * 0.3, shY + 20, 2, -SW * 0.3, shY + 20, 40);
      vg.addColorStop(0, 'rgba(255,255,255,0.18)'); vg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = vg; ctx.fill();
    }

    const cx = faceX * 0.45; // torso front center shift
    if (!back) {
      if (o.type === 'shirt') {
        // collar + placket
        ctx.beginPath(); ctx.moveTo(cx - 9, shY - 4); ctx.lineTo(cx, shY + 9); ctx.lineTo(cx + 9, shY - 4); ctx.lineTo(cx + 5, shY + 4); ctx.lineTo(cx, shY + 11); ctx.lineTo(cx - 5, shY + 4); ctx.closePath();
        fs(ctx, U.shade(o.shirt, 0.12), ol(o.shirt), 1.6);
        ctx.beginPath(); ctx.moveTo(cx - 5, shY - 3); ctx.lineTo(cx, shY + 7); ctx.lineTo(cx + 5, shY - 3); ctx.closePath(); fs(ctx, U.shade(skin, -0.05));
        for (let i = 0; i < 4; i++) { ctx.fillStyle = U.shade(o.shirt, 0.45); ctx.beginPath(); ctx.arc(cx, shY + 18 + i * 12, 1.7, 0, Math.PI * 2); ctx.fill(); }
        // belt
        ctx.fillStyle = '#3A2418'; ctx.fillRect(-waistW - 1, hipY - 1, waistW * 2 + 2, 6);
        ctx.fillStyle = o.acc; rr(ctx, cx - 4, hipY - 2, 8, 8, 1.5); ctx.fill();
      } else if (o.type === 'vest') {
        // shirt visible at top, vest body with V
        ctx.beginPath(); ctx.moveTo(-SW + 6, shY + 4); ctx.lineTo(cx - 3, shY + 4); ctx.lineTo(cx, shY + 34); ctx.lineTo(cx + 3, shY + 4); ctx.lineTo(SW - 6, shY + 4);
        ctx.quadraticCurveTo(waistW + 2, -86, waistW + 2, hipY + 4); ctx.lineTo(cx + 2, hipY + 9); ctx.lineTo(cx - 2, hipY + 9); ctx.lineTo(-waistW - 2, hipY + 4);
        ctx.quadraticCurveTo(-waistW - 2, -86, -SW + 6, shY + 4); ctx.closePath();
        fs(ctx, lg(ctx, -SW, 0, SW, 0, o.main, 0.14, -0.24), ol(o.main), 2);
        drawTie(ctx, cx, shY, o.tie, 30);
        for (let i = 0; i < 3; i++) { ctx.fillStyle = o.acc; ctx.beginPath(); ctx.arc(cx + 1, shY + 40 + i * 9, 1.8, 0, Math.PI * 2); ctx.fill(); }
        ctx.strokeStyle = U.rgba('#000', 0.2); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-waistW + 4, -86); ctx.lineTo(-waistW + 12, -86); ctx.stroke();
      } else if (o.type === 'dress') {
        ctx.beginPath(); ctx.moveTo(cx - 10, shY - 2); ctx.quadraticCurveTo(cx, shY + 14, cx + 10, shY - 2); ctx.closePath(); fs(ctx, U.shade(skin, -0.04));
        ctx.fillStyle = o.acc; ctx.fillRect(-waistW, -80, waistW * 2, 4);
        // necklace
        ctx.strokeStyle = '#E8D3A0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, shY - 4, 10, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
        ctx.fillStyle = '#F6E7BF'; ctx.beginPath(); ctx.arc(cx, shY + 6, 2.2, 0, Math.PI * 2); ctx.fill();
      } else {
        // jacket family: shirt V, lapels, buttons
        const vDepth = o.type === 'tux' ? 46 : o.type === 'coat' ? 40 : 38;
        ctx.beginPath(); ctx.moveTo(cx - 11, shY - 3); ctx.lineTo(cx, shY + vDepth); ctx.lineTo(cx + 11, shY - 3); ctx.closePath();
        fs(ctx, fem && o.shirt === '#171C22' ? o.shirt : U.shade(o.shirt, 0), ol(o.shirt), 1.4);
        if (!fem) {
          ctx.beginPath(); ctx.moveTo(cx - 7, shY - 3); ctx.lineTo(cx - 1, shY + 6); ctx.lineTo(cx - 5, shY + 9); ctx.closePath(); fs(ctx, '#ffffff', '#cfc7b8', 1);
          ctx.beginPath(); ctx.moveTo(cx + 7, shY - 3); ctx.lineTo(cx + 1, shY + 6); ctx.lineTo(cx + 5, shY + 9); ctx.closePath(); fs(ctx, '#ffffff', '#cfc7b8', 1);
          if (o.type === 'tux') drawBow(ctx, cx, shY + 6, o.tie); else drawTie(ctx, cx, shY, o.tie || o.acc, vDepth - 4);
        } else {
          ctx.beginPath(); ctx.moveTo(cx - 9, shY - 3); ctx.quadraticCurveTo(cx, shY + 10, cx + 9, shY - 3); ctx.closePath(); fs(ctx, U.shade(skin, -0.04));
          ctx.fillStyle = '#F6E7BF'; ctx.beginPath(); ctx.arc(cx, shY + 9, 2.2, 0, Math.PI * 2); ctx.fill();
        }
        const lapCol = o.type === 'tux' ? '#171C22' : U.shade(o.main, -0.08);
        [-1, 1].forEach((sgn) => {
          ctx.beginPath();
          ctx.moveTo(cx + sgn * 11, shY - 4); ctx.lineTo(cx + sgn * 2, shY + vDepth + 2);
          ctx.lineTo(cx + sgn * 9, shY + vDepth - 12); ctx.lineTo(cx + sgn * 16, shY + 18); ctx.lineTo(cx + sgn * 12, shY + 12); ctx.lineTo(cx + sgn * 17, shY + 4); ctx.closePath();
          fs(ctx, lg(ctx, cx - 16, 0, cx + 16, 0, lapCol, 0.2, -0.15), ol(o.main), 1.6);
        });
        if (o.type === 'double') {
          [-6, 6].forEach((dx) => [0, 12].forEach((dy) => { ctx.fillStyle = o.acc; ctx.beginPath(); ctx.arc(cx + dx, shY + vDepth + 8 + dy, 2, 0, Math.PI * 2); ctx.fill(); }));
        } else {
          [0, 12].forEach((dy) => { ctx.fillStyle = U.shade(o.main, -0.35); ctx.beginPath(); ctx.arc(cx + 2, shY + vDepth + 6 + dy, 2, 0, Math.PI * 2); ctx.fill(); });
        }
        // pocket square
        if (!fem || o.type === 'coat') { ctx.beginPath(); ctx.moveTo(cx - SW + 10, shY + 30); ctx.lineTo(cx - SW + 14, shY + 25); ctx.lineTo(cx - SW + 18, shY + 30); ctx.closePath(); fs(ctx, o.acc); }
        ctx.strokeStyle = U.rgba('#000', 0.22); ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(cx - SW + 8, shY + 31); ctx.lineTo(cx - SW + 19, shY + 31); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - waistW + 2, -70); ctx.lineTo(cx - waistW + 13, -70); ctx.moveTo(cx + waistW - 13, -70); ctx.lineTo(cx + waistW - 2, -70); ctx.stroke();
        if (coat) { ctx.fillStyle = U.shade(o.main, -0.2); ctx.fillRect(-waistW - 5, -78, (waistW + 5) * 2, 5); ctx.fillStyle = o.acc; rr(ctx, cx - 4, -80, 8, 9, 2); ctx.fill(); }
      }
    } else {
      // back seam
      ctx.strokeStyle = U.rgba('#000', 0.18); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, shY + 4); ctx.lineTo(0, hemY - 2); ctx.stroke();
    }

    /* ---- neck ---- */
    ctx.beginPath(); rr(ctx, -8 * kx + faceX * 0.3, headY + 20, 16 * kx, 20, 6);
    fs(ctx, U.shade(skin, -0.12), ol(skin), 1.6);

    /* ---- near arm ---- */
    if (!back) arm(-farSide, false); else { arm(1, false); arm(-1, false); }

    /* ---- head ---- */
    ctx.save();
    ctx.translate(0, headY);
    ctx.rotate(sway);
    drawHead(ctx, app, skin, hairC, R, sn, cs, back, fem, t, opts);
    ctx.restore();

    ctx.restore(); // lean
    ctx.restore();
  };

  function drawTie(ctx, cx, shY, col, len) {
    ctx.beginPath(); ctx.moveTo(cx - 3.5, shY + 5); ctx.lineTo(cx + 3.5, shY + 5); ctx.lineTo(cx + 2, shY + 10);
    ctx.lineTo(cx + 5, shY + len); ctx.lineTo(cx, shY + len + 5); ctx.lineTo(cx - 5, shY + len); ctx.lineTo(cx - 2, shY + 10); ctx.closePath();
    fs(ctx, lg(ctx, cx - 5, 0, cx + 5, 0, col, 0.25, -0.2), U.shade(col, -0.45), 1.3);
  }
  function drawBow(ctx, cx, y, col) {
    ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx - 9, y - 5); ctx.lineTo(cx - 9, y + 5); ctx.closePath();
    ctx.moveTo(cx, y); ctx.lineTo(cx + 9, y - 5); ctx.lineTo(cx + 9, y + 5); ctx.closePath(); fs(ctx, col);
    ctx.beginPath(); ctx.arc(cx, y, 2.5, 0, Math.PI * 2); fs(ctx, col);
  }

  function headPath(ctx, R, fem, kxh, jawShift) {
    const j = fem ? 0.42 : 0.56;
    ctx.beginPath();
    ctx.moveTo(-R * kxh, -0.1 * R);
    ctx.bezierCurveTo(-R * kxh, -1.28 * R, R * kxh, -1.28 * R, R * kxh, -0.1 * R);
    ctx.bezierCurveTo(R * kxh, 0.55 * R, (j * R + jawShift) * kxh, 1.02 * R, jawShift * 0.6, 1.04 * R);
    ctx.bezierCurveTo((-j * R + jawShift) * kxh, 1.02 * R, -R * kxh, 0.55 * R, -R * kxh, -0.1 * R);
    ctx.closePath();
  }

  function drawHead(ctx, app, skin, hairC, R, sn, cs, back, fem, t, opts) {
    const kxh = 0.9 + 0.1 * Math.abs(cs);
    const fx = sn * R * 0.5;
    const ol = U.shade(skin, -0.42);
    // ears
    const earOff = R * 0.98 * kxh;
    [-1, 1].forEach((side) => {
      const ex = side * earOff + sn * R * 0.18;
      if (!back && ((side === 1 && sn > 0.45) || (side === -1 && sn < -0.45))) return;
      ctx.beginPath(); ctx.ellipse(ex, 0.12 * R, 0.2 * R, 0.27 * R, 0, 0, Math.PI * 2); fs(ctx, U.shade(skin, -0.06), ol, 1.8);
      ctx.beginPath(); ctx.ellipse(ex, 0.14 * R, 0.09 * R, 0.15 * R, 0, 0, Math.PI * 2); ctx.fillStyle = U.shade(skin, -0.2); ctx.fill();
      if (fem && !back) { ctx.fillStyle = '#E9D59E'; ctx.beginPath(); ctx.arc(ex, 0.4 * R, 2.4, 0, Math.PI * 2); ctx.fill(); }
    });
    // head
    headPath(ctx, R, fem, kxh, sn * R * 0.22);
    const hg = ctx.createRadialGradient(-R * 0.35 + fx * 0.4, -R * 0.3, R * 0.2, 0, 0, R * 1.3);
    hg.addColorStop(0, U.shade(skin, 0.12)); hg.addColorStop(0.6, skin); hg.addColorStop(1, U.shade(skin, -0.16));
    fs(ctx, hg, ol, 2.2);

    if (back) { drawHairFront(ctx, app, hairC, R, sn, true, t); return; }

    // cheeks
    [-1, 1].forEach((side) => {
      const cg = ctx.createRadialGradient(fx + side * R * 0.5, R * 0.42, 1, fx + side * R * 0.5, R * 0.42, R * 0.26);
      cg.addColorStop(0, U.rgba('#E07A6A', fem ? 0.35 : 0.18)); cg.addColorStop(1, U.rgba('#E07A6A', 0));
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(fx + side * R * 0.5, R * 0.42, R * 0.26, 0, Math.PI * 2); ctx.fill();
    });
    // eyes
    const expr = opts.expr || 'neutral';
    const blinkPhase = (t + (opts.blinkSeed || 0)) % 4.2;
    const blink = blinkPhase < 0.12 ? 0.1 : 1;
    const eyeY = R * 0.08, eyeDX = R * 0.37;
    const irisC = app.eyes || '#3B2A20';
    [-1, 1].forEach((side) => {
      const ex = fx + side * eyeDX * kxh;
      const w = R * 0.17 * (1 - Math.abs(sn) * (side * sn > 0 ? 0.35 : 0.05));
      const h = R * 0.21 * blink * (expr === 'happy' ? 0.75 : expr === 'surprised' ? 1.15 : 1);
      ctx.beginPath(); ctx.ellipse(ex, eyeY, w, Math.max(0.6, h), 0, 0, Math.PI * 2); ctx.fillStyle = '#FBF8F2'; ctx.fill();
      if (blink > 0.5) {
        ctx.save(); ctx.clip();
        const ix = ex + sn * R * 0.06;
        ctx.beginPath(); ctx.arc(ix, eyeY + R * 0.02, R * 0.12, 0, Math.PI * 2); ctx.fillStyle = irisC; ctx.fill();
        ctx.beginPath(); ctx.arc(ix, eyeY + R * 0.02, R * 0.065, 0, Math.PI * 2); ctx.fillStyle = '#120E0C'; ctx.fill();
        ctx.beginPath(); ctx.arc(ix - R * 0.04, eyeY - R * 0.04, R * 0.035, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.restore();
      }
      // upper lid / lashes
      ctx.beginPath(); ctx.ellipse(ex, eyeY, w * 1.05, Math.max(0.6, h), 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.strokeStyle = '#2A1E19'; ctx.lineWidth = fem ? 2.8 : 2.2; ctx.stroke();
      if (fem) { ctx.beginPath(); ctx.moveTo(ex + side * w * 0.95, eyeY - h * 0.45); ctx.lineTo(ex + side * w * 1.35, eyeY - h * 0.8); ctx.stroke(); }
      // brows
      const bY = eyeY - R * 0.33;
      let ang = side * 0.08;
      if (expr === 'annoyed') ang = -side * 0.28;
      if (expr === 'think') ang = side === 1 ? 0.25 : -0.05;
      if (expr === 'happy') ang = side * 0.16;
      if (expr === 'surprised') ang = side * 0.2;
      const bh = expr === 'surprised' ? -R * 0.08 : 0;
      ctx.save(); ctx.translate(ex, bY + bh); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(-w * 1.15, 1.5); ctx.quadraticCurveTo(0, -3.5, w * 1.15, 1.5);
      ctx.strokeStyle = U.shade(app._browC || '#2A1E19', 0); ctx.lineWidth = fem ? 2.6 : 3.8; ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
    });
    // glasses
    if (app.glasses) {
      ctx.strokeStyle = '#2B2622'; ctx.lineWidth = 2;
      [-1, 1].forEach((side) => { rr(ctx, fx + side * eyeDX * kxh - R * 0.24, eyeY - R * 0.2, R * 0.48, R * 0.38, 5); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(fx - eyeDX * kxh + R * 0.24, eyeY - 2); ctx.lineTo(fx + eyeDX * kxh - R * 0.24, eyeY - 2); ctx.stroke();
    }
    // nose
    const nx = fx + sn * R * 0.14;
    ctx.beginPath(); ctx.moveTo(nx - R * 0.02, R * 0.14); ctx.quadraticCurveTo(nx + R * 0.1 * (sn >= 0 ? 1 : -1) + sn * 3, R * 0.36, nx - R * 0.06, R * 0.42);
    ctx.strokeStyle = U.shade(skin, -0.3); ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke();
    ctx.fillStyle = U.rgba('#ffffff', 0.25); ctx.beginPath(); ctx.ellipse(nx - R * 0.02, R * 0.28, 1.6, 3, 0, 0, Math.PI * 2); ctx.fill();
    // mouth
    const my = R * 0.62, mx = fx + sn * R * 0.06;
    ctx.lineCap = 'round';
    if (expr === 'happy') {
      ctx.beginPath(); ctx.moveTo(mx - R * 0.22, my - 2); ctx.quadraticCurveTo(mx, my + R * 0.24, mx + R * 0.22, my - 2); ctx.closePath();
      fs(ctx, '#7A2E2E', '#4A1C1C', 1.6);
      ctx.save(); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(mx - R * 0.22, my - 3, R * 0.44, R * 0.08); ctx.restore();
    } else if (expr === 'annoyed') {
      ctx.beginPath(); ctx.moveTo(mx - R * 0.16, my + 3); ctx.quadraticCurveTo(mx, my - 2, mx + R * 0.16, my + 3);
      ctx.strokeStyle = '#6A3030'; ctx.lineWidth = 2.6; ctx.stroke();
    } else if (expr === 'think') {
      ctx.beginPath(); ctx.ellipse(mx + R * 0.08, my + 1, R * 0.07, R * 0.05, 0, 0, Math.PI * 2); ctx.fillStyle = '#7A3A35'; ctx.fill();
    } else if (expr === 'surprised') {
      ctx.beginPath(); ctx.ellipse(mx, my + 2, R * 0.09, R * 0.12, 0, 0, Math.PI * 2); fs(ctx, '#6E2A2A', '#4A1C1C', 1.4);
    } else {
      ctx.beginPath(); ctx.moveTo(mx - R * 0.17, my); ctx.quadraticCurveTo(mx, my + R * 0.11, mx + R * 0.17, my);
      ctx.strokeStyle = '#7A3A35'; ctx.lineWidth = 2.6; ctx.stroke();
    }
    if (fem) { ctx.beginPath(); ctx.moveTo(mx - R * 0.12, my + R * 0.06); ctx.quadraticCurveTo(mx, my + R * 0.14, mx + R * 0.12, my + R * 0.06); ctx.strokeStyle = U.rgba('#A0404A', 0.55); ctx.lineWidth = 2.4; ctx.stroke(); }
    // beard
    if (app.beard && app.gender === 'm') {
      ctx.save(); headPath(ctx, R, false, kxh, sn * R * 0.22); ctx.clip();
      ctx.fillStyle = U.rgba(hairC, 0.85);
      ctx.beginPath(); ctx.moveTo(-R, R * 0.25); ctx.quadraticCurveTo(fx, R * 0.42, R, R * 0.25); ctx.lineTo(R, R * 1.2); ctx.lineTo(-R, R * 1.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(mx, my + 1, R * 0.24, R * 0.1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(mx - R * 0.17, my); ctx.quadraticCurveTo(mx, my + R * 0.11, mx + R * 0.17, my); ctx.strokeStyle = '#7A3A35'; ctx.lineWidth = 2.4; ctx.stroke();
    }
    drawHairFront(ctx, app, hairC, R, sn, false, t);
  }

  function hairFill(ctx, hairC, R) {
    const g = ctx.createLinearGradient(-R, -R * 1.3, R, R * 0.2);
    g.addColorStop(0, U.shade(hairC, 0.22)); g.addColorStop(0.5, hairC); g.addColorStop(1, U.shade(hairC, -0.3));
    return g;
  }
  function shine(ctx, R, sn) {
    ctx.strokeStyle = U.rgba('#ffffff', 0.22); ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-R * 0.25 + sn * 6, -R * 0.55, R * 0.45, Math.PI * 1.15, Math.PI * 1.5); ctx.stroke();
  }

  function drawHairBack(ctx, app, hairC, headY, R, sn, t) {
    const style = app.hair | 0;
    ctx.save(); ctx.translate(0, headY);
    const ol = U.shade(hairC, -0.45);
    if (style === 0) { // long waves
      ctx.beginPath();
      ctx.moveTo(-R * 1.08, -R * 0.2);
      ctx.bezierCurveTo(-R * 1.5, R * 1.2, -R * 1.25, R * 2.2, -R * 0.7, R * 2.35);
      ctx.quadraticCurveTo(0, R * 2.1, R * 0.7, R * 2.35);
      ctx.bezierCurveTo(R * 1.25, R * 2.2, R * 1.5, R * 1.2, R * 1.08, -R * 0.2);
      ctx.closePath(); fs(ctx, hairFill(ctx, hairC, R * 1.5), ol, 2);
    } else if (style === 1) { // bob
      ctx.beginPath(); ctx.moveTo(-R * 1.12, -R * 0.2); ctx.quadraticCurveTo(-R * 1.25, R * 0.9, -R * 0.95, R * 1.05);
      ctx.lineTo(R * 0.95, R * 1.05); ctx.quadraticCurveTo(R * 1.25, R * 0.9, R * 1.12, -R * 0.2); ctx.closePath();
      fs(ctx, hairFill(ctx, hairC, R), ol, 2);
    } else if (style === 3) { // ponytail
      const sw = Math.sin(t * 1.6) * 4;
      ctx.beginPath(); ctx.moveTo(R * 0.5, -R * 0.7);
      ctx.bezierCurveTo(R * 1.5 + sw, -R * 0.3, R * 1.3 + sw, R * 1.2, R * 0.9 + sw, R * 1.7);
      ctx.quadraticCurveTo(R * 0.8 + sw, R * 0.9, R * 0.4, -R * 0.2); ctx.closePath();
      fs(ctx, hairFill(ctx, hairC, R), ol, 2);
    }
    ctx.restore();
  }

  function drawHairFront(ctx, app, hairC, R, sn, back, t) {
    const style = app.hair | 0;
    const fem = app.gender === 'f';
    const ol = U.shade(hairC, -0.45);
    const fx = sn * R * 0.35;
    ctx.lineJoin = 'round';
    if (back) {
      ctx.beginPath(); ctx.moveTo(-R * 1.05, R * 0.1);
      ctx.bezierCurveTo(-R * 1.15, -R * 1.4, R * 1.15, -R * 1.4, R * 1.05, R * 0.1);
      if (fem && (style === 0 || style === 1)) { ctx.lineTo(R * 1.1, style === 0 ? R * 2.3 : R * 1.05); ctx.lineTo(-R * 1.1, style === 0 ? R * 2.3 : R * 1.05); }
      else ctx.quadraticCurveTo(0, R * 0.75, -R * 1.05, R * 0.1);
      ctx.closePath(); fs(ctx, hairFill(ctx, hairC, R), ol, 2);
      if (fem && style === 2) { ctx.beginPath(); ctx.arc(0, -R * 0.55, R * 0.38, 0, Math.PI * 2); fs(ctx, hairFill(ctx, hairC, R * 0.5), ol, 2); }
      if (fem && style === 3) { ctx.beginPath(); ctx.moveTo(-R * 0.15, -R * 0.4); ctx.quadraticCurveTo(Math.sin(t * 1.6) * 5, R * 1.3, R * 0.15, R * 1.7); ctx.lineWidth = 12; ctx.strokeStyle = hairC; ctx.lineCap = 'round'; ctx.stroke(); }
      return;
    }
    if (!fem) {
      if (style === 0) { // side part with volume
        ctx.beginPath();
        ctx.moveTo(-R * 1.02, R * 0.05);
        ctx.bezierCurveTo(-R * 1.18, -R * 1.25, R * 0.4, -R * 1.62, R * 1.06, -R * 0.55);
        ctx.quadraticCurveTo(R * 1.12, -R * 0.2, R * 1.0, R * 0.05);
        ctx.quadraticCurveTo(R * 0.92, -R * 0.42, R * 0.55 + fx, -R * 0.56);
        ctx.bezierCurveTo(R * 0.1 + fx, -R * 0.42, -R * 0.4 + fx, -R * 0.75, -R * 0.62 + fx, -R * 0.42);
        ctx.quadraticCurveTo(-R * 0.86, -R * 0.2, -R * 1.02, R * 0.05);
        ctx.closePath(); fs(ctx, hairFill(ctx, hairC, R), ol, 2.2);
        ctx.strokeStyle = U.shade(hairC, -0.3); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-R * 0.35 + fx, -R * 1.05); ctx.quadraticCurveTo(-R * 0.45 + fx, -R * 0.8, -R * 0.55 + fx, -R * 0.55); ctx.stroke();
      } else if (style === 1) { // slick back
        ctx.beginPath(); ctx.moveTo(-R * 1.0, -R * 0.05);
        ctx.bezierCurveTo(-R * 1.1, -R * 1.45, R * 1.1, -R * 1.45, R * 1.0, -R * 0.05);
        ctx.quadraticCurveTo(R * 0.9, -R * 0.62, R * 0.3 + fx, -R * 0.72);
        ctx.quadraticCurveTo(-R * 0.1 + fx, -R * 0.82, -R * 0.4 + fx, -R * 0.7);
        ctx.quadraticCurveTo(-R * 0.9, -R * 0.62, -R * 1.0, -R * 0.05);
        ctx.closePath(); fs(ctx, hairFill(ctx, hairC, R), ol, 2.2);
        ctx.strokeStyle = U.shade(hairC, 0.18); ctx.lineWidth = 1.4;
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * R * 0.22 + fx * 0.5, -R * 0.78); ctx.quadraticCurveTo(i * R * 0.25, -R * 1.1, i * R * 0.18, -R * 1.2); ctx.stroke(); }
      } else if (style === 2) { // curls
        ctx.fillStyle = hairFill(ctx, hairC, R); ctx.strokeStyle = ol; ctx.lineWidth = 2;
        const pts = [[-0.95, -0.2], [-0.9, -0.62], [-0.62, -0.95], [-0.22, -1.1], [0.22, -1.1], [0.62, -0.95], [0.9, -0.62], [0.95, -0.2], [-0.4, -0.7], [0.05, -0.75], [0.45, -0.7]];
        pts.forEach(([px, py]) => { ctx.beginPath(); ctx.arc(px * R + fx * (py > -0.8 ? 0.5 : 0.2), py * R, R * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
        pts.forEach(([px, py]) => { ctx.beginPath(); ctx.arc(px * R + fx * 0.3, py * R, R * 0.27, 0, Math.PI * 2); ctx.fill(); });
      } else { // crop
        ctx.beginPath(); ctx.moveTo(-R * 1.0, -R * 0.1);
        ctx.bezierCurveTo(-R * 1.06, -R * 1.32, R * 1.06, -R * 1.32, R * 1.0, -R * 0.1);
        ctx.quadraticCurveTo(R * 0.85, -R * 0.55, R * 0.2 + fx, -R * 0.6);
        ctx.lineTo(-R * 0.2 + fx, -R * 0.66);
        ctx.quadraticCurveTo(-R * 0.85, -R * 0.55, -R * 1.0, -R * 0.1);
        ctx.closePath(); fs(ctx, hairFill(ctx, hairC, R), ol, 2);
      }
      shine(ctx, R, sn);
      return;
    }
    // female front
    if (style === 0 || style === 1) {
      ctx.beginPath(); ctx.moveTo(-R * 1.1, style === 0 ? R * 0.9 : R * 0.95);
      ctx.bezierCurveTo(-R * 1.32, -R * 1.78, R * 1.32, -R * 1.78, R * 1.1, style === 0 ? R * 0.9 : R * 0.95);
      ctx.quadraticCurveTo(R * 0.86, R * 0.2, R * 0.82, -R * 0.2);
      ctx.quadraticCurveTo(R * 0.5 + fx, -R * 0.45, R * 0.05 + fx, -R * 0.82);
      ctx.quadraticCurveTo(-R * 0.4 + fx, -R * 0.4, -R * 0.82, -R * 0.15);
      ctx.quadraticCurveTo(-R * 0.86, R * 0.2, -R * 1.1, style === 0 ? R * 0.9 : R * 0.95);
      ctx.closePath(); fs(ctx, hairFill(ctx, hairC, R), ol, 2.2);
      if (style === 1) { ctx.beginPath(); ctx.moveTo(-R * 0.7 + fx, -R * 0.55); ctx.quadraticCurveTo(fx, -R * 0.2, R * 0.75 + fx, -R * 0.6); ctx.quadraticCurveTo(R * 0.2 + fx, -R * 0.95, -R * 0.7 + fx, -R * 0.55); fs(ctx, hairFill(ctx, hairC, R), ol, 1.6); }
    } else {
      ctx.beginPath(); ctx.moveTo(-R * 1.02, R * 0.1);
      ctx.bezierCurveTo(-R * 1.14, -R * 1.5, R * 1.14, -R * 1.5, R * 1.02, R * 0.1);
      ctx.quadraticCurveTo(R * 0.85, -R * 0.5, R * 0.1 + fx, -R * 0.72);
      ctx.quadraticCurveTo(-R * 0.75 + fx, -R * 0.55, -R * 1.02, R * 0.1);
      ctx.closePath(); fs(ctx, hairFill(ctx, hairC, R), ol, 2);
      if (style === 2) { ctx.beginPath(); ctx.arc(R * 0.05 - fx * 0.3, -R * 1.18, R * 0.36, 0, Math.PI * 2); fs(ctx, hairFill(ctx, hairC, R * 0.4), ol, 2); ctx.strokeStyle = U.shade(hairC, 0.25); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(R * 0.05 - fx * 0.3, -R * 1.18, R * 0.2, 0.5, 2.5); ctx.stroke(); }
      if (style === 3) { ctx.fillStyle = '#C5A36A'; ctx.beginPath(); ctx.ellipse(R * 0.62, -R * 0.62, 3, 5, 0.6, 0, Math.PI * 2); ctx.fill(); }
    }
    shine(ctx, R, sn);
  }

  /* ---------- Avatars (cached bust portraits) ---------- */
  const avCache = new Map();
  C.avatar = function (app, size, bg) {
    size = size || 96;
    const key = JSON.stringify([app.gender, app.skin, app.hairColor, app.hair, app.outfit, app.palette, app.beard, app.glasses, app.eyes, size, bg]);
    if (avCache.has(key)) return avCache.get(key);
    const cv = document.createElement('canvas');
    cv.width = cv.height = size * 2;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, size * 2);
    const b = bg || '#22344B';
    g.addColorStop(0, U.shade(b, 0.25)); g.addColorStop(1, U.shade(b, -0.25));
    ctx.fillStyle = g; ctx.fillRect(0, 0, size * 2, size * 2);
    const sc = size * 2 / 120;
    C.draw(ctx, app, size, size * 2 + 112 * sc, sc * 1.05, { yaw: 0.18, t: 1.3, expr: 'neutral', pose: 'table' });
    const url = cv.toDataURL('image/png');
    avCache.set(key, url);
    if (avCache.size > 120) avCache.delete(avCache.keys().next().value);
    return url;
  };

  /* ---------- NPC appearance generator ---------- */
  C.generate = function (seed, gender, level) {
    const r = U.mulberry(seed);
    const app = {
      gender: gender,
      skin: Math.floor(r() * C.SKINS.length),
      hairColor: level > 28 && r() < 0.6 ? 5 : Math.floor(r() * 5),
      hair: Math.floor(r() * 4),
      outfit: Math.floor(r() * 7),
      palette: r() < 0.4 ? Math.floor(r() * 4) : 0,
      beard: gender === 'm' && r() < 0.35,
      glasses: r() < 0.22,
      eyes: ['#3B2A20', '#4A6B8C', '#4F6B3A', '#6B4A2A'][Math.floor(r() * 4)]
    };
    return app;
  };
  C.MANAGER = { gender: 'm', skin: 1, hairColor: 5, hair: 1, outfit: 2, palette: 2, glasses: true, beard: true, eyes: '#4A6B8C',
    // Alpha 2.1 catalog look: statesman suit, mature cut, gray, executive frames, moustache, silver watch
    av: 2, outfitId: 'M05', shoes: 'SH_M05', hairId: 'MH06', hairTone: 'gray', faceId: 'MF01', eyeHex: '#4A6B8C', acc: { eyes: 'A09_male', wrist: 'A04_male' }, garments: {}, colors: {} };
  return C;
})();
