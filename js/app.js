/**
 * GRANDMASTER CHESS LAB - v51.0 GRANDMASTER SUITE
 * Main Application Coordinator
 */
(function (global) {
  'use strict';

  const {
    ChessRules, OpeningExplorer, StockfishBridge, SoundEngine,
    ChessScene3D, ChessHUD, NativeBridge, PeerMultiplayer,
    TacticalPuzzles, EndgameTrainer, AchievementsSystem, MiniTournament,
    MasterGamesLibrary, TurkishVoiceAnnouncer, VoiceCommandRecognizer,
    matchTurkishSpokenMove, MatchShareCard, skillToElo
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
      this.pieceHeatmapFilter = 'control';
      this.pawnStructureOn = false;
      this.threatRadarOn = false;
      this.zenMode = false;
      this.isChess960 = false;
      this.chess960Id = null;
      this._onlineMatchConfig = null;
      this.handicap = 'none';
      this.handicapTarget = 'ai';
      this.activeEndgameDrill = null;
      this.sandboxSnapshot = null;
      this.sandboxAiOn = false;
      this.activeTournamentMatchId = null;
      this.rushState = null;
      this.puzzleState = null;
      this.puzzleFilter = 'all';
      this.puzzleStats = this._loadPuzzleStats();
      this.toastTimer = null;
      this._sessionId = 0;
      this._aiMoveTimer = null;
      this._puzzleResetTimer = null;
      this._analyzeDebounceTimer = null;
      this._clockTimer = null;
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
          requestRender: () => {},
          setPaused: () => {},
          dispose: () => {},
          setSelection: () => {},
          setCheckSquare: () => {},
          setHeatmap: () => {},
          setPieceActivityHeatmap: () => {},
          setPawnStructure: () => {},
          setThreatRadar: () => {},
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
          this.hud.setPieceHeatmapPill(this.heatmapOn, this.pieceHeatmapFilter);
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
          this.mp.hostRoom({
            playerName: this.playerName,
            baseMinutes: this.baseMinutes,
            chess960: this.isChess960,
            startFen: this.isChess960 ? (this.game.history[0]?.fen || ChessRules.START_FEN) : null,
            chess960Id: this.chess960Id
          });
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
        onSelectHandicap: (key) => {
          this.handicap = key || 'none';
          this.hud.setHandicapState(this.handicap, this.handicapTarget);
          this._startScenario(this.scenario === 'chess960' ? 'chess960' : 'classic');
        },
        onToggleHandicapTarget: () => {
          this.handicapTarget = this.handicapTarget === 'ai' ? 'human' : 'ai';
          this.hud.setHandicapState(this.handicap, this.handicapTarget);
          if (this.handicap !== 'none') {
            this._startScenario(this.scenario === 'chess960' ? 'chess960' : 'classic');
          } else {
            this._showToast(this.handicapTarget === 'ai' ? 'Handikap hedefi: Rakip' : 'Handikap hedefi: Oyuncu');
          }
        },
        onOpenEndgamesModal: () => {
          this.hud.showEndgamesModal(EndgameTrainer ? EndgameTrainer.getAll() : []);
        },
        onSelectEndgameDrill: (id) => this._startEndgameDrill(id),
        onEnterSandbox: () => this._enterSandbox(),
        onToggleSandboxAi: () => this._toggleSandboxAi(),
        onSandboxUndo: () => this._sandboxUndo(),
        onExitSandbox: () => this._exitSandbox(),
        onTogglePawnStructure: () => {
          this.pawnStructureOn = !this.pawnStructureOn;
          this.hud.updatePawnStructureToggle(this.pawnStructureOn);
          this._refreshPawnStructure();
          this._showToast(this.pawnStructureOn ? '♟ Piyon Yapısı Açık (Yeşil: Geçer, Turuncu: İzole, Mor: Duble)' : 'Piyon Yapısı Kapalı');
        },
        onOpenPieceHeatmap: (mode) => this._activatePieceHeatmap(mode || 'all'),
        onChangeHeatmapFilter: (mode) => this._activatePieceHeatmap(mode || 'control'),
        onCloseHeatmapPill: () => {
          this.heatmapOn = false;
          this.pieceHeatmapFilter = 'control';
          this.hud.updateHeatmapToggle(false);
          this.hud.setPieceHeatmapPill(false);
          this._refreshHeatmap();
        },
        onOpenTournamentModal: () => this._openTournamentModal(),
        onCreateTournament: (names) => this._createTournament(names),
        onTournamentPlayMatch: (matchId) => this._playTournamentMatch(matchId),
        onTournamentSetResult: (matchId, res) => this._setTournamentMatchResult(matchId, res),
        onRecordTournamentMatch: () => this._recordCurrentMatchToTournament(),
        onExportBackup: () => this._exportBackupJson(),
        onImportBackupFile: (file) => this._importBackupJsonFile(file),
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
        onNewGame: () => {
          if (this.scenario === 'endgame_drill' && this.activeEndgameDrill) {
            this._startEndgameDrill(this.activeEndgameDrill.id);
          } else {
            this._startScenario(this.scenario === 'online' || this.scenario === 'custom_fen' ? 'classic' : this.scenario);
          }
        },
        onReviewMistakes: () => this._reviewMistakes(),
        onJumpCriticalMistake: () => this._jumpToCriticalMoment(),
        onBlunderUndo: () => this._undoFromBlunder(),
        onResumeSavedGame: () => this._resumePendingAutosave(),
        onDiscardSavedGame: () => {
          this._pendingAutosave = null;
          this._clearAutosave();
          this.hud.setResumeStrip(false);
          this._showToast('Yeni maç başlatıldı');
        },
        onMobileTabChange: (tab) => this._handleMobileTabChange(tab),
        onStartConfiguredBotGame: (cfg) => this._startConfiguredBotGame(cfg),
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

      // Clock ticker (pauses automatically when app goes to background)
      this._startClockLoop();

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
      this._syncProfileSummary();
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
      this._syncProfileSummary();
      this._showToast(`Oyuncu adı: ${clean}`);
      if (this._pendingAutosave) {
        const saved = this._pendingAutosave;
        this._pendingAutosave = null;
        this._promptResumeAutosave(saved);
      }
    }

    _startClockLoop() {
      if (this._clockTimer) return;
      this._clockTimer = setInterval(() => this._tickClocks(), 200);
    }

    _stopClockLoop() {
      if (this._clockTimer) {
        clearInterval(this._clockTimer);
        this._clockTimer = null;
      }
    }

    _handleAppActiveChange(isActive) {
      if (!isActive) {
        this._isPaused = true;
        this._stopClockLoop();
        clearTimeout(this._analyzeDebounceTimer);
        this._analyzeDebounceTimer = null;
        this.scene3d?.setPaused?.(true);
        this.sound?.suspend?.();
        this.engine?.stop?.();
        this._saveAutosave();
        return;
      }
      NativeBridge?.requestWakeLock();
      this.scene3d?.setPaused?.(false);
      this._startClockLoop();
      if (this._isPaused) {
        this._isPaused = false;
        this.lastTickMs = performance.now();
        const activeTimedMatch =
          !this.game.result &&
          !this.isImportedPgn &&
          !this.puzzleState &&
          !this.sandboxSnapshot &&
          (this.game.getPlyCount() > 0 || this.aiBattle);
        if (activeTimedMatch) {
          this._showToast('⏸ Oyun duraklatıldıktan sonra devam ediyor');
        }
        if (!this.game.result && !this.puzzleState) {
          if (this.isImportedPgn) this._scheduleAnalyzeViewedPosition(120);
          else this._triggerEngineTurnOrAnalysis();
        }
      }
    }

    _clearTransientTimers() {
      clearTimeout(this._aiMoveTimer);
      this._aiMoveTimer = null;
      clearTimeout(this._puzzleResetTimer);
      this._puzzleResetTimer = null;
      clearTimeout(this._analyzeDebounceTimer);
      this._analyzeDebounceTimer = null;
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
      this._syncProfileSummary();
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

    _handleMobileTabChange(tab) {
      if (tab === 'play') {
        if (!this._isPaused) {
          this.scene3d?.setPaused?.(false);
          this.scene3d?.handleResize?.();
        }
      } else {
        this.scene3d?.setPaused?.(true);
        if (tab === 'profile') this._syncProfileSummary();
      }
    }

    _syncProfileSummary() {
      const matches = this._loadCareerMatches();
      let wins = 0;
      for (const m of matches) {
        if (m.result === 'win') wins++;
      }
      const total = matches.length;
      const badges = AchievementsSystem ? AchievementsSystem.getAllWithStatus() : [];
      const unlocked = badges.filter((b) => b.unlocked).length;
      this.hud.updateProfileSummary({
        name: this.playerName || 'OYUNCU',
        matchesCount: total,
        winRate: total ? (wins / total) * 100 : 0,
        badgesUnlocked: unlocked,
        badgesTotal: badges.length || 7,
        themeLabel: THEMES[this.themeIdx]?.label || 'Klasik Ceviz'
      });
    }

    _syncPostAnalysisStrip() {
      const visible = !!(
        (this.game?.result || this.isImportedPgn || this.sandboxSnapshot || this.viewingPly < this.game.getPlyCount()) &&
        !this.puzzleState
      );
      const isGameOver = !!(this.game?.result && !this.sandboxSnapshot);
      this.hud.setPostAnalysisStrip({ visible, isGameOver });
    }

    _startConfiguredBotGame(cfg = {}) {
      if (cfg.bot) {
        const prof = BOT_PROFILES.find((p) => p.key === cfg.bot);
        if (prof) {
          this.botProfile = prof.key;
          this._setSkill(prof.skill, true);
        }
      }
      if (cfg.side) {
        this.sidePreference = cfg.side;
        this.humanColor = cfg.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.side;
        this.hud.setSideActive(cfg.side);
      }
      if (cfg.handicap) {
        this.handicap = cfg.handicap;
        this.hud.setHandicapState(this.handicap, this.handicapTarget);
      }
      this.hud.setResumeStrip(false);
      this._startScenario(cfg.chess960 ? 'chess960' : 'classic');
      if (cfg.minutes && this.handicap !== 'time_odds') {
        this._setTimeControl(cfg.minutes);
      }
    }

    _startScenario(scen, opts = {}) {
      this.hud.setMobileNavTab('play');
      this.hud.setResumeStrip(false);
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
      this.sandboxSnapshot = null;
      this.sandboxAiOn = false;
      this.hud.setSandboxBanner(false);
      if (!opts.keepEndgameDrill) {
        this.activeEndgameDrill = null;
        this.hud.setEndgameGoalBanner(false);
      }
      if (!opts.keepTournamentMatch) {
        this.activeTournamentMatchId = null;
      }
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
      this.isChess960 = false;
      this.chess960Id = null;
      this._onlineMatchConfig = null;

      if (scen === 'blitz') {
        this.aiBattle = false;
        this.scenarioLabel = 'BLITZ TOURNEY';
        this._setTimeControl(3);
      } else if (scen === 'classic') {
        this.aiBattle = false;
        this.scenarioLabel = 'TOURNAMENT MODE';
        this._setTimeControl(10);
      } else if (scen === 'chess960') {
        this.aiBattle = false;
        this.isChess960 = true;
        const gen = ChessRules.generateChess960();
        this.chess960Id = gen.displayId;
        fen = gen.fen;
        this.scenarioLabel = `CHESS960 ${gen.displayId}`;
        this._setTimeControl(10);
        this._unlockAchievement('chess960_explorer');
        this._showToast(`🎲 Chess960 ${gen.displayId} • ${gen.backRank} başladı!`);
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
        this.scenarioLabel = opts.passPlayLabel || 'PASS & PLAY (2 KİŞİ)';
        this._setTimeControl(10);
        if (!opts.silentToast) {
          this._showToast('👥 2 Kişilik Mod: Aynı telefonda karşılıklı oyun!');
        }
      }

      // Apply optional Handicap / Odds (except Endgame, AI Battle, and Mini Tournament league games)
      if (this.handicap !== 'none' && !this.aiBattle && !opts.keepTournamentMatch && scen !== 'endgame') {
        const weakenSide = this.handicapTarget === 'human'
          ? (this.passPlay ? 'w' : this.humanColor)
          : (this.passPlay ? 'b' : (this.humanColor === 'w' ? 'b' : 'w'));
        if (this.handicap === 'time_odds') {
          if (weakenSide === 'b') {
            this.whiteSeconds = 600;
            this.blackSeconds = 180;
          } else {
            this.whiteSeconds = 180;
            this.blackSeconds = 600;
          }
          this.hud.updateTurnAndClocks('w', this.whiteSeconds, this.blackSeconds);
        } else {
          fen = ChessRules.applyHandicapToFEN(fen, this.handicap, weakenSide);
        }
        const hLabels = { no_queen: 'Vezirsiz', no_rook: 'Kalesiz', no_knight: 'Atsız', time_odds: 'Süre (10v3 Dk)' };
        this.scenarioLabel += ` • ${hLabels[this.handicap] || 'Handikap'}`;
      }

      this.game.reset(fen);
      this.viewingPly = 0;
      this.lastTickMs = performance.now();

      const wantFlip = !this.aiBattle && !this.passPlay && this.humanColor === 'b';
      this.scene3d.setFlipped(wantFlip);
      this.hud.setBoardFlipped(wantFlip);
      this.hud.updatePassPlayRotateOption(this.passPlay && !opts.disablePassRotate, this.passPlayAutoRotate && !opts.disablePassRotate);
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
        this.hud.setPassPlayPlayers(opts.whiteName || '1. Oyuncu (Beyaz)', opts.blackName || '2. Oyuncu (Siyah)');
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
      this.hud.setMobileNavTab('play');
      this.hud.setResumeStrip(false);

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
      this._clearVariantModes({ resetTournament: true });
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
        chess960: this.isChess960,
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
      this._refreshPawnStructure();
      this._refreshThreatRadar();
      this._refreshArrows();
      this.hud.updateTurnAndClocks(this.game.getTurn(), this.whiteSeconds, this.blackSeconds);
      this.hud.updateEvaluation(topEntry.evalCp, topEntry.evalMate);
      this.hud.updateCapturedStrips(topEntry.capturedWhite, topEntry.capturedBlack);
      this._updateVariantOpeningBadge(this.game.history.slice(0, this.viewingPly + 1));
      this.hud.updateNotationAndChart(this.game, this.viewingPly);
      this._syncPostAnalysisStrip();
    }

    _updateVariantOpeningBadge(historySlice) {
      if (this.isChess960 && this.chess960Id) {
        this.hud.updateOpening({ name: `Chess960 (Fischer Random)`, eco: this.chess960Id });
        return;
      }
      if (this.activeEndgameDrill) {
        this.hud.updateOpening({ name: `🎓 ${this.activeEndgameDrill.title}`, eco: this.activeEndgameDrill.difficulty });
        return;
      }
      if (this.sandboxSnapshot) {
        this.hud.updateOpening({ name: '🧪 Deneme Modu (Sandbox)', eco: 'WHAT-IF' });
        return;
      }
      this.hud.updateOpening(OpeningExplorer.identifyOpening(historySlice));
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
      if (!this.heatmapOn) {
        this.scene3d.setHeatmap(null, false);
        return;
      }
      if (this.pieceHeatmapFilter && this.pieceHeatmapFilter !== 'control' && typeof ChessRules.computePieceActivityHeatmap === 'function') {
        const hist = this.puzzleState ? this.puzzleState.game.history : this.game.history;
        const heatData = ChessRules.computePieceActivityHeatmap(hist, this.pieceHeatmapFilter);
        this.scene3d.setPieceActivityHeatmap(heatData, true);
      } else {
        const control = ChessRules.computeSquareControl(state.board);
        this.scene3d.setHeatmap(control, true);
      }
    }

    _refreshPawnStructure() {
      const state = this.puzzleState ? this.puzzleState.game.state : this.game.history[this.viewingPly]?.state;
      if (!state || !this.pawnStructureOn || typeof ChessRules.analyzePawnStructure !== 'function') {
        this.scene3d.setPawnStructure([], false);
        return;
      }
      const markers = ChessRules.analyzePawnStructure(state.board);
      this.scene3d.setPawnStructure(markers, true);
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
          this._refreshPawnStructure();
          this._refreshArrows();
          this.hud.updateEvaluation(entry.evalCp, entry.evalMate);
          this.hud.updateCapturedStrips(entry.capturedWhite, entry.capturedBlack);
          this._updateVariantOpeningBadge(this.game.history.slice(0, clamped + 1));
          this.hud.updateNotationAndChart(this.game, this.viewingPly);
          this._syncPostAnalysisStrip();
          if (this.masterGameState) {
            this.hud.setMasterPlaybackBar(true, this.masterGameState.meta.title, this.masterGameState.playing, `${this.viewingPly}/${this.game.getPlyCount()}`);
          }
          if (this.isImportedPgn) this._scheduleAnalyzeViewedPosition(160);
          return;
        }
      }

      this._syncAllToCurrentGame();
      if (this.masterGameState) {
        this.hud.setMasterPlaybackBar(true, this.masterGameState.meta.title, this.masterGameState.playing, `${this.viewingPly}/${this.game.getPlyCount()}`);
      }
      if (this.isImportedPgn) this._scheduleAnalyzeViewedPosition(160);
    }

    _scheduleAnalyzeViewedPosition(delayMs = 150) {
      clearTimeout(this._analyzeDebounceTimer);
      this.engine.stop();
      this._analyzeDebounceTimer = setTimeout(() => {
        this._analyzeDebounceTimer = null;
        this._analyzeCurrentViewedPosition();
      }, delayMs);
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
        if (this.puzzleStats.streak >= 5) {
          this._unlockAchievement('puzzle_streak_5');
        }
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
        const hasStepCollision = (targetSq) =>
          this.legalMovesForSelected.some((o) => !o.castling && o.to === targetSq);
        const match = this.legalMovesForSelected.find(
          (m) => m.to === sq && m.to !== this.selectedSq && !(m.castling && hasStepCollision(sq))
        );
        if (match) {
          if (match.promotion) {
            this.pendingPromotion = { from: this.selectedSq, to: sq };
            this.hud.showPromotionModal();
            return;
          }
          this._commitMove(this.selectedSq, sq, null, false, !!match.castling);
          return;
        }
        if (this.isChess960) {
          const rookCastle = this.legalMovesForSelected.find((m) => m.castling && m.rookFrom === sq);
          if (rookCastle) {
            this._commitMove(rookCastle.from, rookCastle.to, null, false, true);
            return;
          }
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

    _commitMove(fromSq, toSq, promotion, isRemote = false, preferCastling = false) {
      const preEntry = this.game.history[this.game.history.length - 1];
      const preCp = preEntry ? preEntry.evalCp : 20;
      const preBest = this.latestBestMove;
      const mover = this.game.getTurn();
      const wasInspectingHistory = this.viewingPly !== this.game.getPlyCount();

      const res = this.game.makeMove(fromSq, toSq, promotion, preferCastling);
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
          preferCastling: !!move.castling,
          whiteSeconds: this.whiteSeconds,
          blackSeconds: this.blackSeconds
        });
      }

      if (mover === this.humanColor) {
        this.hud.hideBlunderBanner();
      }
      this._refreshCheckHighlight(this.game.state, !!(res.gameOver && res.gameOver.status === 'checkmate'));
      this._refreshHeatmap();
      this._refreshPawnStructure();
      this._refreshThreatRadar();
      this._refreshArrows();
      this.hud.updateTurnAndClocks(this.game.getTurn(), this.whiteSeconds, this.blackSeconds);
      this.hud.updateCapturedStrips(res.entry.capturedWhite, res.entry.capturedBlack);
      this._updateVariantOpeningBadge(this.game.history);
      this.hud.updateNotationAndChart(this.game, this.viewingPly);
      this._saveAutosave();
      return true;
    }

    _finishGame(result) {
      if (this.sandboxSnapshot) {
        this.hud.setAiThinking(false);
        this._showToast(`🧪 Deneme Modu Sonucu: ${result.reason}`);
        return;
      }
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
      if (!this.passPlay && !this.onlineMode && !this.activeEndgameDrill) {
        this._saveMatchToCareer(result, review);
      }

      if (!this.aiBattle && !this.passPlay && !this.onlineSpectator && !this.activeEndgameDrill) {
        if (isWin) this._unlockAchievement('first_win');
        const humanStats = this.humanColor === 'w' ? review.white : review.black;
        if (this.game.getPlyCount() >= 10) {
          if ((humanStats?.counts?.blunder || 0) === 0) {
            this._unlockAchievement('blunder_free');
          }
          if ((review.perf?.elo || 0) >= 1600) {
            this._unlockAchievement('master_perf_1600');
          }
        }
      }
      if (this.activeEndgameDrill) {
        const d = this.activeEndgameDrill;
        const ok = d.goalType === 'draw'
          ? (result.winner === 'draw' || result.winner === d.goalSide)
          : result.winner === d.goalSide;
        if (ok) this._unlockAchievement('endgame_student');
      }

      this.hud.showGameOverModal(result, review, this.game.history, {
        isOnline: this.onlineMode,
        isTournamentMatch: !!(this.activeTournamentMatchId && this.passPlay)
      });
      this._syncPostAnalysisStrip();
      this._syncProfileSummary();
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
      if (this.game.result || this.aiBattle || this.passPlay || this.onlineMode || this.isImportedPgn || this.puzzleState || this.sandboxSnapshot || this.activeEndgameDrill) return;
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
          isChess960: this.isChess960,
          chess960Id: this.chess960Id,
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
      if (window.innerWidth <= 900) {
        this.hud.setResumeStrip(true, `⏯ Yarım kalan maç (${moveNum}. hamle • ${sideText})`);
      } else {
        this.hud.showResumeModal(
          `Yarım kalan maç (${moveNum}. hamle, taraf: ${sideText}) bulundu. Kaldığınız yerden ve saatlerle devam etmek ister misiniz?`
        );
      }
    }

    _resumePendingAutosave() {
      const saved = this._pendingAutosave;
      this._pendingAutosave = null;
      if (!saved) return;
      this.hud.setMobileNavTab('play');
      this.hud.setResumeStrip(false);
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.puzzleState = null;
      this.hud.setPuzzleBanner(false);
      this.isImportedPgn = false;
      this.aiBattle = false;

      this.scenario = saved.scenario || 'classic';
      this.isChess960 = !!saved.isChess960;
      this.chess960Id = saved.chess960Id || null;
      this.scenarioLabel = this.isChess960
        ? `CHESS960 ${this.chess960Id || ''}`.trim()
        : (saved.scenario === 'blitz' ? 'BLITZ TOURNEY' : saved.scenario === 'endgame' ? 'ENDGAME DRILL' : 'TOURNAMENT MODE');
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
        matches,
        badges: AchievementsSystem ? AchievementsSystem.getAllWithStatus() : []
      });
    }

    _clearCareerStats() {
      try {
        localStorage.removeItem(CAREER_KEY);
      } catch (_) {}
      this._syncProfileSummary();
      this._openCareerModal();
      this._showToast('Kariyer istatistikleri sıfırlandı');
    }

    _triggerEngineTurnOrAnalysis() {
      if (this.game.result || (this.isImportedPgn && !this.sandboxSnapshot) || this.puzzleState) {
        this.hud.setAiThinking(false);
        return;
      }
      const fen = this.game.getFEN();
      const turn = this.game.getTurn();
      const isAiTurn = this.sandboxSnapshot
        ? (this.sandboxAiOn && turn !== this.humanColor)
        : (!this.passPlay && !this.onlineMode && (this.aiBattle || turn !== this.humanColor));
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
          chess960: this.isChess960,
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
                !this.isImportedPgn &&
                (!this.sandboxSnapshot || this.sandboxAiOn)
              ) {
                const legalC = this.game.getAllLegalMoves();
                const cm = legalC.find((m) => m.castling && m.from === fromSq && m.rookFrom === toSq);
                if (cm) {
                  this._commitMove(cm.from, cm.to, null, false, true);
                } else {
                  this._commitMove(fromSq, toSq, promo, false, false);
                }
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
          chess960: this.isChess960,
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
      if (plyCount === 0 || this.isAnimating || (this.isImportedPgn && !this.sandboxSnapshot)) return;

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
        this._finishPuzzleRush('Sonlandırıldı');
        return;
      }

      if (this.game.result || this.isImportedPgn || this.puzzleState || this.sandboxSnapshot) return;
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
        this._showToast('⚡ Puzzle Rush sırasında beraberlik teklif edilemez');
        return;
      }

      if (this.game.result || this.isImportedPgn || this.puzzleState || this.sandboxSnapshot) return;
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

      if (this.game.result || this.isImportedPgn || this.puzzleState || this.sandboxSnapshot) return;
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
      this.onlineSpectator = false;
      this._onlineMatchConfig = null;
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
        if (this.mp?.role === 'guest' && this.game.getPlyCount() === 0) {
          if (typeof msg.baseMinutes === 'number' && msg.baseMinutes > 0) {
            this._setTimeControl(msg.baseMinutes);
          }
          if (msg.chess960 && msg.startFen) {
            this.isChess960 = true;
            this.chess960Id = msg.chess960Id || '#960';
            this._onlineMatchConfig = { chess960: true, startFen: msg.startFen, chess960Id: this.chess960Id };
            this.scenarioLabel = `ONLINE CHESS960 ${this.chess960Id}`;
            this.game.reset(msg.startFen);
            this._syncAllToCurrentGame();
            this._showToast(`🎲 Online Chess960 ${this.chess960Id} senkronize edildi!`);
          }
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
        this._commitMove(fromSq, toSq, promo, true, !!msg.preferCastling);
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
      this.hud.setMobileNavTab('play');
      this.hud.setResumeStrip(false);
      this._clearAutosave();
      this.hud.hideOnlineModal();
      this.hud.hideGameOverModal();
      this.hud.hideBlunderBanner();
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this._clearVariantModes({ keepChess960: true, resetTournament: true });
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
      let onlineStartFen = ChessRules.START_FEN;
      if (this.mp?.role === 'host' && this.isChess960) {
        onlineStartFen = this.game.history[0]?.fen || ChessRules.START_FEN;
        this._onlineMatchConfig = { chess960: true, startFen: onlineStartFen, chess960Id: this.chess960Id };
      } else if (this.mp?.role === 'guest' && this._onlineMatchConfig?.chess960 && this._onlineMatchConfig.startFen) {
        this.isChess960 = true;
        this.chess960Id = this._onlineMatchConfig.chess960Id;
        onlineStartFen = this._onlineMatchConfig.startFen;
      } else {
        this.isChess960 = false;
        this.chess960Id = null;
      }
      this.game.reset(onlineStartFen);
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
        chess960: this.isChess960,
        chess960Id: this.chess960Id,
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
      this.isChess960 = !!snap.chess960;
      this.chess960Id = snap.chess960Id || null;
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
      this._triggerEngineTurnOrAnalysis();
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
      this.hud.setMobileNavTab('play');
      this.hud.setResumeStrip(false);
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
      this._clearVariantModes({ resetTournament: true });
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
      this._clearVariantModes({ resetTournament: true });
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
      this.hud.setMobileNavTab('play');
      this.hud.setResumeStrip(false);
      this.hud.setPostAnalysisStrip({ visible: false, isGameOver: false });
      const orderRank = { Kolay: 0, Orta: 1, Zor: 2 };
      all.sort((a, b) => (orderRank[a.difficulty] ?? 1) - (orderRank[b.difficulty] ?? 1));

      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this._clearVariantModes({ resetTournament: true });
      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
      this.hud.hideGameOverModal();
      this.hud.hideBlunderBanner();
      this.scene3d.resetAtmosphereAndCamera();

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
      if (this.rushState.score >= 10) {
        this._unlockAchievement('puzzle_rush_10');
      }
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

      this.hud.setMobileNavTab('play');
      this.hud.setResumeStrip(false);
      this.hud.setPostAnalysisStrip({ visible: false, isGameOver: false });

      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this._clearVariantModes({ resetTournament: true });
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

      this.hud.setMobileNavTab('play');
      this.hud.setResumeStrip(false);

      if (this.onlineMode) {
        this.onlineMode = false;
        this.mp?.disconnect(true);
        this.hud.updateOnlineStatusUI('idle', {});
      }
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this._clearVariantModes({ resetTournament: true });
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

    // =========================================================================
    // v2.1.0 PRO MAX: ENDGAME TRAINER, SANDBOX, HEATMAP, BADGES, TOURNAMENT, BACKUP
    // =========================================================================
    _clearVariantModes({ keepChess960 = false, resetTournament = false } = {}) {
      if (!keepChess960) {
        this.isChess960 = false;
        this.chess960Id = null;
      }
      this.activeEndgameDrill = null;
      this.hud.setEndgameGoalBanner(false);
      this.sandboxSnapshot = null;
      this.sandboxAiOn = false;
      this.hud.setSandboxBanner(false);
      if (resetTournament) {
        this.activeTournamentMatchId = null;
      }
    }

    _unlockAchievement(id) {
      if (!AchievementsSystem) return;
      AchievementsSystem.unlock(id, (badge) => {
        this.sound.playPromotion();
        NativeBridge?.hapticCheck();
        this._syncProfileSummary();
        this._showToast(`🏅 Yeni Rozet: ${badge.icon} ${badge.title}!`, 3200);
      });
    }

    _startEndgameDrill(drillId) {
      if (!EndgameTrainer) return;
      const drill = EndgameTrainer.getById(drillId);
      if (!drill) return;
      this.hud.setMobileNavTab('play');
      this.hud.setResumeStrip(false);
      if (this.onlineMode) {
        this.onlineMode = false;
        this.onlineSpectator = false;
        this.mp?.disconnect(true);
        this.hud.updateOnlineStatusUI('idle', {});
      }
      this._clearAutosave();
      this.hud.hideBlunderBanner();
      this.hud.hideGameOverModal();
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.puzzleState = null;
      this.masterGameState = null;
      this.sandboxSnapshot = null;
      this.hud.setSandboxBanner(false);
      this.hud.setMasterPlaybackBar(false);
      this.hud.setPuzzleBanner(false);

      this.isImportedPgn = false;
      this.aiBattle = false;
      this.passPlay = false;
      this.isChess960 = false;
      this.chess960Id = null;
      this._onlineMatchConfig = null;
      this.activeEndgameDrill = drill;
      this.scenario = 'endgame_drill';
      this.scenarioLabel = `EĞİTİM • ${drill.title}`;
      this.humanColor = drill.goalSide || 'w';
      this.sidePreference = this.humanColor;
      this.hud.setSideActive(this.sidePreference);

      this.game.reset(drill.fen);
      this.viewingPly = 0;
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this._setTimeControl(5);
      this.lastTickMs = performance.now();

      const flip = this.humanColor === 'b';
      this.scene3d.setFlipped(flip);
      this.hud.setBoardFlipped(flip);
      this.hud.updatePlayersForMode(false, skillToElo(this.skillLevel), this.humanColor);
      this.hud.updateEngineStatus({
        mode: this.engine.engineMode,
        skill: this.skillLevel,
        elo: skillToElo(this.skillLevel),
        scenarioLabel: this.scenarioLabel
      });
      this.hud.setEndgameGoalBanner(true, `🎓 ${drill.title}: ${drill.goal}`);
      this.scene3d.resetAtmosphereAndCamera();
      this._syncAllToCurrentGame();
      this._triggerEngineTurnOrAnalysis();
      this._showToast(`🎓 ${drill.title} yüklendi`);
    }

    _enterSandbox() {
      if (this.onlineMode || this.puzzleState) {
        this._showToast('Online veya Bulmaca modunda Deneme Modu açılamaz');
        return;
      }
      if (this.sandboxSnapshot) {
        this._showToast('Zaten Deneme Modu içindesiniz');
        return;
      }
      const baseEntry = this.game.history[this.viewingPly] || this.game.history[this.game.history.length - 1];
      if (!baseEntry) return;

      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.hud.hideBlunderBanner();

      const savedMasterTimer = this.masterGameState?.timer || null;
      if (savedMasterTimer) {
        clearInterval(savedMasterTimer);
        this.masterGameState.playing = false;
      }

      this.sandboxSnapshot = {
        game: this.game,
        viewingPly: this.viewingPly,
        isImportedPgn: this.isImportedPgn,
        masterGameState: this.masterGameState,
        scenario: this.scenario,
        scenarioLabel: this.scenarioLabel,
        humanColor: this.humanColor,
        aiBattle: this.aiBattle,
        passPlay: this.passPlay,
        passPlayAutoRotate: this.passPlayAutoRotate,
        isChess960: this.isChess960,
        chess960Id: this.chess960Id,
        activeEndgameDrill: this.activeEndgameDrill
      };

      this.masterGameState = null;
      this.hud.setMasterPlaybackBar(false);
      this.hud.setEndgameGoalBanner(false);
      this.isImportedPgn = false;
      this.aiBattle = false;
      this.sandboxAiOn = false;
      this.passPlay = true;
      this.passPlayAutoRotate = false;
      this.humanColor = baseEntry.state.turn || 'w';
      this.scenarioLabel = '🧪 DENEME MODU (SANDBOX)';

      this.game = new ChessRules.ChessGame(baseEntry.fen);
      this.viewingPly = 0;
      this.selectedSq = -1;
      this.legalMovesForSelected = [];
      this.latestBestMove = null;
      this.latestMultiPvLines = [];
      this.scene3d.resetAtmosphereAndCamera();
      this.hud.setSandboxBanner(true, this.sandboxAiOn, `🧪 DENEME MODU (${baseEntry.san ? baseEntry.san + ' sonrası' : 'Seçili Konum'})`);
      this._syncAllToCurrentGame();
      this._triggerEngineTurnOrAnalysis();
      this._showToast('🧪 Deneme Modu açıldı: Ana maça dokunmadan hamle deneyebilirsiniz!');
    }

    _toggleSandboxAi() {
      if (!this.sandboxSnapshot) return;
      this.sandboxAiOn = !this.sandboxAiOn;
      this.passPlay = !this.sandboxAiOn;
      if (this.sandboxAiOn) {
        this.humanColor = this.game.getTurn();
        this._triggerEngineTurnOrAnalysis();
        this._showToast('🤖 Deneme Modunda Stockfish yanıtlayacak');
      } else {
        this.engine.stop();
        clearTimeout(this._aiMoveTimer);
        this._aiMoveTimer = null;
        this.hud.setAiThinking(false);
        this._triggerEngineTurnOrAnalysis();
        this._showToast('Deneme Modu: Her iki tarafı serbest oynayın');
      }
      this.hud.setSandboxBanner(true, this.sandboxAiOn);
    }

    _sandboxUndo() {
      if (!this.sandboxSnapshot) return;
      this._undoMove();
    }

    _exitSandbox() {
      const snap = this.sandboxSnapshot;
      if (!snap) return;
      this.sandboxSnapshot = null;
      this.sandboxAiOn = false;
      this._sessionId++;
      this.engine.stop();
      this._clearTransientTimers();
      this.hud.setAiThinking(false);
      this.hud.setSandboxBanner(false);

      this.game = snap.game;
      this.viewingPly = snap.viewingPly;
      this.isImportedPgn = snap.isImportedPgn;
      this.masterGameState = snap.masterGameState;
      this.scenario = snap.scenario;
      this.scenarioLabel = snap.scenarioLabel;
      this.humanColor = snap.humanColor;
      this.aiBattle = snap.aiBattle;
      this.passPlay = snap.passPlay;
      this.passPlayAutoRotate = snap.passPlayAutoRotate;
      this.isChess960 = snap.isChess960;
      this.chess960Id = snap.chess960Id;
      this.activeEndgameDrill = snap.activeEndgameDrill;

      if (this.masterGameState) {
        this.hud.setMasterPlaybackBar(true, this.masterGameState.meta.title, false, `${this.viewingPly}/${this.game.getPlyCount()}`);
      }
      if (this.activeEndgameDrill) {
        this.hud.setEndgameGoalBanner(true, `🎓 ${this.activeEndgameDrill.title}: ${this.activeEndgameDrill.goal}`);
      }
      this.scene3d.resetAtmosphereAndCamera();
      this._syncAllToCurrentGame();
      if (this.isImportedPgn) {
        this._analyzeCurrentViewedPosition();
      } else if (!this.game.result) {
        this._triggerEngineTurnOrAnalysis();
      }
      this._showToast('↩ Ana maça geri dönüldü');
    }

    _activatePieceHeatmap(mode = 'all') {
      this.pieceHeatmapFilter = mode || 'all';
      this.heatmapOn = true;
      this.hud.updateHeatmapToggle(true);
      this.hud.setPieceHeatmapPill(true, this.pieceHeatmapFilter);
      this._refreshHeatmap();
      this._showToast(mode === 'control' ? '❖ Kare Kontrol Isı Haritası aktif' : '🔥 Maç Taş Isı Haritası aktif');
    }

    _openTournamentModal() {
      if (!MiniTournament) return;
      let league = MiniTournament.loadLeague();
      if (!league) {
        league = MiniTournament.createLeague([this.playerName || '1. Oyuncu', '2. Oyuncu', '3. Oyuncu', '4. Oyuncu']);
      }
      this.hud.showTournamentModal(league, MiniTournament.computeStandings(league));
    }

    _createTournament(names) {
      if (!MiniTournament) return;
      const league = MiniTournament.createLeague(names);
      this.hud.showTournamentModal(league, MiniTournament.computeStandings(league));
      this._showToast('🏆 4 Kişilik Round-Robin Turnuva fikstürü oluşturuldu!');
    }

    _playTournamentMatch(matchId) {
      if (!MiniTournament) return;
      const league = MiniTournament.loadLeague();
      const match = league?.matches?.find((m) => m.id === matchId);
      if (!match) return;
      const wName = `${league.players[match.wIdx] || 'Beyaz'} (Beyaz)`;
      const bName = `${league.players[match.bIdx] || 'Siyah'} (Siyah)`;
      this.activeTournamentMatchId = matchId;
      this._startScenario('pass_play', {
        keepTournamentMatch: true,
        whiteName: wName,
        blackName: bName,
        passPlayLabel: `MİNİ TURNUVA • TUR ${match.round}`,
        disablePassRotate: false,
        silentToast: true
      });
      this._showToast(`🏆 Tur ${match.round}: ${league.players[match.wIdx]} vs ${league.players[match.bIdx]} başladı!`);
    }

    _setTournamentMatchResult(matchId, resStr) {
      if (!MiniTournament) return;
      const league = MiniTournament.recordMatchResult(matchId, resStr);
      if (league) {
        this.hud.showTournamentModal(league, MiniTournament.computeStandings(league));
      }
    }

    _recordCurrentMatchToTournament() {
      if (!MiniTournament || !this.activeTournamentMatchId || !this._lastGameResult) return;
      const r = this._lastGameResult;
      const resStr = r.winner === 'w' ? '1-0' : r.winner === 'b' ? '0-1' : '1/2-1/2';
      const matchId = this.activeTournamentMatchId;
      this.activeTournamentMatchId = null;
      const league = MiniTournament.recordMatchResult(matchId, resStr);
      if (league) {
        this.hud.showTournamentModal(league, MiniTournament.computeStandings(league));
        this._showToast(`🏆 Sonuç (${resStr}) turnuva tablosuna işlendi!`);
      }
    }

    _exportBackupJson() {
      try {
        const payload = {
          app: 'GrandmasterChessLab',
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          playerName: localStorage.getItem(PLAYER_NAME_KEY) || this.playerName || 'OYUNCU',
          career: this._loadCareerMatches(),
          mistakes: this._loadMistakes(),
          puzzleStats: this._loadPuzzleStats(),
          rushBest: this._loadRushBest(),
          achievements: AchievementsSystem ? AchievementsSystem.exportRaw() : {},
          tournament: MiniTournament ? MiniTournament.loadLeague() : null,
          settings: {
            theme: localStorage.getItem(THEME_KEY) || 'walnut',
            pieceStyle: localStorage.getItem(PIECE_STYLE_KEY) || 'staunton',
            cinematicMate: localStorage.getItem(CINEMATIC_KEY) || 'true',
            voiceEnabled: localStorage.getItem('gm_chess_lab_voice_enabled') || 'true',
            voiceUri: localStorage.getItem('gm_chess_lab_voice_uri') || 'auto'
          }
        };
        const dateTag = new Date().toISOString().slice(0, 10);
        this.hud.downloadFile(
          `grandmaster-chess-backup-${dateTag}.json`,
          JSON.stringify(payload, null, 2),
          'application/json;charset=utf-8'
        );
        this._showToast('💾 Tüm veriler JSON olarak indirildi!');
      } catch (err) {
        this._showToast('Yedek oluşturulamadı');
      }
    }

    async _importBackupJsonFile(file) {
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!data || data.app !== 'GrandmasterChessLab' || typeof data !== 'object') {
          this._showToast('❌ Geçersiz yedek dosyası');
          return;
        }
        if (typeof data.playerName === 'string' && data.playerName.trim()) {
          this._savePlayerName(data.playerName);
        }
        if (Array.isArray(data.career)) {
          localStorage.setItem(CAREER_KEY, JSON.stringify(data.career.slice(0, 50)));
        }
        if (Array.isArray(data.mistakes)) {
          localStorage.setItem(MISTAKES_KEY, JSON.stringify(data.mistakes.slice(0, 50)));
        }
        if (data.puzzleStats && typeof data.puzzleStats === 'object') {
          localStorage.setItem(PUZZLE_STATS_KEY, JSON.stringify(data.puzzleStats));
          this.puzzleStats = this._loadPuzzleStats();
        }
        if (typeof data.rushBest === 'number') {
          this._saveRushBest(data.rushBest);
        }
        if (data.achievements && AchievementsSystem) {
          AchievementsSystem.importRaw(data.achievements);
        }
        if (data.tournament && MiniTournament) {
          MiniTournament.saveLeague(data.tournament);
        }
        if (data.settings && typeof data.settings === 'object') {
          if (data.settings.theme) this._selectTheme(data.settings.theme);
          if (data.settings.pieceStyle) this._selectPieceStyle(data.settings.pieceStyle);
          if (typeof data.settings.cinematicMate === 'string') {
            localStorage.setItem(CINEMATIC_KEY, data.settings.cinematicMate);
            this.cinematicMate = data.settings.cinematicMate !== 'false';
            this.hud.setCinematicMateToggle(this.cinematicMate);
          }
          if (this.voice && typeof data.settings.voiceEnabled === 'string') {
            this.voice.setEnabled(data.settings.voiceEnabled !== 'false');
            this.hud.setVoiceToggle(this.voice.enabled);
          }
          if (this.voice && typeof data.settings.voiceUri === 'string') {
            this.voice.setPreferredVoice(data.settings.voiceUri);
          }
        }
        this._syncProfileSummary();
        this._showToast('✅ Yedek başarıyla içe aktarıldı!');
      } catch (_) {
        this._showToast('❌ Yedek JSON dosyası okunamadı');
      }
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.chessApp = new GrandmasterChessLabApp();
  });
})(window);
