/**
 * GRANDMASTER CHESS LAB - v2.0.0 Grandmaster Studio
 * Zero-Library HTML5 Canvas 1080x1350 Shareable Match Score Card (PNG)
 */
(function (global) {
  'use strict';

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawCrownLogo(ctx, cx, cy, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const grad = ctx.createRadialGradient(cx - 6, cy - 8, 4, cx, cy, r);
    grad.addColorStop(0, '#ffe399');
    grad.addColorStop(0.55, '#d4af37');
    grad.addColorStop(1, '#8c661c');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 240, 190, 0.7)';
    ctx.stroke();

    ctx.fillStyle = '#18110c';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♔', cx, cy + 2);
    ctx.restore();
  }

  function buildShareCardCanvas(data = {}) {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Deep luxury dark studio background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#18110c');
    bg.addColorStop(0.45, '#0c0907');
    bg.addColorStop(1, '#120d09');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial spotlight behind header
    const glow = ctx.createRadialGradient(W / 2, 220, 20, W / 2, 220, 520);
    glow.addColorStop(0, 'rgba(212, 175, 55, 0.16)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 620);

    // Outer gold border frame
    roundRectPath(ctx, 36, 36, W - 72, H - 72, 28);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.stroke();

    // Top Emblem & Header
    drawCrownLogo(ctx, W / 2, 118, 44);
    ctx.fillStyle = '#f2d184';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('GRANDMASTER CHESS LAB', W / 2, 202);

    ctx.fillStyle = '#a69888';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('GRANDMASTER STUDIO • MAÇ PERFORMANS KARTI', W / 2, 236);

    // Outcome Pill
    const outcome = data.outcome || 'berabere';
    const outcomeText = outcome === 'win' ? '🏆 KAZANDIN' : outcome === 'loss' ? '⚔ KAYBETTİN' : '🤝 BERABERE';
    const outcomeCol = outcome === 'win' ? '#10b981' : outcome === 'loss' ? '#ef4444' : '#f59e0b';
    roundRectPath(ctx, W / 2 - 210, 268, 420, 62, 31);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = outcomeCol;
    ctx.stroke();
    ctx.fillStyle = outcomeCol;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(outcomeText, W / 2, 309);

    // Players Matchup Box
    roundRectPath(ctx, 72, 362, W - 144, 140, 20);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4ece1';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`♔ ${data.playerName || 'OYUNCU'}`, 104, 418);

    ctx.fillStyle = '#a69888';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`vs  ♚ ${data.opponentName || 'STOCKFISH AI'}`, 104, 462);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe07d';
    ctx.font = 'bold 42px monospace';
    ctx.fillText(data.scoreBadge || '1 - 0', W - 104, 444);

    // Two Hero KPI Cards: Accuracy % & Performance ELO
    const drawKpi = (x, label, value, sub, accent) => {
      roundRectPath(ctx, x, 530, 452, 176, 20);
      ctx.fillStyle = 'rgba(8, 12, 16, 0.78)';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = accent;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#a69888';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(label, x + 226, 574);

      ctx.fillStyle = '#f4ece1';
      ctx.font = 'bold 58px monospace';
      ctx.fillText(value, x + 226, 642);

      ctx.fillStyle = '#e0b454';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(sub, x + 226, 682);
    };

    const accStr = `${Number(data.humanAccuracy || 0).toFixed(1)}%`;
    const perfEloStr = `~${data.perfElo || 1500}`;
    drawKpi(72, 'DOĞRULUK SKORU', accStr, data.perfTitle || 'Turnuva Performansı', 'rgba(46, 158, 107, 0.55)');
    drawKpi(556, 'TAHMİNİ PERFORMANS ELO', perfEloStr, `Açılış: ${data.openingName || 'Turnuva Maçı'}`, 'rgba(212, 175, 55, 0.65)');

    // Move Quality Counts Strip
    const c = data.counts || { brilliant: 0, best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
    roundRectPath(ctx, 72, 732, W - 144, 104, 18);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.stroke();

    const badges = [
      { lbl: `!! ${c.brilliant || 0}`, sub: 'Parlak', col: '#22d3ee' },
      { lbl: `! ${c.best || 0}`, sub: 'En İyi', col: '#34d399' },
      { lbl: `? ${c.mistake || 0}`, sub: 'Hata', col: '#f59e0b' },
      { lbl: `?? ${c.blunder || 0}`, sub: 'Büyük Hata', col: '#ef4444' }
    ];
    badges.forEach((b, i) => {
      const bx = 72 + ((W - 144) / 4) * (i + 0.5);
      ctx.textAlign = 'center';
      ctx.fillStyle = b.col;
      ctx.font = 'bold 30px monospace';
      ctx.fillText(b.lbl, bx, 778);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '18px sans-serif';
      ctx.fillText(b.sub, bx, 812);
    });

    // Game Phases Mini Bars
    roundRectPath(ctx, 72, 860, W - 144, 134, 18);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)';
    ctx.stroke();

    const phases = data.phases || {};
    const phaseCols = [
      { name: 'Açılış', val: phases.opening },
      { name: 'Oyun Ortası', val: phases.middlegame },
      { name: 'Oyun Sonu', val: phases.endgame }
    ];
    phaseCols.forEach((ph, idx) => {
      const px = 104 + idx * 298;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 20px sans-serif';
      const valNum = typeof ph.val === 'number' ? ph.val : null;
      ctx.fillText(`${ph.name}: ${valNum !== null ? valNum.toFixed(0) + '%' : '—'}`, px, 904);

      roundRectPath(ctx, px, 922, 260, 18, 9);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      if (valNum !== null && valNum > 0) {
        roundRectPath(ctx, px, 922, Math.max(18, (260 * Math.min(100, valNum)) / 100), 18, 9);
        ctx.fillStyle = valNum >= 80 ? '#10b981' : valNum >= 60 ? '#e0b454' : '#ef4444';
        ctx.fill();
      }
    });
    if (data.coachSummary) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '19px sans-serif';
      ctx.fillText(String(data.coachSummary).slice(0, 72), W / 2, 974);
    }

    // Compact Eval Timeline Curve at Bottom
    const gx = 72;
    const gy = 1018;
    const gw = W - 144;
    const gh = 220;
    roundRectPath(ctx, gx, gy, gw, gh, 18);
    ctx.fillStyle = 'rgba(6, 10, 14, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.30)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#a69888';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('MAÇ EVAL EĞRİSİ (+5 / -5)', gx + 20, gy + 30);

    const midY = gy + gh / 2 + 12;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gx + 20, midY);
    ctx.lineTo(gx + gw - 20, midY);
    ctx.stroke();

    const hist = Array.isArray(data.history) ? data.history : [];
    if (hist.length >= 2) {
      const plotW = gw - 40;
      const amp = (gh - 66) / 2;
      ctx.beginPath();
      hist.forEach((h, i) => {
        const x = gx + 20 + (i / (hist.length - 1)) * plotW;
        let pawns = 0;
        if (h.evalMate !== null && h.evalMate !== undefined) {
          pawns = h.evalMate > 0 ? 5 : -5;
        } else {
          pawns = Math.max(-5, Math.min(5, (h.evalCp || 0) / 100));
        }
        const y = midY - (pawns / 5) * amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = '#f2d184';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    // Footer Date & Version
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8b7e70';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${new Date().toLocaleDateString('tr-TR')}  •  v${global.APP_META?.version || '2.0.0'}  •  #GrandmasterChessLab`, W / 2, H - 68);

    return canvas;
  }

  async function generatePngBlob(data) {
    const canvas = buildShareCardCanvas(data);
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        canvas.width = 0;
        canvas.height = 0;
        resolve(blob);
      }, 'image/png');
    });
  }

  global.MatchShareCard = { generatePngBlob };
})(window);
