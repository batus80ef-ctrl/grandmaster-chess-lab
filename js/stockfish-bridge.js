/**
 * GRANDMASTER CHESS LAB - v42.0 TOURNAMENT EDITION
 * Stockfish Web Worker (WASM -> asm.js -> Local Alpha-Beta Minimax Fallback)
 * Normalizes UCI scores to White's perspective and streams real-time telemetry.
 */
(function (global) {
  'use strict';

  const LOCAL_SF_BASE = (() => {
    try {
      if (global.location && global.location.protocol !== 'file:') {
        return new URL('vendor/stockfish/', global.location.href).href;
      }
    } catch (_) {}
    return '';
  })();
  const SF_WASM_JS = LOCAL_SF_BASE ? `${LOCAL_SF_BASE}stockfish.wasm.js` : '';
  const SF_WASM_BASE = LOCAL_SF_BASE;
  const SF_ASM_JS = LOCAL_SF_BASE ? `${LOCAL_SF_BASE}stockfish.js` : '';

  function isMobileDevice() {
    try {
      return /Android|iPhone|iPad|iPod/i.test(global.navigator?.userAgent || '') || (global.innerWidth || 1024) <= 900;
    } catch (_) {
      return false;
    }
  }

  function skillToElo(level) {
    const lv = Math.max(0, Math.min(20, Math.round(level)));
    // Smooth curve from 800 ELO (Level 0) to 2850 ELO (Level 20)
    return Math.round(800 + (lv / 20) * 2050);
  }

  class StockfishBridge {
    constructor() {
      this.worker = null;
      this.ready = false;
      this.engineMode = 'INITIALIZING'; // 'WASM' | 'JS' | 'FALLBACK'
      this.currentSkill = 20;
      this.currentJob = null;
      this.jobCounter = 0;
      this.onStatusChange = null;
      this._initStarted = false;
      this._pendingSearch = null;
      this._queuedSearch = null;
      this._workerBusy = false;
      this._stopping = false;
      this._localTimer = null;
      this._lastInfoEmitMs = 0;
    }

    init() {
      if (this._initStarted) return;
      this._initStarted = true;
      try {
        this._trySpawnWorker('WASM');
      } catch (_) {
        this._activateFallback();
      }
    }

    _notifyStatus() {
      if (typeof this.onStatusChange === 'function') {
        this.onStatusChange({
          mode: this.engineMode,
          ready: this.ready,
          skill: this.currentSkill,
          elo: skillToElo(this.currentSkill)
        });
      }
    }

    _trySpawnWorker(tier) {
      if (this.worker) {
        try { this.worker.terminate(); } catch (_) {}
        this.worker = null;
      }

      if (typeof Worker === 'undefined' || !SF_WASM_JS || !SF_ASM_JS) {
        this._activateFallback();
        return;
      }

      try {
        const targetScript = (tier === 'WASM' && typeof WebAssembly === 'object') ? SF_WASM_JS : SF_ASM_JS;
        let w = null;
        try {
          w = new Worker(targetScript);
        } catch (_) {
          const code = (tier === 'WASM' && typeof WebAssembly === 'object')
            ? `self.Module = { locateFile: function(path) { return '${SF_WASM_BASE}' + path; } }; importScripts('${SF_WASM_JS}');`
            : `importScripts('${SF_ASM_JS}');`;
          const blob = new Blob([code], { type: 'application/javascript' });
          const url = URL.createObjectURL(blob);
          w = new Worker(url);
          URL.revokeObjectURL(url);
        }

        this.worker = w;
        let settled = false;

        const bootTimer = setTimeout(() => {
          if (!settled) {
            settled = true;
            if (tier === 'WASM') {
              this._trySpawnWorker('JS');
            } else {
              this._activateFallback();
            }
          }
        }, 4500);

        w.onmessage = (e) => {
          const line = typeof e.data === 'string' ? e.data : String(e.data || '');
          if (!settled && line.includes('uciok')) {
            settled = true;
            clearTimeout(bootTimer);
            this.ready = true;
            this.engineMode = tier === 'WASM' ? 'WASM' : 'JS';
            this._workerBusy = false;
            this._stopping = false;
            this._queuedSearch = null;
            this._send('setoption name Skill Level value ' + this.currentSkill);
            this._send('isready');
            this._notifyStatus();
            if (this._pendingSearch) {
              const req = this._pendingSearch;
              this._pendingSearch = null;
              this.runSearch(req);
            }
            return;
          }
          this._handleLine(line);
        };

        w.onerror = () => {
          if (!settled) {
            settled = true;
            clearTimeout(bootTimer);
            if (tier === 'WASM') {
              this._trySpawnWorker('JS');
            } else {
              this._activateFallback();
            }
          }
        };

        w.postMessage('uci');
      } catch (_) {
        if (tier === 'WASM') {
          this._trySpawnWorker('JS');
        } else {
          this._activateFallback();
        }
      }
    }

    _activateFallback() {
      if (this.worker) {
        try { this.worker.terminate(); } catch (_) {}
        this.worker = null;
      }
      this.ready = true;
      this.engineMode = 'FALLBACK';
      this._workerBusy = false;
      this._stopping = false;
      this._queuedSearch = null;
      this._notifyStatus();
      if (this._pendingSearch) {
        const req = this._pendingSearch;
        this._pendingSearch = null;
        this.runSearch(req);
      }
    }

    _send(cmd) {
      if (this.worker && this.ready) {
        try {
          this.worker.postMessage(cmd);
        } catch (_) {
          this._activateFallback();
        }
      }
    }

    setSkillLevel(level) {
      this.currentSkill = Math.max(0, Math.min(20, Math.round(level)));
      if (this.worker && this.ready) {
        this._send(`setoption name Skill Level value ${this.currentSkill}`);
      }
      this._notifyStatus();
    }

    stop() {
      this._pendingSearch = null;
      this._queuedSearch = null;
      this.currentJob = null;
      if (this._localTimer) {
        clearTimeout(this._localTimer);
        this._localTimer = null;
      }
      if (this.worker && this.ready && this._workerBusy && !this._stopping) {
        this._stopping = true;
        this._send('stop');
      }
    }

    /**
     * Runs either pure analysis (Skill 20) or AI move selection (current skill).
     */
    runSearch(opts) {
      if (!this.ready) {
        this._pendingSearch = opts;
        return 0;
      }
      const { fen, forMove = false, skillLevel = null, movetime = 1100, multiPv = 3, chess960 = false, onInfo, onBestMove } = opts;
      const mobile = isMobileDevice();
      const usedSkill = forMove ? (skillLevel !== null ? skillLevel : this.currentSkill) : 20;

      // Balance battery life and responsiveness on mobile devices
      let effectiveMovetime = movetime;
      if (mobile) {
        if (forMove) {
          const skillScaled = Math.round(320 + (usedSkill / 20) * 580);
          effectiveMovetime = Math.min(movetime, skillScaled);
        } else if (movetime >= 800) {
          effectiveMovetime = Math.min(800, Math.max(600, Math.round(movetime * 0.6)));
        }
      }

      if (this.worker && this.ready && this.engineMode !== 'FALLBACK') {
        if (this._localTimer) {
          clearTimeout(this._localTimer);
          this._localTimer = null;
        }
        // Drain any in-flight UCI search before issuing position/go so cancelled bestmove never aliases
        if (this._workerBusy) {
          this.currentJob = null;
          this._queuedSearch = opts;
          if (!this._stopping) {
            this._stopping = true;
            this._send('stop');
          }
          return 0;
        }

        const jobId = ++this.jobCounter;
        const turn = (fen.split(' ')[1] || 'w') === 'b' ? 'b' : 'w';
        const activeMultiPv = forMove && usedSkill < 15 ? 1 : multiPv;

        this._workerBusy = true;
        this._stopping = false;
        this.currentJob = {
          id: jobId,
          fen,
          turn,
          forMove,
          multiPvMap: new Map(),
          lastInfo: {
            depth: 1,
            nodes: 0,
            nps: 0,
            scoreCp: 0,
            scoreMate: null,
            pv: [],
            bestMove: null,
            lines: []
          },
          onInfo,
          onBestMove
        };

        this._send(`setoption name UCI_Chess960 value ${chess960 ? 'true' : 'false'}`);
        this._send(`setoption name MultiPV value ${activeMultiPv}`);
        this._send(`setoption name Skill Level value ${usedSkill}`);
        this._send(`position fen ${fen}`);

        if (forMove && usedSkill <= 4) {
          const depthLimit = Math.max(1, usedSkill + 1);
          this._send(`go depth ${depthLimit} movetime ${Math.min(effectiveMovetime, 550)}`);
        } else if (mobile) {
          const mobileDepth = forMove ? 14 : 13;
          this._send(`go depth ${mobileDepth} movetime ${effectiveMovetime}`);
        } else {
          this._send(`go movetime ${effectiveMovetime}`);
        }
        return jobId;
      }

      const jobId = ++this.jobCounter;
      const turn = (fen.split(' ')[1] || 'w') === 'b' ? 'b' : 'w';
      if (this._localTimer) {
        clearTimeout(this._localTimer);
      }

      // Fallback local Alpha-Beta Minimax async execution
      this.currentJob = { id: jobId, fen, turn, forMove, onInfo, onBestMove };
      this._localTimer = setTimeout(() => {
        this._localTimer = null;
        if (!this.currentJob || this.currentJob.id !== jobId) return;
        let res;
        try {
          res = global.ChessAI.searchPosition(fen, {
            skillLevel: usedSkill,
            movetime: Math.min(effectiveMovetime, mobile ? 220 : 450)
          });
        } catch (err) {
          console.warn('ChessAI fallback search warning:', err);
          if (this.currentJob && this.currentJob.id === jobId) {
            this.currentJob = null;
          }
          if (typeof onBestMove === 'function') onBestMove(null, { depth: 0, nodes: 0, nps: 0, scoreCp: 0, scoreMate: null, pv: [], bestMove: null, lines: [] }, fen);
          return;
        }
        if (!this.currentJob || this.currentJob.id !== jobId) return;

        const info = {
          depth: res.depth,
          nodes: res.nodes,
          nps: res.nps,
          scoreCp: res.scoreCp,
          scoreMate: res.scoreMate,
          pv: res.pv,
          bestMove: res.bestMove,
          lines: res.lines || []
        };
        if (typeof onInfo === 'function') onInfo(info, fen);
        if (typeof onBestMove === 'function') onBestMove(res.bestMove, info, fen);
        if (this.currentJob && this.currentJob.id === jobId) {
          this.currentJob = null;
        }
      }, 45);
      return jobId;
    }

    _handleLine(line) {
      if (line.startsWith('bestmove ')) {
        this._workerBusy = false;
        this._stopping = false;
        const job = this.currentJob;
        this.currentJob = null;

        if (job) {
          const parts = line.trim().split(/\s+/);
          const bm = parts[1] && parts[1] !== '(none)' ? parts[1] : null;
          const finalInfo = { ...job.lastInfo };
          if (bm) finalInfo.bestMove = bm;
          if (typeof job.onBestMove === 'function') {
            job.onBestMove(bm, finalInfo, job.fen);
          }
        }

        if (this._queuedSearch) {
          const nextReq = this._queuedSearch;
          this._queuedSearch = null;
          this.runSearch(nextReq);
        }
        return;
      }

      const job = this.currentJob;
      if (!job) return;

      if (line.startsWith('info ')) {
        const depthMatch = line.match(/\bdepth (\d+)/);
        const mpvMatch = line.match(/\bmultipv (\d+)/);
        const nodesMatch = line.match(/\bnodes (\d+)/);
        const npsMatch = line.match(/\bnps (\d+)/);
        const cpMatch = line.match(/\bscore cp (-?\d+)/);
        const mateMatch = line.match(/\bscore mate (-?\d+)/);
        const pvMatch = line.match(/\bpv (.+)$/);

        if (!depthMatch && !pvMatch) return;

        const mpvIdx = mpvMatch ? parseInt(mpvMatch[1], 10) : 1;
        const mult = job.turn === 'w' ? 1 : -1;

        let lineScoreCp = job.lastInfo.scoreCp;
        let lineScoreMate = null;
        if (mateMatch) {
          lineScoreMate = parseInt(mateMatch[1], 10) * mult;
          lineScoreCp = lineScoreMate > 0 ? 10000 : -10000;
        } else if (cpMatch) {
          lineScoreCp = parseInt(cpMatch[1], 10) * mult;
          lineScoreMate = null;
        }

        const pvTokens = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];
        const lineDepth = depthMatch ? parseInt(depthMatch[1], 10) : job.lastInfo.depth;

        if (pvTokens.length > 0) {
          job.multiPvMap.set(mpvIdx, {
            multipv: mpvIdx,
            depth: lineDepth,
            scoreCp: lineScoreCp,
            scoreMate: lineScoreMate,
            pv: pvTokens,
            bestMove: pvTokens[0]
          });
        }

        const sortedLines = Array.from(job.multiPvMap.values()).sort((a, b) => a.multipv - b.multipv);
        const primary = sortedLines[0];

        const info = { ...job.lastInfo };
        if (depthMatch) info.depth = lineDepth;
        if (nodesMatch) info.nodes = parseInt(nodesMatch[1], 10);
        if (npsMatch) info.nps = parseInt(npsMatch[1], 10);
        if (primary) {
          info.scoreCp = primary.scoreCp;
          info.scoreMate = primary.scoreMate;
          info.pv = primary.pv;
          info.bestMove = primary.bestMove;
        } else if (mpvIdx === 1) {
          info.scoreCp = lineScoreCp;
          info.scoreMate = lineScoreMate;
        }
        info.lines = sortedLines.slice(0, 3);

        job.lastInfo = info;
        if (typeof job.onInfo === 'function') {
          if (isMobileDevice()) {
            const now = performance.now();
            if (now - this._lastInfoEmitMs < 180) return;
            this._lastInfoEmitMs = now;
          }
          job.onInfo(info, job.fen);
        }
      }
    }
  }

  global.StockfishBridge = StockfishBridge;
  global.skillToElo = skillToElo;
})(window);
