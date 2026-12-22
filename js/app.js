/**
 * GRANDMASTER CHESS LAB - v51.0 GRANDMASTER SUITE
 * Main Application Coordinator
 */
(function (global) {
  'use strict';

  const {
    ChessRules, OpeningExplorer, StockfishBridge, SoundEngine,
    ChessScene3D, ChessHUD, NativeBridge, PeerMultiplayer,
    TacticalPuzzles, MasterGamesLibrary, TurkishVoiceAnnouncer,
    VoiceCommandRecognizer, matchTurkishSpokenMove, MatchShareCard, skillToElo
  } = global;
  const CAREER_KEY = 'gm_chess_lab_career_v1';
  const PLAYER_NAME_KEY = 'gm_chess_lab_player_name';
  const THEME_KEY = 'gm_chess_lab_theme';
  const PIECE_STYLE_KEY = 'gm_chess_lab_piece_style';
  const CINEMATIC_KEY = 'gm_chess_lab_cinematic_mate';
  const AUTOSAVE_KEY = 'gm_chess_lab_autosave';
  const PUZZLE_STATS_KEY = 'gm_chess_lab_puzzle_stats';
  const RUSH_BEST_KEY = 'gm_chess_lab_puzzle_rush_best';
  const MISTAKES_KEY = 'gm_chess_lab_mistakes';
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
      this.voice = TurkishVoiceAnnouncer ? new TurkishVoiceAnnouncer() : null;
      this.voiceCmd = VoiceCommandRecognizer ? new VoiceCommandRecognizer() : null;

      this.skillLevel = 20;
      this.botProfile = 'gm';
      this.sidePreference = 'w';
      this.humanColor = 'w';
      this.aiBattle = false;
      this.passPlay = false;
      this.passPlayAutoRotate = true;
      this.onlineMode = false;
      this.onlineSpectator = false;
      this.isImportedPgn = false;
      this.masterGameState = null;
      this.scenario = 'classic';
      this.scenarioLabel = 'TOURNAMENT MODE';
      this.endgameIndex = 0;
      this.themeIdx = this._loadSavedThemeIdx();
      this.pieceStyle = this._loadSavedPieceStyle();
      this.blindfoldMode = false;
      this.cinematicMate = this._loadCinematicSetting();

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
      this.threatRadarOn = false;
      this.zenMode = false;
      this.rushState = null;
      this.puzzleState = null;
      this.puzzleFilter = 'all';
      this.puzzleStats = this._loadPuzzleStats();
      this.toastTimer = null;
      this._sessionId = 0;
      this._aiMoveTimer = null;
      this._puzzleResetTimer = null;
      this._isPaused = false;
      this._pendingAutosave = null;
      this._lastBlunderPromptPly = -1;
      this.playerName = this._loadPlayerName();
      this.mp = PeerMultiplayer
        ? new PeerMultiplayer({
            onStatus: (status, info) => this._handleOnlineStatus(status, info),
            onMessage: (msg) => this._handleOnlineMessage(msg),
            onGetSpectatorState: () => this._buildSpectatorSnapshot()
          })
        : null;

      this._init();
    }

    _init() {
      const container = document.getElementById('scene-container');
      try {
        if (typeof THREE !== 'undefined' && container) {
          this.scene3d = new ChessScene3D(container, {
            onSquareClick: (sq) => this._handleSquareClick(sq),
            canHoverPiece: (sq) => {
              if (this.isAnimating || this.masterGameState) return false;
              if (this.puzzleState && this.puzzleState.active) {
                if (this.puzzleState.solved) return false;
                const p = this.puzzleState.game.state.board[sq];
                return !!(p && ChessRules.pieceColor(p) === this.puzzleState.side);
              }
              if (this.game.result || this.aiBattle || this.isImportedPgn) return false;
              if (this.viewingPly !== this.game.getPlyCount()) return false;
              const turn = this.game.getTurn();
              if (this.passPlay) {
                const p = this.game.state.board[sq];
                return !!(p && ChessRules.pieceColor(p) === turn);
              }
              if (this.onlineMode) {
                if (this.onlineSpectator) return false;
                const myColor = this.mp ? this.mp.myColor : 'w';
                if (!this.mp?.isConnected() || turn !== myColor) return false;
                const p = this.game.state.board[sq];
                return !!(p && ChessRules.pieceColor(p) === myColor);
              }
              if (turn !== this.humanColor) return false;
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
        onSharePGN: () => this._sharePGN(),
        onOpenPuzzlesModal: () => this._openPuzzlesModal(),
        onFilterPuzzles: (diff) => {
          this.puzzleFilter = diff || 'all';
          this._openPuzzlesModal();
        },
        onSelectLibraryPuzzle: (id) => this._startLibraryPuzzleById(id),
        onPuzzleHint: () => this._showActivePuzzleHint(),
        onNextPuzzle: () => this._goToNextLibraryPuzzle(),
        onOpenMastersModal: () => {
          this.hud.showMastersModal(MasterGamesLibrary || []);
        },
        onSelectMasterGame: (id) => this._startMasterGame(id),
        onMasterStep: (dir) => this._stepMasterGame(dir),
        onMasterTogglePlay: () => this._toggleMasterPlay(),
        onMasterExit: () => this._exitMasterGame(),
        onTogglePassPlayRotate: () => {
          this.passPlayAutoRotate = !this.passPlayAutoRotate;
          this.hud.updatePassPlayRotateOption(this.passPlay, this.passPlayAutoRotate);
          this._showToast(this.passPlayAutoRotate ? '2 Kişi 180° Otomatik Döndürme: Açık' : '2 Kişi 180° Otomatik Döndürme: Kapalı');
        },
        onOnlineHost: () => {
          if (!this.mp) return;
          this.mp.hostRoom({ playerName: this.playerName, baseMinutes: this.baseMinutes });
        },
        onOnlineJoin: (code) => {
          if (!this.mp) return;
          this.mp.joinRoom(code, { playerName: this.playerName });
        },
        onOnlineShareCode: () => this._shareOnlineRoomCode(),
        onOnlineDisconnect: () => this._disconnectOnlineRoom(),
        onOnlineRematch: () => {
          if (this.mp?.isConnected() && !this.onlineSpectator) {
            this.mp.sendRematchRequest();
            this._showToast('🔁 Rövanş isteği gönderildi...');
          }
        },
        onOnlineSpectate: (code) => {
          if (!this.mp) return;
          this.mp.joinRoom(code, { playerName: this.playerName, spectator: true });
        },
        onOnlineReaction: (text) => {
          if (!this.mp?.isConnected()) return;
          this.mp.sendReaction(text);
          this.hud.showReactionBubble(this.playerName || 'Ben', text);
        },
        onSelectPieceStyle: (styleKey) => this._selectPieceStyle(styleKey),
        onToggleBlindfold: (force) => this._toggleBlindfoldMode(force),
        onToggleCinematicMate: () => this._toggleCinematicMate(),
        onToggleVoice: () => {
          if (!this.voice) return;
          const enabled = this.voice.toggle();
          this.hud.setVoiceToggle(enabled);
          this._showToast(enabled ? '🗣 Türkçe Sesli Spiker Açık' : '🔇 Sesli Spiker Kapalı');
        },
        onSelectVoiceUri: (uri) => {
          if (!this.voice) return;
          this.voice.setPreferredVoice(uri);
          this._showToast('Türkçe ses tercihi kaydedildi');
        },
        onTestVoice: () => {
          if (!this.voice || !this.voice.isSupported()) {
            this._showToast('Bu cihazda Web Speech API ses sentezi bulunamadı');
            return;
          }
          this.voice.testVoice();
        },
        onOpenBoardEditor: () => {
          this.hud.openBoardEditor(this.game.getFEN());
        },
        onCopyText: (txt, msg) => this._shareText(txt, msg),
        onPlayFromEditorFEN: (fen) => this._startFromCustomFEN(fen, false),
        onAnalyzeFromEditorFEN: (fen) => this._startFromCustomFEN(fen, true),
        onOpenMistakesModal: () => {
          this.hud.showMistakesModal(this._loadMistakes());
        },
        onSelectMistakeBookItem: (id) => this._startMistakeBookItem(id),
        onClearMistakes: () => {
          this._clearMistakes();
          this.hud.showMistakesModal([]);
          this._showToast('Hata Defteri temizlendi');
        },
        onToggleZenMode: () => this._toggleZenMode(),
        onVoiceCommandTrigger: () => this._triggerVoiceCommand(),
        onToggleThreatRadar: () => {
          this.threatRadarOn = !this.threatRadarOn;
          this.hud.updateThreatRadarToggle(this.threatRadarOn);
          this._refreshThreatRadar();
          this._showToast(this.threatRadarOn ? '🎯 Tehdit Radarı Açık: Boştaki taşlar işaretli' : 'Tehdit Radarı Kapalı');
        },
        onStartPuzzleRush: () => this._startPuzzleRush(),
        onShareMatchCard: () => this._shareMatchCard(),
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

      // Apply saved theme, piece style, voice, blindfold & cinematic settings
      const initTheme = THEMES[this.themeIdx] || THEMES[0];
      this.scene3d.setTheme(initTheme.key);
      this.hud.setThemeActive(initTheme.key, initTheme.label);
      this.scene3d.setPieceStyle(this.pieceStyle);
      this.hud.setPieceStyleActive(this.pieceStyle);
      this.hud.setCinematicMateToggle(this.cinematicMate);
      this.hud.setBlindfoldToggle(this.blindfoldMode, '');
      if (this.voice) {
        this.hud.setVoiceToggle(this.voice.enabled);
        this.hud.populateTurkishVoices(this.voice.getTurkishVoices(), this.voice.preferredUri);
        this.voice.onVoicesChanged = (voices) => {
          this.hud.populateTurkishVoices(voices, this.voice.preferredUri);
        };
      }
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

      // Silent offline-safe background OTA & GitHub Release update check
      setTimeout(() => {
        NativeBridge?.checkForOtaUpdate({
          canApplyImmediately: () => !this.isAnimating && this.game.getPlyCount() === 0 && !this.puzzleState,
          onStatus: (msg) => this._showToast(msg)
        });
        NativeBridge?.checkLatestReleaseInfo?.().then((relInfo) => {
          if (relInfo) this.hud.showUpdateBanner(relInfo);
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
      if (this.masterGameState && this.masterGameState.timer) {
        clearInterval(this.masterGameState.timer);
        this.masterGameState.timer = null;
        this.masterGameState.playing = false;
      }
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

      // Exit AI Battle / PGN / Pass&Play / Online cleanly and start fresh match with selected side
      const targetScen = (this.aiBattle || this.passPlay || this.onlineMode) ? 'classic' : this.scenario;
      if (this.aiBattle || this.passPlay || this.onlineMode) {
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
      if (!this.passPlay && !this.onlineMode) {
        this.hud.updatePlayersForMode(this.aiBattle, elo, this.humanColor);
      }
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
      if (scen !== 'online' && this.onlineMode) {
        this.onlineMode = false;
        this.mp?.disconnect(true);
        this.hud.updateOnlineStatusUI('idle', {});
      }
      this._clearAutosave();
      this.hud.hideBlunderBanner();
      this._lastBlunderPromptPly = -1;
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.puzzleState = null;
      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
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
      this.passPlay = false;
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
      } else if (scen === 'pass_play') {
        this.aiBattle = false;
        this.passPlay = true;
        this.scenarioLabel = 'PASS & PLAY (2 KİŞİ)';
        this._setTimeControl(10);
        this._showToast('👥 2 Kişilik Mod: Aynı telefonda karşılıklı oyun!');
      }

      this.game.reset(fen);
      this.viewingPly = 0;
      this.lastTickMs = performance.now();

      const wantFlip = !this.aiBattle && !this.passPlay && this.humanColor === 'b';
      this.scene3d.setFlipped(wantFlip);
      this.hud.setBoardFlipped(wantFlip);
      this.hud.updatePassPlayRotateOption(this.passPlay, this.passPlayAutoRotate);
      document.querySelectorAll('.scenario-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.scenario === scen);
      });

      this.hud.updateEngineStatus({
        mode: this.engine.engineMode,
        skill: this.skillLevel,
        elo: skillToElo(this.skillLevel),
        scenarioLabel: this.scenarioLabel
      });
      if (this.passPlay) {
        this.hud.setPassPlayPlayers('1. Oyuncu (Beyaz)', '2. Oyuncu (Siyah)');
      } else {
        this.hud.updatePlayersForMode(this.aiBattle, skillToElo(this.skillLevel), this.humanColor);
      }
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

      if (this.onlineMode) {
        this.onlineMode = false;
        this.mp?.disconnect(true);
        this.hud.updateOnlineStatusUI('idle', {});
      }
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.puzzleState = null;
      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
      this.hud.setPuzzleBanner(false);
      this.aiBattle = false;
      this.passPlay = false;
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
      this._refreshThreatRadar();
      this._refreshArrows();
      this.hud.updateTurnAndClocks(this.game.getTurn(), this.whiteSeconds, this.blackSeconds);
      this.hud.updateEvaluation(topEntry.evalCp, topEntry.evalMate);
      this.hud.updateCapturedStrips(topEntry.capturedWhite, topEntry.capturedBlack);
      this.hud.updateOpening(OpeningExplorer.identifyOpening(this.game.history.slice(0, this.viewingPly + 1)));
      this.hud.updateNotationAndChart(this.game, this.viewingPly);
    }

    _refreshThreatRadar() {
      const state = this.puzzleState ? this.puzzleState.game.state : this.game.history[this.viewingPly]?.state;
      if (!state || !this.threatRadarOn || typeof ChessRules.computeHangingSquares !== 'function') {
        this.scene3d.setThreatRadar([], false);
        return;
      }
      const hanging = ChessRules.computeHangingSquares(state);
      this.scene3d.setThreatRadar(hanging, true);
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
          if (this.masterGameState) {
            this.hud.setMasterPlaybackBar(true, this.masterGameState.meta.title, this.masterGameState.playing, `${this.viewingPly}/${this.game.getPlyCount()}`);
          }
          if (this.isImportedPgn) this._analyzeCurrentViewedPosition();
          return;
        }
      }

      this._syncAllToCurrentGame();
      if (this.masterGameState) {
        this.hud.setMasterPlaybackBar(true, this.masterGameState.meta.title, this.masterGameState.playing, `${this.viewingPly}/${this.game.getPlyCount()}`);
      }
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
        if (ps.mode === 'library' || ps.mode === 'rush') {
          const isRush = ps.mode === 'rush';
          const expectedUci = ps.solutionMoves[ps.stepIdx];
          const isMateWin = ps.game.result && ps.game.result.status === 'checkmate';
          if (playedUci === expectedUci || (isMateWin && ps.stepIdx >= ps.solutionMoves.length - 1)) {
            ps.stepIdx++;
            if (ps.stepIdx >= ps.solutionMoves.length || isMateWin) {
              if (isRush && this.rushState?.active) {
                this._onRushPuzzleSolved(res.move);
              } else {
                this._markPuzzleSolved(res.move);
              }
            } else {
              const replyUci = ps.solutionMoves[ps.stepIdx];
              ps.stepIdx++;
              this._puzzleResetTimer = setTimeout(() => {
                if (this.puzzleState !== ps || !ps.active) return;
                const replyRes = ps.game.makeUciMove(replyUci);
                if (replyRes) {
                  this.scene3d.animateMove(replyRes.move, () => {
                    this.sound.playMove(false);
                    this._refreshCheckHighlight(ps.game.state);
                    this.hud.setPuzzleBanner(true, `🧩 ${ps.title} — Devam hamlesini bulun`, {
                      streak: this.puzzleStats.streak,
                      isRush,
                      rushScore: this.rushState?.score,
                      rushLives: this.rushState?.lives,
                      rushSec: this.rushState?.timeLeft,
                      hasHint: !isRush && !!ps.hint,
                      showNext: false
                    });
                  });
                }
              }, 260);
            }
          } else {
            NativeBridge?.hapticSelect();
            if (isRush && this.rushState?.active) {
              this.rushState.lives = Math.max(0, this.rushState.lives - 1);
              if (this.rushState.lives <= 0) {
                this._finishPuzzleRush('3 yanlış hakkı doldu!');
                return;
              }
              this._showToast(`❌ Yanlış! Kalan can: ${'❤️'.repeat(this.rushState.lives)}`);
              const preStepFen = ps.game.history[ps.game.history.length - 2]?.fen || ps.preFen;
              const curPs = ps;
              clearTimeout(this._puzzleResetTimer);
              this._puzzleResetTimer = setTimeout(() => {
                this._puzzleResetTimer = null;
                if (this.puzzleState !== curPs || !curPs.active || !this.rushState?.active) return;
                curPs.game = new ChessRules.ChessGame(preStepFen);
                this.scene3d.syncBoard(curPs.game.state.board, [], []);
                this._refreshCheckHighlight(curPs.game.state);
                this.hud.setPuzzleBanner(true, `⚡ PUZZLE RUSH: ${curPs.title}`, {
                  isRush: true,
                  rushScore: this.rushState.score,
                  rushLives: this.rushState.lives,
                  rushSec: this.rushState.timeLeft,
                  hasHint: false,
                  showNext: false
                });
              }, 480);
              return;
            }
            ps.hadError = true;
            this.puzzleStats.streak = 0;
            this._savePuzzleStats();
            this._showToast('❌ Tekrar dene — yanlış hamle!');
            const preStepFen = ps.game.history[ps.game.history.length - 2]?.fen || ps.preFen;
            const curPs = ps;
            clearTimeout(this._puzzleResetTimer);
            this._puzzleResetTimer = setTimeout(() => {
              this._puzzleResetTimer = null;
              if (this.puzzleState !== curPs || !curPs.active) return;
              curPs.game = new ChessRules.ChessGame(preStepFen);
              this.scene3d.syncBoard(curPs.game.state.board, [], []);
              this._refreshCheckHighlight(curPs.game.state);
              this.hud.setPuzzleBanner(true, `🧩 ${curPs.title} (${curPs.difficulty})`, {
                streak: this.puzzleStats.streak,
                hasHint: !!curPs.hint,
                showNext: false
              });
            }, 600);
          }
          return;
        }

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
      NativeBridge?.hapticCheckmate(true);
      if (this.puzzleState.game?.result?.status === 'checkmate') {
        const kSq = this.puzzleState.game.getKingSquare(this.puzzleState.game.getTurn());
        this.scene3d.triggerCheckmateCamera(kSq);
      }
      if (this.puzzleState.mode === 'mistake_book') {
        if (this.puzzleState.mistakeId) {
          this._removeMistakeById(this.puzzleState.mistakeId);
        }
        this.scene3d.setArrows(move, this.puzzleState.bestMoveUci);
        this.hud.setPuzzleBanner(true, '✅ Hata Düzeltildi! Defterden kaldırıldı.', {
          streak: this.puzzleStats.streak || 0,
          hasHint: false,
          showNext: false
        });
        this._showToast('✅ Hata Düzeltildi! Hata Defteri güncellendi.');
        return;
      }
      if (this.puzzleState.mode === 'library') {
        if (!this.puzzleState.hadError) {
          this.puzzleStats.streak = (this.puzzleStats.streak || 0) + 1;
        } else {
          this.puzzleStats.streak = Math.max(1, this.puzzleStats.streak || 0);
        }
        this.puzzleStats.bestStreak = Math.max(this.puzzleStats.bestStreak || 0, this.puzzleStats.streak);
        this.puzzleStats.solvedIds[this.puzzleState.id] = true;
        this._savePuzzleStats();
        this.scene3d.setArrows(move, null);
        this.hud.setPuzzleBanner(
          true,
          `🎉 Doğru Çözüm! Seri: ${this.puzzleStats.streak}`,
          { streak: this.puzzleStats.streak, hasHint: false, showNext: true }
        );
        this._showToast(`🎉 Tebrikler! Bulmaca Serisi: 🔥 ${this.puzzleStats.streak}`);
        return;
      }
      this.scene3d.setArrows(move, this.puzzleState.bestMoveUci);
      this.hud.setPuzzleBanner(true, '✅ TEBRİKLER! En iyi hamleyi buldunuz! (Çıkış ile maça dönün)');
      this._showToast('🎉 TEBRİKLER! Stockfish ile aynı en iyi hamleyi buldunuz!');
    }

    _exitPuzzle() {
      if (!this.puzzleState && !this.rushState) return;
      this.rushState = null;
      this._sessionId++;
      this._clearTransientTimers();
      this.puzzleState = null;
      this.hud.setPuzzleBanner(false);
      this.scene3d.resetAtmosphereAndCamera();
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

      if (this.masterGameState) return;
      if (this.game.result || this.aiBattle || this.isImportedPgn) return;
      if (this.viewingPly !== this.game.getPlyCount()) {
        this._showToast('Canlı tahtaya dönülüyor...');
        this._inspectPly(this.game.getPlyCount());
        return;
      }
      const turn = this.game.getTurn();
      const activeControlColor = this.passPlay
        ? turn
        : this.onlineMode
          ? (!this.onlineSpectator && this.mp?.isConnected() && turn === this.mp.myColor ? this.mp.myColor : null)
          : (turn === this.humanColor ? this.humanColor : null);
      if (!activeControlColor) return;

      if (this.selectedSq >= 0) {
        const match = this.legalMovesForSelected.find((m) => m.to === sq);
        if (match) {
          if (match.promotion) {
            this.pendingPromotion = { from: this.selectedSq, to: sq };
            this.hud.showPromotionModal();
            return;
          }
          this._commitMove(this.selectedSq, sq, null, false);
          return;
        }
      }

      const piece = this.game.state.board[sq];
      if (piece && ChessRules.pieceColor(piece) === activeControlColor) {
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
        this._commitMove(from, to, pieceType, false);
      }
    }

    _commitMove(fromSq, toSq, promotion, isRemote = false) {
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

        this.voice?.announceMove(move.san);
        if (this.blindfoldMode) {
          this.hud.setBlindfoldToggle(true, move.san);
        }

        if (res.gameOver) {
          this._finishGame(res.gameOver);
        } else {
          if (this.passPlay && this.passPlayAutoRotate) {
            const flipTarget = this.game.getTurn() === 'b';
            setTimeout(() => {
              if (sessId !== this._sessionId || !this.passPlay || this.game.result) return;
              this.scene3d.setFlipped(flipTarget);
              this.hud.setBoardFlipped(flipTarget);
            }, 220);
          }
          this._triggerEngineTurnOrAnalysis();
        }
      }, isCheck);

      if (this.onlineMode && !isRemote && this.mp?.isConnected()) {
        this.mp.sendMove({
          uci: move.uci,
          from: move.from,
          to: move.to,
          promotion: move.promotion,
          whiteSeconds: this.whiteSeconds,
          blackSeconds: this.blackSeconds
        });
      }

      if (mover === this.humanColor) {
        this.hud.hideBlunderBanner();
      }
      this._refreshCheckHighlight(this.game.state, !!(res.gameOver && res.gameOver.status === 'checkmate'));
      this._refreshHeatmap();
      this._refreshThreatRadar();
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
      const isWin = this.passPlay
        ? result.winner === 'w' || result.winner === 'b'
        : this.onlineMode
          ? result.winner === (this.mp?.myColor || 'w')
          : result.winner === this.humanColor;
      this.sound.playGameEnd(isWin);
      if (result.status === 'checkmate') {
        NativeBridge?.hapticCheckmate(isWin);
        if (this.cinematicMate) {
          this.scene3d.triggerCheckmateCamera(this.game.getKingSquare(this.game.getTurn()));
        }
      }
      const review = this._computeGameReview(result);
      this._lastGameReview = review;
      this._lastGameResult = result;
      if (!this.passPlay && !this.onlineMode) {
        this._saveMatchToCareer(result, review);
      }
      this.hud.showGameOverModal(result, review, this.game.history, { isOnline: this.onlineMode });
    }

    _computeGameReview(result = null) {
      const PIECE_MAT = { P: 1, N: 3, B: 3, R: 5, Q: 9 };
      const countBoardMaterial = (board) => {
        let sum = 0;
        for (let i = 0; i < 64; i++) {
          const p = board[i];
          if (p) sum += PIECE_MAT[p.toUpperCase()] || 0;
        }
        return sum;
      };
      const accFromLosses = (arr) => {
        if (!arr.length) return null;
        const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
        return Math.max(0, Math.min(99.9, 103.1668 * Math.exp(-0.004354 * avg) - 3.1669));
      };

      const calcSide = (isWhiteSide) => {
        const losses = [];
        const counts = { brilliant: 0, best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
        const phaseLosses = { opening: [], middlegame: [], endgame: [] };
        const phaseErrs = { opening: 0, middlegame: 0, endgame: 0 };
        for (let i = 1; i < this.game.history.length; i++) {
          const isW = i % 2 === 1;
          if (isW !== isWhiteSide) continue;
          const entry = this.game.history[i];
          const cl = entry.classification;
          const lossVal = cl ? Math.min(400, cl.cpLoss || 0) : 15;
          losses.push(lossVal);
          if (cl && counts[cl.key] !== undefined) counts[cl.key]++;
          else counts.best++;

          const matTotal = entry.state?.board ? countBoardMaterial(entry.state.board) : 40;
          const phKey = i <= 20 ? 'opening' : matTotal < 26 ? 'endgame' : 'middlegame';
          phaseLosses[phKey].push(lossVal);
          if (cl && (cl.key === 'mistake' || cl.key === 'blunder')) {
            phaseErrs[phKey]++;
          }
        }
        const avgAcpl = losses.length ? losses.reduce((a, b) => a + b, 0) / losses.length : 10;
        const rawAcc = 103.1668 * Math.exp(-0.004354 * avgAcpl) - 3.1669;
        return {
          accuracy: Math.max(0, Math.min(99.9, rawAcc)),
          avgAcpl,
          counts,
          phaseErrs,
          phases: {
            opening: accFromLosses(phaseLosses.opening),
            middlegame: accFromLosses(phaseLosses.middlegame),
            endgame: accFromLosses(phaseLosses.endgame)
          }
        };
      };

      const white = calcSide(true);
      const black = calcSide(false);
      const humanIsWhite = this.humanColor === 'w';
      const humanStats = humanIsWhite ? white : black;

      // Estimated Performance ELO blending accuracy, ACPL, opponent ELO & outcome
      const oppElo = this.passPlay || this.onlineMode ? 1500 : skillToElo(this.skillLevel);
      const basePerf = 2850 - humanStats.avgAcpl * 10.5;
      const blendedElo = basePerf * 0.65 + oppElo * 0.35;
      const resultBonus = result
        ? (result.winner === this.humanColor ? 110 : result.winner === 'draw' ? 0 : -110)
        : 0;
      const estElo = Math.max(450, Math.min(2900, Math.round((blendedElo + resultBonus) / 10) * 10));
      const perfTitle = estElo >= 2400
        ? 'Büyükusta Formu'
        : estElo >= 2100
          ? 'Uluslararası Usta'
          : estElo >= 1800
            ? 'Usta Adayı'
            : estElo >= 1350
              ? 'Kulüp Ustası'
              : 'Gelişen Oyuncu';

      // Constructive Turkish Coach Phase Summary
      const phaseLabels = [
        { k: 'opening', name: 'Açılışta', errName: 'açılışta' },
        { k: 'middlegame', name: 'Oyun ortasında', errName: 'oyun ortasında' },
        { k: 'endgame', name: 'Oyun sonunda', errName: 'oyun sonunda' }
      ].filter((p) => typeof humanStats.phases[p.k] === 'number');

      let summary = 'Maç boyunca dengeli bir pozisyonel disiplin sergiledin.';
      if (phaseLabels.length >= 2) {
        const sorted = phaseLabels.slice().sort((a, b) => humanStats.phases[b.k] - humanStats.phases[a.k]);
        const bestPh = sorted[0];
        const worstPh = sorted[sorted.length - 1];
        const worstErrCount = humanStats.phaseErrs[worstPh.k] || 0;
        const bestVal = humanStats.phases[bestPh.k].toFixed(0);
        if (worstErrCount > 0) {
          summary = `${bestPh.name} %${bestVal} ile çok sağlamdın; ancak ${worstPh.errName} ${worstErrCount} taktik fırsat kaçtı.`;
        } else {
          summary = `${bestPh.name} %${bestVal} doğruluğa ulaştın ve kritik hata yapmadan oynadın.`;
        }
      } else if (phaseLabels.length === 1) {
        const p = phaseLabels[0];
        summary = `${p.name} %${humanStats.phases[p.k].toFixed(0)} doğruluk oranıyla oynadın.`;
      }

      return {
        white,
        black,
        perf: {
          elo: estElo,
          title: perfTitle,
          phases: humanStats.phases,
          summary
        }
      };
    }

    // =========================================================================
    // AUTOSAVE & RESUME UNFINISHED MATCH (localStorage)
    // =========================================================================
    _saveAutosave() {
      if (this.game.result || this.aiBattle || this.passPlay || this.onlineMode || this.isImportedPgn || this.puzzleState) return;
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
      const isAiTurn = !this.passPlay && !this.onlineMode && (this.aiBattle || turn !== this.humanColor);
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
          !this.passPlay &&
          !this.onlineMode &&
          !this.isImportedPgn &&
          !this.puzzleState &&
          !this.game.result &&
          (entry.classification.key === 'blunder' || entry.classification.key === 'mistake') &&
          this._lastBlunderPromptPly !== curPly
        ) {
          this._lastBlunderPromptPly = curPly;
          const label = entry.classification.key === 'blunder' ? 'Büyük Hata (??)' : 'Hata (?)';
          this.hud.showBlunderBanner(`⚠ ${entry.san || ''} • ${label}`, 6000);
          const preEntry = this.game.history[curPly - 1];
          if (preEntry && entry._preBest) {
            this._saveMistakeEntry({
              preFen: preEntry.fen,
              fen: entry.fen,
              playedMove: entry.uci,
              playedSan: entry.san,
              bestMove: entry._preBest,
              cpLoss: Math.round(entry.classification.cpLoss || 0)
            });
          }
        }
      }
      this.hud.updateNotationAndChart(this.game, this.viewingPly);
    }

    _undoMove() {
      if (this.onlineMode) {
        this._showToast('🌐 Online maçta hamle geri alınamaz');
        return;
      }
      if (this.puzzleState) {
        this._exitPuzzle();
        return;
      }
      const plyCount = this.game.getPlyCount();
      if (plyCount === 0 || this.isAnimating || this.isImportedPgn) return;

      const curTurn = this.game.getTurn();
      if (!this.aiBattle && !this.passPlay) {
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
      if (this.rushState && this.rushState.active) {
        const dtRush = Math.max(0, (now - this.rushState.lastMs) / 1000);
        this.rushState.lastMs = now;
        this.rushState.timeLeft = Math.max(0, this.rushState.timeLeft - dtRush);
        const ps = this.puzzleState;
        this.hud.setPuzzleBanner(true, `⚡ PUZZLE RUSH: ${ps?.title || ''}`, {
          isRush: true,
          rushScore: this.rushState.score,
          rushLives: this.rushState.lives,
          rushSec: this.rushState.timeLeft,
          hasHint: false,
          showNext: false
        });
        if (this.rushState.timeLeft <= 0) {
          this._finishPuzzleRush('3 dakikalık süre doldu!');
        }
        return;
      }

      if (this.game.result || this.isImportedPgn || this.puzzleState) return;
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      const loserColor = this.onlineMode
        ? (this.mp?.myColor || 'w')
        : this.passPlay || this.aiBattle
          ? this.game.getTurn()
          : this.humanColor;
      if (this.onlineMode && this.mp?.isConnected()) {
        this.mp.sendResign();
      }
      const res = this.game.resign(loserColor);
      this._finishGame(res);
    }

    _offerDraw() {
      if (this.rushState && this.rushState.active) {
        const dtRush = Math.max(0, (now - this.rushState.lastMs) / 1000);
        this.rushState.lastMs = now;
        this.rushState.timeLeft = Math.max(0, this.rushState.timeLeft - dtRush);
        const ps = this.puzzleState;
        this.hud.setPuzzleBanner(true, `⚡ PUZZLE RUSH: ${ps?.title || ''}`, {
          isRush: true,
          rushScore: this.rushState.score,
          rushLives: this.rushState.lives,
          rushSec: this.rushState.timeLeft,
          hasHint: false,
          showNext: false
        });
        if (this.rushState.timeLeft <= 0) {
          this._finishPuzzleRush('3 dakikalık süre doldu!');
        }
        return;
      }

      if (this.game.result || this.isImportedPgn || this.puzzleState) return;
      if (this.onlineMode && this.mp?.isConnected()) {
        this.mp.sendDrawOffer();
        this._showToast('🌐 Rakibe beraberlik teklifi gönderildi');
        return;
      }
      if (this.passPlay) {
        this._sessionId++;
        this.engine.stop();
        this._clearTransientTimers();
        const res = this.game.agreeDraw();
        this._finishGame(res);
        return;
      }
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

      if (this.rushState && this.rushState.active) {
        const dtRush = Math.max(0, (now - this.rushState.lastMs) / 1000);
        this.rushState.lastMs = now;
        this.rushState.timeLeft = Math.max(0, this.rushState.timeLeft - dtRush);
        const ps = this.puzzleState;
        this.hud.setPuzzleBanner(true, `⚡ PUZZLE RUSH: ${ps?.title || ''}`, {
          isRush: true,
          rushScore: this.rushState.score,
          rushLives: this.rushState.lives,
          rushSec: this.rushState.timeLeft,
          hasHint: false,
          showNext: false
        });
        if (this.rushState.timeLeft <= 0) {
          this._finishPuzzleRush('3 dakikalık süre doldu!');
        }
        return;
      }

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
            if (!this.passPlay && this.humanColor === 'w') NativeBridge?.hapticSelect();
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
            if (!this.passPlay && this.humanColor === 'b') NativeBridge?.hapticSelect();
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
      const pgn = this._buildCurrentPGN();
      this.hud.downloadFile(`grandmaster-lab-${Date.now()}.pgn`, pgn, 'application/x-chess-pgn');
      this._showToast('Resmi PGN Turnuva Raporu indirildi');
    }

    _buildCurrentPGN() {
      const elo = skillToElo(this.skillLevel);
      const humanLabel = `${this.playerName || 'OYUNCU'}`;
      let whiteName = humanLabel;
      let blackName = `STOCKFISH AI (${elo})`;
      if (this.aiBattle) {
        whiteName = `STOCKFISH AI (${elo})`;
      } else if (this.passPlay) {
        whiteName = '1. Oyuncu (Beyaz)';
        blackName = '2. Oyuncu (Siyah)';
      } else if (this.onlineMode && this.mp) {
        whiteName = this.mp.myColor === 'w' ? humanLabel : this.mp.opponentName;
        blackName = this.mp.myColor === 'b' ? humanLabel : this.mp.opponentName;
      } else if (this.humanColor === 'b') {
        whiteName = `STOCKFISH AI (${elo})`;
        blackName = humanLabel;
      }
      return this.game.exportPGN({ whiteName, blackName });
    }

    async _shareText(text, fallbackToast = 'Panoya kopyalandı!') {
      try {
        if (global.navigator && typeof global.navigator.share === 'function') {
          await global.navigator.share({
            title: 'Grandmaster Chess Lab',
            text
          });
          return true;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
      }
      try {
        if (global.navigator?.clipboard?.writeText) {
          await global.navigator.clipboard.writeText(text);
          this._showToast(fallbackToast);
          return true;
        }
      } catch (_) {}
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        this._showToast(fallbackToast);
        return true;
      } catch (_) {
        this._showToast('Paylaşım desteklenmiyor');
        return false;
      }
    }

    _sharePGN() {
      const pgn = this._buildCurrentPGN();
      this._shareText(pgn, '📤 PGN panoya kopyalandı!');
    }

    // =========================================================================
    // ONLINE P2P MULTIPLAYER (PeerJS WebRTC)
    // =========================================================================
    _shareOnlineRoomCode() {
      if (!this.mp || !this.mp.roomCode) return;
      const msg = `Grandmaster Chess Lab Online Maç Daveti!\nOda Kodu: ${this.mp.roomCode}`;
      this._shareText(msg, `📋 Oda kodu kopyalandı: ${this.mp.roomCode}`);
    }

    _disconnectOnlineRoom() {
      this.onlineMode = false;
      this.mp?.disconnect(false);
      this.hud.updateOnlineStatusUI('idle', {});
      this._showToast('Online odadan ayrıldınız');
    }

    _handleOnlineStatus(status, info) {
      this.hud.updateOnlineStatusUI(status, info);
      if (status === 'error') {
        this._showToast(`🌐 ${info.detail || 'Bağlantı hatası'}`);
      } else if (status === 'reconnecting') {
        this._showToast('🌐 Bağlantı koptu, yeniden bağlanıyor...');
      } else if (status === 'connected') {
        this._startOnlineMatch(info);
      }
    }

    _handleOnlineMessage(msg) {
      if (!msg || !msg.type) return;
      if (msg.type === 'reaction') {
        if (msg.text) {
          this.hud.showReactionBubble(msg.sender || 'Rakip', msg.text);
        }
      } else if (msg.type === 'spectator_sync') {
        this._applySpectatorSnapshot(msg);
      } else if (msg.type === 'hello') {
        if (this.mp?.isSpectator || msg.spectator) {
          this._showToast(`👁 ${msg.name || 'İzleyici'} odaya katıldı`);
          return;
        }
        const myColor = this.mp?.myColor || 'w';
        if (this.mp?.role === 'guest' && typeof msg.baseMinutes === 'number' && msg.baseMinutes > 0 && this.game.getPlyCount() === 0) {
          this._setTimeControl(msg.baseMinutes);
        }
        this.hud.setOnlinePlayers({
          myColor,
          myName: this.playerName || 'OYUNCU',
          opponentName: this.mp?.opponentName || 'Rakip',
          roomCode: this.mp?.roomCode || ''
        });
        this.hud.updateOnlineStatusUI('connected', {
          roomCode: this.mp?.roomCode || '',
          opponentName: this.mp?.opponentName || 'Rakip',
          role: this.mp?.role,
          detail: `Bağlı • Rakip: ${this.mp?.opponentName || 'Rakip'}`
        });
        this._showToast(`🌐 ${this.mp?.opponentName || 'Rakip'} odaya katıldı!`);
      } else if (msg.type === 'move') {
        if (!this.onlineMode || this.game.result) return;
        const fromSq = typeof msg.from === 'number' ? msg.from : ChessRules.algToSq(String(msg.uci || '').slice(0, 2));
        const toSq = typeof msg.to === 'number' ? msg.to : ChessRules.algToSq(String(msg.uci || '').slice(2, 4));
        const promo = msg.promotion || (msg.uci && msg.uci.length > 4 ? msg.uci[4].toLowerCase() : null);
        if (typeof msg.whiteSeconds === 'number') this.whiteSeconds = msg.whiteSeconds;
        if (typeof msg.blackSeconds === 'number') this.blackSeconds = msg.blackSeconds;
        this._commitMove(fromSq, toSq, promo, true);
      } else if (msg.type === 'resign') {
        if (!this.onlineMode || this.game.result) return;
        const oppColor = this.mp?.myColor === 'w' ? 'b' : 'w';
        const res = this.game.resign(oppColor);
        this._finishGame(res);
      } else if (msg.type === 'draw_offer') {
        if (!this.onlineMode || this.game.result) return;
        const accept = global.confirm(`${this.mp?.opponentName || 'Rakip'} beraberlik teklif ediyor. Kabul ediyor musunuz?`);
        this.mp?.sendDrawResponse(accept);
        if (accept) {
          const res = this.game.agreeDraw();
          this._finishGame(res);
        }
      } else if (msg.type === 'draw_response') {
        if (msg.accepted && !this.game.result) {
          const res = this.game.agreeDraw();
          this._finishGame(res);
        } else if (!msg.accepted) {
          this._showToast('Rakip beraberlik teklifini reddetti');
        }
      } else if (msg.type === 'rematch_request') {
        const accept = global.confirm(`${this.mp?.opponentName || 'Rakip'} rövanş maçı istiyor. Kabul edilsin mi?`);
        if (accept && this.mp) {
          this.mp.myColor = this.mp.myColor === 'w' ? 'b' : 'w';
          this.mp.sendRematchAccept();
          this._startOnlineMatch({ myColor: this.mp.myColor, opponentName: this.mp.opponentName, roomCode: this.mp.roomCode });
        }
      } else if (msg.type === 'rematch_accept') {
        if (this.mp) {
          this.mp.myColor = this.mp.myColor === 'w' ? 'b' : 'w';
          this._startOnlineMatch({ myColor: this.mp.myColor, opponentName: this.mp.opponentName, roomCode: this.mp.roomCode });
        }
      }
    }

    _startOnlineMatch(info = {}) {
      this._clearAutosave();
      this.hud.hideOnlineModal();
      this.hud.hideGameOverModal();
      this.hud.hideBlunderBanner();
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.puzzleState = null;
      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
      this.hud.setPuzzleBanner(false);
      this.isImportedPgn = false;
      this.aiBattle = false;
      this.passPlay = false;
      this.onlineMode = true;
      this.onlineSpectator = !!(this.mp && this.mp.isSpectator);
      this.scenario = 'online';
      this.scenarioLabel = this.onlineSpectator
        ? `İZLEYİCİ • ${info.roomCode || this.mp?.roomCode || 'P2P'}`
        : `ONLINE • ${info.roomCode || this.mp?.roomCode || 'P2P'}`;

      const myColor = this.onlineSpectator ? 'w' : (info.myColor || this.mp?.myColor || 'w');
      this.humanColor = myColor;
      this.game.reset(ChessRules.START_FEN);
      this.viewingPly = 0;
      this._setTimeControl(this.baseMinutes || 10);
      this.lastTickMs = performance.now();

      const wantFlip = !this.onlineSpectator && myColor === 'b';
      this.scene3d.setFlipped(wantFlip);
      this.hud.setBoardFlipped(wantFlip);
      this.hud.updatePassPlayRotateOption(false, false);
      if (this.onlineSpectator) {
        this.hud.setPassPlayPlayers('Beyaz Oyuncu', 'Siyah Oyuncu');
      } else {
        this.hud.setOnlinePlayers({
          myColor,
          myName: this.playerName || 'OYUNCU',
          opponentName: info.opponentName || this.mp?.opponentName || 'Rakip',
          roomCode: info.roomCode || this.mp?.roomCode || ''
        });
      }
      this.hud.updateEngineStatus({
        mode: this.engine.engineMode,
        skill: this.skillLevel,
        elo: skillToElo(this.skillLevel),
        scenarioLabel: this.scenarioLabel
      });
      this.scene3d.resetAtmosphereAndCamera();
      this._syncAllToCurrentGame();
      this._triggerEngineTurnOrAnalysis();
    }

    _buildSpectatorSnapshot() {
      const moves = [];
      for (let i = 1; i < this.game.history.length; i++) {
        moves.push(this.game.history[i].uci);
      }
      return {
        startFen: this.game.history[0]?.fen || ChessRules.START_FEN,
        moves,
        whiteSeconds: this.whiteSeconds,
        blackSeconds: this.blackSeconds,
        whiteName: this.playerName || 'Beyaz',
        blackName: this.mp?.opponentName || 'Siyah',
        roomCode: this.mp?.roomCode || ''
      };
    }

    _applySpectatorSnapshot(snap) {
      if (!snap) return;
      this.game.reset(snap.startFen || ChessRules.START_FEN);
      if (Array.isArray(snap.moves)) {
        for (const uci of snap.moves) {
          this.game.makeUciMove(uci);
        }
      }
      if (typeof snap.whiteSeconds === 'number') this.whiteSeconds = snap.whiteSeconds;
      if (typeof snap.blackSeconds === 'number') this.blackSeconds = snap.blackSeconds;
      this.viewingPly = this.game.getPlyCount();
      this.hud.setPassPlayPlayers(snap.whiteName || 'Beyaz', snap.blackName || 'Siyah');
      this._syncAllToCurrentGame();
      this._showToast(`👁 Canlı maç senkronize edildi (${this.viewingPly} hamle)`);
    }

    // =========================================================================
    // PIECE STYLE, BLINDFOLD, CINEMATIC MATE, BOARD EDITOR & MISTAKE NOTEBOOK
    // =========================================================================
    _loadSavedPieceStyle() {
      try {
        const s = localStorage.getItem(PIECE_STYLE_KEY);
        return s === 'matte_marble' || s === 'gold_bronze' ? s : 'staunton';
      } catch (_) {
        return 'staunton';
      }
    }

    _selectPieceStyle(styleKey) {
      const s = styleKey === 'matte_marble' || styleKey === 'gold_bronze' ? styleKey : 'staunton';
      this.pieceStyle = s;
      try { localStorage.setItem(PIECE_STYLE_KEY, s); } catch (_) {}
      this.scene3d.setPieceStyle(s);
      this.hud.setPieceStyleActive(s);
      const labelMap = { staunton: 'Klasik Staunton', matte_marble: 'Mat Mermer', gold_bronze: 'Altın / Koyu Bronz' };
      this._showToast(`Taş Tasarımı: ${labelMap[s]}`);
    }

    _loadCinematicSetting() {
      try {
        const raw = localStorage.getItem(CINEMATIC_KEY);
        return raw === null ? true : raw === 'true';
      } catch (_) {
        return true;
      }
    }

    _toggleCinematicMate() {
      this.cinematicMate = !this.cinematicMate;
      try { localStorage.setItem(CINEMATIC_KEY, String(this.cinematicMate)); } catch (_) {}
      this.hud.setCinematicMateToggle(this.cinematicMate);
      this._showToast(this.cinematicMate ? '🎬 Sinematik Mat Kamerası Açık' : 'Sinematik Mat Kamerası Kapalı');
    }

    _toggleBlindfoldMode(force) {
      this.blindfoldMode = force !== undefined ? !!force : !this.blindfoldMode;
      this.scene3d.setBlindfoldMode(this.blindfoldMode);
      const top = this.game.history[this.viewingPly];
      this.hud.setBlindfoldToggle(this.blindfoldMode, top?.san || '');
      this._showToast(this.blindfoldMode ? '🙈 Körleme Modu Açık — Taşlar gizlendi' : '👁 Körleme Modu Kapalı — Taşlar görünüyor');
    }

    _startFromCustomFEN(fen, analyzeOnly = false) {
      if (this.onlineMode) {
        this.onlineMode = false;
        this.onlineSpectator = false;
        this.mp?.disconnect(true);
        this.hud.updateOnlineStatusUI('idle', {});
      }
      this._clearAutosave();
      this.hud.hideBlunderBanner();
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.puzzleState = null;
      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
      this.hud.setPuzzleBanner(false);
      this.hud.hideGameOverModal();

      this.aiBattle = false;
      this.passPlay = false;
      this.isImportedPgn = !!analyzeOnly;
      this.scenario = 'custom_fen';
      this.scenarioLabel = analyzeOnly ? 'POZİSYON ANALİZİ' : 'ÖZEL POZİSYON VS SF';
      this.game.reset(fen);
      this.viewingPly = 0;
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this._setTimeControl(10);
      this.lastTickMs = performance.now();

      const turn = this.game.getTurn();
      if (!analyzeOnly) {
        this.humanColor = turn;
        this.sidePreference = turn;
        this.hud.setSideActive(turn);
      }
      this.scene3d.setFlipped(!analyzeOnly && this.humanColor === 'b');
      this.hud.setBoardFlipped(!analyzeOnly && this.humanColor === 'b');
      this.hud.updatePlayersForMode(false, skillToElo(this.skillLevel), this.humanColor);
      this.hud.updateEngineStatus({
        mode: this.engine.engineMode,
        skill: this.skillLevel,
        elo: skillToElo(this.skillLevel),
        scenarioLabel: this.scenarioLabel
      });

      if (analyzeOnly) {
        this.showBestArrow = true;
        this.scene3d.setShowBestArrow(true);
        this.hud.updateArrowsToggle(true);
        this._syncAllToCurrentGame();
        this._analyzeCurrentViewedPosition();
        this._showToast('🔬 Özel pozisyon analiz modunda açıldı');
      } else {
        this._syncAllToCurrentGame();
        this._triggerEngineTurnOrAnalysis();
        this._showToast('🤖 Özel pozisyondan Stockfish maçı başladı!');
      }
    }

    _loadMistakes() {
      try {
        const raw = localStorage.getItem(MISTAKES_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (_) {
        return [];
      }
    }

    _saveMistakeEntry({ preFen, fen, playedMove, playedSan, bestMove, cpLoss }) {
      if (!preFen || !bestMove || !playedMove) return;
      try {
        const list = this._loadMistakes();
        const op = OpeningExplorer.identifyOpening(this.game.history);
        const id = `${preFen.split(' ').slice(0, 4).join(' ')}|${playedMove}`;
        const filtered = list.filter((m) => m.id !== id);
        filtered.unshift({
          id,
          preFen,
          fen,
          playedMove,
          playedSan,
          bestMove,
          cpLoss,
          opening: op?.name || 'Turnuva Maçı',
          date: new Date().toLocaleDateString('tr-TR')
        });
        localStorage.setItem(MISTAKES_KEY, JSON.stringify(filtered.slice(0, 50)));
      } catch (_) {}
    }

    _removeMistakeById(id) {
      try {
        const next = this._loadMistakes().filter((m) => m.id !== id);
        localStorage.setItem(MISTAKES_KEY, JSON.stringify(next));
      } catch (_) {}
    }

    _clearMistakes() {
      try {
        localStorage.removeItem(MISTAKES_KEY);
      } catch (_) {}
    }

    _startMistakeBookItem(id) {
      const m = this._loadMistakes().find((x) => x.id === id);
      if (!m) return;
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
      this.hud.hideGameOverModal();
      this.scene3d.resetAtmosphereAndCamera();

      const pGame = new ChessRules.ChessGame(m.preFen);
      const side = pGame.getTurn();
      const sideLabel = side === 'w' ? 'Beyaz' : 'Siyah';

      this.puzzleState = {
        active: true,
        mode: 'mistake_book',
        solved: false,
        mistakeId: m.id,
        preFen: m.preFen,
        preCp: 0,
        bestMoveUci: m.bestMove,
        side,
        game: pGame
      };
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.scene3d.setFlipped(side === 'b');
      this.hud.setBoardFlipped(side === 'b');
      this.scene3d.syncBoard(pGame.state.board, [], []);
      this.scene3d.setSelection(-1, []);
      this.scene3d.setArrows(null, null);
      this._refreshCheckHighlight(pGame.state);
      this._refreshHeatmap();
      this.hud.setPuzzleBanner(
        true,
        `📓 HATA TEKRARI (${sideLabel}): "${m.playedSan || m.playedMove}" yerine en iyi hamleyi bulun!`,
        { streak: this.puzzleStats.streak || 0, hasHint: false, showNext: false }
      );
      this._showToast('Hata Defteri pozisyonu yüklendi — doğru hamleyi bulun!');
    }

    // =========================================================================
    // ZEN MODE, HANDS-FREE VOICE COMMANDS & PNG MATCH SCORE CARD
    // =========================================================================
    _toggleZenMode() {
      this.zenMode = !this.zenMode;
      this.hud.setZenMode(this.zenMode);
      setTimeout(() => this.scene3d?.resize?.(true), 40);
      this._showToast(this.zenMode ? '⛶ Zen Odak Modu Açık' : 'Zen Odak Modu Kapalı');
    }

    _triggerVoiceCommand() {
      if (!this.voiceCmd || !this.voiceCmd.isSupported()) {
        this._showToast('Bu cihazda sesli komut (SpeechRecognition) desteklenmiyor');
        return;
      }
      if (this.voiceCmd.active) {
        this.voiceCmd.stop();
        this.hud.setVoiceCommandListening(false);
        return;
      }
      if (this.masterGameState || this.game.result || this.isImportedPgn || this.onlineSpectator) return;

      const targetGame = this.puzzleState?.active ? this.puzzleState.game : this.game;
      const legal = targetGame.getAllLegalMoves().map((m) => ({
        move: m,
        san: ChessRules.moveToSan(targetGame.state, m)
      }));

      this.hud.setVoiceCommandListening(true);
      this._showToast('🎙 Dinleniyor... Türkçe hamle söyleyin (örn: "At f3")');
      this.voiceCmd.start({
        onResult: (transcripts) => {
          this.hud.setVoiceCommandListening(false);
          if (!transcripts || !transcripts.length) return;
          let matched = null;
          for (const t of transcripts) {
            matched = matchTurkishSpokenMove?.(t, legal);
            if (matched) break;
          }
          if (!matched) {
            this._showToast(`🎙 "${transcripts[0]}" yasal bir hamleyle eşleşmedi`);
            return;
          }
          this._showToast(`🎙 Anlaşılan hamle: ${matched.san}`);
          if (this.puzzleState?.active) {
            this._handlePuzzleMove(matched.move.from, matched.move.to, matched.move.promotion || null);
          } else {
            this._commitMove(matched.move.from, matched.move.to, matched.move.promotion || null, false);
          }
        },
        onError: (err) => {
          this.hud.setVoiceCommandListening(false);
          if (err === 'not-allowed') {
            this._showToast('🎙 Mikrofon izni verilmedi');
          } else if (err === 'unsupported') {
            this._showToast('Bu cihazda sesli komut desteklenmiyor');
          } else {
            this._showToast('🎙 Ses algılanamadı, tekrar deneyin');
          }
        },
        onEnd: () => {
          this.hud.setVoiceCommandListening(false);
        }
      });
    }

    async _shareMatchCard() {
      if (!MatchShareCard || typeof MatchShareCard.generatePngBlob !== 'function') return;
      const res = this._lastGameResult || this.game.result || { winner: 'draw', reason: 'Maç Özeti' };
      const rev = this._lastGameReview || this._computeGameReview(res);
      const isHumanW = this.humanColor === 'w';
      const humanStats = isHumanW ? rev.white : rev.black;
      const outcome = res.winner === this.humanColor ? 'win' : res.winner === 'draw' ? 'draw' : 'loss';
      const scoreBadge = res.winner === 'w' ? '1 - 0' : res.winner === 'b' ? '0 - 1' : '½ - ½';
      const op = OpeningExplorer.identifyOpening(this.game.history);
      const oppName = this.passPlay
        ? '2. Oyuncu'
        : this.onlineMode
          ? (this.mp?.opponentName || 'Online Rakip')
          : `Stockfish (${skillToElo(this.skillLevel)} ELO)`;

      this._showToast('🖼 Skor kartı hazırlanıyor...');
      const blob = await MatchShareCard.generatePngBlob({
        playerName: this.playerName || 'OYUNCU',
        opponentName: oppName,
        outcome,
        scoreBadge,
        humanAccuracy: humanStats.accuracy,
        counts: humanStats.counts,
        perfElo: rev.perf?.elo || 1500,
        perfTitle: rev.perf?.title || 'Turnuva',
        openingName: op?.name || 'Turnuva Maçı',
        phases: rev.perf?.phases || {},
        coachSummary: rev.perf?.summary || '',
        history: this.game.history
      });
      if (!blob) return;

      const fileName = `grandmaster-chess-${Date.now()}.png`;
      try {
        if (typeof File === 'function' && global.navigator?.share && global.navigator.canShare) {
          const file = new File([blob], fileName, { type: 'image/png' });
          if (global.navigator.canShare({ files: [file] })) {
            await global.navigator.share({
              title: 'Grandmaster Chess Lab — Maç Skor Kartı',
              files: [file]
            });
            return;
          }
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
      this.hud.downloadBlob(fileName, blob);
      this._showToast('🖼 PNG Skor Kartı indirildi!');
    }

    // =========================================================================
    // OFFLINE TACTICAL PUZZLES LIBRARY (32 Puzzles + Persistent Streak)
    // =========================================================================
    _loadPuzzleStats() {
      try {
        const raw = localStorage.getItem(PUZZLE_STATS_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') {
          return {
            streak: parsed.streak || 0,
            bestStreak: parsed.bestStreak || 0,
            solvedIds: parsed.solvedIds && typeof parsed.solvedIds === 'object' ? parsed.solvedIds : {}
          };
        }
      } catch (_) {}
      return { streak: 0, bestStreak: 0, solvedIds: {} };
    }

    _savePuzzleStats() {
      try {
        localStorage.setItem(PUZZLE_STATS_KEY, JSON.stringify(this.puzzleStats));
      } catch (_) {}
    }

    _openPuzzlesModal() {
      const list = TacticalPuzzles?.list || [];
      const solvedCount = Object.keys(this.puzzleStats.solvedIds || {}).length;
      this.hud.showPuzzlesModal({
        puzzles: list,
        stats: {
          streak: this.puzzleStats.streak || 0,
          bestStreak: this.puzzleStats.bestStreak || 0,
          rushBest: this._loadRushBest(),
          solvedCount
        },
        filter: this.puzzleFilter,
        solvedIds: this.puzzleStats.solvedIds || {}
      });
    }

    _loadRushBest() {
      try {
        return Math.max(0, parseInt(localStorage.getItem(RUSH_BEST_KEY) || '0', 10) || 0);
      } catch (_) {
        return 0;
      }
    }

    _saveRushBest(score) {
      const prev = this._loadRushBest();
      if (score > prev) {
        try { localStorage.setItem(RUSH_BEST_KEY, String(score)); } catch (_) {}
        return true;
      }
      return false;
    }

    _startPuzzleRush() {
      const all = (TacticalPuzzles?.list || []).slice();
      if (!all.length) return;
      const orderRank = { Kolay: 0, Orta: 1, Zor: 2 };
      all.sort((a, b) => (orderRank[a.difficulty] ?? 1) - (orderRank[b.difficulty] ?? 1));

      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
      this.hud.hideGameOverModal();
      this.hud.hideBlunderBanner();

      this.rushState = {
        active: true,
        score: 0,
        lives: 3,
        timeLeft: 180,
        lastMs: performance.now(),
        queue: all,
        idx: 0
      };
      this._loadNextRushPuzzle();
      this._showToast('⚡ Puzzle Rush Başladı! 3 dakika ve 3 can!');
    }

    _loadNextRushPuzzle() {
      if (!this.rushState || !this.rushState.active) return;
      const q = this.rushState.queue;
      const item = q[this.rushState.idx % q.length];
      this.rushState.idx++;
      this.scene3d.resetAtmosphereAndCamera();

      const pGame = new ChessRules.ChessGame(item.fen);
      const side = pGame.getTurn();
      this.puzzleState = {
        active: true,
        mode: 'rush',
        solved: false,
        id: item.id,
        title: item.title,
        difficulty: item.difficulty,
        solutionMoves: item.solutionMoves.slice(),
        stepIdx: 0,
        preFen: item.fen,
        side,
        game: pGame
      };
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.scene3d.setFlipped(side === 'b');
      this.hud.setBoardFlipped(side === 'b');
      this.scene3d.syncBoard(pGame.state.board, [], []);
      this.scene3d.setSelection(-1, []);
      this.scene3d.setArrows(null, null);
      this._refreshCheckHighlight(pGame.state);
      this._refreshHeatmap();
      this._refreshThreatRadar();
      this.hud.setPuzzleBanner(true, `⚡ PUZZLE RUSH: ${item.title}`, {
        isRush: true,
        rushScore: this.rushState.score,
        rushLives: this.rushState.lives,
        rushSec: this.rushState.timeLeft,
        hasHint: false,
        showNext: false
      });
    }

    _onRushPuzzleSolved(move) {
      if (!this.puzzleState || !this.rushState?.active) return;
      this.puzzleState.solved = true;
      this.rushState.score += 1;
      this.sound.playPromotion();
      NativeBridge?.hapticMove();
      this.scene3d.setArrows(move, null);
      this._showToast(`⚡ +1 Puan! Rush Skoru: ${this.rushState.score}`);
      setTimeout(() => {
        if (this.rushState && this.rushState.active) {
          this._loadNextRushPuzzle();
        }
      }, 260);
    }

    _finishPuzzleRush(reason) {
      if (!this.rushState) return;
      const finalScore = this.rushState.score;
      const isNewRecord = this._saveRushBest(finalScore);
      const best = this._loadRushBest();
      this.rushState.active = false;
      this.rushState = null;
      this.sound.playGameEnd(finalScore >= 5);
      NativeBridge?.hapticCheckmate(isNewRecord);
      if (this.puzzleState) this.puzzleState.solved = true;
      const recordTag = isNewRecord ? ' 🏆 YENİ REKOR!' : '';
      this.hud.setPuzzleBanner(
        true,
        `🏁 PUZZLE RUSH BİTTİ (${reason}) • Skor: ${finalScore} • Rekor: ${best}${recordTag}`,
        { isRush: true, rushScore: finalScore, rushLives: 0, rushSec: 0, hasHint: false, showNext: false }
      );
      this._showToast(`⚡ Rush Bitti! Skor: ${finalScore} • En İyi: ${best}${recordTag}`);
    }

    _startLibraryPuzzleById(puzzleId) {
      const list = TacticalPuzzles?.list || [];
      const idx = list.findIndex((p) => p.id === puzzleId);
      const item = idx >= 0 ? list[idx] : list[0];
      if (!item) return;

      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
      this.hud.hideGameOverModal();
      this.hud.hideBlunderBanner();
      this.scene3d.resetAtmosphereAndCamera();

      const pGame = new ChessRules.ChessGame(item.fen);
      const side = pGame.getTurn();
      const sideLabel = side === 'w' ? 'Beyaz' : 'Siyah';

      this.puzzleState = {
        active: true,
        mode: 'library',
        solved: false,
        hadError: false,
        id: item.id,
        index: idx >= 0 ? idx : 0,
        title: item.title,
        difficulty: item.difficulty,
        hint: item.hint,
        solutionMoves: item.solutionMoves.slice(),
        stepIdx: 0,
        preFen: item.fen,
        side,
        game: pGame
      };

      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.scene3d.setFlipped(side === 'b');
      this.hud.setBoardFlipped(side === 'b');
      this.scene3d.syncBoard(pGame.state.board, [], []);
      this.scene3d.setSelection(-1, []);
      this.scene3d.setArrows(null, null);
      this._refreshCheckHighlight(pGame.state);
      this._refreshHeatmap();

      this.hud.setPuzzleBanner(
        true,
        `🧩 ${item.title} (${item.difficulty} • ${sideLabel} oynar)`,
        { streak: this.puzzleStats.streak || 0, hasHint: !!item.hint, showNext: false }
      );
      this._showToast(`${item.title} — En iyi taktik hamleyi bulun!`);
    }

    _showActivePuzzleHint() {
      const ps = this.puzzleState;
      if (!ps || !ps.active) return;
      if (ps.hint) {
        this._showToast(`💡 İpucu: ${ps.hint}`);
      }
      const nextUci = ps.mode === 'library' ? ps.solutionMoves[ps.stepIdx] : ps.bestMoveUci;
      if (nextUci && nextUci.length >= 2) {
        const fromSq = ChessRules.algToSq(nextUci.slice(0, 2));
        if (fromSq >= 0) {
          this.selectedSq = fromSq;
          this.legalMovesForSelected = ps.game.getLegalMovesForSquare(fromSq);
          this.scene3d.setSelection(fromSq, this.legalMovesForSelected);
        }
      }
    }

    _goToNextLibraryPuzzle() {
      const list = TacticalPuzzles?.list || [];
      if (!list.length) return;
      const curIdx = this.puzzleState && typeof this.puzzleState.index === 'number' ? this.puzzleState.index : -1;
      const nextItem = list[(curIdx + 1) % list.length];
      this._startLibraryPuzzleById(nextItem.id);
    }

    // =========================================================================
    // LEGENDARY GRANDMASTER GAMES LIBRARY & PLAYBACK
    // =========================================================================
    _startMasterGame(gameId) {
      const item = (MasterGamesLibrary || []).find((g) => g.id === gameId);
      if (!item) return;
      const parsed = ChessRules.parsePGN(item.pgn);
      if (!parsed.ok) {
        this._showToast(parsed.error || 'Maç yüklenemedi');
        return;
      }

      if (this.onlineMode) {
        this.onlineMode = false;
        this.mp?.disconnect(true);
        this.hud.updateOnlineStatusUI('idle', {});
      }
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.puzzleState = null;
      this.hud.setPuzzleBanner(false);
      this.aiBattle = false;
      this.passPlay = false;
      this.isImportedPgn = true;
      this.scenarioLabel = `EFSANEVİ MAÇ • ${item.year}`;

      this.game = parsed.game;
      this.viewingPly = 0;
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this.hud.hideGameOverModal();

      this.masterGameState = {
        meta: item,
        playing: false,
        timer: null
      };

      this.hud.setPgnPlayers(item.white, item.black, `${item.title} (${item.year})`);
      this.scene3d.setFlipped(false);
      this.hud.setBoardFlipped(false);
      this.hud.setMasterPlaybackBar(true, item.title, false, `0/${this.game.getPlyCount()}`);
      this._syncAllToCurrentGame();
      this.scene3d.resetAtmosphereAndCamera();
      this._analyzeCurrentViewedPosition();
      this._showToast(`🏛 ${item.title} (${item.players}) yüklendi`);
    }

    _stepMasterGame(dir) {
      if (!this.masterGameState) return;
      const total = this.game.getPlyCount();
      if (dir === 'first') this._inspectPly(0);
      else if (dir === 'prev') this._inspectPly(Math.max(0, this.viewingPly - 1));
      else if (dir === 'next') this._inspectPly(Math.min(total, this.viewingPly + 1));
      else if (dir === 'last') this._inspectPly(total);
      if (this.viewingPly >= total && this.masterGameState.playing) {
        this._toggleMasterPlay(false);
      }
    }

    _toggleMasterPlay(forcePlay) {
      const mg = this.masterGameState;
      if (!mg) return;
      const next = forcePlay !== undefined ? !!forcePlay : !mg.playing;
      clearInterval(mg.timer);
      mg.timer = null;
      mg.playing = next;
      if (next) {
        if (this.viewingPly >= this.game.getPlyCount()) {
          this._inspectPly(0);
        }
        mg.timer = setInterval(() => {
          if (!this.masterGameState || !this.masterGameState.playing) return;
          if (this.viewingPly >= this.game.getPlyCount()) {
            this._toggleMasterPlay(false);
            return;
          }
          this._inspectPly(this.viewingPly + 1);
        }, 1250);
      }
      this.hud.setMasterPlaybackBar(true, mg.meta.title, mg.playing, `${this.viewingPly}/${this.game.getPlyCount()}`);
    }

    _exitMasterGame() {
      if (!this.masterGameState) return;
      clearInterval(this.masterGameState.timer);
      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
      this._startScenario('classic');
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
