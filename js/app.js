/**
 * GRANDMASTER CHESS LAB - v51.0 GRANDMASTER SUITE
 * Main Application Coordinator
 */
(function (global) {
  'use strict';

  const { ChessRules, OpeningExplorer, StockfishBridge, SoundEngine, ChessScene3D, ChessHUD, NativeBridge, skillToElo } = global;
  const CAREER_KEY = 'gm_chess_lab_career_v1';
  const PLAYER_NAME_KEY = 'gm_chess_lab_player_name';
  const THEME_KEY = 'gm_chess_lab_theme';
  const AUTOSAVE_KEY = 'gm_chess_lab_autosave';
  const THEMES = [
    { key: 'walnut', label: 'KLASİK CEVİZ', toast: 'Tema: Klasik Ceviz' },
    { key: 'marble', label: 'MERMER', toast: 'Tema: Mermer Stüdyo' },
    { key: 'tournament', label: 'TURNUVA YEŞİLİ', toast: 'Tema: Turnuva Yeşili' }
  ];
  const BOT_PROFILES = [
    { key: 'acemi', name: 'Acemi', skill: 2, elo: 800 },
    { key: 'club', name: 'Kulüp Oyuncusu', skill: 7, elo: 1300 },
    { key: 'candidate', name: 'Usta Adayı', skill: 13, elo: 1800 },
    { key: 'gm', name: 'Büyükusta', skill: 20, elo: 2850 }
  ];

  function nearestBotProfileKey(skill) {
    let best = BOT_PROFILES[BOT_PROFILES.length - 1];
    let minDiff = Infinity;
    for (const p of BOT_PROFILES) {
      const d = Math.abs(p.skill - skill);
      if (d < minDiff) {
        minDiff = d;
        best = p;
      }
    }
    return best.key;
  }

  function classifyMoveQuality(prevCp, postCp, mover, wasBestMove, isTacticalSac = false) {
    const loss = mover === 'w' ? (prevCp - postCp) : (postCp - prevCp);
    const cpLoss = Math.max(0, loss);

    if ((wasBestMove || cpLoss <= 10) && isTacticalSac) {
      return { key: 'brilliant', symbol: '!!', label: 'Parlak Hamle', cssClass: 'mq-brilliant', cpLoss };
    }
    if (wasBestMove || cpLoss <= 15) {
      return { key: 'best', symbol: '!', label: 'En İyi Hamle', cssClass: 'mq-best', cpLoss };
    }
    if (cpLoss <= 45) {
      return { key: 'good', symbol: '!?', label: 'İyi / İlginç', cssClass: 'mq-good', cpLoss };
    }
    if (cpLoss <= 100) {
      return { key: 'inaccuracy', symbol: '?!', label: 'Şüpheli Hamle', cssClass: 'mq-inaccuracy', cpLoss };
    }
    if (cpLoss <= 220) {
      return { key: 'mistake', symbol: '?', label: 'Hata', cssClass: 'mq-mistake', cpLoss };
    }
    return { key: 'blunder', symbol: '??', label: 'Büyük Hata', cssClass: 'mq-blunder', cpLoss };
  }

  class GrandmasterChessLabApp {
    constructor() {
      this.game = new ChessRules.ChessGame(ChessRules.START_FEN);
      this.engine = new StockfishBridge();
      this.sound = new SoundEngine();

      this.skillLevel = 20;
      this.botProfile = 'gm';
      this.sidePreference = 'w';
      this.humanColor = 'w';
      this.aiBattle = false;
      this.isImportedPgn = false;
      this.scenario = 'classic';
      this.scenarioLabel = 'TOURNAMENT MODE';
      this.endgameIndex = 0;
      this.themeIdx = this._loadSavedThemeIdx();

      this.baseMinutes = 10;
      this.whiteSeconds = 600;
      this.blackSeconds = 600;
      this.lastTickMs = performance.now();
      this._lastTickSecond = -1;

      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.pendingPromotion = null;
      this.viewingPly = 0;
      this.isAnimating = false;
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this.showBestArrow = false;
      this.heatmapOn = false;
      this.puzzleState = null;
      this.toastTimer = null;
      this._sessionId = 0;
      this._aiMoveTimer = null;
      this._puzzleResetTimer = null;
      this._isPaused = false;
      this._pendingAutosave = null;
      this._lastBlunderPromptPly = -1;
      this.playerName = this._loadPlayerName();

      this._init();
    }

    _init() {
      const container = document.getElementById('scene-container');
      try {
        if (typeof THREE !== 'undefined' && container) {
          this.scene3d = new ChessScene3D(container, {
            onSquareClick: (sq) => this._handleSquareClick(sq),
            canHoverPiece: (sq) => {
              if (this.isAnimating) return false;
              if (this.puzzleState && this.puzzleState.active) {
                const p = this.puzzleState.game.state.board[sq];
                return !!(p && ChessRules.pieceColor(p) === this.puzzleState.side);
              }
              if (this.game.result || this.aiBattle || this.isImportedPgn) return false;
              if (this.viewingPly !== this.game.getPlyCount()) return false;
              if (this.game.getTurn() !== this.humanColor) return false;
              const p = this.game.state.board[sq];
              return !!(p && ChessRules.pieceColor(p) === this.humanColor);
            }
          });
        }
      } catch (err) {
        console.error('3D Scene initialization warning:', err);
      }
      if (!this.scene3d) {
        this.scene3d = {
          flipped: false,
          syncBoard: () => {},
          setSelection: () => {},
          setCheckSquare: () => {},
          setHeatmap: () => {},
          setArrows: () => {},
          setShowBestArrow: () => {},
          setTheme: () => {},
          toggleViewMode: () => '3D',
          setFlipped: () => {},
          animateMove: (_m, cb) => { if (cb) cb(); },
          triggerCheckmateCamera: () => {},
          resetAtmosphereAndCamera: () => {}
        };
      }

      this.hud = new ChessHUD({
        onCycleTheme: () => this._cycleTheme(),
        onSelectTheme: (key) => this._selectTheme(key),
        onSelectBotProfile: (key) => this._selectBotProfile(key),
        onImportPGN: (pgnText) => this._importPGN(pgnText),
        onToggleView: () => {
          const mode = this.scene3d.toggleViewMode();
          this.hud.updateViewLabel(mode);
        },
        onToggleSound: () => {
          const enabled = this.sound.toggle();
          this.hud.updateSoundState(enabled);
        },
        onToggleHeatmap: () => {
          this.heatmapOn = !this.heatmapOn;
          this.hud.updateHeatmapToggle(this.heatmapOn);
          this._refreshHeatmap();
        },
        onExportCSV: () => this._exportCSV(),
        onExportPGN: () => this._exportPGN(),
        onSkillChange: (lvl) => this._setSkill(lvl),
        onTimeControlChange: (mins) => this._setTimeControl(mins),
        onAddTime: (secs) => this._addTime(secs),
        onUndo: () => this._undoMove(),
        onResign: () => this._resignGame(),
        onDraw: () => this._offerDraw(),
        onSideSelect: (sidePref) => this._selectSide(sidePref),
        onScenarioSelect: (scen) => this._startScenario(scen),
        onSelectPly: (ply) => this._inspectPly(ply),
        onResumeLive: () => this._inspectPly(this.game.getPlyCount()),
        onRetryMistake: (ply) => this._startPuzzleFromPly(ply),
        onExitPuzzle: () => this._exitPuzzle(),
        onOpenCareer: () => this._openCareerModal(),
        onClearCareer: () => this._clearCareerStats(),
        onSavePlayerName: (name) => this._savePlayerName(name),
        onPromotionPick: (piece) => this._completePromotion(piece),
        onCancelPromotion: () => { this.pendingPromotion = null; },
        onConfirmExit: () => NativeBridge?.exitApp(),
        onNewGame: () => this._startScenario(this.scenario),
        onReviewMistakes: () => this._reviewMistakes(),
        onJumpCriticalMistake: () => this._jumpToCriticalMoment(),
        onBlunderUndo: () => this._undoFromBlunder(),
        onResumeSavedGame: () => this._resumePendingAutosave(),
        onDiscardSavedGame: () => {
          this._pendingAutosave = null;
          this._clearAutosave();
          this._showToast('Yeni maç başlatıldı');
        },
        onFlipBoard: () => this._flipBoard(),
        onToggleBestArrow: () => {
          this.showBestArrow = !this.showBestArrow;
          this.scene3d.setShowBestArrow(this.showBestArrow);
          this.hud.updateArrowsToggle(this.showBestArrow);
          this._refreshArrows();
          this._showToast(this.showBestArrow ? '👁 X-Ray Açık: En iyi 3 hamle gösteriliyor' : '👁 X-Ray Kapalı');
        },
        onNextEndgame: () => {
          this.endgameIndex = (this.endgameIndex + 1) % ChessRules.ENDGAME_DRILLS.length;
          document.querySelectorAll('.scenario-btn').forEach((b) => {
            b.classList.toggle('active', b.dataset.scenario === 'endgame');
          });
          this._startScenario('endgame');
        }
      });

      this.engine.onStatusChange = (st) => {
        this.hud.updateEngineStatus({
          mode: st.mode,
          skill: this.skillLevel,
          elo: skillToElo(this.skillLevel),
          scenarioLabel: this.scenarioLabel
        });
      };

      this.engine.init();

      // Keyboard shortcuts (ignored while typing inside textarea/input)
      window.addEventListener('keydown', (e) => {
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (tag === 'TEXTAREA' || tag === 'INPUT') {
          if (e.key === 'Escape') {
            this.hud.hidePgnImportModal();
            this.hud.hideCareerModal();
            if (document.activeElement?.id === 'welcome-name-input') {
              this.hud.hideWelcomeNameModal();
              this._savePlayerName(document.activeElement.value);
            }
          }
          return;
        }
        if (e.key === 'Escape') {
          if (this.hud.closeTopOpenModal()) return;
          if (this.hud.isMobileSheetOpen()) {
            this.hud.closeMobileSheet();
            return;
          }
          this.hud.toggleMenuModal();
        } else if (e.key === 'ArrowLeft') {
          if (this.puzzleState) return;
          if (this.viewingPly > 0) this._inspectPly(this.viewingPly - 1);
        } else if (e.key === 'ArrowRight') {
          if (this.puzzleState) return;
          if (this.viewingPly < this.game.getPlyCount()) this._inspectPly(this.viewingPly + 1);
        } else if (e.key === 'v' || e.key === 'V') {
          const mode = this.scene3d.toggleViewMode();
          this.hud.updateViewLabel(mode);
        } else if (e.key === 'f' || e.key === 'F') {
          this._flipBoard();
        } else if (e.key === 'u' || e.key === 'U') {
          this._undoMove();
        }
      });

      // Clock ticker
      setInterval(() => this._tickClocks(), 200);

      // Apply saved theme, bot profile, and default X-Ray state
      const initTheme = THEMES[this.themeIdx] || THEMES[0];
      this.scene3d.setTheme(initTheme.key);
      this.hud.setThemeActive(initTheme.key, initTheme.label);
      this.scene3d.setShowBestArrow(this.showBestArrow);
      this.hud.updateArrowsToggle(this.showBestArrow);
      this.hud.setBotProfileActive(this.botProfile);

      // Check unfinished autosaved game before triggering initial engine turn
      const savedGame = this._loadAutosave();

      // Apply saved player name or prompt on first launch
      this.hud.setPlayerName(this.playerName);
      if (!this._hasSavedPlayerName()) {
        this._pendingAutosave = savedGame;
        this.hud.showWelcomeNameModal();
      } else if (savedGame) {
        this._promptResumeAutosave(savedGame);
      }

      // Screen Wake Lock & Background Clock Auto-Pause
      NativeBridge?.requestWakeLock();
      NativeBridge?.registerAppStateChange((state) => {
        this._handleAppActiveChange(state ? state.isActive !== false : true);
      });
      document.addEventListener('visibilitychange', () => {
        this._handleAppActiveChange(!document.hidden);
      });

      // Android hardware back button handling (Capacitor App plugin)
      NativeBridge?.registerBackButton(() => {
        if (this.hud.closeTopOpenModal()) return;
        if (this.hud.isMobileSheetOpen()) {
          this.hud.closeMobileSheet();
          return;
        }
        this.hud.showExitConfirmModal();
      });

      // Notify CapacitorUpdater immediately so active OTA bundle is marked healthy
      NativeBridge?.notifyAppReady();

      // Initial render sync
      this._syncAllToCurrentGame();
      this._triggerEngineTurnOrAnalysis();

      // Silent offline-safe background OTA check (only runs when online on native device)
      setTimeout(() => {
        NativeBridge?.checkForOtaUpdate({
          canApplyImmediately: () => !this.isAnimating && this.game.getPlyCount() === 0 && !this.puzzleState,
          onStatus: (msg) => this._showToast(msg)
        });
      }, 2600);
    }

    _hasSavedPlayerName() {
      try {
        return localStorage.getItem(PLAYER_NAME_KEY) !== null;
      } catch (_) {
        return true;
      }
    }

    _loadPlayerName() {
      try {
        const raw = localStorage.getItem(PLAYER_NAME_KEY);
        const clean = (raw || '').trim().slice(0, 20);
        return clean || 'OYUNCU';
      } catch (_) {
        return 'OYUNCU';
      }
    }

    _savePlayerName(rawName) {
      const clean = (rawName || '').trim().slice(0, 20) || 'OYUNCU';
      this.playerName = clean;
      try {
        localStorage.setItem(PLAYER_NAME_KEY, clean);
      } catch (_) {}
      this.hud.setPlayerName(clean);
      this._showToast(`Oyuncu adı: ${clean}`);
      if (this._pendingAutosave) {
        const saved = this._pendingAutosave;
        this._pendingAutosave = null;
        this._promptResumeAutosave(saved);
      }
    }

    _handleAppActiveChange(isActive) {
      if (!isActive) {
        this._isPaused = true;
        this._saveAutosave();
        return;
      }
      NativeBridge?.requestWakeLock();
      if (this._isPaused) {
        this._isPaused = false;
        this.lastTickMs = performance.now();
        const activeTimedMatch =
          !this.game.result &&
          !this.isImportedPgn &&
          !this.puzzleState &&
          (this.game.getPlyCount() > 0 || this.aiBattle);
        if (activeTimedMatch) {
          this._showToast('⏸ Oyun duraklatıldıktan sonra devam ediyor');
        }
      }
    }

    _clearTransientTimers() {
      clearTimeout(this._aiMoveTimer);
      this._aiMoveTimer = null;
      clearTimeout(this._puzzleResetTimer);
      this._puzzleResetTimer = null;
      this.pendingPromotion = null;
      this.isAnimating = false;
      this.hud.hidePromotionModal();
    }

    _showToast(msg) {
      const el = document.getElementById('hud-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => el.classList.add('hidden'), 3400);
    }

    _loadSavedThemeIdx() {
      try {
        const saved = localStorage.getItem(THEME_KEY);
        const idx = THEMES.findIndex((t) => t.key === saved);
        return idx >= 0 ? idx : 0;
      } catch (_) {
        return 0;
      }
    }

    _applyThemeByIdx(idx, silent = false) {
      this.themeIdx = ((idx % THEMES.length) + THEMES.length) % THEMES.length;
      const t = THEMES[this.themeIdx];
      try {
        localStorage.setItem(THEME_KEY, t.key);
      } catch (_) {}
      this.scene3d.setTheme(t.key);
      this.hud.setThemeActive(t.key, t.label);
      if (!silent) this._showToast(t.toast);
    }

    _cycleTheme() {
      this._applyThemeByIdx(this.themeIdx + 1);
    }

    _selectTheme(key) {
      const idx = THEMES.findIndex((t) => t.key === key);
      if (idx >= 0) this._applyThemeByIdx(idx);
    }

    _selectBotProfile(botKey) {
      const prof = BOT_PROFILES.find((p) => p.key === botKey);
      if (!prof) return;
      this.botProfile = prof.key;
      this._setSkill(prof.skill, true);
      this._showToast(`Bot Profili: ${prof.name} (~${prof.elo} ELO)`);
    }

    _flipBoard() {
      const next = !this.scene3d.flipped;
      this.scene3d.setFlipped(next);
      this.hud.setBoardFlipped(next);
      this._showToast(next ? 'Tahta çevrildi: Siyah Perspektifi' : 'Tahta çevrildi: Beyaz Perspektifi');
    }

    _selectSide(sidePref) {
      this.sidePreference = sidePref;
      if (sidePref === 'random') {
        this.humanColor = Math.random() < 0.5 ? 'w' : 'b';
      } else {
        this.humanColor = sidePref === 'b' ? 'b' : 'w';
      }
      this.hud.setSideActive(sidePref);

      // Exit AI Battle / PGN mode cleanly and start fresh match with selected side
      const targetScen = this.aiBattle ? 'classic' : this.scenario;
      if (this.aiBattle) {
        document.querySelectorAll('.scenario-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.scenario === targetScen);
        });
      }
      this._startScenario(targetScen);

      const label = this.humanColor === 'b' ? 'Siyah (Stockfish İlk Hamleyi Yapıyor)' : 'Beyaz';
      const prefix = sidePref === 'random' ? '🎲 Rastgele Taraf: ' : 'Taraf Seçildi: ';
      this._showToast(`${prefix}${label}`);
    }

    _setSkill(lvl, keepProfile = false) {
      this.skillLevel = lvl;
      if (!keepProfile) {
        this.botProfile = nearestBotProfileKey(lvl);
      }
      this.hud.setBotProfileActive(this.botProfile);
      this.engine.setSkillLevel(lvl);
      const elo = skillToElo(lvl);
      this.hud.updateEngineStatus({
        mode: this.engine.engineMode,
        skill: this.skillLevel,
        elo,
        scenarioLabel: this.scenarioLabel
      });
      this.hud.updatePlayersForMode(this.aiBattle, elo, this.humanColor);
    }

    _setTimeControl(minutes) {
      this.baseMinutes = minutes;
      this.whiteSeconds = minutes * 60;
      this.blackSeconds = minutes * 60;
      this._lastTickSecond = -1;
      this.hud.setTimeControlActive(minutes);
      this.hud.updateTurnAndClocks(this.game.getTurn(), this.whiteSeconds, this.blackSeconds);
      this._showToast(`Süre kontrolü güncellendi: ${minutes} Dakika`);
    }

    _addTime(seconds) {
      this.whiteSeconds += seconds;
      this.blackSeconds += seconds;
      this.hud.updateTurnAndClocks(this.game.getTurn(), this.whiteSeconds, this.blackSeconds);
      this._showToast(`+${seconds / 60} dakika eklendi`);
    }

    _startScenario(scen) {
      this._clearAutosave();
      this.hud.hideBlunderBanner();
      this._lastBlunderPromptPly = -1;
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.puzzleState = null;
      this.hud.setPuzzleBanner(false);
      this.scene3d.setShowBestArrow(this.showBestArrow);
      this.isImportedPgn = false;

      this.scenario = scen;
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this.hud.hideGameOverModal();

      let fen = ChessRules.START_FEN;
      if (scen === 'blitz') {
        this.aiBattle = false;
        this.scenarioLabel = 'BLITZ TOURNEY';
        this._setTimeControl(3);
      } else if (scen === 'classic') {
        this.aiBattle = false;
        this.scenarioLabel = 'TOURNAMENT MODE';
        this._setTimeControl(10);
      } else if (scen === 'endgame') {
        this.aiBattle = false;
        const drill = ChessRules.ENDGAME_DRILLS[this.endgameIndex];
        fen = drill.fen;
        this.scenarioLabel = 'ENDGAME DRILL';
        this._setTimeControl(5);
        this._showToast(`Oyun Sonu: ${drill.name}`);
      } else if (scen === 'ai_battle') {
        this.aiBattle = true;
        this.scenarioLabel = 'AI BATTLE MODE';
        this._setTimeControl(5);
        this._showToast('AI Battle: Stockfish vs Stockfish başladı!');
      }

      this.game.reset(fen);
      this.viewingPly = 0;
      this.lastTickMs = performance.now();

      const wantFlip = !this.aiBattle && this.humanColor === 'b';
      this.scene3d.setFlipped(wantFlip);
      this.hud.setBoardFlipped(wantFlip);

      this.hud.updateEngineStatus({
        mode: this.engine.engineMode,
        skill: this.skillLevel,
        elo: skillToElo(this.skillLevel),
        scenarioLabel: this.scenarioLabel
      });
      this.hud.updatePlayersForMode(this.aiBattle, skillToElo(this.skillLevel), this.humanColor);
      this._syncAllToCurrentGame();
      this.scene3d.resetAtmosphereAndCamera();
      this._triggerEngineTurnOrAnalysis();
    }

    _importPGN(pgnText) {
      const parsed = ChessRules.parsePGN(pgnText);
      if (!parsed.ok) {
        this.hud.showPgnImportError(parsed.error);
        return;
      }

      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.puzzleState = null;
      this.hud.setPuzzleBanner(false);
      this.aiBattle = false;
      this.isImportedPgn = true;
      this.scenarioLabel = 'PGN ANALYSIS MODE';

      this.game = parsed.game;
      this.viewingPly = Math.min(1, this.game.getPlyCount());
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this.hud.hidePgnImportModal();
      this.hud.hideGameOverModal();

      const wTitle = parsed.headers.White || 'Beyaz';
      const bTitle = parsed.headers.Black || 'Siyah';
      this.hud.setPgnPlayers(wTitle, bTitle, parsed.headers.Event || 'Imported PGN');
      this.scene3d.setFlipped(false);
      this.hud.setBoardFlipped(false);

      this.hud.updateEngineStatus({
        mode: this.engine.engineMode,
        skill: 20,
        elo: 2850,
        scenarioLabel: this.scenarioLabel
      });

      this._syncAllToCurrentGame();
      this.scene3d.resetAtmosphereAndCamera();
      this._analyzeCurrentViewedPosition();
      this._showToast(`PGN İçe Aktarıldı (${parsed.moveCount} hamle) — ← / → ok tuşlarıyla inceleyin`);
    }

    _analyzeCurrentViewedPosition() {
      const entry = this.game.history[this.viewingPly];
      if (!entry) return;
      const sessId = this._sessionId;
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this.hud.setAiThinking(true);
      this.engine.runSearch({
        fen: entry.fen,
        forMove: false,
        movetime: 1100,
        multiPv: 3,
        onInfo: (info, infoFen) => {
          if (sessId !== this._sessionId) return;
          const cur = this.game.history[this.viewingPly];
          if (!cur || infoFen !== cur.fen) return;
          if (info.bestMove) this.latestBestMove = info.bestMove;
          if (info.lines && info.lines.length > 0) this.latestMultiPvLines = info.lines;
          this._refreshArrowsForViewingPly();
          this.hud.updateEvaluation(info.scoreCp, info.scoreMate);
          this.hud.updateBestMoveBar({
            bestMove: info.bestMove,
            pv: info.pv,
            depth: info.depth,
            nps: info.nps,
            fen: infoFen,
            lines: info.lines
          });
          if (info.bestMove) {
            this.hud.updateCoachTip(ChessRules.describeMoveCoachTR(infoFen, info.bestMove));
          }
        },
        onBestMove: (bm, finalInfo, doneFen) => {
          if (sessId !== this._sessionId) return;
          this.hud.setAiThinking(false);
          const cur = this.game.history[this.viewingPly];
          if (!cur || doneFen !== cur.fen) return;
          cur.evalCp = finalInfo.scoreCp;
          cur.evalMate = finalInfo.scoreMate;
          cur.winPct = ChessRules.cpToWinPct(finalInfo.scoreCp, finalInfo.scoreMate);
          if (bm) this.latestBestMove = bm;
          if (finalInfo.lines) this.latestMultiPvLines = finalInfo.lines;
          this._refreshArrowsForViewingPly();
          this.hud.updateNotationAndChart(this.game, this.viewingPly);
        }
      });
    }

    _syncAllToCurrentGame() {
      const topEntry = this.game.history[this.viewingPly];
      this.scene3d.syncBoard(
        topEntry.state.board,
        topEntry.capturedWhite,
        topEntry.capturedBlack
      );
      this.scene3d.setSelection(-1, []);
      this._refreshCheckHighlight(topEntry.state);
      this._refreshHeatmap();
      this._refreshArrows();
      this.hud.updateTurnAndClocks(this.game.getTurn(), this.whiteSeconds, this.blackSeconds);
      this.hud.updateEvaluation(topEntry.evalCp, topEntry.evalMate);
      this.hud.updateCapturedStrips(topEntry.capturedWhite, topEntry.capturedBlack);
      this.hud.updateOpening(OpeningExplorer.identifyOpening(this.game.history.slice(0, this.viewingPly + 1)));
      this.hud.updateNotationAndChart(this.game, this.viewingPly);
    }

    _refreshHeatmap() {
      const state = this.puzzleState ? this.puzzleState.game.state : this.game.history[this.viewingPly]?.state;
      if (!state) return;
      const control = this.heatmapOn ? ChessRules.computeSquareControl(state.board) : null;
      this.scene3d.setHeatmap(control, this.heatmapOn);
    }

    _refreshCheckHighlight(state, isCheckmate = false) {
      if (ChessRules.inCheck(state, state.turn)) {
        const kSq = ChessRules.findKing(state.board, state.turn);
        this.scene3d.setCheckSquare(kSq);
        this.hud.updateCheckWarning(state.turn, isCheckmate);
      } else {
        this.scene3d.setCheckSquare(-1);
        this.hud.updateCheckWarning(null, false);
      }
    }

    _refreshArrowsForViewingPly() {
      const entry = this.game.history[this.viewingPly];
      const lastMove = entry ? entry.move : null;
      const lines = this.latestMultiPvLines;
      this.scene3d.setArrows(lastMove, lines && lines.length ? lines : this.latestBestMove);
    }

    _refreshArrows() {
      if (this.puzzleState && this.puzzleState.active && !this.puzzleState.solved) {
        this.scene3d.setArrows(null, null);
        return;
      }
      if (this.isImportedPgn || this.viewingPly === this.game.getPlyCount()) {
        this._refreshArrowsForViewingPly();
      } else {
        const entry = this.game.history[this.viewingPly];
        this.scene3d.setArrows(entry ? entry.move : null, null);
      }
    }

    _inspectPly(ply) {
      if (this.puzzleState) this._exitPuzzle();
      const clamped = Math.max(0, Math.min(this.game.getPlyCount(), ply));
      if (clamped === this.viewingPly) return;

      const prevPly = this.viewingPly;
      this.viewingPly = clamped;
      this.selectedSq = -1;
      this.legalMovesForSelected = [];

      if (clamped === prevPly + 1 && !this.isAnimating) {
        const entry = this.game.history[clamped];
        if (entry && entry.move) {
          this.scene3d.setSelection(-1, []);
          this.scene3d.animateMove(entry.move, () => {
            if (entry.move.capture) this.sound.playCapture();
            else this.sound.playMove(false);
          });
          this._refreshCheckHighlight(entry.state);
          this._refreshHeatmap();
          this._refreshArrows();
          this.hud.updateEvaluation(entry.evalCp, entry.evalMate);
          this.hud.updateCapturedStrips(entry.capturedWhite, entry.capturedBlack);
          this.hud.updateOpening(OpeningExplorer.identifyOpening(this.game.history.slice(0, clamped + 1)));
          this.hud.updateNotationAndChart(this.game, this.viewingPly);
          if (this.isImportedPgn) this._analyzeCurrentViewedPosition();
          return;
        }
      }

      this._syncAllToCurrentGame();
      if (this.isImportedPgn) this._analyzeCurrentViewedPosition();
    }

    // =========================================================================
    // MISTAKE PUZZLE MODE ("Bu Pozisyondan Tekrar Oyna")
    // =========================================================================
    _startPuzzleFromPly(ply) {
      if (ply < 1 || ply >= this.game.history.length) return;
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.hideGameOverModal();
      this.scene3d.resetAtmosphereAndCamera();

      const preEntry = this.game.history[ply - 1];
      const errEntry = this.game.history[ply];
      const pGame = new ChessRules.ChessGame(preEntry.fen);
      const side = pGame.getTurn();
      const sideLabel = side === 'w' ? 'Beyaz' : 'Siyah';

      this.puzzleState = {
        active: true,
        solved: false,
        targetPly: ply,
        preFen: preEntry.fen,
        preCp: preEntry.evalCp ?? 0,
        bestMoveUci: errEntry._preBest || null,
        side,
        game: pGame
      };

      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.scene3d.syncBoard(pGame.state.board, preEntry.capturedWhite, preEntry.capturedBlack);
      this.scene3d.setSelection(-1, []);
      this.scene3d.setArrows(preEntry.move, null);
      this._refreshCheckHighlight(pGame.state);
      this._refreshHeatmap();

      this.hud.setPuzzleBanner(
        true,
        `🧩 BULMACA MODU (${Math.ceil(ply / 2)}. Hamle • ${sideLabel}): Hata yerine en iyi hamleyi bulun!`
      );

      // Ensure we know exact Stockfish best move for this position silently
      if (!this.puzzleState.bestMoveUci) {
        this.engine.runSearch({
          fen: preEntry.fen,
          forMove: false,
          movetime: 650,
          multiPv: 1,
          onBestMove: (bm, info) => {
            if (this.puzzleState && this.puzzleState.preFen === preEntry.fen) {
              this.puzzleState.bestMoveUci = bm;
              this.puzzleState.preCp = info.scoreCp;
            }
          }
        });
      }
    }

    _handlePuzzleMove(fromSq, toSq, promotion) {
      const ps = this.puzzleState;
      if (!ps || !ps.active || ps.solved) return;

      const res = ps.game.makeMove(fromSq, toSq, promotion);
      if (!res) return;

      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.scene3d.setSelection(-1, []);
      this.isAnimating = true;

      this.scene3d.animateMove(res.move, () => {
        this.isAnimating = false;
        if (res.move.capture) {
          this.sound.playCapture();
          NativeBridge?.hapticCapture();
        } else {
          this.sound.playMove(false);
          NativeBridge?.hapticMove();
        }

        const playedUci = res.move.uci;
        if (ps.bestMoveUci && playedUci === ps.bestMoveUci) {
          this._markPuzzleSolved(res.move);
          return;
        }

        // Verify via engine if it's an equally strong top move (<= 18 cp loss)
        this.hud.setAiThinking(true);
        this.engine.runSearch({
          fen: ps.game.getFEN(),
          forMove: false,
          movetime: 450,
          multiPv: 1,
          onBestMove: (_bm, info) => {
            this.hud.setAiThinking(false);
            if (!this.puzzleState || !this.puzzleState.active) return;
            const loss = ps.side === 'w' ? (ps.preCp - info.scoreCp) : (info.scoreCp - ps.preCp);
            if (loss <= 18) {
              this._markPuzzleSolved(res.move);
            } else {
              this._showToast('❌ Daha güçlü bir hamle var — tekrar deneyin!');
              const curPs = ps;
              clearTimeout(this._puzzleResetTimer);
              this._puzzleResetTimer = setTimeout(() => {
                this._puzzleResetTimer = null;
                if (this.puzzleState !== curPs || !curPs.active) return;
                curPs.game = new ChessRules.ChessGame(curPs.preFen);
                const preEntry = this.game.history[curPs.targetPly - 1];
                this.scene3d.syncBoard(curPs.game.state.board, preEntry.capturedWhite, preEntry.capturedBlack);
                this._refreshCheckHighlight(curPs.game.state);
              }, 600);
            }
          }
        });
      });
    }

    _markPuzzleSolved(move) {
      if (!this.puzzleState) return;
      this.puzzleState.solved = true;
      this.sound.playPromotion();
      this.scene3d.setArrows(move, this.puzzleState.bestMoveUci);
      this.hud.setPuzzleBanner(true, '✅ TEBRİKLER! En iyi hamleyi buldunuz! (Çıkış ile maça dönün)');
      this._showToast('🎉 TEBRİKLER! Stockfish ile aynı en iyi hamleyi buldunuz!');
    }

    _exitPuzzle() {
      if (!this.puzzleState) return;
      this._sessionId++;
      this._clearTransientTimers();
      this.puzzleState = null;
      this.hud.setPuzzleBanner(false);
      this.scene3d.setShowBestArrow(this.showBestArrow);
      this._syncAllToCurrentGame();
      if (!this.game.result && !this.isImportedPgn) {
        this._triggerEngineTurnOrAnalysis();
      }
    }

    _reviewMistakes() {
      this.scene3d.resetAtmosphereAndCamera();
      for (let i = 1; i < this.game.history.length; i++) {
        const cl = this.game.history[i].classification;
        if (cl && (cl.key === 'blunder' || cl.key === 'mistake')) {
          this._startPuzzleFromPly(i);
          return;
        }
      }
      if (this.game.getPlyCount() > 0) {
        this._inspectPly(1);
        this._showToast('Tekrar İzleme: Hamle 1 (← / → ok tuşlarıyla gezin)');
      }
    }

    _jumpToCriticalMoment() {
      this.scene3d.resetAtmosphereAndCamera();
      let worstPly = -1;
      let worstLoss = -1;
      for (let i = 1; i < this.game.history.length; i++) {
        const entry = this.game.history[i];
        const loss = entry.classification ? (entry.classification.cpLoss || 0) : 0;
        const isMistakeOrBlunder = entry.classification && (entry.classification.key === 'blunder' || entry.classification.key === 'mistake');
        const score = loss + (isMistakeOrBlunder ? 1000 : 0);
        if (score > worstLoss) {
          worstLoss = score;
          worstPly = i;
        }
      }
      if (worstPly < 1) {
        this._showToast('İncelenecek hamle bulunamadı');
        return;
      }

      const targetPly = worstPly - 1;
      this.showBestArrow = true;
      this.scene3d.setShowBestArrow(true);
      this.hud.updateArrowsToggle(true);

      const errEntry = this.game.history[worstPly];
      const preEntry = this.game.history[targetPly];
      this.viewingPly = targetPly;
      this._syncAllToCurrentGame();

      const hintMove = errEntry?._preBest;
      const moveNum = Math.ceil(worstPly / 2);
      const playedSan = errEntry?.san || '';
      this._showToast(`🎯 Kritik An (${moveNum}. Hamle ${playedSan}): Stockfish en iyi devamı gösteriyor`);

      if (hintMove) {
        this.latestBestMove = hintMove;
        this.latestMultiPvLines = [{ rank: 1, bestMove: hintMove, scoreCp: preEntry?.evalCp ?? 0, scoreMate: preEntry?.evalMate ?? null, pv: [hintMove] }];
        this.scene3d.setArrows(preEntry?.move || null, this.latestMultiPvLines);
        this.hud.updateCoachTip(ChessRules.describeMoveCoachTR(preEntry.fen, hintMove));
      } else if (preEntry?.fen) {
        const sessId = this._sessionId;
        this.engine.runSearch({
          fen: preEntry.fen,
          forMove: false,
          movetime: 650,
          multiPv: 3,
          onBestMove: (bm, info) => {
            if (sessId !== this._sessionId || this.viewingPly !== targetPly) return;
            if (bm) this.latestBestMove = bm;
            if (info?.lines) this.latestMultiPvLines = info.lines;
            this.scene3d.setArrows(preEntry.move || null, (info?.lines && info.lines.length) ? info.lines : bm);
            if (bm) this.hud.updateCoachTip(ChessRules.describeMoveCoachTR(preEntry.fen, bm));
          }
        });
      }
    }

    _undoFromBlunder() {
      this._lastBlunderPromptPly = -1;
      this._undoMove();
    }

    _handleSquareClick(sq) {
      if (this.isAnimating) return;

      if (this.puzzleState && this.puzzleState.active) {
        if (this.puzzleState.solved) return;
        const pGame = this.puzzleState.game;
        if (this.selectedSq >= 0) {
          const match = this.legalMovesForSelected.find((m) => m.to === sq);
          if (match) {
            if (match.promotion) {
              this.pendingPromotion = { from: this.selectedSq, to: sq, isPuzzle: true };
              this.hud.showPromotionModal();
              return;
            }
            this._handlePuzzleMove(this.selectedSq, sq, null);
            return;
          }
        }
        const pPiece = pGame.state.board[sq];
        if (pPiece && ChessRules.pieceColor(pPiece) === this.puzzleState.side) {
          this.selectedSq = sq;
          this.legalMovesForSelected = pGame.getLegalMovesForSquare(sq);
          this.scene3d.setSelection(sq, this.legalMovesForSelected);
          this.sound.playSelect();
          NativeBridge?.hapticSelect();
        } else {
          this.selectedSq = -1;
          this.legalMovesForSelected = [];
          this.scene3d.setSelection(-1, []);
        }
        return;
      }

      if (this.game.result || this.aiBattle || this.isImportedPgn) return;
      if (this.viewingPly !== this.game.getPlyCount()) {
        this._showToast('Canlı tahtaya dönülüyor...');
        this._inspectPly(this.game.getPlyCount());
        return;
      }
      if (this.game.getTurn() !== this.humanColor) return;

      if (this.selectedSq >= 0) {
        const match = this.legalMovesForSelected.find((m) => m.to === sq);
        if (match) {
          if (match.promotion) {
            this.pendingPromotion = { from: this.selectedSq, to: sq };
            this.hud.showPromotionModal();
            return;
          }
          this._commitMove(this.selectedSq, sq, null);
          return;
        }
      }

      const piece = this.game.state.board[sq];
      if (piece && ChessRules.pieceColor(piece) === this.humanColor) {
        if (this.selectedSq === sq) {
          this.selectedSq = -1;
          this.legalMovesForSelected = [];
          this.scene3d.setSelection(-1, []);
          return;
        }
        this.selectedSq = sq;
        this.legalMovesForSelected = this.game.getLegalMovesForSquare(sq);
        this.scene3d.setSelection(sq, this.legalMovesForSelected);
        this.sound.playSelect();
        NativeBridge?.hapticSelect();
      } else {
        this.selectedSq = -1;
        this.legalMovesForSelected = [];
        this.scene3d.setSelection(-1, []);
      }
    }

    _completePromotion(pieceType) {
      if (!this.pendingPromotion) return;
      const { from, to, isPuzzle } = this.pendingPromotion;
      this.pendingPromotion = null;
      if (isPuzzle) {
        this._handlePuzzleMove(from, to, pieceType);
      } else {
        this._commitMove(from, to, pieceType);
      }
    }

    _commitMove(fromSq, toSq, promotion) {
      const preEntry = this.game.history[this.game.history.length - 1];
      const preCp = preEntry ? preEntry.evalCp : 20;
      const preBest = this.latestBestMove;
      const mover = this.game.getTurn();
      const wasInspectingHistory = this.viewingPly !== this.game.getPlyCount();

      const res = this.game.makeMove(fromSq, toSq, promotion);
      if (!res) return false;

      if (wasInspectingHistory && preEntry) {
        this.scene3d.syncBoard(preEntry.state.board, preEntry.capturedWhite, preEntry.capturedBlack);
      }

      res.entry._preCp = preCp;
      res.entry._preBest = preBest;
      res.entry._mover = mover;

      const valMap = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 99 };
      const movedVal = valMap[res.move.piece.toUpperCase()] || 0;
      const capVal = res.move.capture ? (valMap[res.move.capture.toUpperCase()] || 0) : 0;
      const enemyColor = mover === 'w' ? 'b' : 'w';
      const landedAttacked = ChessRules.isSquareAttacked(this.game.state.board, res.move.to, enemyColor);
      res.entry._isSac = landedAttacked && movedVal > capVal + 1;

      this.engine.stop();
      this.hud.setAiThinking(false);
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.scene3d.setSelection(-1, []);
      this.viewingPly = this.game.getPlyCount();
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this._lastChartDepth = -1;
      this.isAnimating = true;

      const sessId = this._sessionId;
      const move = res.move;
      const isCheck = this.game.isKingInCheck(this.game.getTurn());

      this.scene3d.animateMove(move, () => {
        if (sessId !== this._sessionId) return;
        this.isAnimating = false;
        if (move.promotion) {
          this.sound.playPromotion();
          NativeBridge?.hapticMove();
        } else if (move.castling) {
          this.sound.playCastle();
          NativeBridge?.hapticCastle();
        } else if (move.capture) {
          this.sound.playCapture();
          NativeBridge?.hapticCapture();
        } else {
          this.sound.playMove(false);
          NativeBridge?.hapticMove();
        }

        if (isCheck) {
          setTimeout(() => {
            this.sound.playCheck();
            NativeBridge?.hapticCheck();
          }, 90);
        }

        if (res.gameOver) {
          this._finishGame(res.gameOver);
        } else {
          this._triggerEngineTurnOrAnalysis();
        }
      }, isCheck);

      if (mover === this.humanColor) {
        this.hud.hideBlunderBanner();
      }
      this._refreshCheckHighlight(this.game.state, !!(res.gameOver && res.gameOver.status === 'checkmate'));
      this._refreshHeatmap();
      this._refreshArrows();
      this.hud.updateTurnAndClocks(this.game.getTurn(), this.whiteSeconds, this.blackSeconds);
      this.hud.updateCapturedStrips(res.entry.capturedWhite, res.entry.capturedBlack);
      this.hud.updateOpening(OpeningExplorer.identifyOpening(this.game.history));
      this.hud.updateNotationAndChart(this.game, this.viewingPly);
      this._saveAutosave();
      return true;
    }

    _finishGame(result) {
      this._clearAutosave();
      this.hud.hideBlunderBanner();
      this.hud.setAiThinking(false);
      this.sound.playGameEnd(result.winner === this.humanColor);
      if (result.status === 'checkmate') {
        NativeBridge?.hapticCheckmate(result.winner === this.humanColor);
        this.scene3d.triggerCheckmateCamera(this.game.getKingSquare(this.game.getTurn()));
      }
      const review = this._computeGameReview();
      this._saveMatchToCareer(result, review);
      this.hud.showGameOverModal(result, review);
    }

    _computeGameReview() {
      const calcSide = (isWhiteSide) => {
        const losses = [];
        const counts = { brilliant: 0, best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
        for (let i = 1; i < this.game.history.length; i++) {
          const isW = i % 2 === 1;
          if (isW !== isWhiteSide) continue;
          const cl = this.game.history[i].classification;
          if (cl) {
            losses.push(Math.min(400, cl.cpLoss || 0));
            if (counts[cl.key] !== undefined) counts[cl.key]++;
          } else {
            losses.push(15);
            counts.best++;
          }
        }
        const avgAcpl = losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : 10;
        const rawAcc = 103.1668 * Math.exp(-0.004354 * avgAcpl) - 3.1669;
        return {
          accuracy: Math.max(0, Math.min(99.9, rawAcc)),
          counts
        };
      };
      return {
        white: calcSide(true),
        black: calcSide(false)
      };
    }

    // =========================================================================
    // AUTOSAVE & RESUME UNFINISHED MATCH (localStorage)
    // =========================================================================
    _saveAutosave() {
      if (this.game.result || this.aiBattle || this.isImportedPgn || this.puzzleState) return;
      if (this.game.getPlyCount() < 1) return;
      try {
        const moves = [];
        for (let i = 1; i < this.game.history.length; i++) {
          const h = this.game.history[i];
          moves.push({
            uci: h.uci,
            san: h.san,
            evalCp: h.evalCp ?? 0,
            evalMate: h.evalMate ?? null,
            winPct: h.winPct ?? 50,
            classification: h.classification || null,
            _preBest: h._preBest || null,
            _mover: h._mover || null
          });
        }
        const payload = {
          version: 1,
          startFen: this.game.history[0]?.fen || ChessRules.START_FEN,
          fen: this.game.getFEN(),
          moves,
          pgn: this.game.exportPGN(),
          whiteTime: this.whiteSeconds,
          blackTime: this.blackSeconds,
          baseMinutes: this.baseMinutes,
          playerColor: this.humanColor,
          sidePreference: this.sidePreference,
          scenario: this.scenario,
          botProfile: this.botProfile,
          skillLevel: this.skillLevel,
          timestamp: Date.now()
        };
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
      } catch (_) {}
    }

    _clearAutosave() {
      try {
        localStorage.removeItem(AUTOSAVE_KEY);
      } catch (_) {}
    }

    _loadAutosave() {
      try {
        const raw = localStorage.getItem(AUTOSAVE_KEY);
        if (!raw) return null;
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.moves) || data.moves.length === 0) return null;
        return data;
      } catch (_) {
        return null;
      }
    }

    _promptResumeAutosave(saved) {
      this._pendingAutosave = saved;
      const moveNum = Math.ceil(saved.moves.length / 2);
      const sideText = saved.playerColor === 'b' ? 'Siyah' : 'Beyaz';
      this.hud.showResumeModal(
        `Yarım kalan maç (${moveNum}. hamle, taraf: ${sideText}) bulundu. Kaldığınız yerden ve saatlerle devam etmek ister misiniz?`
      );
    }

    _resumePendingAutosave() {
      const saved = this._pendingAutosave;
      this._pendingAutosave = null;
      if (!saved) return;
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.puzzleState = null;
      this.hud.setPuzzleBanner(false);
      this.isImportedPgn = false;
      this.aiBattle = false;

      this.scenario = saved.scenario || 'classic';
      this.scenarioLabel = this.scenario === 'blitz' ? 'BLITZ TOURNEY' : this.scenario === 'endgame' ? 'ENDGAME DRILL' : 'TOURNAMENT MODE';
      document.querySelectorAll('.scenario-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.scenario === this.scenario);
      });

      this.baseMinutes = saved.baseMinutes || 10;
      this.hud.setTimeControlActive(this.baseMinutes);
      this.whiteSeconds = typeof saved.whiteTime === 'number' ? saved.whiteTime : this.baseMinutes * 60;
      this.blackSeconds = typeof saved.blackTime === 'number' ? saved.blackTime : this.baseMinutes * 60;

      this.humanColor = saved.playerColor === 'b' ? 'b' : 'w';
      this.sidePreference = saved.sidePreference || this.humanColor;
      this.hud.setSideActive(this.sidePreference);

      const skill = typeof saved.skillLevel === 'number' ? saved.skillLevel : 20;
      this.botProfile = saved.botProfile || nearestBotProfileKey(skill);
      this._setSkill(skill, true);

      this.game.reset(saved.startFen || ChessRules.START_FEN);
      for (const m of saved.moves) {
        const res = this.game.makeUciMove(m.uci);
        if (!res) break;
        res.entry.evalCp = m.evalCp ?? 0;
        res.entry.evalMate = m.evalMate ?? null;
        res.entry.winPct = m.winPct ?? 50;
        res.entry.classification = m.classification || null;
        res.entry._preBest = m._preBest || null;
        res.entry._mover = m._mover || null;
      }

      this.viewingPly = this.game.getPlyCount();
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this.lastTickMs = performance.now();

      const wantFlip = this.humanColor === 'b';
      this.scene3d.setFlipped(wantFlip);
      this.hud.setBoardFlipped(wantFlip);
      this.scene3d.resetAtmosphereAndCamera();
      this._syncAllToCurrentGame();
      this._triggerEngineTurnOrAnalysis();
      this._showToast('Yarım kalan oyun geri yüklendi');
    }

    // =========================================================================
    // LOCAL CAREER STATISTICS (localStorage)
    // =========================================================================
    _loadCareerMatches() {
      try {
        const raw = localStorage.getItem(CAREER_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (_) {
        return [];
      }
    }

    _saveMatchToCareer(result, review) {
      if (this.aiBattle || this.isImportedPgn || this.game.getPlyCount() < 1) return;
      try {
        const matches = this._loadCareerMatches();
        const outcome = result.winner === this.humanColor ? 'win' : result.winner === 'draw' ? 'draw' : 'loss';
        const op = OpeningExplorer.identifyOpening(this.game.history);
        const acc = this.humanColor === 'w' ? review.white.accuracy : review.black.accuracy;
        matches.unshift({
          date: new Date().toLocaleDateString('tr-TR'),
          result: outcome,
          opening: op.name,
          accuracy: Number(acc.toFixed(1)),
          moves: Math.ceil(this.game.getPlyCount() / 2)
        });
        localStorage.setItem(CAREER_KEY, JSON.stringify(matches.slice(0, 50)));
      } catch (_) {}
    }

    _openCareerModal() {
      const matches = this._loadCareerMatches();
      let wins = 0;
      let draws = 0;
      let losses = 0;
      let accSum = 0;
      for (const m of matches) {
        if (m.result === 'win') wins++;
        else if (m.result === 'draw') draws++;
        else losses++;
        accSum += m.accuracy || 0;
      }
      const total = matches.length;
      this.hud.showCareerModal({
        total,
        wins,
        draws,
        losses,
        winRate: total ? (wins / total) * 100 : 0,
        avgAccuracy: total ? accSum / total : 0,
        matches
      });
    }

    _clearCareerStats() {
      try {
        localStorage.removeItem(CAREER_KEY);
      } catch (_) {}
      this._openCareerModal();
      this._showToast('Kariyer istatistikleri sıfırlandı');
    }

    _triggerEngineTurnOrAnalysis() {
      if (this.game.result || this.isImportedPgn || this.puzzleState) {
        this.hud.setAiThinking(false);
        return;
      }
      const fen = this.game.getFEN();
      const turn = this.game.getTurn();
      const isAiTurn = this.aiBattle || turn !== this.humanColor;
      const sessId = this._sessionId;

      if (isAiTurn) {
        this.hud.setAiThinking(true, turn);
        const thinkTime = this.aiBattle ? 750 : Math.max(500, 480 + this.skillLevel * 35);
        this.engine.runSearch({
          fen,
          forMove: true,
          skillLevel: this.skillLevel,
          movetime: thinkTime,
          multiPv: 3,
          onInfo: (info, infoFen) => {
            if (sessId !== this._sessionId) return;
            this._handleEngineInfo(info, infoFen);
          },
          onBestMove: (bm, finalInfo, doneFen) => {
            if (sessId !== this._sessionId) return;
            this.hud.setAiThinking(false);
            if (doneFen !== this.game.getFEN() || this.game.result || this.puzzleState || this.isImportedPgn) return;
            this._applyEngineEvalToLatestEntry(finalInfo, true);

            if (!bm) return;
            const fromSq = ChessRules.algToSq(bm.slice(0, 2));
            const toSq = ChessRules.algToSq(bm.slice(2, 4));
            const promo = bm.length > 4 ? bm[4].toLowerCase() : null;
            const delay = this.aiBattle ? 230 : 60;
            clearTimeout(this._aiMoveTimer);
            this._aiMoveTimer = setTimeout(() => {
              this._aiMoveTimer = null;
              if (
                sessId === this._sessionId &&
                doneFen === this.game.getFEN() &&
                !this.game.result &&
                !this.puzzleState &&
                !this.isImportedPgn
              ) {
                this._commitMove(fromSq, toSq, promo);
              }
            }, delay);
          }
        });
      } else {
        this.hud.setAiThinking(false);
        this.engine.runSearch({
          fen,
          forMove: false,
          movetime: 1450,
          multiPv: 3,
          onInfo: (info, infoFen) => {
            if (sessId !== this._sessionId) return;
            this._handleEngineInfo(info, infoFen);
          },
          onBestMove: (bm, finalInfo, doneFen) => {
            if (sessId !== this._sessionId || doneFen !== this.game.getFEN()) return;
            if (bm) this.latestBestMove = bm;
            if (finalInfo && finalInfo.lines) this.latestMultiPvLines = finalInfo.lines;
            this._applyEngineEvalToLatestEntry(finalInfo, true);
            this._refreshArrows();
          }
        });
      }
    }

    _handleEngineInfo(info, infoFen) {
      if (infoFen !== this.game.getFEN() || this.puzzleState) return;
      if (info.bestMove) {
        this.latestBestMove = info.bestMove;
        this.hud.updateCoachTip(ChessRules.describeMoveCoachTR(infoFen, info.bestMove));
      }
      if (info.lines && info.lines.length > 0) {
        this.latestMultiPvLines = info.lines;
      }
      if (this.viewingPly === this.game.getPlyCount()) {
        this._refreshArrows();
      }
      this.hud.updateEvaluation(info.scoreCp, info.scoreMate);
      this.hud.updateBestMoveBar({
        bestMove: info.bestMove,
        pv: info.pv,
        depth: info.depth,
        nps: info.nps,
        fen: infoFen,
        lines: info.lines
      });
      if (info.depth !== this._lastChartDepth) {
        this._lastChartDepth = info.depth;
        this._applyEngineEvalToLatestEntry(info, (info.depth || 0) >= 6);
      }
    }

    _applyEngineEvalToLatestEntry(info, allowClassify = false) {
      const entry = this.game.history[this.game.history.length - 1];
      if (!entry || !info) return;
      entry.evalCp = info.scoreCp;
      entry.evalMate = info.scoreMate;
      entry.winPct = ChessRules.cpToWinPct(info.scoreCp, info.scoreMate);

      if (allowClassify && entry.move && entry._mover) {
        const wasBest = !!(entry._preBest && entry.uci === entry._preBest);
        entry.classification = classifyMoveQuality(
          entry._preCp ?? entry.evalCp,
          entry.evalCp,
          entry._mover,
          wasBest,
          !!entry._isSac
        );
        const curPly = this.game.getPlyCount();
        if (
          entry._mover === this.humanColor &&
          !this.aiBattle &&
          !this.isImportedPgn &&
          !this.puzzleState &&
          !this.game.result &&
          (entry.classification.key === 'blunder' || entry.classification.key === 'mistake') &&
          this._lastBlunderPromptPly !== curPly
        ) {
          this._lastBlunderPromptPly = curPly;
          const label = entry.classification.key === 'blunder' ? 'Büyük Hata (??)' : 'Hata (?)';
          this.hud.showBlunderBanner(`⚠ ${entry.san || ''} • ${label}`, 6000);
        }
      }
      this.hud.updateNotationAndChart(this.game, this.viewingPly);
    }

    _undoMove() {
      if (this.puzzleState) {
        this._exitPuzzle();
        return;
      }
      const plyCount = this.game.getPlyCount();
      if (plyCount === 0 || this.isAnimating || this.isImportedPgn) return;

      const curTurn = this.game.getTurn();
      if (!this.aiBattle) {
        if (this.humanColor === 'b' && curTurn === 'b' && plyCount < 2) {
          this._showToast('Geri alınacak hamleniz yok (Beyaz açılış yaptı)');
          return;
        }
        this._sessionId++;
        this.engine.stop();
        this._clearTransientTimers();
        this.hud.setAiThinking(false);
        this.hud.hideGameOverModal();
        this.scene3d.resetAtmosphereAndCamera();

        if (curTurn === this.humanColor && plyCount >= 2) {
          this.game.undo();
          this.game.undo();
        } else {
          this.game.undo();
        }
      } else {
        this._sessionId++;
        this.engine.stop();
        this._clearTransientTimers();
        this.hud.setAiThinking(false);
        this.hud.hideGameOverModal();
        this.scene3d.resetAtmosphereAndCamera();
        this.game.undo();
      }

      this.viewingPly = this.game.getPlyCount();
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this.hud.hideBlunderBanner();
      this._syncAllToCurrentGame();
      if (this.game.getPlyCount() === 0) {
        this._clearAutosave();
      } else {
        this._saveAutosave();
      }
      this._triggerEngineTurnOrAnalysis();
      this._showToast('Hamle geri alındı');
    }

    _resignGame() {
      if (this.game.result || this.isImportedPgn || this.puzzleState) return;
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      const res = this.game.resign(this.aiBattle ? this.game.getTurn() : this.humanColor);
      this._finishGame(res);
    }

    _offerDraw() {
      if (this.game.result || this.isImportedPgn || this.puzzleState) return;
      const top = this.game.history[this.game.history.length - 1];
      const aiSign = this.humanColor === 'w' ? -1 : 1;
      const aiAdvantageCp = (top.evalCp || 0) * aiSign;
      if (this.aiBattle || (top.evalMate === null && aiAdvantageCp <= 50)) {
        this._sessionId++;
        this.engine.stop();
        this._clearTransientTimers();
        const res = this.game.agreeDraw();
        this._finishGame(res);
      } else {
        const evalStr = ChessRules.formatEvalShort(top.evalCp, top.evalMate);
        this._showToast(`Stockfish AI beraberliği reddetti (Skor: ${evalStr})`);
      }
    }

    _tickClocks() {
      const now = performance.now();
      if (this._isPaused) {
        this.lastTickMs = now;
        return;
      }
      const dt = (now - this.lastTickMs) / 1000;
      this.lastTickMs = now;

      if (this.game.result || this.isImportedPgn || this.puzzleState) return;
      if (this.game.getPlyCount() === 0 && !this.aiBattle) return;

      const turn = this.game.getTurn();
      if (turn === 'w') {
        this.whiteSeconds = Math.max(0, this.whiteSeconds - dt);
        if (this.whiteSeconds < 10 && this.whiteSeconds > 0) {
          const sec = Math.floor(this.whiteSeconds);
          if (sec !== this._lastTickSecond) {
            this._lastTickSecond = sec;
            this.sound.playTick(sec % 2 === 1);
          }
        }
        if (this.whiteSeconds <= 0) {
          this.engine.stop();
          const res = this.game.timeout('w');
          this._finishGame(res);
          return;
        }
      } else {
        this.blackSeconds = Math.max(0, this.blackSeconds - dt);
        if (this.blackSeconds < 10 && this.blackSeconds > 0) {
          const sec = Math.floor(this.blackSeconds);
          if (sec !== this._lastTickSecond) {
            this._lastTickSecond = sec;
            this.sound.playTick(sec % 2 === 1);
          }
        }
        if (this.blackSeconds <= 0) {
          this.engine.stop();
          const res = this.game.timeout('b');
          this._finishGame(res);
          return;
        }
      }
      this.hud.updateTurnAndClocks(turn, this.whiteSeconds, this.blackSeconds);
    }

    _exportPGN() {
      const elo = skillToElo(this.skillLevel);
      const humanLabel = `${this.playerName || 'OYUNCU'} (Candidate Master)`;
      const pgn = this.game.exportPGN({
        whiteName: this.aiBattle ? `STOCKFISH AI (${elo})` : (this.humanColor === 'w' ? humanLabel : `STOCKFISH AI (${elo})`),
        blackName: this.aiBattle ? `STOCKFISH AI (${elo})` : (this.humanColor === 'b' ? humanLabel : `STOCKFISH AI (${elo})`)
      });
      this.hud.downloadFile(`grandmaster-lab-v51-${Date.now()}.pgn`, pgn, 'application/x-chess-pgn');
      this._showToast('Resmi PGN Turnuva Raporu indirildi');
    }

    _exportCSV() {
      const csv = this.game.exportCSV();
      this.hud.downloadFile(`grandmaster-lab-v51-analysis-${Date.now()}.csv`, csv, 'text/csv;charset=utf-8');
      this._showToast('Hamle Analiz CSV dosyası indirildi');
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.chessApp = new GrandmasterChessLabApp();
  });
})(window);
