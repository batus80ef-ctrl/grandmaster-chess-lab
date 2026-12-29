/**
 * GRANDMASTER CHESS LAB - v43.0 CINEMATIC EDITION (Unreal Engine 5 / Cinema 4D Quality)
 * Fullscreen 3D PBR WebGL Scene:
 * - RoomEnvironment + PMREMGenerator studio reflections
 * - Procedural Diffuse + Roughness + Bump maps (Carrara White Marble, American Walnut, Ebony, Brushed Brass)
 * - 64-segment Staunton LatheGeometry + anatomical ExtrudeGeometry Knight + velvet felt pads + GLTFLoader hook
 * - 3-Point Lighting (45deg Warm Key SpotLight w/ radius:4 soft shadows, Ice-Blue Rim DirectionalLight, Warm Fill)
 * - ACESFilmicToneMapping (0.92) + Selective UnrealBloomPass (0.90) + VignetteShader
 * - Hover float, Parabolic moves, Shockwave rings, Capture shards, Micro camera shake,
 *   Animated Shader Holographic Arrows, Rotating Check Reticle + Pulse Light, Checkmate Cinematic Camera.
 */
(function (global) {
  'use strict';

  const SQ_SIZE = 1.0;

  function sqToWorld(sq) {
    const r = sq >> 3;
    const c = sq & 7;
    return {
      x: (c - 3.5) * SQ_SIZE,
      z: (r - 3.5) * SQ_SIZE
    };
  }

  // =========================================================================
  // Photorealistic Procedural Texture Sets (Diffuse + Roughness + Bump)
  // =========================================================================
  function createMapleTextureSet(texSize = 512) {
    const size = texSize;
    const cDiff = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    [cDiff, cRough, cBump].forEach((c) => { c.width = size; c.height = size; });

    const dCtx = cDiff.getContext('2d');
    const rCtx = cRough.getContext('2d');
    const bCtx = cBump.getContext('2d');

    // Warm European / Hard Maple wood base (#e3caa2 -> #d9bc8e -> #cda975)
    const grad = dCtx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, '#e3caa2');
    grad.addColorStop(0.5, '#d9bc8e');
    grad.addColorStop(1, '#cda975');
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, size, size);

    // Satin lacquer pore roughness & subtle surface bump
    rCtx.fillStyle = 'rgb(64,64,64)';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(138,138,138)';
    bCtx.fillRect(0, 0, size, size);

    // Delicate Maple organic mineral clouds
    for (let i = 0; i < 22; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rad = 35 + Math.random() * 85;
      const dg = dCtx.createRadialGradient(x, y, 2, x, y, rad);
      dg.addColorStop(0, 'rgba(184, 143, 90, 0.10)');
      dg.addColorStop(1, 'rgba(227, 202, 162, 0)');
      dCtx.fillStyle = dg;
      dCtx.fillRect(0, 0, size, size);
    }

    // Fine straight & cathedral Maple grain lines across Diffuse, Roughness, and Bump
    for (let i = 0; i < 90; i++) {
      const y = (i / 90) * size;
      const pts = [];
      for (let x = 0; x <= size; x += 20) {
        const wave = Math.sin(x * 0.012 + i * 0.32) * 5.5 + Math.sin(x * 0.036 + i * 0.9) * 1.6;
        pts.push([x, y + wave]);
      }
      const lw = 0.8 + Math.random() * 1.8;

      [dCtx, rCtx, bCtx].forEach((ctx, idx) => {
        ctx.beginPath();
        pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        if (idx === 0) {
          ctx.strokeStyle = i % 3 === 0 ? 'rgba(184, 143, 90, 0.24)' : 'rgba(239, 222, 192, 0.20)';
        } else if (idx === 1) {
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(76, 76, 76, 0.40)' : 'rgba(56, 56, 56, 0.32)';
        } else {
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(122, 122, 122, 0.38)' : 'rgba(148, 148, 148, 0.28)';
        }
        ctx.lineWidth = lw;
        ctx.stroke();
      });
    }

    const map = new THREE.CanvasTexture(cDiff);
    map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(cRough);
    const bumpMap = new THREE.CanvasTexture(cBump);
    [map, roughnessMap, bumpMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
    });
    return { map, roughnessMap, bumpMap };
  }

  function createWalnutTextureSet(texSize = 512) {
    const size = texSize;
    const cDiff = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    [cDiff, cRough, cBump].forEach((c) => { c.width = size; c.height = size; });

    const dCtx = cDiff.getContext('2d');
    const rCtx = cRough.getContext('2d');
    const bCtx = cBump.getContext('2d');

    // Deep Rich American Walnut (#4a2c18 -> #3a2112 -> #2a170b)
    const grad = dCtx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, '#4a2c18');
    grad.addColorStop(0.5, '#3a2112');
    grad.addColorStop(1, '#2a170b');
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, size, size);

    rCtx.fillStyle = 'rgb(70,70,70)';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(140,140,140)';
    bCtx.fillRect(0, 0, size, size);

    // Rich American Walnut wood fibers & cathedral grain
    for (let i = 0; i < 95; i++) {
      const y = (i / 95) * size;
      const pts = [];
      for (let x = 0; x <= size; x += 20) {
        const wave = Math.sin(x * 0.014 + i * 0.35) * 9 + Math.sin(x * 0.04 + i) * 2.5;
        pts.push([x, y + wave]);
      }
      const lw = 1.4 + Math.random() * 3.5;

      [dCtx, rCtx, bCtx].forEach((ctx, idx) => {
        ctx.beginPath();
        pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        if (idx === 0) {
          ctx.strokeStyle = i % 3 === 0 ? 'rgba(92, 56, 32, 0.36)' : 'rgba(26, 13, 6, 0.46)';
        } else if (idx === 1) {
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(92, 92, 92, 0.4)' : 'rgba(58, 58, 58, 0.35)';
        } else {
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(105, 105, 105, 0.45)' : 'rgba(165, 165, 165, 0.25)';
        }
        ctx.lineWidth = lw;
        ctx.stroke();
      });
    }

    const map = new THREE.CanvasTexture(cDiff);
    map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(cRough);
    const bumpMap = new THREE.CanvasTexture(cBump);
    [map, roughnessMap, bumpMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
    });
    return { map, roughnessMap, bumpMap };
  }

  function createEbonyTextureSet(texSize = 512) {
    const size = texSize;
    const cDiff = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    [cDiff, cBump].forEach((c) => { c.width = size; c.height = size; });
    const dCtx = cDiff.getContext('2d');
    const bCtx = cBump.getContext('2d');

    dCtx.fillStyle = '#141110';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(135,135,135)';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 140; i++) {
      const y = (i / 140) * size;
      dCtx.fillStyle = i % 2 === 0 ? 'rgba(32, 26, 22, 0.5)' : 'rgba(8, 7, 7, 0.5)';
      dCtx.fillRect(0, y, size, 2 + Math.random() * 2.5);
      bCtx.fillStyle = i % 2 === 0 ? 'rgba(155, 155, 155, 0.35)' : 'rgba(105, 105, 105, 0.35)';
      bCtx.fillRect(0, y, size, 1.5);
    }

    const map = new THREE.CanvasTexture(cDiff);
    map.encoding = THREE.sRGBEncoding;
    const bumpMap = new THREE.CanvasTexture(cBump);
    [map, bumpMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
    });
    return { map, bumpMap };
  }

  function createPiecePbrTextureSet(isWhite, texSize = 512) {
    const size = texSize;
    const cDiff = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    [cDiff, cRough, cBump].forEach((c) => { c.width = c.height = size; });

    const dCtx = cDiff.getContext('2d');
    const rCtx = cRough.getContext('2d');
    const bCtx = cBump.getContext('2d');

    if (isWhite) {
      // Turned Warm Creamy Boxwood (Şimşir) Handcrafted Staunton Grain
      const grad = dCtx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#f2e2c2');
      grad.addColorStop(0.5, '#e8d2a9');
      grad.addColorStop(1, '#dcc091');
      dCtx.fillStyle = grad;
      dCtx.fillRect(0, 0, size, size);

      rCtx.fillStyle = 'rgb(66,66,66)';
      rCtx.fillRect(0, 0, size, size);
      bCtx.fillStyle = 'rgb(134,134,134)';
      bCtx.fillRect(0, 0, size, size);

      // Subtle warm heartwood variation
      for (let i = 0; i < 18; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 35 + Math.random() * 80;
        const rg = dCtx.createRadialGradient(x, y, 2, x, y, r);
        rg.addColorStop(0, 'rgba(196, 160, 106, 0.12)');
        rg.addColorStop(1, 'rgba(242, 226, 194, 0)');
        dCtx.fillStyle = rg;
        dCtx.fillRect(0, 0, size, size);
      }

      // Delicate concentric turned Boxwood wood grain strokes
      for (let v = 0; v < 72; v++) {
        const y = (v / 72) * size;
        const pts = [];
        for (let x = 0; x <= size; x += 22) {
          pts.push([x, y + Math.sin(x * 0.014 + v * 0.35) * 5.2]);
        }
        const lw = 0.8 + Math.random() * 1.6;
        [dCtx, rCtx, bCtx].forEach((ctx, idx) => {
          ctx.beginPath();
          pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          if (idx === 0) ctx.strokeStyle = v % 3 === 0 ? 'rgba(182, 146, 98, 0.20)' : 'rgba(148, 112, 68, 0.14)';
          else if (idx === 1) ctx.strokeStyle = 'rgba(78, 78, 78, 0.32)';
          else ctx.strokeStyle = 'rgba(118, 118, 118, 0.28)';
          ctx.lineWidth = lw;
          ctx.stroke();
        });
      }
    } else {
      // Deep Warm Ebony / Ebonized Walnut Turned Staunton Grain
      const grad = dCtx.createLinearGradient(0, 0, size, 0);
      grad.addColorStop(0, '#1d1613');
      grad.addColorStop(0.5, '#271d18');
      grad.addColorStop(1, '#140f0d');
      dCtx.fillStyle = grad;
      dCtx.fillRect(0, 0, size, size);

      rCtx.fillStyle = 'rgb(60,60,60)';
      rCtx.fillRect(0, 0, size, size);
      bCtx.fillStyle = 'rgb(134,134,134)';
      bCtx.fillRect(0, 0, size, size);

      for (let i = 0; i < 95; i++) {
        const y = (i / 95) * size;
        const pts = [];
        for (let x = 0; x <= size; x += 24) {
          pts.push([x, y + Math.sin(x * 0.018 + i * 0.4) * 7]);
        }
        const lw = 1.0 + Math.random() * 2.2;
        [dCtx, rCtx, bCtx].forEach((ctx, idx) => {
          ctx.beginPath();
          pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
          if (idx === 0) ctx.strokeStyle = i % 3 === 0 ? 'rgba(68, 48, 36, 0.34)' : 'rgba(12, 8, 6, 0.45)';
          else if (idx === 1) ctx.strokeStyle = 'rgba(84, 84, 84, 0.32)';
          else ctx.strokeStyle = 'rgba(104, 104, 104, 0.32)';
          ctx.lineWidth = lw;
          ctx.stroke();
        });
      }
    }

    const map = new THREE.CanvasTexture(cDiff);
    map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(cRough);
    const bumpMap = new THREE.CanvasTexture(cBump);
    [map, roughnessMap, bumpMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
    });
    return { map, roughnessMap, bumpMap };
  }

  function createVelvetBumpMap() {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 90 + Math.floor(Math.random() * 90);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createEngravedCoordTexture(label) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.font = '600 42px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), size / 2 + 1.2, size / 2 + 2.0);

    const grad = ctx.createLinearGradient(28, 28, size - 28, size - 28);
    grad.addColorStop(0, '#f5e6be');
    grad.addColorStop(0.5, '#dfc072');
    grad.addColorStop(1, '#f0d794');
    ctx.fillStyle = grad;
    ctx.fillText(label.toUpperCase(), size / 2, size / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createMarbleSquareTextureSet(isLight, texSize = 512) {
    const size = texSize;
    const cDiff = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    [cDiff, cRough, cBump].forEach((c) => { c.width = c.height = size; });

    const dCtx = cDiff.getContext('2d');
    const rCtx = cRough.getContext('2d');
    const bCtx = cBump.getContext('2d');

    const grad = dCtx.createLinearGradient(0, 0, size, size);
    if (isLight) {
      grad.addColorStop(0, '#eef2f5');
      grad.addColorStop(0.5, '#e6ebf0');
      grad.addColorStop(1, '#dce2e8');
      rCtx.fillStyle = 'rgb(104,104,104)';
    } else {
      grad.addColorStop(0, '#2a3038');
      grad.addColorStop(0.5, '#22272e');
      grad.addColorStop(1, '#1b1f26');
      rCtx.fillStyle = 'rgb(96,96,96)';
    }
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, size, size);
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, size, size);

    for (let v = 0; v < 20; v++) {
      dCtx.beginPath();
      bCtx.beginPath();
      let x = Math.random() * size;
      let y = Math.random() * size;
      dCtx.moveTo(x, y);
      bCtx.moveTo(x, y);
      let ang = Math.random() * Math.PI * 2;
      for (let s = 0; s < 22; s++) {
        ang += (Math.random() - 0.5) * 0.6;
        x += Math.cos(ang) * 18;
        y += Math.sin(ang) * 18;
        dCtx.lineTo(x, y);
        bCtx.lineTo(x, y);
      }
      dCtx.strokeStyle = isLight ? 'rgba(130, 142, 156, 0.22)' : 'rgba(218, 226, 236, 0.16)';
      bCtx.strokeStyle = 'rgba(108, 108, 108, 0.28)';
      dCtx.lineWidth = 0.8 + Math.random() * 1.6;
      bCtx.lineWidth = 1.0;
      dCtx.stroke();
      bCtx.stroke();
    }

    const map = new THREE.CanvasTexture(cDiff);
    map.encoding = THREE.sRGBEncoding;
    const roughnessMap = new THREE.CanvasTexture(cRough);
    const bumpMap = new THREE.CanvasTexture(cBump);
    [map, roughnessMap, bumpMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
    });
    return { map, roughnessMap, bumpMap };
  }

  function createStudioBackdropTexture(centerHex, edgeHex) {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const rg = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.05, size * 0.5, size * 0.5, size * 0.72);
    rg.addColorStop(0, centerHex);
    rg.addColorStop(0.55, edgeHex);
    rg.addColorStop(1, edgeHex);
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createWalnutTableTextureSet(texSize = 512) {
    const size = texSize;
    const cDiff = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    cDiff.width = cDiff.height = size;
    cBump.width = cBump.height = size;
    const dCtx = cDiff.getContext('2d');
    const bCtx = cBump.getContext('2d');

    // Deep Oiled Walnut Study Desk Surface
    const grad = dCtx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, '#352013');
    grad.addColorStop(0.5, '#442918');
    grad.addColorStop(1, '#28170d');
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 110; i++) {
      const y = (i / 110) * size;
      const pts = [];
      for (let x = 0; x <= size; x += 24) {
        pts.push([x, y + Math.sin(x * 0.015 + i * 0.35) * 9]);
      }
      const lw = 1.4 + Math.random() * 3.0;
      [dCtx, bCtx].forEach((ctx, idx) => {
        ctx.beginPath();
        pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.strokeStyle =
          idx === 0
            ? (i % 3 === 0 ? 'rgba(98, 63, 38, 0.36)' : 'rgba(26, 15, 8, 0.40)')
            : (i % 2 === 0 ? 'rgba(104, 104, 104, 0.38)' : 'rgba(155, 155, 155, 0.28)');
        ctx.lineWidth = lw;
        ctx.stroke();
      });
    }

    const map = new THREE.CanvasTexture(cDiff);
    map.encoding = THREE.sRGBEncoding;
    const bumpMap = new THREE.CanvasTexture(cBump);
    [map, bumpMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(5, 4);
    });
    return { map, bumpMap };
  }

  function createWainscotingTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#2d1c12';
    ctx.fillRect(0, 0, size, size);

    // Vertical fluted lambri wood planks
    const cols = 8;
    const colW = size / cols;
    for (let i = 0; i < cols; i++) {
      const x = i * colW;
      const g = ctx.createLinearGradient(x, 0, x + colW, 0);
      g.addColorStop(0, '#1c110b');
      g.addColorStop(0.14, '#3a2417');
      g.addColorStop(0.5, '#472d1d');
      g.addColorStop(0.86, '#362115');
      g.addColorStop(1, '#180e09');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, colW, size);

      // Vertical groove seam
      ctx.fillStyle = 'rgba(10, 6, 4, 0.78)';
      ctx.fillRect(x, 0, 3, size);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 1);
    return tex;
  }

  function createMarbleStudioTableTextureSet(texSize = 512) {
    const size = texSize;
    const cDiff = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    cDiff.width = cDiff.height = size;
    cBump.width = cBump.height = size;
    const dCtx = cDiff.getContext('2d');
    const bCtx = cBump.getContext('2d');

    const grad = dCtx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#5d636b');
    grad.addColorStop(0.5, '#6a7079');
    grad.addColorStop(1, '#525860');
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = 'rgb(128,128,128)';
    bCtx.fillRect(0, 0, size, size);

    for (let v = 0; v < 18; v++) {
      dCtx.beginPath();
      bCtx.beginPath();
      let x = Math.random() * size;
      let y = Math.random() * size;
      dCtx.moveTo(x, y);
      bCtx.moveTo(x, y);
      let ang = Math.random() * Math.PI * 2;
      for (let s = 0; s < 24; s++) {
        ang += (Math.random() - 0.5) * 0.55;
        x += Math.cos(ang) * 18;
        y += Math.sin(ang) * 18;
        dCtx.lineTo(x, y);
        bCtx.lineTo(x, y);
      }
      dCtx.strokeStyle = 'rgba(220, 226, 234, 0.14)';
      bCtx.strokeStyle = 'rgba(108, 108, 108, 0.32)';
      dCtx.lineWidth = 1.2;
      bCtx.lineWidth = 1.2;
      dCtx.stroke();
      bCtx.stroke();
    }

    const map = new THREE.CanvasTexture(cDiff);
    map.encoding = THREE.sRGBEncoding;
    const bumpMap = new THREE.CanvasTexture(cBump);
    [map, bumpMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(5, 4);
    });
    return { map, bumpMap };
  }

  function createCyberGridTableTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0d1522';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 6);
    return tex;
  }

  function createContactShadowTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rg = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    rg.addColorStop(0, 'rgba(6, 4, 3, 0.80)');
    rg.addColorStop(0.52, 'rgba(6, 4, 3, 0.36)');
    rg.addColorStop(1, 'rgba(6, 4, 3, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(canvas);
  }

  function createDustParticleTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rg = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255, 224, 145, 1)');
    rg.addColorStop(0.35, 'rgba(245, 192, 95, 0.52)');
    rg.addColorStop(1, 'rgba(245, 192, 95, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(canvas);
  }

  // =========================================================================
  // High-Polygon 64-Segment Staunton Pieces + Anatomical Sculpted Details
  // =========================================================================
  function buildLathe(points, segments = 64) {
    const vecs = points.map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(vecs, segments);
    geo.computeVertexNormals();
    return geo;
  }

  function createHighPolyStauntonTemplates(isMobile = false) {
    const segs = isMobile ? 28 : 64;
    const spW = isMobile ? 18 : 48;
    const spH = isMobile ? 14 : 32;
    const spMidW = isMobile ? 14 : 32;
    const spMidH = isMobile ? 12 : 24;
    const cache = {};

    // PAWN (Collector-grade Staunton tournament silhouette)
    cache.P = (() => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(
        buildLathe([
          [0.0, 0.012],
          [0.312, 0.012],
          [0.318, 0.036],
          [0.305, 0.066],
          [0.255, 0.086], // double-stepped weighted plinth
          [0.270, 0.112], // rounded base collar bead
          [0.236, 0.138],
          [0.205, 0.162],
          [0.146, 0.225],
          [0.106, 0.320],
          [0.086, 0.435], // slender sweeping concave shaft
          [0.076, 0.515],
          [0.148, 0.538], // sharp lower neck collar
          [0.156, 0.556],
          [0.132, 0.572],
          [0.148, 0.588], // crisp double-ring collar
          [0.092, 0.606],
          [0.0, 0.610]
        ], segs)
      );
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.140, spW, spH));
      head.scale.set(1.0, 0.94, 1.0); // subtle oblate Staunton finial sphere
      head.position.y = 0.728;
      grp.add(body, head);
      return grp;
    })();

    // ROOK (tapered tower + bevelled parapet + 6 carved crenels)
    cache.R = (() => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(
        buildLathe([
          [0.0, 0.014],
          [0.335, 0.036],
          [0.342, 0.055],
          [0.332, 0.092],
          [0.282, 0.125],
          [0.292, 0.148],
          [0.255, 0.18],
          [0.205, 0.28],
          [0.176, 0.48],
          [0.172, 0.62],
          [0.218, 0.665],
          [0.235, 0.695],
          [0.232, 0.80],
          [0.152, 0.80],
          [0.152, 0.735],
          [0.0, 0.735]
        ], segs)
      );
      grp.add(body);

      const crenelShape = new THREE.Shape();
      crenelShape.moveTo(-0.044, 0);
      crenelShape.lineTo(0.044, 0);
      crenelShape.lineTo(0.038, 0.092);
      crenelShape.lineTo(-0.038, 0.092);
      crenelShape.closePath();

      const crenelGeo = new THREE.ExtrudeGeometry(crenelShape, {
        depth: 0.068,
        bevelEnabled: true,
        bevelSegments: isMobile ? 1 : 3,
        bevelSize: 0.008,
        bevelThickness: 0.008
      });
      crenelGeo.translate(0, 0, -0.034);
      crenelGeo.computeVertexNormals();

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const tooth = new THREE.Mesh(crenelGeo);
        tooth.position.set(Math.cos(ang) * 0.192, 0.79, Math.sin(ang) * 0.192);
        tooth.rotation.y = -ang + Math.PI / 2;
        grp.add(tooth);
      }
      return grp;
    })();

    // BISHOP (Staunton body + carved mitre collar + diagonal mitre notch ring + finial)
    cache.B = (() => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(
        buildLathe([
          [0.0, 0.014],
          [0.325, 0.036],
          [0.332, 0.055],
          [0.322, 0.092],
          [0.275, 0.125],
          [0.285, 0.148],
          [0.242, 0.185],
          [0.155, 0.31],
          [0.115, 0.56],
          [0.112, 0.62],
          [0.178, 0.655],
          [0.185, 0.682],
          [0.162, 0.708],
          [0.115, 0.735],
          [0.168, 0.85],
          [0.158, 0.94],
          [0.115, 1.02],
          [0.048, 1.075],
          [0.0, 1.085]
        ], segs)
      );
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.052, spMidW, spMidH));
      finial.position.y = 1.125;

      // Carved diagonal mitre band accent
      const mitreBand = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, isMobile ? 10 : 16, isMobile ? 24 : 48));
      mitreBand.position.set(0.01, 0.91, 0.01);
      mitreBand.rotation.set(Math.PI / 3.2, 0, Math.PI / 5);

      grp.add(body, finial, mitreBand);
      return grp;
    })();

    // KNIGHT (Staunton pedestal + multi-part anatomical carved equine head/mane/ears/snout)
    cache.N = (() => {
      const grp = new THREE.Group();
      const pedestal = new THREE.Mesh(
        buildLathe([
          [0.0, 0.014],
          [0.335, 0.036],
          [0.342, 0.055],
          [0.332, 0.092],
          [0.282, 0.125],
          [0.292, 0.152],
          [0.245, 0.195],
          [0.198, 0.275],
          [0.205, 0.31],
          [0.192, 0.335],
          [0.0, 0.335]
        ], segs)
      );
      grp.add(pedestal);

      // Main anatomical horse head/neck silhouette
      const shape = new THREE.Shape();
      shape.moveTo(-0.155, 0.305);
      shape.bezierCurveTo(-0.215, 0.48, -0.23, 0.72, -0.145, 0.93);
      shape.lineTo(-0.085, 1.045);
      shape.lineTo(-0.025, 0.96);
      shape.bezierCurveTo(0.06, 0.98, 0.14, 0.91, 0.22, 0.80);
      shape.lineTo(0.285, 0.695); // upper muzzle
      shape.lineTo(0.275, 0.635); // nostril lip
      shape.lineTo(0.185, 0.615); // mouth cleft
      shape.bezierCurveTo(0.11, 0.64, 0.065, 0.675, 0.045, 0.615); // jaw
      shape.bezierCurveTo(0.115, 0.51, 0.175, 0.41, 0.158, 0.305); // muscular chest
      shape.closePath();

      const headGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.14,
        curveSegments: isMobile ? 12 : 24,
        bevelEnabled: true,
        bevelSegments: isMobile ? 3 : 8,
        bevelSize: 0.052,
        bevelThickness: 0.055
      });
      headGeo.translate(0, 0, -0.07);
      headGeo.rotateY(Math.PI / 2);
      headGeo.computeVertexNormals();
      const headMesh = new THREE.Mesh(headGeo);
      grp.add(headMesh);

      // Twin sculpted upright ears
      const earGeo = new THREE.ConeGeometry(0.036, 0.125, 16);
      [-0.048, 0.048].forEach((ex) => {
        const ear = new THREE.Mesh(earGeo);
        ear.position.set(ex, 1.035, -0.04);
        ear.rotation.x = 0.22;
        grp.add(ear);
      });

      // Carved dorsal mane crest segments
      for (let m = 0; m < 5; m++) {
        const t = m / 4;
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.085, 0.055));
        crest.position.set(0, 0.44 + t * 0.44, 0.175 - t * 0.05);
        crest.rotation.x = -0.38;
        grp.add(crest);
      }

      // Sculpted cheekbone / brow ridges
      [-0.078, 0.078].forEach((cx) => {
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.048, isMobile ? 10 : 16, isMobile ? 8 : 12));
        cheek.scale.set(0.55, 0.9, 1.3);
        cheek.position.set(cx, 0.78, -0.085);
        grp.add(cheek);
      });

      return grp;
    })();

    // QUEEN (imperial body + fluted coronet + 10 radial pearls + orb)
    cache.Q = (() => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(
        buildLathe([
          [0.0, 0.014],
          [0.365, 0.036],
          [0.372, 0.058],
          [0.362, 0.098],
          [0.302, 0.135],
          [0.312, 0.16],
          [0.265, 0.205],
          [0.175, 0.34],
          [0.128, 0.68],
          [0.126, 0.74],
          [0.205, 0.785],
          [0.212, 0.815],
          [0.188, 0.845],
          [0.135, 0.875],
          [0.215, 1.06],
          [0.195, 1.105],
          [0.145, 1.105],
          [0.095, 1.15],
          [0.0, 1.16]
        ], segs)
      );
      grp.add(body);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.068, spMidW, spMidH));
      orb.position.y = 1.22;
      grp.add(orb);

      const pearlGeo = new THREE.SphereGeometry(0.03, isMobile ? 10 : 18, isMobile ? 8 : 14);
      const tipGeo = new THREE.ConeGeometry(0.025, 0.065, isMobile ? 10 : 16);
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const px = Math.cos(ang) * 0.188;
        const pz = Math.sin(ang) * 0.188;
        const tip = new THREE.Mesh(tipGeo);
        tip.position.set(px, 1.115, pz);
        const pearl = new THREE.Mesh(pearlGeo);
        pearl.position.set(px, 1.152, pz);
        grp.add(tip, pearl);
      }
      return grp;
    })();

    // KING (imperial body + triple collar + flared crown + bevelled 3D Maltese Cross)
    cache.K = (() => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(
        buildLathe([
          [0.0, 0.014],
          [0.385, 0.036],
          [0.392, 0.06],
          [0.382, 0.104],
          [0.318, 0.145],
          [0.328, 0.17],
          [0.275, 0.22],
          [0.185, 0.36],
          [0.138, 0.74],
          [0.136, 0.80],
          [0.224, 0.85],
          [0.232, 0.882],
          [0.202, 0.912],
          [0.148, 0.942],
          [0.225, 1.14],
          [0.205, 1.185],
          [0.145, 1.215],
          [0.06, 1.225],
          [0.0, 1.225]
        ], segs)
      );
      grp.add(body);

      // Bevelled Maltese Cross Finial
      const crossShape = new THREE.Shape();
      crossShape.moveTo(-0.025, 0);
      crossShape.lineTo(0.025, 0);
      crossShape.lineTo(0.032, 0.075);
      crossShape.lineTo(0.095, 0.065);
      crossShape.lineTo(0.095, 0.125);
      crossShape.lineTo(0.032, 0.115);
      crossShape.lineTo(0.042, 0.195);
      crossShape.lineTo(-0.042, 0.195);
      crossShape.lineTo(-0.032, 0.115);
      crossShape.lineTo(-0.095, 0.125);
      crossShape.lineTo(-0.095, 0.065);
      crossShape.lineTo(-0.032, 0.075);
      crossShape.closePath();

      const crossGeo = new THREE.ExtrudeGeometry(crossShape, {
        depth: 0.04,
        bevelEnabled: true,
        bevelSegments: isMobile ? 1 : 3,
        bevelSize: 0.008,
        bevelThickness: 0.008
      });
      crossGeo.translate(0, 1.215, -0.02);
      crossGeo.computeVertexNormals();
      const crossMesh = new THREE.Mesh(crossGeo);
      grp.add(crossMesh);
      return grp;
    })();

    return cache;
  }

  function createEvalLabelSprite(text, bgHex, borderHex) {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 68;
    const ctx = canvas.getContext('2d');

    const r = 18;
    ctx.fillStyle = bgHex;
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(r, 6);
    ctx.lineTo(160 - r, 6);
    ctx.quadraticCurveTo(154, 6, 154, r);
    ctx.lineTo(154, 68 - r);
    ctx.quadraticCurveTo(154, 62, 160 - r, 62);
    ctx.lineTo(r, 62);
    ctx.quadraticCurveTo(6, 62, 6, 68 - r);
    ctx.lineTo(6, r);
    ctx.quadraticCurveTo(6, 6, r, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 80, 35);

    const tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.84, 0.36, 1);
    sprite.renderOrder = 25;
    return sprite;
  }

  // =========================================================================
  // Animated Energy-Flow Holographic Arrow ShaderMaterial
  // =========================================================================
  function createHolographicArrowMaterial(colorHex, opacity = 0.84) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float wave = 0.72 + 0.28 * sin(vUv.x * 18.0 - uTime * 5.0);
          vec3 col = uColor * (0.88 + 0.16 * wave);
          float alpha = uOpacity * (0.76 + 0.24 * wave);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false
    });
  }

  // =========================================================================
  // Main 3D Cinematic Scene Controller
  // =========================================================================
  class ChessScene3D {
    constructor(container, callbacks = {}) {
      this.container = container;
      this.callbacks = callbacks;
      const isCoarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      this.isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || isCoarse || window.innerWidth <= 900;
      this._showSideRacks = true;
      this._activePointers = new Set();
      this._multiTouchGesture = false;
      this._isOrbiting = false;
      this._lastIdleRenderMs = 0;

      this.viewMode = '3D';
      this.flipped = false;
      this.showBestArrow = true;
      this.heatmapVisible = false;

      this.pieceMeshes = new Map();
      this.capturedMeshesWhite = [];
      this.capturedMeshesBlack = [];
      this.animations = [];
      this.shards = [];
      this.smokePuffs = [];
      this.heatmapMeshes = [];
      this.threatMeshes = [];
      this.threatMat = null;
      this.threatRingGeo = null;
      this.pawnStructMeshes = [];
      this.pawnStructMats = null;
      this.pawnStructGeo = null;
      this.shaderUniforms = [];

      this.legalIndicators = [];
      this.selectedSq = -1;
      this.hoveredSq = -1;
      this.checkSq = -1;
      this.checkReticleGroup = null;
      this.checkPointLight = null;
      this.selectHaloMesh = null;

      this.raycaster = new THREE.Raycaster();
      this.pointer = new THREE.Vector2();
      this.pointerDownPos = null;

      this.cameraLerp = null;
      this.checkmateOrbit = null;
      this.mateSparks = null;
      this.blindfoldMode = false;
      this.currentPieceStyle = 'staunton';
      this._glbLoaded = false;
      this._glbLoading = false;
      this._usingGlbPieces = false;
      this._pendingGlbRefresh = false;
      this.clock = new THREE.Clock();
      this._lastMoveKey = '';
      this._lastArrowKey = '';
      this._pendingHoverEvent = null;
      this._rafId = 0;
      this._disposed = false;
      this._needsRender = true;
      this._renderPaused = false;
      this._inAnimate = false;
      this._dampingUntil = 0;
      this._tmpVec3 = new THREE.Vector3();
      this._animatingGroups = new Set();

      this._initThree();
      this._initEnvironmentAndPost();
      this._initMaterials();
      this._initBoardAndTable();
      this._initSideRacks();
      this._initAtmosphereAndLights();
      this._initIndicators();
      this._bindEvents();
      this.loadExternalGlbPack('assets/models/chess-pieces.glb');
      this.requestRender();
    }

    requestRender() {
      this._needsRender = true;
      if (!this._inAnimate && !this._rafId && !this._renderPaused && !this._disposed) {
        this._rafId = requestAnimationFrame(() => this._animate());
      }
    }

    setPaused(paused) {
      const next = !!paused;
      if (this._renderPaused === next) return;
      this._renderPaused = next;
      if (next) {
        if (this._rafId) {
          cancelAnimationFrame(this._rafId);
          this._rafId = 0;
        }
      } else {
        this.clock.getDelta();
        this.requestRender();
      }
    }

    _initThree() {
      const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1024);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x140e0a);
      this.scene.fog = new THREE.FogExp2(0x140e0a, 0.028);

      this.camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 120);
      const fit = this._computeFitScale(w, h);
      this.camera.position.set(0, (this.isMobile ? 11.6 : 9.4) * fit, (this.isMobile ? 8.4 : 10.8) * fit);

      try {
        this.renderer = new THREE.WebGLRenderer({ antialias: !this.isMobile, powerPreference: 'high-performance' });
      } catch (_) {
        this.renderer = new THREE.WebGLRenderer({ antialias: !this.isMobile });
      }
      this.renderer.setClearColor(0x140e0a, 1);
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.25 : 1.5));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = this.isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.98;
      this.renderer.outputEncoding = THREE.sRGBEncoding;

      this.container.appendChild(this.renderer.domElement);

      if (typeof THREE.OrbitControls === 'function') {
        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = this.isMobile ? 0.085 : 0.07;
        this.controls.enablePan = !this.isMobile;
        this.controls.rotateSpeed = this.isMobile ? 0.68 : 1.0;
        this.controls.zoomSpeed = this.isMobile ? 0.9 : 1.0;
        if (typeof THREE.TOUCH !== 'undefined') {
          this.controls.touches = {
            ONE: THREE.TOUCH.ROTATE,
            TWO: THREE.TOUCH.DOLLY_ROTATE
          };
        }
        this.controls.target.set(0, 0.12, 0.15);
        this.controls.minDistance = 6.2;
        this.controls.maxDistance = 48;
        this.controls.maxPolarAngle = Math.PI / 2.12;
        this.controls.minPolarAngle = 0.12;
        this._onControlStart = () => {
          this._isOrbiting = true;
          this.requestRender();
        };
        this._onControlEnd = () => {
          this._isOrbiting = false;
          this._dampingUntil = performance.now() + 480;
          this.requestRender();
        };
        this._onControlChange = () => {
          this._dampingUntil = performance.now() + 180;
          this.requestRender();
        };
        this.controls.addEventListener('start', this._onControlStart);
        this.controls.addEventListener('end', this._onControlEnd);
        this.controls.addEventListener('change', this._onControlChange);
      } else {
        this.controls = {
          target: new THREE.Vector3(0, 0, 0),
          enableDamping: false,
          enableRotate: true,
          minPolarAngle: 0,
          update: () => {}
        };
      }
    }

    _initEnvironmentAndPost() {
      const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1024);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);

      // Safe RoomEnvironment + PMREMGenerator
      try {
        if (typeof THREE.RoomEnvironment === 'function' && typeof THREE.PMREMGenerator === 'function') {
          const pmrem = new THREE.PMREMGenerator(this.renderer);
          pmrem.compileEquirectangularShader();
          const roomEnv = new THREE.RoomEnvironment();
          this.envRT = pmrem.fromScene(roomEnv, 0.04);
          this.scene.environment = this.envRT.texture;
          roomEnv.dispose();
          pmrem.dispose();
        }
      } catch (err) {
        console.warn('RoomEnvironment skipped, using studio lighting fallback:', err);
      }

      // Mobile Performance Profile bypasses EffectComposer/Bloom/Vignette for high FPS and lower thermals
      this.composer = null;
      this.composerRT = null;
      if (this.isMobile) {
        return;
      }
      try {
        if (typeof THREE.EffectComposer === 'function' && typeof THREE.RenderPass === 'function') {
          let composer;
          if (this.renderer.capabilities && this.renderer.capabilities.isWebGL2 && typeof THREE.WebGLRenderTarget === 'function') {
            this.composerRT = new THREE.WebGLRenderTarget(w, h, {
              samples: 4,
              encoding: THREE.sRGBEncoding
            });
            composer = new THREE.EffectComposer(this.renderer, this.composerRT);
          } else {
            composer = new THREE.EffectComposer(this.renderer);
          }
          composer.addPass(new THREE.RenderPass(this.scene, this.camera));

          if (typeof THREE.UnrealBloomPass === 'function') {
            this.bloomPass = new THREE.UnrealBloomPass(
              new THREE.Vector2(Math.max(1, w), Math.max(1, h)),
              0.14,
              0.35,
              0.98
            );
            composer.addPass(this.bloomPass);
          }

          if (THREE.VignetteShader && typeof THREE.ShaderPass === 'function') {
            const vignettePass = new THREE.ShaderPass(THREE.VignetteShader);
            vignettePass.uniforms.offset.value = 1.02;
            vignettePass.uniforms.darkness.value = 1.15;
            composer.addPass(vignettePass);
          }
          this.composer = composer;
        }
      } catch (err) {
        console.warn('EffectComposer skipped, falling back to WebGLRenderer:', err);
        this.composer = null;
      }
    }

    _initMaterials() {
      const texSize = 512;
      const maple = createMapleTextureSet(texSize);
      const walnut = createWalnutTextureSet(texSize);
      const marbleLight = createMarbleSquareTextureSet(true, texSize);
      const marbleDark = createMarbleSquareTextureSet(false, texSize);
      const ebony = createEbonyTextureSet(texSize);
      const whiteMaps = createPiecePbrTextureSet(true, this.isMobile ? 256 : 512);
      const blackMaps = createPiecePbrTextureSet(false, this.isMobile ? 256 : 512);
      const velvetBump = this.isMobile ? null : createVelvetBumpMap();

      this.squareTextureSets = { maple, walnut, marbleLight, marbleDark };
      this.studioBackdrops = {
        walnut: createStudioBackdropTexture('#23201d', '#111011'),
        marble: createStudioBackdropTexture('#252931', '#12151a'),
        tournament: createStudioBackdropTexture('#1b241e', '#0d120f')
      };

      const PhysMat = (!this.isMobile && typeof THREE.MeshPhysicalMaterial === 'function')
        ? THREE.MeshPhysicalMaterial
        : THREE.MeshStandardMaterial;

      // Satin-Varnished Wood & Marble Squares (512x512 procedural maps + roughness 0.42-0.50)
      this.lightSquareMat = new PhysMat({
        map: maple.map,
        roughnessMap: this.isMobile ? null : maple.roughnessMap,
        bumpMap: maple.bumpMap,
        bumpScale: 0.008,
        color: 0xffffff,
        roughness: 0.45,
        metalness: 0.0,
        clearcoat: this.isMobile ? 0 : 0.34,
        clearcoatRoughness: 0.32,
        envMapIntensity: 0.58
      });

      this.darkSquareMat = new PhysMat({
        map: walnut.map,
        roughnessMap: this.isMobile ? null : walnut.roughnessMap,
        bumpMap: walnut.bumpMap,
        bumpScale: 0.010,
        color: 0xffffff,
        roughness: 0.46,
        metalness: 0.0,
        clearcoat: this.isMobile ? 0 : 0.36,
        clearcoatRoughness: 0.30,
        envMapIntensity: 0.62
      });

      this.ebonyMat = new PhysMat({
        map: ebony.map,
        bumpMap: ebony.bumpMap,
        bumpScale: 0.009,
        color: 0x1e1612,
        roughness: 0.44,
        metalness: 0.02,
        clearcoat: this.isMobile ? 0 : 0.30,
        clearcoatRoughness: 0.34,
        envMapIntensity: 0.52
      });

      this.inlayMat = new THREE.MeshStandardMaterial({
        color: 0xc9a350,
        metalness: 0.72,
        roughness: 0.34,
        envMapIntensity: 0.85
      });

      this.brassMat = new THREE.MeshStandardMaterial({
        color: 0xc99e44,
        metalness: 0.86,
        roughness: 0.28,
        envMapIntensity: 0.95
      });

      // Turned Boxwood & Ebony Wooden Staunton Pieces
      this.whitePieceMat = new PhysMat({
        map: whiteMaps.map,
        roughnessMap: this.isMobile ? null : whiteMaps.roughnessMap,
        bumpMap: this.isMobile ? null : whiteMaps.bumpMap,
        bumpScale: this.isMobile ? 0 : 0.006,
        color: 0xf5ebd8,
        roughness: 0.34,
        metalness: 0.0,
        clearcoat: this.isMobile ? 0 : 0.35,
        clearcoatRoughness: 0.28,
        envMapIntensity: 0.55
      });

      this.blackPieceMat = new PhysMat({
        map: blackMaps.map,
        roughnessMap: this.isMobile ? null : blackMaps.roughnessMap,
        bumpMap: this.isMobile ? null : blackMaps.bumpMap,
        bumpScale: this.isMobile ? 0 : 0.006,
        color: 0xffffff,
        roughness: 0.27,
        metalness: 0.0,
        clearcoat: this.isMobile ? 0 : 0.44,
        clearcoatRoughness: 0.25,
        envMapIntensity: 0.90
      });

      this.contactShadowMat = new THREE.MeshBasicMaterial({
        map: createContactShadowTexture(),
        transparent: true,
        opacity: 0.88,
        depthWrite: false
      });

      this.greenFeltMat = new THREE.MeshStandardMaterial({
        color: 0x0c5e3a,
        bumpMap: velvetBump,
        bumpScale: velvetBump ? 0.018 : 0,
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.12
      });

      this.redFeltMat = this.greenFeltMat;

      // Understated dark smoky charcoal / muted emerald felt for side wooden trays (zero red distraction)
      this.trayGreenVelvetMat = new THREE.MeshStandardMaterial({
        color: 0x11241c,
        bumpMap: velvetBump,
        bumpScale: velvetBump ? 0.016 : 0,
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.10
      });

      this.trayBurgundyVelvetMat = new THREE.MeshStandardMaterial({
        color: 0x1b1d22,
        bumpMap: velvetBump,
        bumpScale: velvetBump ? 0.016 : 0,
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.10
      });

      this.pieceGeoTemplates = createHighPolyStauntonTemplates(this.isMobile);

      // Shared Felt & Contact Shadow Geometry Cache (1 geometry per piece type)
      const feltRadiusMap = { P: 0.30, R: 0.32, N: 0.32, B: 0.31, Q: 0.35, K: 0.37 };
      this.feltGeoCache = {};
      this.contactShadowGeoCache = {};
      Object.keys(feltRadiusMap).forEach((t) => {
        const rad = feltRadiusMap[t];
        this.feltGeoCache[t] = new THREE.CylinderGeometry(rad * 0.96, rad * 0.97, 0.012, this.isMobile ? 20 : 48);
        this.contactShadowGeoCache[t] = new THREE.PlaneGeometry(rad * 2.45, rad * 2.45);
      });
    }

    /**
     * Load optimized Staunton .glb pack once without blocking startup.
     * Falls back seamlessly to procedural Staunton pieces on any error.
     */
    loadExternalGlbPack(url) {
      if (this._disposed || this._glbLoaded || this._glbLoading || typeof THREE.GLTFLoader !== 'function' || !url) return;
      this._glbLoading = true;
      const loader = new THREE.GLTFLoader();
      const PIECE_KEY_MAP = {
        piece_king: 'K',
        piece_queen: 'Q',
        piece_rook: 'R',
        piece_bishop: 'B',
        piece_knight: 'N',
        piece_pawn: 'P'
      };
      const FALLBACK_NAME_RULES = [
        ['knight', 'N'],
        ['king', 'K'],
        ['queen', 'Q'],
        ['rook', 'R'],
        ['bishop', 'B'],
        ['pawn', 'P']
      ];

      loader.load(
        url,
        (gltf) => {
          this._glbLoading = false;
          if (this._disposed || !gltf || !gltf.scene) {
            if (gltf && gltf.scene) {
              gltf.scene.traverse((obj) => {
                if (obj.isMesh) {
                  obj.geometry?.dispose?.();
                  const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
                  mats.forEach((m) => m?.dispose?.());
                }
              });
            }
            return;
          }

          const map = {};
          const disposeMaterials = new Set();

          gltf.scene.traverse((obj) => {
            const lower = (obj.name || '').toLowerCase();
            let pieceKey = PIECE_KEY_MAP[lower] || '';
            if (!pieceKey) {
              for (let i = 0; i < FALLBACK_NAME_RULES.length; i++) {
                if (lower.includes(FALLBACK_NAME_RULES[i][0])) {
                  pieceKey = FALLBACK_NAME_RULES[i][1];
                  break;
                }
              }
            }
            if (!pieceKey || map[pieceKey]) return;

            const hasMeshes = obj.isMesh || (obj.children && obj.children.some((c) => c.isMesh));
            if (!hasMeshes) return;

            const group = new THREE.Group();
            obj.traverse((child) => {
              if (!child.isMesh || !child.geometry) return;
              const origMats = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
              origMats.forEach((m) => m && disposeMaterials.add(m));
              const matName = origMats[0]?.name || '';
              const mesh = new THREE.Mesh(child.geometry);
              mesh.userData.isGoldTrim = /gold|trim|brass/i.test(matName);
              mesh.position.y = 0.008;
              group.add(mesh);
            });

            if (group.children.length > 0) {
              // Measure actual bottom base radius (y <= 0.08) so felt pad & contact shadow hug each piece cleanly
              let baseR = 0;
              group.traverse((m) => {
                if (!m.isMesh || !m.geometry?.attributes?.position) return;
                const pos = m.geometry.attributes.position;
                for (let i = 0; i < pos.count; i++) {
                  if (pos.getY(i) <= 0.08) {
                    const r = Math.hypot(pos.getX(i), pos.getZ(i));
                    if (r > baseR) baseR = r;
                  }
                }
              });
              if (baseR > 0.12 && baseR < 0.48) {
                group.userData.baseRadius = baseR;
              }
              map[pieceKey] = group;
            }
          });

          disposeMaterials.forEach((m) => m?.dispose?.());

          if (Object.keys(map).length === 6) {
            if (this.pieceGeoTemplates) {
              Object.values(this.pieceGeoTemplates).forEach((tpl) => {
                tpl.traverse((obj) => {
                  if (obj.isMesh && obj.geometry) obj.geometry.dispose();
                });
              });
            }
            const segsFelt = this.isMobile ? 20 : 48;
            Object.entries(map).forEach(([k, tpl]) => {
              const rad = tpl.userData?.baseRadius;
              if (rad) {
                this.feltGeoCache[k]?.dispose?.();
                this.contactShadowGeoCache[k]?.dispose?.();
                this.feltGeoCache[k] = new THREE.CylinderGeometry(rad * 0.96, rad * 0.97, 0.012, segsFelt);
                this.contactShadowGeoCache[k] = new THREE.PlaneGeometry(rad * 2.45, rad * 2.45);
              }
            });
            this.pieceGeoTemplates = map;
            this._usingGlbPieces = true;
            this._glbLoaded = true;
            if (this.animations.length > 0) {
              this._pendingGlbRefresh = true;
            } else {
              this._refreshPiecesFromTemplates();
            }
          } else {
            Object.values(map).forEach((tpl) => {
              tpl.traverse((obj) => {
                if (obj.isMesh && obj.geometry) obj.geometry.dispose();
              });
            });
            console.warn('GLB pack missing expected Staunton piece nodes, keeping procedural fallback.');
          }
        },
        undefined,
        (err) => {
          this._glbLoading = false;
          console.warn('GLB chess pieces failed to load, using procedural Staunton fallback:', err);
        }
      );
    }

    _refreshPiecesFromTemplates() {
      this._pendingGlbRefresh = false;
      for (const entry of this.pieceMeshes.values()) {
        const nextGroup = this._createPieceMesh(entry.piece);
        nextGroup.position.copy(entry.group.position);
        nextGroup.visible = entry.group.visible;
        this.scene.remove(entry.group);
        this.scene.add(nextGroup);
        entry.group = nextGroup;
      }

      const replaceRack = (list) => {
        for (let i = 0; i < list.length; i++) {
          const oldGroup = list[i];
          const p = oldGroup.userData?.pieceChar;
          if (!p) continue;
          const nextGroup = this._createPieceMesh(p);
          nextGroup.position.copy(oldGroup.position);
          nextGroup.scale.copy(oldGroup.scale);
          nextGroup.visible = oldGroup.visible;
          this.scene.remove(oldGroup);
          this.scene.add(nextGroup);
          list[i] = nextGroup;
        }
      };
      replaceRack(this.capturedMeshesWhite);
      replaceRack(this.capturedMeshesBlack);

      this.renderer.shadowMap.needsUpdate = true;
      this.requestRender();
    }

    _initBoardAndTable() {
      this.boardGroup = new THREE.Group();
      this.squareMeshes = [];

      // Matte Anthracite / Smoky Studio Floor Table Surface (no harsh specular glare or striped walls)
      this.tableMats = {
        walnut: new THREE.MeshStandardMaterial({
          color: 0x161413,
          roughness: 0.82,
          metalness: 0.02,
          envMapIntensity: 0.18
        }),
        marble: new THREE.MeshStandardMaterial({
          color: 0x181c22,
          roughness: 0.78,
          metalness: 0.03,
          envMapIntensity: 0.22
        }),
        tournament: new THREE.MeshStandardMaterial({
          color: 0x121814,
          roughness: 0.84,
          metalness: 0.02,
          envMapIntensity: 0.16
        })
      };
      this.tableMats.salon = this.tableMats.walnut;

      this.tableMesh = new THREE.Mesh(new THREE.BoxGeometry(44, 0.30, 44), this.tableMats.walnut);
      this.tableMesh.position.y = -0.50;
      this.tableMesh.receiveShadow = true;
      this.scene.add(this.tableMesh);

      // Clean dark studio radial backdrop (no distracting reddish wainscoting wall stripes)
      if (this.studioBackdrops && this.studioBackdrops.walnut) {
        this.scene.background = this.studioBackdrops.walnut;
      }
      this.scene.fog = new THREE.FogExp2(0x111011, 0.034);

      // Beveled Tournament Wooden Frame (ExtrudeGeometry outer perimeter with 8.04x8.04 inner aperture)
      const frameShape = new THREE.Shape();
      const fw = 4.74;
      frameShape.moveTo(-fw, -fw);
      frameShape.lineTo(fw, -fw);
      frameShape.lineTo(fw, fw);
      frameShape.lineTo(-fw, fw);
      frameShape.closePath();

      const hole = new THREE.Path();
      const hw = 4.02;
      hole.moveTo(-hw, -hw);
      hole.lineTo(hw, -hw);
      hole.lineTo(hw, hw);
      hole.lineTo(-hw, hw);
      hole.closePath();
      frameShape.holes.push(hole);

      const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
        depth: 0.32,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.055,
        bevelThickness: 0.045
      });
      frameGeo.rotateX(-Math.PI / 2);
      frameGeo.computeVertexNormals();

      const frameMesh = new THREE.Mesh(frameGeo, this.ebonyMat);
      frameMesh.position.y = -0.295;
      frameMesh.receiveShadow = true;
      frameMesh.castShadow = !this.isMobile;
      this.boardGroup.add(frameMesh);

      // Recessed solid sub-base directly beneath squares
      const subBase = new THREE.Mesh(new THREE.BoxGeometry(8.20, 0.24, 8.20), this.ebonyMat);
      subBase.position.y = -0.10;
      subBase.receiveShadow = true;
      this.boardGroup.add(subBase);

      // Thin refined metallic/maple inlay border between squares and beveled frame
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(8.14, 0.16, 8.14), this.inlayMat);
      bezel.position.y = 0.015;
      bezel.receiveShadow = true;
      this.boardGroup.add(bezel);

      // 4 Subtle Corner Accent Plates on Beveled Frame
      const cornerPlateGeo = new THREE.BoxGeometry(0.42, 0.36, 0.42);
      const screwGeo = new THREE.SphereGeometry(0.026, 12, 10);
      const corners = [[-4.54, -4.54], [4.54, -4.54], [-4.54, 4.54], [4.54, 4.54]];
      corners.forEach(([cx, cz]) => {
        const plate = new THREE.Mesh(cornerPlateGeo, this.inlayMat);
        plate.position.set(cx, -0.135, cz);
        plate.castShadow = !this.isMobile;
        plate.receiveShadow = !this.isMobile;
        this.boardGroup.add(plate);

        const sx = cx > 0 ? cx - 0.10 : cx + 0.10;
        const sz = cz > 0 ? cz - 0.10 : cz + 0.10;
        const screw = new THREE.Mesh(screwGeo, this.inlayMat);
        screw.position.set(sx, 0.052, sz);
        screw.scale.set(1, 0.55, 1);
        this.boardGroup.add(screw);
      });

      // 64 Satin-Varnished Wood / Marble Squares
      const sqGeo = new THREE.BoxGeometry(SQ_SIZE, 0.14, SQ_SIZE);
      for (let sq = 0; sq < 64; sq++) {
        const r = sq >> 3;
        const c = sq & 7;
        const isLight = (r + c) % 2 === 0;
        const mesh = new THREE.Mesh(sqGeo, isLight ? this.lightSquareMat : this.darkSquareMat);
        const { x, z } = sqToWorld(sq);
        mesh.position.set(x, 0.03, z);
        mesh.receiveShadow = true;
        mesh.userData = { sq };
        this.squareMeshes.push(mesh);
        this.boardGroup.add(mesh);
      }

      // Crisp Engraved Coordinates on Beveled Border (A-H & 1-8)
      const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
      const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];
      const coordGeo = new THREE.PlaneGeometry(0.34, 0.34);
      this.westCoordMeshes = [];
      this.eastCoordMeshes = [];

      for (let i = 0; i < 8; i++) {
        const fMat = new THREE.MeshStandardMaterial({
          map: createEngravedCoordTexture(files[i]),
          transparent: true,
          roughness: 0.32,
          metalness: 0.72,
          envMapIntensity: 0.95
        });

        const pSouth = new THREE.Mesh(coordGeo, fMat);
        pSouth.rotation.x = -Math.PI / 2;
        pSouth.position.set((i - 3.5) * SQ_SIZE, 0.072, 4.41);
        this.boardGroup.add(pSouth);

        const pNorth = new THREE.Mesh(coordGeo, fMat);
        pNorth.rotation.x = -Math.PI / 2;
        pNorth.rotation.z = Math.PI;
        pNorth.position.set((i - 3.5) * SQ_SIZE, 0.072, -4.41);
        this.boardGroup.add(pNorth);

        const rMat = new THREE.MeshStandardMaterial({
          map: createEngravedCoordTexture(ranks[i]),
          transparent: true,
          roughness: 0.32,
          metalness: 0.72,
          envMapIntensity: 0.95
        });

        const pWest = new THREE.Mesh(coordGeo, rMat);
        pWest.rotation.x = -Math.PI / 2;
        pWest.position.set(-4.41, 0.072, (i - 3.5) * SQ_SIZE);
        this.boardGroup.add(pWest);
        this.westCoordMeshes.push(pWest);

        const pEast = new THREE.Mesh(coordGeo, rMat);
        pEast.rotation.x = -Math.PI / 2;
        pEast.position.set(4.41, 0.072, (i - 3.5) * SQ_SIZE);
        this.boardGroup.add(pEast);
        this.eastCoordMeshes.push(pEast);
      }

      this.scene.add(this.boardGroup);
    }

    _initSideRacks() {
      this.sideRackGroup = new THREE.Group();
      const trayBaseGeo = new THREE.BoxGeometry(1.76, 0.24, 7.8);
      const trayLipGeo = new THREE.BoxGeometry(1.62, 0.04, 7.66);
      const velvetGeo = new THREE.BoxGeometry(1.48, 0.05, 7.46);
      const trimGeo = new THREE.BoxGeometry(1.80, 0.04, 7.84);

      [-5.9, 5.9].forEach((rx) => {
        // Dark walnut / ebony wooden tray body
        const tray = new THREE.Mesh(trayBaseGeo, this.ebonyMat);
        tray.position.set(rx, -0.24, 0);
        tray.receiveShadow = true;
        tray.castShadow = true;
        this.sideRackGroup.add(tray);

        // Delicate recessed brass inlay rim
        const lip = new THREE.Mesh(trayLipGeo, this.brassMat);
        lip.position.set(rx, -0.118, 0);
        this.sideRackGroup.add(lip);

        // Deep, rich burgundy (Black rack) / forest emerald (White rack) velvet cushion
        const velvetBed = new THREE.Mesh(
          velvetGeo,
          rx > 0 ? this.trayGreenVelvetMat : this.trayBurgundyVelvetMat
        );
        velvetBed.position.set(rx, -0.105, 0);
        velvetBed.receiveShadow = true;
        this.sideRackGroup.add(velvetBed);

        const trim = new THREE.Mesh(trimGeo, this.brassMat);
        trim.position.set(rx, -0.34, 0);
        this.sideRackGroup.add(trim);
      });
      this.scene.add(this.sideRackGroup);
      this._updateSideRackVisibility(
        this.container.clientWidth || window.innerWidth,
        this.container.clientHeight || window.innerHeight
      );
    }

    _updateSideRackVisibility(w, h) {
      const aspect = (w || 1) / (h || 1);
      const show = !(this.isMobile && aspect < 0.95);
      this._showSideRacks = show;
      if (this.sideRackGroup) this.sideRackGroup.visible = show;
      for (const m of this.capturedMeshesWhite) m.visible = show;
      for (const m of this.capturedMeshesBlack) m.visible = show;
    }

    _initAtmosphereAndLights() {
      // Soft studio ambient fill (moderate to preserve sculpted relief on white pieces)
      this.hemiLight = new THREE.HemisphereLight(0xf6ead8, 0x161618, 0.28);
      this.scene.add(this.hemiLight);

      // 1) Warm Key SpotLight (45deg front-left overhead) for sculpted form & soft shadows
      this.spotLight = new THREE.SpotLight(0xffe6c4, 1.48, 40, Math.PI / 4.8, 0.90, 1.1);
      this.spotLight.position.set(-3.2, 13.0, 3.0);
      this.spotLight.castShadow = true;
      const shadowSize = this.isMobile ? 512 : 2048;
      this.spotLight.shadow.mapSize.set(shadowSize, shadowSize);
      this.spotLight.shadow.camera.near = 4;
      this.spotLight.shadow.camera.far = 30;
      this.spotLight.shadow.bias = -0.00025;
      this.spotLight.shadow.normalBias = 0.02;
      this.spotLight.shadow.radius = this.isMobile ? 1.5 : 3.5;
      this.scene.add(this.spotLight);
      this.scene.add(this.spotLight.target);

      // 2) Slightly Cool Studio Rim Light separating dark & light piece silhouettes from backdrop
      this.rimLight = new THREE.DirectionalLight(0xcfe4ff, 0.92);
      this.rimLight.position.set(4.8, 6.4, -10.2);
      this.scene.add(this.rimLight);

      if (!this.isMobile) {
        this.warmFill = new THREE.PointLight(0xffe2ba, 0.24, 24);
        this.warmFill.position.set(6.8, 3.2, 6.8);
        this.scene.add(this.warmFill);

        this.deskLamp = new THREE.SpotLight(0xffdfb2, 1.10, 24, Math.PI / 3.4, 0.90, 1.2);
        this.deskLamp.position.set(-7.0, 5.2, 3.8);
        this.deskLamp.target.position.set(0.4, 0, -0.2);
        this.scene.add(this.deskLamp);
        this.scene.add(this.deskLamp.target);
      }

      // Dedicated Checkmate Dramatic Spotlight (inactive until checkmate)
      this.mateSpotlight = new THREE.SpotLight(0xffeed4, 0, 24, Math.PI / 7, 0.5, 1.0);
      this.mateSpotlight.position.set(0, 9.5, 0);
      this.scene.add(this.mateSpotlight);
      this.scene.add(this.mateSpotlight.target);

      // Subtle volumetric light cone beneath key angle (desktop only)
      if (!this.isMobile) {
        const coneGeo = new THREE.ConeGeometry(7.2, 16, 40, 1, true);
        this.volConeMat = new THREE.MeshBasicMaterial({
          color: 0xffdfb0,
          transparent: true,
          opacity: 0.018,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const cone = new THREE.Mesh(coneGeo, this.volConeMat);
        cone.position.set(-2.0, 7.4, -1.6);
        cone.rotation.z = -0.22;
        cone.rotation.x = 0.18;
        this.scene.add(cone);
      }

      // Floating Warm Gold Dust Particles (reduced on mobile for GPU fillrate)
      const count = this.isMobile ? 30 : 320;
      const positions = new Float32Array(count * 3);
      this.dustVelocities = [];
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 15;
        positions[i * 3 + 1] = 0.25 + Math.random() * 8.5;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 15;
        this.dustVelocities.push({
          vx: (Math.random() - 0.5) * 0.0035,
          vy: 0.0018 + Math.random() * 0.0045,
          vz: (Math.random() - 0.5) * 0.0035,
          phase: Math.random() * Math.PI * 2
        });
      }
      const dustGeo = new THREE.BufferGeometry();
      dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const dustMat = new THREE.PointsMaterial({
        size: 0.082,
        map: createDustParticleTexture(),
        transparent: true,
        opacity: 0.50,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0xffdc8a
      });
      this.dustPoints = new THREE.Points(dustGeo, dustMat);
      this.scene.add(this.dustPoints);
    }

    _initIndicators() {
      this.indicatorGroup = new THREE.Group();
      this.scene.add(this.indicatorGroup);

      // Selection: elegant translucent golden light ring + subtle square glow
      this.selectHaloMesh = new THREE.Group();
      const selRing = new THREE.Mesh(
        new THREE.RingGeometry(0.41, 0.465, 48),
        new THREE.MeshBasicMaterial({
          color: 0xecc464,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
          depthWrite: false
        })
      );
      selRing.rotation.x = -Math.PI / 2;
      this.selectHaloMesh.add(selRing);

      const selFill = new THREE.Mesh(
        new THREE.PlaneGeometry(0.92, 0.92),
        new THREE.MeshBasicMaterial({
          color: 0xe0ad42,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.11,
          depthWrite: false
        })
      );
      selFill.rotation.x = -Math.PI / 2;
      selFill.position.y = -0.002;
      this.selectHaloMesh.add(selFill);

      this.selectHaloMesh.position.y = 0.115;
      this.selectHaloMesh.visible = false;
      this.scene.add(this.selectHaloMesh);

      // Shared Geometries & Materials for Translucent Legal Move & Capture Rings
      this.legalDotOuterGeo = new THREE.RingGeometry(0.115, 0.195, 32);
      this.legalDotInnerGeo = new THREE.CircleGeometry(0.105, 24);
      this.legalDarkBackingMat = new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      this.legalCyanMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      this.captureRingGeo = new THREE.RingGeometry(0.39, 0.465, 40);
      this.captureBracketGeo = new THREE.PlaneGeometry(0.11, 0.032);
      this.captureRedMat = new THREE.MeshBasicMaterial({
        color: 0xe05260,
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
        side: THREE.DoubleSide
      });

      // Translucent Pulsing Crimson Danger Ring for Checked King
      this.checkReticleGroup = new THREE.Group();
      const checkRing = new THREE.Mesh(
        new THREE.RingGeometry(0.41, 0.47, 48),
        new THREE.MeshBasicMaterial({ color: 0xe04a58, transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide })
      );
      checkRing.rotation.x = -Math.PI / 2;
      this.checkReticleGroup.add(checkRing);

      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const tick = new THREE.Mesh(
          new THREE.PlaneGeometry(0.12, 0.032),
          new THREE.MeshBasicMaterial({ color: 0xe86470, transparent: true, opacity: 0.74, depthWrite: false, side: THREE.DoubleSide })
        );
        tick.rotation.x = -Math.PI / 2;
        tick.rotation.z = ang;
        tick.position.set(Math.cos(ang) * 0.45, 0.002, Math.sin(ang) * 0.45);
        this.checkReticleGroup.add(tick);
      }

      this.checkReticleGroup.position.y = 0.117;
      this.checkReticleGroup.visible = false;
      this.scene.add(this.checkReticleGroup);

      // Soft Translucent Crimson Border Frame for Checked King
      this.checkLaserGroup = new THREE.Group();
      this.checkLaserMat = new THREE.MeshBasicMaterial({ color: 0xc93b47, transparent: true, opacity: 0.48, depthWrite: false, side: THREE.DoubleSide });
      const barH = new THREE.PlaneGeometry(0.92, 0.028);
      const barV = new THREE.PlaneGeometry(0.028, 0.92);
      [[-0.45, 0], [0.45, 0]].forEach(([bx, bz]) => {
        const b = new THREE.Mesh(barV, this.checkLaserMat);
        b.rotation.x = -Math.PI / 2;
        b.position.set(bx, 0, bz);
        this.checkLaserGroup.add(b);
      });
      [[0, -0.45], [0, 0.45]].forEach(([bx, bz]) => {
        const b = new THREE.Mesh(barH, this.checkLaserMat);
        b.rotation.x = -Math.PI / 2;
        b.position.set(bx, 0, bz);
        this.checkLaserGroup.add(b);
      });
      this.checkLaserGroup.position.y = 0.114;
      this.checkLaserGroup.visible = false;
      this.scene.add(this.checkLaserGroup);

      this.checkPointLight = new THREE.PointLight(0xc93a46, 0, 3.6);
      this.checkPointLight.position.y = 1.1;
      this.scene.add(this.checkPointLight);

      // 64-Square Tactical Control Heatmap Layer
      this.heatmapGroup = new THREE.Group();
      const hmGeo = new THREE.PlaneGeometry(0.92, 0.92);
      for (let sq = 0; sq < 64; sq++) {
        const hmMat = new THREE.MeshBasicMaterial({
          color: 0x00a8ff,
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const hmMesh = new THREE.Mesh(hmGeo, hmMat);
        const { x, z } = sqToWorld(sq);
        hmMesh.rotation.x = -Math.PI / 2;
        hmMesh.position.set(x, 0.111, z);
        hmMesh.visible = false;
        this.heatmapGroup.add(hmMesh);
        this.heatmapMeshes.push(hmMesh);
      }
      this.scene.add(this.heatmapGroup);

      // Subtle translucent warm gold last-move square highlights (from & to)
      const lmGeo = new THREE.PlaneGeometry(0.94, 0.94);
      this.lastMoveFromMesh = new THREE.Mesh(
        lmGeo,
        new THREE.MeshBasicMaterial({ color: 0xe6b850, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide })
      );
      this.lastMoveFromMesh.rotation.x = -Math.PI / 2;
      this.lastMoveFromMesh.position.y = 0.106;
      this.lastMoveFromMesh.visible = false;
      this.scene.add(this.lastMoveFromMesh);

      this.lastMoveToMesh = new THREE.Mesh(
        lmGeo,
        new THREE.MeshBasicMaterial({ color: 0xe6b850, transparent: true, opacity: 0.19, depthWrite: false, side: THREE.DoubleSide })
      );
      this.lastMoveToMesh.rotation.x = -Math.PI / 2;
      this.lastMoveToMesh.position.y = 0.107;
      this.lastMoveToMesh.visible = false;
      this.scene.add(this.lastMoveToMesh);

      this.arrowGroup = new THREE.Group();
      this.scene.add(this.arrowGroup);
    }

    // =======================================================================
    // Piece Mesh Instantiation & Board Sync
    // =======================================================================
    _createPieceMesh(pieceChar) {
      const isW = pieceChar === pieceChar.toUpperCase();
      const type = pieceChar.toUpperCase();
      const template = this.pieceGeoTemplates[type];
      const group = template.clone();

      const bodyMat = isW ? this.whitePieceMat : this.blackPieceMat;
      group.traverse((child) => {
        if (child.isMesh) {
          child.material = child.userData?.isGoldTrim ? this.brassMat : bodyMat;
          child.castShadow = true;
          child.receiveShadow = !this.isMobile;
        }
      });

      // Weighted Green Baize Felt Pad on ALL Staunton wooden bases
      const felt = new THREE.Mesh(
        this.feltGeoCache[type],
        this.greenFeltMat
      );
      felt.position.y = 0.006;
      felt.receiveShadow = !this.isMobile;
      group.add(felt);

      // Soft baked contact shadow directly beneath piece felt base
      const cShadow = new THREE.Mesh(this.contactShadowGeoCache[type], this.contactShadowMat);
      cShadow.rotation.x = -Math.PI / 2;
      cShadow.position.y = 0.002;
      group.add(cShadow);

      if (type === 'N' && !isW) {
        group.rotation.y = Math.PI;
      }

      group.userData = { pieceChar, isPiece: true };
      return group;
    }

    syncBoard(board, capturedWhite = [], capturedBlack = []) {
      this.animations = [];
      this.hoveredSq = -1;
      for (const entry of this.pieceMeshes.values()) {
        this.scene.remove(entry.group);
      }
      this.pieceMeshes.clear();

      for (const m of this.capturedMeshesWhite) this.scene.remove(m);
      for (const m of this.capturedMeshesBlack) this.scene.remove(m);
      this.capturedMeshesWhite = [];
      this.capturedMeshesBlack = [];

      for (let sq = 0; sq < 64; sq++) {
        const p = board[sq];
        if (!p) continue;
        const group = this._createPieceMesh(p);
        const { x, z } = sqToWorld(sq);
        group.position.set(x, 0.1, z);
        group.visible = !this.blindfoldMode;
        this.scene.add(group);
        this.pieceMeshes.set(sq, { group, piece: p, sq });
      }

      capturedWhite.forEach((p) => {
        const m = this._createPieceMesh(p);
        m.scale.setScalar(0.74);
        m.visible = this._showSideRacks && !this.blindfoldMode;
        this.scene.add(m);
        this.capturedMeshesWhite.push(m);
      });
      this._layoutCapturedRack('w');

      capturedBlack.forEach((p) => {
        const m = this._createPieceMesh(p);
        m.scale.setScalar(0.74);
        m.visible = this._showSideRacks && !this.blindfoldMode;
        this.scene.add(m);
        this.capturedMeshesBlack.push(m);
      });
      this._layoutCapturedRack('b');
      this.renderer.shadowMap.needsUpdate = true;
      this.requestRender();
    }

    _layoutCapturedRack(capturedColor, skipMesh = null) {
      const list = capturedColor === 'w' ? this.capturedMeshesWhite : this.capturedMeshesBlack;
      const rackX = capturedColor === 'w' ? 5.9 : -5.9;
      // Front/inner column (facing board) holds Pawns; Back/outer column holds Figures (Q, R, B, N)
      const frontX = capturedColor === 'w' ? rackX - 0.35 : rackX + 0.35;
      const backX = capturedColor === 'w' ? rackX + 0.35 : rackX - 0.35;

      const ORDER = { Q: 0, R: 1, B: 2, N: 3 };
      const pawns = [];
      const figures = [];
      for (const m of list) {
        const t = (m.userData?.pieceChar || 'P').toUpperCase();
        if (t === 'P') pawns.push(m);
        else figures.push(m);
      }
      figures.sort((a, b) => (ORDER[(a.userData?.pieceChar || 'N').toUpperCase()] ?? 9) - (ORDER[(b.userData?.pieceChar || 'N').toUpperCase()] ?? 9));

      const targetMap = new Map();
      pawns.forEach((m, idx) => {
        const pos = new THREE.Vector3(frontX, -0.08, -3.12 + idx * 0.89);
        targetMap.set(m, pos);
        if (m !== skipMesh) m.position.copy(pos);
      });
      figures.forEach((m, idx) => {
        const pos = new THREE.Vector3(backX, -0.08, -3.12 + idx * 0.89);
        targetMap.set(m, pos);
        if (m !== skipMesh) m.position.copy(pos);
      });
      return targetMap;
    }

    // =======================================================================
    // Parabolic Move Animations, Micro Camera Shake, Shards & Shockwaves
    // =======================================================================
    animateMove(move, onImpact, isCheck = false) {
      const movingEntry = this.pieceMeshes.get(move.from);
      if (!movingEntry) {
        if (onImpact) onImpact();
        return;
      }

      this.pieceMeshes.delete(move.from);
      this.hoveredSq = -1;

      let castlingRookFrom = -1;
      let castlingRookTo = -1;
      let castlingRookEntry = null;
      if (move.castling) {
        castlingRookFrom = typeof move.rookFrom === 'number'
          ? move.rookFrom
          : (move.castling === 'K' ? 63 : move.castling === 'Q' ? 56 : move.castling === 'k' ? 7 : 0);
        castlingRookTo = typeof move.rookTo === 'number'
          ? move.rookTo
          : (move.castling === 'K' ? 61 : move.castling === 'Q' ? 59 : move.castling === 'k' ? 5 : 3);
        castlingRookEntry = this.pieceMeshes.get(castlingRookFrom) || null;
        if (castlingRookEntry) {
          this.pieceMeshes.delete(castlingRookFrom);
        }
      }

      if (!move.castling) {
        let capSq = move.to;
        if (move.enPassant) {
          capSq = ((move.from >> 3) << 3) | (move.to & 7);
        }
        const capturedEntry = this.pieceMeshes.get(capSq);
        if (capturedEntry) {
          this.pieceMeshes.delete(capSq);
          const capIsW = capturedEntry.piece === capturedEntry.piece.toUpperCase();
          const capColor = capIsW ? 'w' : 'b';
          const list = capIsW ? this.capturedMeshesWhite : this.capturedMeshesBlack;
          list.push(capturedEntry.group);
          const slotMap = this._layoutCapturedRack(capColor, capturedEntry.group);
          const targetPos = slotMap.get(capturedEntry.group) || new THREE.Vector3(capIsW ? 5.9 : -5.9, -0.08, 0);

          const capWorld = sqToWorld(capSq);
          this._spawnCaptureShards(capWorld.x, 0.48, capWorld.z, capIsW ? 0xebe4d8 : 0x3b2d26);
          this.animations.push({
            group: capturedEntry.group,
            start: capturedEntry.group.position.clone(),
            end: targetPos,
            startScale: 1.0,
            endScale: 0.74,
            arcHeight: 2.35,
            duration: 0.5,
            elapsed: 0,
            onComplete: () => {
              if (!this._showSideRacks) capturedEntry.group.visible = false;
            }
          });
        }
      }

      const targetWorld = sqToWorld(move.to);
      const startPos = movingEntry.group.position.clone();
      const endPos = new THREE.Vector3(targetWorld.x, 0.1, targetWorld.z);

      if (move.promotion) {
        const color = move.piece === move.piece.toUpperCase() ? 'w' : 'b';
        const promoChar = color === 'w' ? move.promotion.toUpperCase() : move.promotion.toLowerCase();
        const promoMesh = this._createPieceMesh(promoChar);
        promoMesh.position.copy(startPos);
        this.scene.remove(movingEntry.group);
        this.scene.add(promoMesh);
        movingEntry.group = promoMesh;
        movingEntry.piece = promoChar;
      }

      movingEntry.sq = move.to;
      this.pieceMeshes.set(move.to, movingEntry);

      this.animations.push({
        group: movingEntry.group,
        start: startPos,
        end: endPos,
        arcHeight: 1.15,
        duration: 0.36,
        elapsed: 0,
        onComplete: () => {
          this.renderer.shadowMap.needsUpdate = true;
          if (onImpact) onImpact();
        }
      });

      if (move.castling && castlingRookEntry && castlingRookTo >= 0) {
        castlingRookEntry.sq = castlingRookTo;
        this.pieceMeshes.set(castlingRookTo, castlingRookEntry);
        const rw = sqToWorld(castlingRookTo);
        this.animations.push({
          group: castlingRookEntry.group,
          start: castlingRookEntry.group.position.clone(),
          end: new THREE.Vector3(rw.x, 0.1, rw.z),
          arcHeight: 0.6,
          duration: 0.38,
          elapsed: 0
        });
      }
      this.requestRender();
    }

    _spawnCaptureShards(x, y, z, colorHex) {
      if (!this.shardGeo) this.shardGeo = new THREE.OctahedronGeometry(0.055, 0);
      if (!this.puffGeo) this.puffGeo = new THREE.SphereGeometry(0.14, 12, 10);

      for (let i = 0; i < 18; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xffd166 : colorHex,
          emissive: i % 2 === 0 ? 0xffb703 : 0x000000,
          emissiveIntensity: 1.8,
          transparent: true,
          opacity: 1.0,
          roughness: 0.3
        });
        const m = new THREE.Mesh(this.shardGeo, mat);
        m.position.set(x, y, z);
        this.scene.add(m);
        this.shards.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 3.8,
          vy: 1.9 + Math.random() * 2.9,
          vz: (Math.random() - 0.5) * 3.8,
          vr: (Math.random() - 0.5) * 9,
          age: 0,
          maxAge: 0.62
        });
      }

      for (let i = 0; i < 6; i++) {
        const pMat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xffe0a3 : 0x94a3b8,
          transparent: true,
          opacity: 0.32,
          depthWrite: false
        });
        const puff = new THREE.Mesh(this.puffGeo, pMat);
        puff.position.set(x + (Math.random() - 0.5) * 0.25, y, z + (Math.random() - 0.5) * 0.25);
        this.scene.add(puff);
        this.smokePuffs.push({
          mesh: puff,
          vx: (Math.random() - 0.5) * 0.5,
          vy: 0.7 + Math.random() * 0.6,
          vz: (Math.random() - 0.5) * 0.5,
          age: 0,
          maxAge: 0.72
        });
      }
    }

    // =======================================================================
    // Selection, Legal Square Rings, Check Reticle & Energy-Flow Arrows
    // =======================================================================
    setSelection(sq, legalMoves = []) {
      for (const m of this.legalIndicators) this.indicatorGroup.remove(m);
      this.legalIndicators = [];

      this.selectedSq = sq;

      if (sq < 0) {
        this.selectHaloMesh.visible = false;
        this.requestRender();
        return;
      }

      const w = sqToWorld(sq);
      this.selectHaloMesh.position.set(w.x, 0.116, w.z);
      this.selectHaloMesh.visible = true;

      for (const m of legalMoves) {
        const tw = sqToWorld(m.to);
        const isCap = !!m.capture;

        const grp = new THREE.Group();
        grp.position.set(tw.x, 0.118, tw.z);

        if (isCap) {
          const outer = new THREE.Mesh(this.captureRingGeo, this.captureRedMat);
          outer.rotation.x = -Math.PI / 2;
          grp.add(outer);

          [[-0.39, -0.39, Math.PI / 4], [0.39, -0.39, -Math.PI / 4], [-0.39, 0.39, -Math.PI / 4], [0.39, 0.39, Math.PI / 4]].forEach(([bx, bz, rot]) => {
            const br = new THREE.Mesh(this.captureBracketGeo, this.captureRedMat);
            br.rotation.x = -Math.PI / 2;
            br.rotation.z = rot;
            br.position.set(bx, 0.001, bz);
            grp.add(br);
          });
        } else {
          const backing = new THREE.Mesh(this.legalDotOuterGeo, this.legalDarkBackingMat);
          backing.rotation.x = -Math.PI / 2;
          backing.position.y = -0.001;
          grp.add(backing);

          const core = new THREE.Mesh(this.legalDotInnerGeo, this.legalCyanMat);
          core.rotation.x = -Math.PI / 2;
          grp.add(core);
        }

        grp.userData = { sq: m.to };
        this.indicatorGroup.add(grp);
        this.legalIndicators.push(grp);
      }
      this.requestRender();
    }

    setCheckSquare(sq) {
      this.checkSq = sq;
      if (sq >= 0) {
        const w = sqToWorld(sq);
        this.checkReticleGroup.position.set(w.x, 0.118, w.z);
        this.checkReticleGroup.visible = true;
        this.checkLaserGroup.position.set(w.x, 0.114, w.z);
        this.checkLaserGroup.visible = true;
        this.checkPointLight.position.set(w.x, 1.15, w.z);
      } else {
        this.checkReticleGroup.visible = false;
        this.checkLaserGroup.visible = false;
        this.checkPointLight.intensity = 0;
      }
      this.requestRender();
    }

    setThreatRadar(hangingSquares = [], visible = false) {
      for (const m of this.threatMeshes) {
        this.indicatorGroup.remove(m);
      }
      this.threatMeshes = [];
      if (!visible || !Array.isArray(hangingSquares) || hangingSquares.length === 0) {
        this.requestRender();
        return;
      }

      if (!this.threatMat) {
        this.threatMat = new THREE.MeshBasicMaterial({
          color: 0xff3b5c,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false
        });
      }
      if (!this.threatRingGeo) {
        this.threatRingGeo = new THREE.RingGeometry(0.38, 0.48, this.isMobile ? 20 : 36);
      }
      for (const sq of hangingSquares) {
        if (sq < 0 || sq > 63) continue;
        const w = sqToWorld(sq);
        const ring = new THREE.Mesh(this.threatRingGeo, this.threatMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(w.x, 0.119, w.z);
        this.indicatorGroup.add(ring);
        this.threatMeshes.push(ring);
      }
      this.requestRender();
    }

    setHeatmap(controlData, visible) {
      this.heatmapVisible = !!visible;
      if (!visible || !controlData) {
        for (let sq = 0; sq < 64; sq++) {
          this.heatmapMeshes[sq].visible = false;
        }
        this.requestRender();
        return;
      }
      for (let sq = 0; sq < 64; sq++) {
        const diff = controlData.white[sq] - controlData.black[sq];
        const m = this.heatmapMeshes[sq];
        if (diff > 0) {
          m.material.color.setHex(0x00a8ff);
          m.material.opacity = Math.min(0.48, 0.14 * diff);
          m.visible = true;
        } else if (diff < 0) {
          m.material.color.setHex(0xff2e4d);
          m.material.opacity = Math.min(0.48, 0.14 * Math.abs(diff));
          m.visible = true;
        } else {
          m.visible = false;
        }
      }
      this.requestRender();
    }

    setPieceActivityHeatmap(heatData, visible) {
      this.heatmapVisible = !!visible;
      if (!visible || !heatData || !heatData.counts || heatData.maxVal <= 0) {
        for (let sq = 0; sq < 64; sq++) {
          this.heatmapMeshes[sq].visible = false;
        }
        this.requestRender();
        return;
      }
      const { counts, maxVal } = heatData;
      for (let sq = 0; sq < 64; sq++) {
        const val = counts[sq];
        const m = this.heatmapMeshes[sq];
        const norm = val / maxVal;
        if (norm > 0.08) {
          if (norm > 0.68) m.material.color.setHex(0xef4444);
          else if (norm > 0.36) m.material.color.setHex(0xf59e0b);
          else m.material.color.setHex(0x06b6d4);
          m.material.opacity = 0.14 + norm * 0.44;
          m.visible = true;
        } else {
          m.visible = false;
        }
      }
      this.requestRender();
    }

    setPawnStructure(markers = [], visible = false) {
      for (const m of this.pawnStructMeshes) {
        this.indicatorGroup.remove(m);
      }
      this.pawnStructMeshes = [];
      if (!visible || !Array.isArray(markers) || markers.length === 0) {
        this.requestRender();
        return;
      }

      if (!this.pawnStructMats) {
        const makeMat = (hex) => new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        this.pawnStructMats = {
          passed: makeMat(0x22c55e),
          isolated: makeMat(0xf59e0b),
          doubled: makeMat(0xa855f7)
        };
      }
      if (!this.pawnStructGeo) {
        this.pawnStructGeo = new THREE.RingGeometry(0.50, 0.61, 4);
      }
      for (const mk of markers) {
        if (mk.sq < 0 || mk.sq > 63) continue;
        const mat = this.pawnStructMats[mk.primaryTag] || this.pawnStructMats.isolated;
        const frame = new THREE.Mesh(this.pawnStructGeo, mat);
        const w = sqToWorld(mk.sq);
        frame.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
        frame.position.set(w.x, 0.117, w.z);
        this.indicatorGroup.add(frame);
        this.pawnStructMeshes.push(frame);
      }
      this.requestRender();
    }

    _buildAnimatedHolographicArrow(fromSq, toSq, colorHex, arcHeight = 0.85, opacity = 0.65, radius = 0.026) {
      const a = sqToWorld(fromSq);
      const b = sqToWorld(toSq);
      const p0 = new THREE.Vector3(a.x, 0.20, a.z);
      const p4 = new THREE.Vector3(b.x, 0.24, b.z);
      const p1 = new THREE.Vector3().lerpVectors(p0, p4, 0.25);
      p1.y = 0.22 + (arcHeight - 0.22) * 0.68;
      const p2 = new THREE.Vector3().lerpVectors(p0, p4, 0.5);
      p2.y = arcHeight;
      const p3 = new THREE.Vector3().lerpVectors(p0, p4, 0.75);
      p3.y = 0.24 + (arcHeight - 0.24) * 0.68;

      const dir = new THREE.Vector3().subVectors(p4, p3).normalize();
      const shaftEnd = p4.clone().sub(dir.clone().multiplyScalar(0.18));

      const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3, shaftEnd]);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, radius, 14, false);

      const shaderMat = createHolographicArrowMaterial(colorHex, opacity);
      this.shaderUniforms.push(shaderMat.uniforms);

      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(tubeGeo, shaderMat));

      const headScale = radius / 0.032;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.082 * headScale, 0.19 * headScale, 20), shaderMat);
      cone.position.copy(shaftEnd).add(dir.clone().multiplyScalar(0.085 * headScale));
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      grp.add(cone);

      return grp;
    }

    setArrows(lastMove, bestMoveOrLines) {
      const lmKey = lastMove && lastMove.from >= 0 && lastMove.to >= 0 ? `${lastMove.from}:${lastMove.to}` : '';
      let changed = false;
      if (lmKey !== this._lastMoveKey) {
        this._lastMoveKey = lmKey;
        changed = true;
        if (lmKey) {
          const fw = sqToWorld(lastMove.from);
          const tw = sqToWorld(lastMove.to);
          this.lastMoveFromMesh.position.set(fw.x, 0.106, fw.z);
          this.lastMoveFromMesh.visible = true;
          this.lastMoveToMesh.position.set(tw.x, 0.107, tw.z);
          this.lastMoveToMesh.visible = true;
        } else {
          this.lastMoveFromMesh.visible = false;
          this.lastMoveToMesh.visible = false;
        }
      }

      const rawLines = !this.showBestArrow || !bestMoveOrLines
        ? []
        : (Array.isArray(bestMoveOrLines) ? bestMoveOrLines : [{ bestMove: bestMoveOrLines }]).slice(0, 3);

      const ucis = [];
      for (let i = 0; i < rawLines.length; i++) {
        const ln = rawLines[i];
        const uci = ln && (ln.bestMove || (ln.pv && ln.pv[0]));
        if (uci && uci.length >= 4) ucis.push(uci.slice(0, 4));
      }
      const arrowKey = this.showBestArrow ? (ucis.join('|') || 'NONE') : 'OFF';
      if (arrowKey === this._lastArrowKey) {
        if (changed) this.requestRender();
        return;
      }
      this._lastArrowKey = arrowKey;

      while (this.arrowGroup.children.length > 0) {
        const child = this.arrowGroup.children[0];
        child.traverse((obj) => {
          if (obj.isMesh || obj.isSprite) {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
              if (obj.material.map) obj.material.map.dispose();
              obj.material.dispose();
            }
          }
        });
        this.arrowGroup.remove(child);
      }
      this.shaderUniforms = [];

      if (!this.showBestArrow || ucis.length === 0) {
        this.requestRender();
        return;
      }

      // 1: Gold/Green, 2: Blue, 3: Slate Gray (X-Ray Multi-PV palette)
      const palette = [
        { color: 0xeab308, radius: 0.024, arc: 0.88, opacity: 0.68, bg: 'rgba(20, 36, 22, 0.90)', border: '#22c55e' },
        { color: 0x38bdf8, radius: 0.018, arc: 0.74, opacity: 0.56, bg: 'rgba(12, 30, 48, 0.88)', border: '#38bdf8' },
        { color: 0x94a3b8, radius: 0.014, arc: 0.62, opacity: 0.48, bg: 'rgba(26, 30, 36, 0.86)', border: '#94a3b8' }
      ];

      rawLines.forEach((ln, idx) => {
        const uci = ln && (ln.bestMove || (ln.pv && ln.pv[0]));
        if (!uci || uci.length < 4) return;
        const fromSq = global.ChessRules.algToSq(uci.slice(0, 2));
        const toSq = global.ChessRules.algToSq(uci.slice(2, 4));
        if (fromSq >= 0 && toSq >= 0) {
          const style = palette[idx] || palette[2];
          this.arrowGroup.add(
            this._buildAnimatedHolographicArrow(fromSq, toSq, style.color, style.arc, style.opacity, style.radius)
          );
          if (ln.scoreCp !== undefined || ln.scoreMate !== undefined) {
            const evalTxt = global.ChessRules.formatEvalShort(ln.scoreCp ?? 0, ln.scoreMate ?? null);
            const fw = sqToWorld(fromSq);
            const tw = sqToWorld(toSq);
            const spr = createEvalLabelSprite(evalTxt, style.bg, style.border);
            const lx = tw.x + (fw.x - tw.x) * 0.16 + (idx === 1 ? 0.22 : idx === 2 ? -0.22 : 0);
            const lz = tw.z + (fw.z - tw.z) * 0.16 + (idx === 1 ? -0.14 : idx === 2 ? 0.14 : 0);
            spr.position.set(lx, 0.58 + (2 - idx) * 0.08, lz);
            this.arrowGroup.add(spr);
          }
        }
      });
      this.requestRender();
    }

    setShowBestArrow(val) {
      this.showBestArrow = !!val;
      this.requestRender();
    }

    // =======================================================================
    // Camera View Toggle (3D <-> 2D), Flip & Checkmate Dramatic Close-Up
    // =======================================================================
    toggleViewMode() {
      this.viewMode = this.viewMode === '3D' ? '2D' : '3D';
      this._applyCameraTarget();
      return this.viewMode;
    }

    setFlipped(val) {
      this.flipped = !!val;
      const sign = this.flipped ? -1 : 1;

      if (this.spotLight) this.spotLight.position.z = 3.0 * sign;
      if (this.rimLight) this.rimLight.position.z = -10.2 * sign;
      if (this.westCoordMeshes) {
        this.westCoordMeshes.forEach((m) => { m.rotation.z = this.flipped ? Math.PI : 0; });
      }
      if (this.eastCoordMeshes) {
        this.eastCoordMeshes.forEach((m) => { m.rotation.z = this.flipped ? Math.PI : 0; });
      }

      this._applyCameraTarget();
    }

    triggerCheckmateCamera(kingSq) {
      if (kingSq < 0) return;
      const kw = sqToWorld(kingSq);
      this.cameraLerp = null;

      // Dim ambient/studio lights and ignite dramatic checkmate spotlight
      if (this.hemiLight) this.hemiLight.intensity = 0.10;
      if (this.spotLight) this.spotLight.intensity = 0.42;
      if (this.rimLight) this.rimLight.intensity = 0.25;
      if (this.wallWarmLight) this.wallWarmLight.intensity = 0.35;
      if (this.warmFill) this.warmFill.intensity = 0.10;
      if (this.deskLamp) this.deskLamp.intensity = 0.35;
      if (this.deskLampSpill) this.deskLampSpill.intensity = 0.15;

      this.mateSpotlight.position.set(kw.x + 2.2, 8.2, kw.z + 2.2);
      this.mateSpotlight.target.position.set(kw.x, 0.4, kw.z);
      this.mateSpotlight.intensity = 3.8;

      this.checkmateOrbit = {
        center: new THREE.Vector3(kw.x, 0.45, kw.z),
        angle: Math.atan2(this.camera.position.z - kw.z, this.camera.position.x - kw.x),
        radius: 5.2,
        height: 3.6
      };
      this.controls.minPolarAngle = 0.12;
      this.controls.enableRotate = true;
      this._spawnCheckmateBurst(kw);
      this.requestRender();
    }

    _spawnCheckmateBurst(kw) {
      this._clearCheckmateBurst();
      const count = this.isMobile ? 28 : 48;
      const positions = new Float32Array(count * 3);
      const velocities = [];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const r = 0.15 + Math.random() * 0.45;
        positions[i * 3] = kw.x + Math.cos(ang) * r;
        positions[i * 3 + 1] = 0.25 + Math.random() * 0.35;
        positions[i * 3 + 2] = kw.z + Math.sin(ang) * r;
        velocities.push({
          vx: Math.cos(ang) * (0.45 + Math.random() * 1.1),
          vy: 1.4 + Math.random() * 2.1,
          vz: Math.sin(ang) * (0.45 + Math.random() * 1.1)
        });
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xffd76a,
        size: this.isMobile ? 0.16 : 0.14,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const points = new THREE.Points(geo, mat);
      this.scene.add(points);
      this.mateSparks = { points, velocities, age: 0, maxAge: 2.3 };
    }

    _clearCheckmateBurst() {
      if (!this.mateSparks) return;
      this.scene.remove(this.mateSparks.points);
      this.mateSparks.points.geometry?.dispose();
      this.mateSparks.points.material?.dispose();
      this.mateSparks = null;
    }

    setTheme(themeKey) {
      const normalizedKey = themeKey === 'salon' ? 'walnut' : themeKey;
      const presets = {
        walnut: {
          bg: 0x111011,
          fogDensity: 0.034,
          spotColor: 0xffe6c4,
          spotIntensity: 1.48,
          rimColor: 0xcfe4ff,
          rimIntensity: 0.92,
          hemiSky: 0xf6ead8,
          hemiGround: 0x161618,
          hemiIntensity: 0.28,
          deskColor: 0xffdfb2,
          deskIntensity: 1.10,
          dustColor: 0xffdc8a,
          coneColor: 0xffdfb0,
          lightSqColor: 0xffffff,
          darkSqColor: 0xffffff,
          frameColor: 0x1e1612,
          inlayColor: 0xc9a350,
          whitePieceColor: 0xf5ebd8,
          blackPieceColor: 0xffffff,
          sqRoughness: 0.45,
          useMarbleTex: false
        },
        marble: {
          bg: 0x12151a,
          fogDensity: 0.032,
          spotColor: 0xf8fbff,
          spotIntensity: 1.50,
          rimColor: 0xdbeafe,
          rimIntensity: 0.90,
          hemiSky: 0xe2e8f0,
          hemiGround: 0x181c22,
          hemiIntensity: 0.40,
          deskColor: 0xe2e8f0,
          deskIntensity: 0.75,
          dustColor: 0xe2e8f0,
          coneColor: 0xe2e8f0,
          lightSqColor: 0xffffff,
          darkSqColor: 0xffffff,
          frameColor: 0x1d222a,
          inlayColor: 0xb8c4d4,
          whitePieceColor: 0xeef3f8,
          blackPieceColor: 0x9ca6b5,
          sqRoughness: 0.42,
          useMarbleTex: true
        },
        tournament: {
          bg: 0x0d120f,
          fogDensity: 0.033,
          spotColor: 0xfff8e6,
          spotIntensity: 1.46,
          rimColor: 0xd8f3ff,
          rimIntensity: 0.88,
          hemiSky: 0xeef5e8,
          hemiGround: 0x121814,
          hemiIntensity: 0.34,
          deskColor: 0xfef3c7,
          deskIntensity: 1.05,
          dustColor: 0xbbf7d0,
          coneColor: 0xdcfce7,
          lightSqColor: 0xf3f2da,
          darkSqColor: 0x4f8354,
          frameColor: 0x221913,
          inlayColor: 0xd8c38a,
          whitePieceColor: 0xf4ecd6,
          blackPieceColor: 0xe8e0d5,
          sqRoughness: 0.49,
          useMarbleTex: false
        }
      };

      const p = presets[normalizedKey] || presets.walnut;
      this.currentTheme = normalizedKey in presets ? normalizedKey : 'walnut';

      if (this.tableMesh && (this.tableMats[this.currentTheme] || this.tableMats.walnut)) {
        this.tableMesh.material = this.tableMats[this.currentTheme] || this.tableMats.walnut;
      }
      if (this.squareTextureSets && this.lightSquareMat && this.darkSquareMat) {
        const lSet = p.useMarbleTex ? this.squareTextureSets.marbleLight : this.squareTextureSets.maple;
        const dSet = p.useMarbleTex ? this.squareTextureSets.marbleDark : this.squareTextureSets.walnut;
        this.lightSquareMat.map = lSet.map;
        this.lightSquareMat.bumpMap = lSet.bumpMap;
        if (!this.isMobile) this.lightSquareMat.roughnessMap = lSet.roughnessMap;
        this.darkSquareMat.map = dSet.map;
        this.darkSquareMat.bumpMap = dSet.bumpMap;
        if (!this.isMobile) this.darkSquareMat.roughnessMap = dSet.roughnessMap;
        this.lightSquareMat.color.setHex(p.lightSqColor);
        this.lightSquareMat.roughness = p.sqRoughness;
        this.darkSquareMat.color.setHex(p.darkSqColor);
        this.darkSquareMat.roughness = p.sqRoughness;
        this.lightSquareMat.needsUpdate = true;
        this.darkSquareMat.needsUpdate = true;
      }
      if (this.ebonyMat) this.ebonyMat.color.setHex(p.frameColor);
      if (this.inlayMat) this.inlayMat.color.setHex(p.inlayColor);
      this._themePieceBaseColors = { w: p.whitePieceColor, b: p.blackPieceColor };
      if (this.whitePieceMat) this.whitePieceMat.color.setHex(p.whitePieceColor);
      if (this.blackPieceMat) this.blackPieceMat.color.setHex(p.blackPieceColor);
      this.setPieceStyle(this.currentPieceStyle || 'staunton');

      if (this.studioBackdrops && this.studioBackdrops[this.currentTheme]) {
        this.scene.background = this.studioBackdrops[this.currentTheme];
      } else {
        this.scene.background = new THREE.Color(p.bg);
      }
      this.scene.fog = new THREE.FogExp2(p.bg, p.fogDensity);
      this.renderer.setClearColor(p.bg, 1);

      if (this.spotLight) { this.spotLight.color.setHex(p.spotColor); this.spotLight.intensity = p.spotIntensity; }
      if (this.rimLight) { this.rimLight.color.setHex(p.rimColor); this.rimLight.intensity = p.rimIntensity; }
      if (this.hemiLight) {
        this.hemiLight.color.setHex(p.hemiSky);
        this.hemiLight.groundColor.setHex(p.hemiGround);
        this.hemiLight.intensity = p.hemiIntensity;
      }
      if (this.deskLamp) { this.deskLamp.color.setHex(p.deskColor); this.deskLamp.intensity = p.deskIntensity; }
      if (this.dustPoints && this.dustPoints.material) this.dustPoints.material.color.setHex(p.dustColor);
      if (this.volConeMat) this.volConeMat.color.setHex(p.coneColor);
      this.requestRender();
    }

    setPieceStyle(styleKey) {
      const style = styleKey === 'matte_marble' || styleKey === 'gold_bronze' ? styleKey : 'staunton';
      this.currentPieceStyle = style;
      const base = this._themePieceBaseColors || { w: 0xffffff, b: 0xffffff };
      if (!this.whitePieceMat || !this.blackPieceMat) return;
      if (style === 'matte_marble') {
        this.whitePieceMat.color.setHex(0xf3f7fc);
        this.blackPieceMat.color.setHex(0x8893a4);
        this.whitePieceMat.roughness = 0.78;
        this.blackPieceMat.roughness = 0.74;
        this.whitePieceMat.metalness = 0.04;
        this.blackPieceMat.metalness = 0.06;
        if ('clearcoat' in this.whitePieceMat) {
          this.whitePieceMat.clearcoat = 0.0;
          this.blackPieceMat.clearcoat = 0.0;
        }
      } else if (style === 'gold_bronze') {
        this.whitePieceMat.color.setHex(0xf3d078);
        this.blackPieceMat.color.setHex(0x9a7554);
        this.whitePieceMat.roughness = 0.34;
        this.blackPieceMat.roughness = 0.38;
        this.whitePieceMat.metalness = 0.56;
        this.blackPieceMat.metalness = 0.52;
        if ('clearcoat' in this.whitePieceMat) {
          this.whitePieceMat.clearcoat = this.isMobile ? 0 : 0.25;
          this.blackPieceMat.clearcoat = this.isMobile ? 0 : 0.25;
        }
      } else {
        this.whitePieceMat.color.setHex(base.w);
        this.blackPieceMat.color.setHex(base.b);
        this.whitePieceMat.roughness = 0.34;
        this.blackPieceMat.roughness = 0.27;
        this.whitePieceMat.envMapIntensity = 0.55;
        this.blackPieceMat.envMapIntensity = 0.90;
        this.whitePieceMat.metalness = 0.0;
        this.blackPieceMat.metalness = 0.0;
        if ('clearcoat' in this.whitePieceMat) {
          this.whitePieceMat.clearcoat = this.isMobile ? 0 : 0.42;
          this.blackPieceMat.clearcoat = this.isMobile ? 0 : 0.48;
        }
      }
      this.whitePieceMat.needsUpdate = true;
      this.blackPieceMat.needsUpdate = true;
      this.requestRender();
    }

    setBlindfoldMode(enabled) {
      this.blindfoldMode = !!enabled;
      for (const entry of this.pieceMeshes.values()) {
        if (entry?.group) entry.group.visible = !this.blindfoldMode;
      }
      const rackVis = this._showSideRacks && !this.blindfoldMode;
      for (const m of this.capturedMeshesWhite) m.visible = rackVis;
      for (const m of this.capturedMeshesBlack) m.visible = rackVis;
      this.requestRender();
    }

    resetAtmosphereAndCamera() {
      this.checkmateOrbit = null;
      this._clearCheckmateBurst();
      this.setTheme(this.currentTheme || 'walnut');
      if (this.mateSpotlight) this.mateSpotlight.intensity = 0;
      this._applyCameraTarget(false);
    }

    _computeFitScale(w, h) {
      const aspect = Math.max(0.35, (w || 1) / (h || 1));
      if (this.isMobile && aspect < 0.95) {
        // Fit the 8x8 board + ebony border cleanly at maximum width in mobile portrait
        return Math.max(1.0, 0.95 / aspect + 0.22);
      }
      return Math.max(1.0, 1.08 / aspect);
    }

    _applyCameraTarget(instant = false) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const fit = this._computeFitScale(w, h);
      const sign = this.flipped ? -1 : 1;
      let targetPos;
      const targetLook = new THREE.Vector3(0, this.viewMode === '2D' ? 0 : 0.12, this.viewMode === '2D' ? 0 : 0.15 * sign);

      if (this.viewMode === '2D') {
        targetPos = new THREE.Vector3(0, 16.8 * fit, 0.015 * sign);
        this.controls.minPolarAngle = 0.0;
        this.controls.enableRotate = false;
      } else {
        targetPos = new THREE.Vector3(0, (this.isMobile ? 11.6 : 9.4) * fit, (this.isMobile ? 8.4 : 10.8) * fit * sign);
        this.controls.minPolarAngle = 0.12;
        this.controls.enableRotate = true;
      }

      if (instant) {
        this.cameraLerp = null;
        this.camera.position.copy(targetPos);
        this.controls.target.copy(targetLook);
        this.controls.update();
      } else {
        this.cameraLerp = {
          pos: targetPos,
          target: targetLook,
          progress: 0,
          duration: 0.65
        };
      }
      this.requestRender();
    }

    // =======================================================================
    // Pointer Raycasting (Hover Float + Click) & Resize
    // =======================================================================
    _raycastSquareFromEvent(e) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);

      const pieceObjects = [];
      for (const entry of this.pieceMeshes.values()) pieceObjects.push(entry.group);
      const pieceHits = this.raycaster.intersectObjects(pieceObjects, true);
      if (pieceHits.length > 0) {
        let obj = pieceHits[0].object;
        while (obj && !obj.userData?.isPiece) obj = obj.parent;
        if (obj) {
          for (const [sq, entry] of this.pieceMeshes.entries()) {
            if (entry.group === obj) return sq;
          }
        }
      }

      const sqHits = this.raycaster.intersectObjects(this.squareMeshes, false);
      return sqHits.length > 0 ? sqHits[0].object.userData.sq : -1;
    }

    _bindEvents() {
      const dom = this.renderer.domElement;

      this._onPointerMove = (e) => {
        if (e.pointerType === 'touch') return;
        this._pendingHoverEvent = { clientX: e.clientX, clientY: e.clientY };
        this.requestRender();
      };

      this._onPointerLeave = () => {
        this._pendingHoverEvent = null;
        if (this.hoveredSq !== -1) {
          this.hoveredSq = -1;
          this.requestRender();
        }
        dom.style.cursor = 'grab';
      };

      this._onPointerDown = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        this._activePointers.add(e.pointerId);
        if (this._activePointers.size > 1) {
          this._multiTouchGesture = true;
          this.pointerDownPos = null;
          return;
        }
        this._multiTouchGesture = false;
        this.pointerDownPos = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
      };

      this._onPointerUp = (e) => {
        this._activePointers.delete(e.pointerId);
        if (this._activePointers.size === 0 && this._multiTouchGesture) {
          this._multiTouchGesture = false;
          this.pointerDownPos = null;
          return;
        }
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (!this.pointerDownPos || this.pointerDownPos.pointerId !== e.pointerId) return;
        const dx = e.clientX - this.pointerDownPos.x;
        const dy = e.clientY - this.pointerDownPos.y;
        this.pointerDownPos = null;
        const threshold = this.isMobile ? 12 : 8;
        if (Math.hypot(dx, dy) > threshold) return;

        const sq = this._raycastSquareFromEvent(e);
        if (sq >= 0 && this.callbacks.onSquareClick) {
          this.callbacks.onSquareClick(sq);
        }
      };

      this._onPointerCancel = (e) => {
        this._activePointers.delete(e.pointerId);
        if (this._activePointers.size === 0) this._multiTouchGesture = false;
        this.pointerDownPos = null;
      };

      this._onResize = () => this.resize();

      dom.addEventListener('pointermove', this._onPointerMove);
      dom.addEventListener('pointerleave', this._onPointerLeave);
      dom.addEventListener('pointerdown', this._onPointerDown);
      dom.addEventListener('pointerup', this._onPointerUp);
      dom.addEventListener('pointercancel', this._onPointerCancel);

      window.addEventListener('resize', this._onResize);
      if (typeof ResizeObserver !== 'undefined') {
        this._resizeObserver = new ResizeObserver(() => this.resize(true));
        this._resizeObserver.observe(this.container);
      }
      requestAnimationFrame(() => { if (!this._disposed) this.resize(true); });
    }

    resize(refitCamera = false) {
      if (this._disposed) return;
      const w = Math.max(0, this.container.clientWidth || 0);
      const h = Math.max(0, this.container.clientHeight || 0);
      if (w < 10 || h < 10) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.25 : 1.5));
      this._updateSideRackVisibility(w, h);
      if (this.composer) {
        try {
          this.composer.setSize(w, h);
        } catch (_) {}
      }
      if (refitCamera && !this.cameraLerp && !this.checkmateOrbit) {
        this._applyCameraTarget(true);
      }
      this.requestRender();
    }

    dispose() {
      if (this._disposed) return;
      this._disposed = true;
      this.threatMeshes = [];
      if (this.threatRingGeo) this.threatRingGeo.dispose();
      if (this.threatMat) this.threatMat.dispose();
      this.pawnStructMeshes = [];
      if (this.pawnStructGeo) this.pawnStructGeo.dispose();
      if (this.pawnStructMats) {
        Object.values(this.pawnStructMats).forEach((mt) => mt?.dispose?.());
      }
      if (this.pieceGeoTemplates) {
        Object.values(this.pieceGeoTemplates).forEach((grp) => {
          if (grp && typeof grp.traverse === 'function') {
            grp.traverse((ch) => { if (ch.geometry) ch.geometry.dispose(); });
          } else {
            grp?.dispose?.();
          }
        });
      }
      for (const cache of [this.feltGeoCache, this.contactShadowGeoCache]) {
        if (cache) Object.values(cache).forEach((g) => g?.dispose?.());
      }
      if (this.studioBackdrops) {
        Object.values(this.studioBackdrops).forEach((t) => t?.dispose?.());
      }
      if (this.squareTextureSets) {
        Object.values(this.squareTextureSets).forEach((set) => {
          set?.map?.dispose?.();
          set?.roughnessMap?.dispose?.();
          set?.bumpMap?.dispose?.();
        });
      }
      for (const geoKey of ['legalDotOuterGeo', 'legalDotInnerGeo', 'captureRingGeo', 'captureBracketGeo', 'shardGeo', 'puffGeo']) {
        if (this[geoKey]) this[geoKey].dispose();
      }
      if (this._rafId) cancelAnimationFrame(this._rafId);
      const dom = this.renderer?.domElement;
      if (dom) {
        if (this._onPointerMove) dom.removeEventListener('pointermove', this._onPointerMove);
        if (this._onPointerLeave) dom.removeEventListener('pointerleave', this._onPointerLeave);
        if (this._onPointerDown) dom.removeEventListener('pointerdown', this._onPointerDown);
        if (this._onPointerUp) dom.removeEventListener('pointerup', this._onPointerUp);
        if (this._onPointerCancel) dom.removeEventListener('pointercancel', this._onPointerCancel);
      }
      if (this._onResize) window.removeEventListener('resize', this._onResize);
      if (this._resizeObserver) this._resizeObserver.disconnect();
      if (this.controls) {
        if (this._onControlStart && typeof this.controls.removeEventListener === 'function') {
          this.controls.removeEventListener('start', this._onControlStart);
        }
        if (this._onControlEnd && typeof this.controls.removeEventListener === 'function') {
          this.controls.removeEventListener('end', this._onControlEnd);
        }
        if (this._onControlChange && typeof this.controls.removeEventListener === 'function') {
          this.controls.removeEventListener('change', this._onControlChange);
        }
        if (typeof this.controls.dispose === 'function') this.controls.dispose();
      }
      if (this.composer && typeof this.composer.dispose === 'function') this.composer.dispose();
      if (this.composerRT && typeof this.composerRT.dispose === 'function') this.composerRT.dispose();
      if (this.envRT && typeof this.envRT.dispose === 'function') this.envRT.dispose();
      if (this.scene) {
        this.scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
          for (const m of mats) {
            for (const val of Object.values(m)) {
              if (val && typeof val.dispose === 'function' && val.isTexture) val.dispose();
            }
            if (typeof m.dispose === 'function') m.dispose();
          }
        });
      }
      if (this.renderer) {
        this.renderer.dispose();
        if (dom && dom.parentNode) dom.parentNode.removeChild(dom);
      }
    }

    // =======================================================================
    // Smart Render-On-Demand Loop (0% idle GPU/battery drain)
    // =======================================================================
    _animate() {
      this._rafId = 0;
      if (this._disposed || this._renderPaused) return;
      this._inAnimate = true;

      try {
        const now = performance.now();
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      // Throttled 1x/frame hover raycast
      if (this._pendingHoverEvent) {
        const ev = this._pendingHoverEvent;
        this._pendingHoverEvent = null;
        const sq = this._raycastSquareFromEvent(ev);
        const dom = this.renderer.domElement;
        if (sq >= 0 && this.callbacks.canHoverPiece && this.callbacks.canHoverPiece(sq)) {
          this.hoveredSq = sq;
          dom.style.cursor = 'pointer';
        } else {
          this.hoveredSq = -1;
          dom.style.cursor = 'grab';
        }
      }

      // Smooth Camera Transitions (3D/2D & Checkmate Orbit)
      if (this.checkmateOrbit) {
        this.checkmateOrbit.angle += dt * 0.28;
        this._tmpVec3.set(
          this.checkmateOrbit.center.x + Math.cos(this.checkmateOrbit.angle) * this.checkmateOrbit.radius,
          this.checkmateOrbit.height,
          this.checkmateOrbit.center.z + Math.sin(this.checkmateOrbit.angle) * this.checkmateOrbit.radius
        );
        this.camera.position.lerp(this._tmpVec3, 0.06);
        this.controls.target.lerp(this.checkmateOrbit.center, 0.08);
      } else if (this.cameraLerp) {
        this.cameraLerp.progress += dt / this.cameraLerp.duration;
        const t = Math.min(1, this.cameraLerp.progress);
        const ease = 1 - Math.pow(1 - t, 3);
        this.camera.position.lerp(this.cameraLerp.pos, ease * 0.22 + 0.04);
        this.controls.target.lerp(this.cameraLerp.target, ease * 0.25 + 0.04);
        if (t >= 1) {
          this.camera.position.copy(this.cameraLerp.pos);
          this.controls.target.copy(this.cameraLerp.target);
          this.cameraLerp = null;
        }
      }

      const controlsMoved = !!(this.controls && this.controls.update());

      // Smooth Hover / Selection Floating Lift for stationary pieces
      let liftSettling = false;
      this._animatingGroups.clear();
      for (let i = 0; i < this.animations.length; i++) {
        this._animatingGroups.add(this.animations[i].group);
      }
      for (const [sq, entry] of this.pieceMeshes.entries()) {
        if (this._animatingGroups.has(entry.group)) continue;
        let targetY = 0.1;
        if (sq === this.selectedSq) targetY = 0.36;
        else if (sq === this.hoveredSq) targetY = 0.21;
        const diff = targetY - entry.group.position.y;
        if (Math.abs(diff) > 0.002) {
          entry.group.position.y += diff * 0.22;
          liftSettling = true;
        } else {
          entry.group.position.y = targetY;
        }
      }

      // Parabolic Move Animations
      if (this.animations.length > 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
      for (let i = this.animations.length - 1; i >= 0; i--) {
        const a = this.animations[i];
        a.elapsed += dt;
        const rawT = Math.min(1, a.elapsed / a.duration);
        const ease = rawT < 0.5
          ? 4 * rawT * rawT * rawT
          : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

        a.group.position.lerpVectors(a.start, a.end, ease);
        a.group.position.y += Math.sin(rawT * Math.PI) * a.arcHeight;

        if (a.startScale !== undefined && a.endScale !== undefined) {
          a.group.scale.setScalar(a.startScale + (a.endScale - a.startScale) * ease);
        }

        if (rawT >= 1) {
          a.group.position.copy(a.end);
          if (a.endScale !== undefined) a.group.scale.setScalar(a.endScale);
          this.animations.splice(i, 1);
          if (a.onComplete) a.onComplete();
        }
      }
      if (this._pendingGlbRefresh && this.animations.length === 0) {
        this._refreshPiecesFromTemplates();
      }

      // Capture Shards
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const sh = this.shards[i];
        sh.age += dt;
        const p = sh.age / sh.maxAge;
        if (p >= 1) {
          this.scene.remove(sh.mesh);
          if (sh.mesh.material) sh.mesh.material.dispose();
          this.shards.splice(i, 1);
        } else {
          sh.vy -= 9.8 * dt;
          sh.mesh.position.x += sh.vx * dt;
          sh.mesh.position.y += sh.vy * dt;
          sh.mesh.position.z += sh.vz * dt;
          sh.mesh.rotation.x += sh.vr * dt;
          sh.mesh.rotation.y += sh.vr * dt;
          sh.mesh.material.opacity = 1 - p;
        }
      }

      // Smoke puffs
      for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
        const sp = this.smokePuffs[i];
        sp.age += dt;
        const p = sp.age / sp.maxAge;
        if (p >= 1) {
          this.scene.remove(sp.mesh);
          if (sp.mesh.material) sp.mesh.material.dispose();
          this.smokePuffs.splice(i, 1);
        } else {
          sp.mesh.position.x += sp.vx * dt;
          sp.mesh.position.y += sp.vy * dt;
          sp.mesh.position.z += sp.vz * dt;
          sp.mesh.scale.setScalar(1 + p * 2.2);
          sp.mesh.material.opacity = (1 - p) * 0.3;
        }
      }

      // Checkmate celebration golden sparks
      if (this.mateSparks) {
        const ms = this.mateSparks;
        ms.age += dt;
        const p = ms.age / ms.maxAge;
        if (p >= 1) {
          this._clearCheckmateBurst();
        } else {
          const posAttr = ms.points.geometry.getAttribute('position');
          const arr = posAttr.array;
          for (let i = 0; i < ms.velocities.length; i++) {
            const v = ms.velocities[i];
            v.vy -= 1.65 * dt;
            arr[i * 3] += v.vx * dt;
            arr[i * 3 + 1] = Math.max(0.12, arr[i * 3 + 1] + v.vy * dt);
            arr[i * 3 + 2] += v.vz * dt;
          }
          posAttr.needsUpdate = true;
          ms.points.material.opacity = (1 - p) * 0.95;
        }
      }

      // Selection Halo, Check Reticle Spin, Crimson Laser Frame & Pulsing Red Light
      if (this.selectHaloMesh.visible) {
        this.selectHaloMesh.scale.setScalar(1 + Math.sin(elapsed * 5.2) * 0.06);
      }
      if (this.checkReticleGroup.visible) {
        this.checkReticleGroup.rotation.y = elapsed * 0.9;
        this.checkPointLight.intensity = 0.85 + Math.sin(elapsed * 3.2) * 0.35;
        if (this.checkLaserMat) {
          this.checkLaserMat.opacity = 0.52 + Math.sin(elapsed * 3.2) * 0.18;
        }
      }
      if (this.threatMeshes.length > 0 && this.threatMat) {
        const pulse = 0.55 + Math.sin(elapsed * 4.4) * 0.35;
        this.threatMat.opacity = pulse;
        const s = 1 + Math.sin(elapsed * 4.4) * 0.055;
        for (let i = 0; i < this.threatMeshes.length; i++) {
          this.threatMeshes[i].scale.setScalar(s);
        }
      }
      for (let i = 0; i < this.legalIndicators.length; i++) {
        this.legalIndicators[i].scale.setScalar(1 + Math.sin(elapsed * 4.5 + i * 0.4) * 0.07);
      }

      const hasContinuousFx =
        this.animations.length > 0 ||
        this.shards.length > 0 ||
        this.smokePuffs.length > 0 ||
        this.mateSparks !== null ||
        this.cameraLerp !== null ||
        this.checkmateOrbit !== null ||
        this._isOrbiting ||
        this._activePointers.size > 0 ||
        now < this._dampingUntil ||
        controlsMoved ||
        liftSettling ||
        (!this.isMobile && this.shaderUniforms.length > 0);

      // Update holographic arrow shader & dust only while actively rendering
      for (let i = 0; i < this.shaderUniforms.length; i++) {
        this.shaderUniforms[i].uTime.value = elapsed;
      }
      if (this.dustPoints && (!this.isMobile || this.animations.length > 0 || this._isOrbiting)) {
        const posAttr = this.dustPoints.geometry.getAttribute('position');
        const arr = posAttr.array;
        for (let i = 0; i < this.dustVelocities.length; i++) {
          const v = this.dustVelocities[i];
          const idx = i * 3;
          arr[idx] += v.vx + Math.sin(elapsed * 0.6 + v.phase) * 0.0018;
          arr[idx + 1] += v.vy;
          arr[idx + 2] += v.vz + Math.cos(elapsed * 0.5 + v.phase) * 0.0018;
          if (arr[idx + 1] > 9.0) {
            arr[idx + 1] = 0.2;
            arr[idx] = (Math.random() - 0.5) * 15;
            arr[idx + 2] = (Math.random() - 0.5) * 15;
          }
        }
        posAttr.needsUpdate = true;
      }

      this._needsRender = false;
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if ((hasContinuousFx || this._needsRender) && !this._rafId && !this._renderPaused && !this._disposed) {
        this._rafId = requestAnimationFrame(() => this._animate());
      }
      } finally {
        this._inAnimate = false;
      }
    }
  }

  global.ChessScene3D = ChessScene3D;
})(window);
