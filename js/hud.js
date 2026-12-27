/**
 * GRANDMASTER CHESS LAB - v42.0 TOURNAMENT EDITION
 * Spatial Glassmorphism HUD Controller
 */
(function (global) {
  'use strict';

  function formatClock(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function formatNps(nps) {
    if (!nps || nps <= 0) return '--';
    if (nps >= 1000000) return (nps / 1000000).toFixed(2) + 'M';
    if (nps >= 1000) return Math.round(nps / 1000) + 'K';
    return String(nps);
  }

  class ChessHUD {
    constructor(callbacks = {}) {
      this.cb = callbacks;
      this._cacheElements();
      this._bindEvents();
    }

    _cacheElements() {
      this.elStatusText = document.getElementById('engine-status-text');
      this.elThemeLabel = document.getElementById('theme-label');
      this.elArrowsBtn = document.getElementById('btn-arrows-toggle');
      this.elXrayHeaderBtn = document.getElementById('btn-xray-toggle');
      this.elXrayHeaderLabel = document.getElementById('xray-header-label');
      this.elHeatmapBtn = document.getElementById('btn-heatmap-toggle');
      this.elViewLabel = document.getElementById('view-toggle-label');
      this.elSoundIcon = document.getElementById('sound-icon');
      this.elSoundLabel = document.getElementById('sound-label');

      this.elEvalReadout = document.getElementById('eval-readout');
      this.elNeedleGroup = document.getElementById('eval-needle-group');
      this.elAdvBarWhite = document.getElementById('advantage-bar-white');

      this.elSkillSlider = document.getElementById('skill-slider');
      this.elSkillBadge = document.getElementById('skill-elo-badge');

      this.elRightPanel = document.querySelector('.right-panel');
      this.elCardBlack = document.getElementById('card-black');
      this.elCardWhite = document.getElementById('card-white');
      this.elAvatarBlack = document.getElementById('avatar-black');
      this.elAvatarWhite = document.getElementById('avatar-white');
      this.elNameBlack = document.getElementById('name-black');
      this.elSideTagBlack = document.getElementById('side-tag-black');
      this.elCareerChipBlack = document.getElementById('career-chip-black');
      this.elRatingBlack = document.getElementById('rating-black');
      this.elAiSpinnerB = document.getElementById('ai-thinking-spinner-b');
      this.elAiSpinnerW = document.getElementById('ai-thinking-spinner-w');
      this.elNameWhite = document.getElementById('name-white');
      this.elSideTagWhite = document.getElementById('side-tag-white');
      this.elCareerChipWhite = document.getElementById('career-chip-white');
      this.elRatingWhite = document.getElementById('rating-white');
      this.elClockBlack = document.getElementById('clock-black');
      this.elClockWhite = document.getElementById('clock-white');
      this.elCapturedBlack = document.getElementById('captured-black');
      this.elCapturedWhite = document.getElementById('captured-white');
      this.elFlipBoardBtn = document.getElementById('btn-flip-board');
      this.elCheckWarningPill = document.getElementById('check-warning-pill');
      this.elCheckWarningText = document.getElementById('check-warning-text');
      this.elResignBtn = document.getElementById('btn-resign');
      this.elClearCareerBtn = document.getElementById('btn-clear-career');
      this._humanColor = 'w';
      this._isAiBattle = false;
      this._isPgnMode = false;
      this._resignConfirmTimer = null;
      this._clearConfirmTimer = null;

      this.elHistoryBanner = document.getElementById('history-banner');
      this.elHistoryBannerText = document.getElementById('history-banner-text');
      this.elNotationTbody = document.getElementById('notation-tbody');
      this.elNotationScroll = document.getElementById('notation-scroll');

      this.elChartWinPct = document.getElementById('chart-win-pct');
      this.elChartAreaPos = document.getElementById('eval-area-pos');
      this.elChartAreaNeg = document.getElementById('eval-area-neg');
      this.elChartLine = document.getElementById('eval-line-path');

      this.elOpeningBadge = document.getElementById('opening-badge');
      this.elMultiPvStrip = document.getElementById('multipv-strip');
      this.elCoachTipText = document.getElementById('coach-tip-text');
      this.elPuzzleBanner = document.getElementById('puzzle-banner');
      this.elPuzzleBannerText = document.getElementById('puzzle-banner-text');
      this.elBmMove = document.getElementById('bm-move');
      this.elBmPv = document.getElementById('bm-pv');
      this.elBmDepth = document.getElementById('bm-depth');
      this.elBmNps = document.getElementById('bm-nps');

      this.elPromoModal = document.getElementById('promotion-modal');
      this.elMenuModal = document.getElementById('menu-modal');
      this.elArrowStateLabel = document.getElementById('arrow-state-label');
      this.elGameOverModal = document.getElementById('gameover-modal');
      this.elGameOverBadge = document.getElementById('gameover-badge');
      this.elGameOverTitle = document.getElementById('gameover-title');
      this.elGameOverReason = document.getElementById('gameover-reason');
      this.elGoAccWhite = document.getElementById('go-acc-white');
      this.elGoAccBlack = document.getElementById('go-acc-black');
      this.elGoCountsWhite = document.getElementById('go-counts-white');
      this.elGoCountsBlack = document.getElementById('go-counts-black');

      this.elPgnImportModal = document.getElementById('pgn-import-modal');
      this.elPgnTextarea = document.getElementById('pgn-input-area');
      this.elPgnImportErr = document.getElementById('pgn-import-error');

      this.elCareerModal = document.getElementById('career-modal');
      this.elCareerModalTitle = document.getElementById('career-modal-title');
      this.elBtnEditPlayerName = document.getElementById('btn-edit-player-name');
      this.elCareerNameEditRow = document.getElementById('career-name-edit-row');
      this.elCareerNameInput = document.getElementById('career-name-input');
      this.elCareerTotal = document.getElementById('career-total');
      this.elCareerWinrate = document.getElementById('career-winrate');
      this.elCareerAvgAcc = document.getElementById('career-avg-acc');
      this.elCareerWdl = document.getElementById('career-wdl');
      this.elCareerList = document.getElementById('career-history-list');

      this.elWelcomeModal = document.getElementById('welcome-name-modal');
      this.elWelcomeNameInput = document.getElementById('welcome-name-input');
      this._playerName = 'OYUNCU';

      // Mobile Cockpit & Bottom Sheet Elements
      this._boardFlipped = false;
      this._latestTurn = 'w';
      this._latestWhiteSec = 600;
      this._latestBlackSec = 600;
      this._latestCapWhite = [];
      this._latestCapBlack = [];
      this._latestCheckColor = null;
      this._thinkState = { w: false, b: false };
      this._sheetTab = 'analysis';
      this._sheetOpen = false;

      this.elMobOppCard = document.getElementById('mob-opp-card');
      this.elMobOppAvatar = document.getElementById('mob-opp-avatar');
      this.elMobOppName = document.getElementById('mob-opp-name');
      this.elMobOppRating = document.getElementById('mob-opp-rating');
      this.elMobOppSpinner = document.getElementById('mob-opp-spinner');
      this.elMobOppCaptured = document.getElementById('mob-opp-captured');
      this.elMobOppClockShell = document.getElementById('mob-opp-clock-shell');
      this.elMobOppClock = document.getElementById('mob-opp-clock');

      this.elMobUserCard = document.getElementById('mob-user-card');
      this.elMobUserAvatar = document.getElementById('mob-user-avatar');
      this.elMobUserName = document.getElementById('mob-user-name');
      this.elMobUserCareerChip = document.getElementById('mob-user-career-chip');
      this.elMobUserSpinner = document.getElementById('mob-user-spinner');
      this.elMobUserRating = document.getElementById('mob-user-rating');
      this.elMobUserCaptured = document.getElementById('mob-user-captured');
      this.elMobUserClockShell = document.getElementById('mob-user-clock-shell');
      this.elMobUserClock = document.getElementById('mob-user-clock');

      this.elMobEvalReadout = document.getElementById('mob-eval-readout');
      this.elMobCoachTipText = document.getElementById('mob-coach-tip-text');
      this.elMobBtnView = document.getElementById('mob-btn-view');
      this.elMobBtnSound = document.getElementById('mob-btn-sound');
      this.elMobBtnXray = document.getElementById('mob-stage-btn-xray');
      this.elMobBtnAnalysis = document.getElementById('mob-btn-analysis');
      this.elMobBtnNewGameSheet = document.getElementById('mob-btn-new-game-sheet');

      // v2.2.0 Mobile 4-Tab Nav, Tab Screens & New Game Bottom Sheet
      this.elMobBottomNav = document.getElementById('mobile-bottom-nav');
      this.mobNavBtns = document.querySelectorAll('#mobile-bottom-nav .mob-nav-btn');
      this.elMobTabStudy = document.getElementById('mob-tab-study');
      this.elMobTabTools = document.getElementById('mob-tab-tools');
      this.elMobTabProfile = document.getElementById('mob-tab-profile');
      this.elMobResumeStrip = document.getElementById('mob-resume-strip');
      this.elMobResumeText = document.getElementById('mob-resume-text');
      this.elMobPostAnalysisStrip = document.getElementById('mob-post-analysis-strip');
      this.elMobPostPawnStructBtn = document.getElementById('mob-post-pawn-struct');
      this.elMobPostShareCard = document.getElementById('mob-post-share-card');
      this.elMobProfNameBadge = document.getElementById('mob-prof-name-badge');
      this.elMobProfStatsSummary = document.getElementById('mob-prof-stats-summary');
      this.elMobProfThemeBadge = document.getElementById('mob-prof-theme-badge');
      this.elMobProfVoiceBtn = document.getElementById('mob-prof-voice-toggle');
      this.elMobProfVoiceCmdBtn = document.getElementById('mob-prof-voice-cmd');
      this.elMobProfBlindfoldBtn = document.getElementById('mob-prof-blindfold');
      this.elMobProfCinematicBtn = document.getElementById('mob-prof-cinematic');

      this.elNewGameSheet = document.getElementById('new-game-sheet');
      this.elNewGameSheetBackdrop = document.getElementById('new-game-sheet-backdrop');
      this.elNewGameChrome = this.elNewGameSheet?.querySelector('.mobile-sheet-chrome') || null;
      this.elMobNgPassRotateBtn = document.getElementById('mob-ng-pass-rotate');
      this._ngSheetOpen = false;
      this._ngTab = 'bot';
      this._ngDraft = { bot: 'gm', minutes: 10, chess960: false, side: 'w', handicap: 'none' };
      this._activeMobTab = 'play';
      if (document.body) document.body.dataset.mobTab = 'play';

      this.elMobOpeningBadge = document.getElementById('mob-opening-badge');
      this.elBlunderBanner = document.getElementById('blunder-recovery-banner');
      this.elBlunderMsg = document.getElementById('blunder-rec-msg');
      this.elBlunderUndoBtn = document.getElementById('btn-blunder-undo');
      this.elBlunderDismissBtn = document.getElementById('btn-blunder-dismiss');
      this.elGoCriticalBtn = document.getElementById('go-critical-mistake');
      this.elResumeModal = document.getElementById('resume-game-modal');
      this.elResumeSummary = document.getElementById('resume-game-summary');
      this.elBtnResumeSaved = document.getElementById('btn-resume-saved');
      this.elBtnDiscardSaved = document.getElementById('btn-discard-saved');
      this.botProfileBtns = document.querySelectorAll('.bot-profile-btn');
      this.themePickBtns = document.querySelectorAll('.theme-pick-btn');
      this._blunderTimer = null;

      // v1.0.8 Online / Puzzles / Master Games / Eval Graph Elements
      this.elOnlineBanner = document.getElementById('online-conn-banner');
      this.elOnlineDot = document.getElementById('online-status-dot');
      this.elOnlineConnText = document.getElementById('online-conn-text');
      this.elBtnOnlineRematch = document.getElementById('btn-online-rematch');
      this.elMasterBar = document.getElementById('master-playback-bar');
      this.elMasterBarTitle = document.getElementById('master-bar-title');
      this.elBtnMasterPlay = document.getElementById('btn-master-play');
      this.elPuzzleStreakPill = document.getElementById('puzzle-streak-pill');
      this.elBtnPuzzleHint = document.getElementById('btn-puzzle-hint');
      this.elBtnPuzzleNext = document.getElementById('btn-puzzle-next');
      this.elPassPlayRotateBtn = document.getElementById('btn-passplay-rotate');

      this.elOnlineModal = document.getElementById('online-modal');
      this.elOnlineRoomDisplay = document.getElementById('online-room-display');
      this.elOnlineRoomCode = document.getElementById('online-room-code');
      this.elOnlineModalStatus = document.getElementById('online-modal-status');
      this.elOnlineCodeInput = document.getElementById('online-code-input');
      this.elBtnOnlineDisconnect = document.getElementById('btn-online-disconnect');

      this.elPuzzlesModal = document.getElementById('puzzles-modal');
      this.elPuzzlesList = document.getElementById('puzzles-list');
      this.elModalPuzzleStreak = document.getElementById('modal-puzzle-streak');
      this.elModalPuzzleBest = document.getElementById('modal-puzzle-best');
      this.elModalPuzzleSolved = document.getElementById('modal-puzzle-solved');

      this.elMastersModal = document.getElementById('masters-modal');
      this.elMastersList = document.getElementById('masters-list');

      this.elGoEvalWrap = document.getElementById('gameover-eval-wrap');
      this.elGoEvalSvg = document.getElementById('gameover-eval-svg');
      this.elGoRematchBtn = document.getElementById('go-rematch');

      // v1.0.9 Pro Elements (Voice, Editor, Mistakes, Reactions, Piece Styles, Blindfold, Update)
      this.pieceStyleBtns = document.querySelectorAll('.piece-style-btn');
      this.elBlindfoldBtn = document.getElementById('btn-blindfold-toggle');
      this.elBlindfoldPill = document.getElementById('blindfold-pill');
      this.elBlindfoldPillText = document.getElementById('blindfold-pill-text');
      this.elCinematicBtn = document.getElementById('btn-cinematic-toggle');
      this.elVoiceBtn = document.getElementById('btn-voice-toggle');
      this.elVoiceSelect = document.getElementById('voice-select');
      this.elVoiceTestBtn = document.getElementById('btn-voice-test');
      this.elOnlineReactionBar = document.getElementById('online-reaction-bar');
      this.elOnlineReactionBubble = document.getElementById('online-reaction-bubble');
      this._reactionTimer = null;
      this.elUpdateBanner = document.getElementById('update-banner');
      this.elUpdateBannerText = document.getElementById('update-banner-text');
      this.elUpdateBannerLink = document.getElementById('update-banner-link');

      this.elBoardEditorModal = document.getElementById('board-editor-modal');
      this.elEditorGrid = document.getElementById('editor-board-grid');
      this.elEditorFenInput = document.getElementById('editor-fen-input');
      this.elEditorError = document.getElementById('editor-error-msg');
      this._editorBoard = new Array(64).fill(null);
      this._editorBrush = 'K';
      this._editorTurn = 'w';

      this.elMistakesModal = document.getElementById('mistakes-modal');
      this.elMistakesList = document.getElementById('mistakes-list');

      this.elClockShellWhite = this.elClockWhite?.closest('.dgt-clock-shell') || null;
      this.elClockShellBlack = this.elClockBlack?.closest('.dgt-clock-shell') || null;

      // v2.0.0 Studio Elements (Zen, Mic, Threat Radar, Puzzle Rush, Match Report & Share Card)
      this.elZenBtn = document.getElementById('btn-zen-mode');
      this.elZenBtnLabel = document.getElementById('zen-btn-label');
      this.elZenClocksPill = document.getElementById('zen-clocks-pill');
      this.elZenClockW = document.getElementById('zen-clock-w');
      this.elZenClockB = document.getElementById('zen-clock-b');
      this.elVoiceCmdBtn = document.getElementById('btn-voice-cmd');
      this.elThreatRadarBtn = document.getElementById('btn-threat-radar-toggle');
      this.elPuzzleRushLives = document.getElementById('puzzle-rush-lives');
      this.elPuzzleRushClock = document.getElementById('puzzle-rush-clock');
      this.elModalRushBest = document.getElementById('modal-rush-best');
      this.elGoPerfElo = document.getElementById('go-perf-elo');
      this.elGoPerfTitle = document.getElementById('go-perf-title');
      this.elGoCoachSummary = document.getElementById('go-coach-summary');

      this.elSheetBackdrop = document.getElementById('mobile-sheet-backdrop');
      this.elDrawerShell = document.getElementById('cockpit-drawer-shell');
      this.elSheetChrome = this.elDrawerShell?.querySelector('.mobile-sheet-chrome') || null;
      this.elMobSheetEngineTag = document.getElementById('mob-sheet-engine-tag');
      this.elMobSheetOpening = document.getElementById('mob-sheet-opening');
      this.elMobSheetDepth = document.getElementById('mob-sheet-depth');
      this.elMobSheetNps = document.getElementById('mob-sheet-nps');
      this.elMobSheetMultiPv = document.getElementById('mob-sheet-multipv');
      this.elExitConfirmModal = document.getElementById('exit-confirm-modal');

      // v2.1.0 Pro Max Elements (Handicap, Endgames, Sandbox, Pawn Structure, Badges, Tournament, Backup)
      this.handicapBtns = document.querySelectorAll('.handicap-btn');
      this.elBtnHandicapTarget = document.getElementById('btn-handicap-target');
      this.elPawnStructBtn = document.getElementById('btn-pawn-structure-toggle');
      this.elPieceHeatmapPill = document.getElementById('piece-heatmap-pill');
      this.elHeatmapFilterSelect = document.getElementById('heatmap-filter-select');
      this.elSandboxBanner = document.getElementById('sandbox-banner');
      this.elSandboxBannerText = document.getElementById('sandbox-banner-text');
      this.elBtnSandboxAi = document.getElementById('btn-sandbox-ai');
      this.elEndgameGoalBanner = document.getElementById('endgame-goal-banner');
      this.elEndgameGoalText = document.getElementById('endgame-goal-text');
      this.elEndgamesModal = document.getElementById('endgames-modal');
      this.elEndgamesList = document.getElementById('endgames-list');
      this.elTournamentModal = document.getElementById('tournament-modal');
      this.elTournStandingsBody = document.getElementById('tournament-standings-body');
      this.elTournFixturesList = document.getElementById('tournament-fixtures-list');
      this.elGoRecordTournamentBtn = document.getElementById('go-record-tournament');
      this.elCareerBadgesCount = document.getElementById('career-badges-count');
      this.elCareerBadgesGrid = document.getElementById('career-badges-grid');
      this.elBackupFileInput = document.getElementById('backup-file-input');

      // v2.3.0 Pro Studio Tabs, Command Palette & Mobile Hub Search
      this.elLeftStudioPanel = document.getElementById('left-studio-panel');
      this.studioTabBtns = document.querySelectorAll('.studio-tab-btn[data-studio-tab]');
      this.elCommandPaletteModal = document.getElementById('command-palette-modal');
      this.elCommandPaletteInput = document.getElementById('command-palette-input');
      this.elCommandPaletteList = document.getElementById('command-palette-list');
      this._cmdSelectedIndex = 0;
      this._cmdFilteredItems = [];

      this.elMobHubSearchInput = document.getElementById('mob-hub-search-input');
      this.elMobHubSearchClear = document.getElementById('mob-hub-search-clear');
      this.elMobHubSearchResults = document.getElementById('mob-hub-search-results');
    }

    _bindEvents() {
      document.getElementById('btn-theme-toggle')?.addEventListener('click', () => this.cb.onCycleTheme?.());
      document.getElementById('btn-pgn-import')?.addEventListener('click', () => this.showPgnImportModal());
      this.elArrowsBtn?.addEventListener('click', () => this.cb.onToggleBestArrow?.());
      this.elXrayHeaderBtn?.addEventListener('click', () => this.cb.onToggleBestArrow?.());
      this.elHeatmapBtn?.addEventListener('click', () => this.cb.onToggleHeatmap?.());
      document.querySelectorAll('.bot-profile-btn').forEach((btn) => {
        if (btn.closest('#new-game-sheet')) return;
        btn.addEventListener('click', () => this.cb.onSelectBotProfile?.(btn.dataset.bot));
      });
      this.themePickBtns?.forEach((btn) => {
        btn.addEventListener('click', () => this.cb.onSelectTheme?.(btn.dataset.theme));
      });
      this.pieceStyleBtns?.forEach((btn) => {
        btn.addEventListener('click', () => this.cb.onSelectPieceStyle?.(btn.dataset.pieceStyle));
      });
      this.elBlindfoldBtn?.addEventListener('click', () => this.cb.onToggleBlindfold?.());
      document.getElementById('btn-blindfold-quick-off')?.addEventListener('click', () => this.cb.onToggleBlindfold?.(false));
      this.elCinematicBtn?.addEventListener('click', () => this.cb.onToggleCinematicMate?.());
      this.elVoiceBtn?.addEventListener('click', () => this.cb.onToggleVoice?.());
      this.elVoiceSelect?.addEventListener('change', () => this.cb.onSelectVoiceUri?.(this.elVoiceSelect.value));
      this.elVoiceTestBtn?.addEventListener('click', () => this.cb.onTestVoice?.());
      document.getElementById('btn-update-dismiss')?.addEventListener('click', () => this.hideUpdateBanner());

      document.querySelectorAll('#online-reaction-bar .react-chip').forEach((btn) => {
        btn.addEventListener('click', () => this.cb.onOnlineReaction?.(btn.dataset.react || btn.textContent));
      });
      document.getElementById('btn-online-spectate')?.addEventListener('click', () => {
        this.cb.onOnlineSpectate?.(this.elOnlineCodeInput ? this.elOnlineCodeInput.value : '');
      });

      document.getElementById('btn-open-board-editor')?.addEventListener('click', () => {
        this.closeMobileSheet();
        this.cb.onOpenBoardEditor?.();
      });
      document.getElementById('menu-open-editor')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onOpenBoardEditor?.();
      });
      document.getElementById('btn-close-editor')?.addEventListener('click', () => this.hideBoardEditor());
      document.querySelectorAll('#editor-palette .ed-pal-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#editor-palette .ed-pal-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this._editorBrush = btn.dataset.piece || '';
        });
      });
      document.getElementById('btn-ed-turn-w')?.addEventListener('click', () => this._setEditorTurn('w'));
      document.getElementById('btn-ed-turn-b')?.addEventListener('click', () => this._setEditorTurn('b'));
      ['K', 'Q', 'k', 'q'].forEach((flag) => {
        document.getElementById(`ed-cast-${flag}`)?.addEventListener('change', () => this._syncEditorFenInput());
      });
      document.getElementById('btn-ed-start')?.addEventListener('click', () => {
        this.loadEditorFEN(global.ChessRules.START_FEN);
      });
      document.getElementById('btn-ed-clear')?.addEventListener('click', () => {
        this._editorBoard.fill(null);
        this._renderEditorBoard();
        this._syncEditorFenInput();
      });
      document.getElementById('btn-ed-load-fen')?.addEventListener('click', () => {
        if (this.elEditorFenInput) this.loadEditorFEN(this.elEditorFenInput.value);
      });
      document.getElementById('btn-ed-copy-fen')?.addEventListener('click', () => {
        this._syncEditorFenInput();
        if (this.elEditorFenInput) this.cb.onCopyText?.(this.elEditorFenInput.value, '📋 FEN panoya kopyalandı!');
      });
      document.getElementById('btn-editor-play-ai')?.addEventListener('click', () => {
        const fen = this._validateAndBuildEditorFEN();
        if (fen) {
          this.hideBoardEditor();
          this.cb.onPlayFromEditorFEN?.(fen);
        }
      });
      document.getElementById('btn-editor-analyze')?.addEventListener('click', () => {
        const fen = this._validateAndBuildEditorFEN();
        if (fen) {
          this.hideBoardEditor();
          this.cb.onAnalyzeFromEditorFEN?.(fen);
        }
      });

      document.getElementById('btn-open-mistakes')?.addEventListener('click', () => {
        this.closeMobileSheet();
        this.cb.onOpenMistakesModal?.();
      });
      document.getElementById('menu-open-mistakes')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onOpenMistakesModal?.();
      });
      document.getElementById('btn-close-mistakes')?.addEventListener('click', () => this.hideMistakesModal());
      document.getElementById('btn-close-mistakes-2')?.addEventListener('click', () => this.hideMistakesModal());
      document.getElementById('btn-clear-mistakes')?.addEventListener('click', () => this.cb.onClearMistakes?.());

      // v2.0.0 Listeners
      this.elZenBtn?.addEventListener('click', () => this.cb.onToggleZenMode?.());
      this.elVoiceCmdBtn?.addEventListener('click', () => this.cb.onVoiceCommandTrigger?.());
      this.elThreatRadarBtn?.addEventListener('click', () => this.cb.onToggleThreatRadar?.());
      document.getElementById('btn-start-puzzle-rush')?.addEventListener('click', () => {
        this.hidePuzzlesModal();
        this.cb.onStartPuzzleRush?.();
      });
      document.getElementById('go-share-card')?.addEventListener('click', () => this.cb.onShareMatchCard?.());

      // v2.1.0 Pro Max Listeners
      document.querySelectorAll('.handicap-btn').forEach((btn) => {
        if (btn.closest('#new-game-sheet')) return;
        btn.addEventListener('click', () => this.cb.onSelectHandicap?.(btn.dataset.handicap || 'none'));
      });
      this.elBtnHandicapTarget?.addEventListener('click', () => this.cb.onToggleHandicapTarget?.());
      this.elPawnStructBtn?.addEventListener('click', () => this.cb.onTogglePawnStructure?.());
      document.getElementById('btn-open-endgames')?.addEventListener('click', () => {
        this.closeMobileSheet();
        this.cb.onOpenEndgamesModal?.();
      });
      document.getElementById('menu-open-endgames')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onOpenEndgamesModal?.();
      });
      document.getElementById('btn-close-endgames')?.addEventListener('click', () => this.hideEndgamesModal());
      document.getElementById('btn-endgame-list')?.addEventListener('click', () => this.cb.onOpenEndgamesModal?.());
      document.getElementById('btn-endgame-exit')?.addEventListener('click', () => this.cb.onScenarioSelect?.('classic'));

      document.getElementById('btn-enter-sandbox')?.addEventListener('click', () => this.cb.onEnterSandbox?.());
      document.getElementById('btn-master-sandbox')?.addEventListener('click', () => this.cb.onEnterSandbox?.());
      document.getElementById('go-sandbox-mode')?.addEventListener('click', () => {
        this.hideGameOverModal();
        this.cb.onEnterSandbox?.();
      });
      this.elBtnSandboxAi?.addEventListener('click', () => this.cb.onToggleSandboxAi?.());
      document.getElementById('btn-sandbox-undo')?.addEventListener('click', () => this.cb.onSandboxUndo?.());
      document.getElementById('btn-sandbox-exit')?.addEventListener('click', () => this.cb.onExitSandbox?.());

      document.getElementById('go-piece-heatmap')?.addEventListener('click', () => {
        this.hideGameOverModal();
        this.cb.onOpenPieceHeatmap?.('all');
      });
      this.elHeatmapFilterSelect?.addEventListener('change', (e) => {
        this.cb.onChangeHeatmapFilter?.(e.target.value);
      });
      document.getElementById('btn-close-heatmap-pill')?.addEventListener('click', () => {
        this.cb.onCloseHeatmapPill?.();
      });

      document.getElementById('menu-chess960')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onScenarioSelect?.('chess960');
      });
      document.getElementById('btn-open-tournament')?.addEventListener('click', () => {
        this.closeMobileSheet();
        this.cb.onOpenTournamentModal?.();
      });
      document.getElementById('menu-open-tournament')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onOpenTournamentModal?.();
      });
      document.getElementById('btn-close-tournament')?.addEventListener('click', () => this.hideTournamentModal());
      document.getElementById('btn-tourn-create')?.addEventListener('click', () => {
        const names = [1, 2, 3, 4].map((idx) => {
          const el = document.getElementById(`tourn-p${idx}`);
          return el ? el.value : '';
        });
        this.cb.onCreateTournament?.(names);
      });
      this.elGoRecordTournamentBtn?.addEventListener('click', () => {
        this.hideGameOverModal();
        this.cb.onRecordTournamentMatch?.();
      });

      document.getElementById('btn-backup-export')?.addEventListener('click', () => this.cb.onExportBackup?.());
      document.getElementById('menu-backup-export')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onExportBackup?.();
      });
      document.getElementById('btn-backup-import')?.addEventListener('click', () => {
        if (this.elBackupFileInput) {
          this.elBackupFileInput.value = '';
          this.elBackupFileInput.click();
        }
      });
      this.elBackupFileInput?.addEventListener('change', (e) => {
        const file = e.target?.files?.[0];
        if (file) this.cb.onImportBackupFile?.(file);
      });
      this.elBlunderUndoBtn?.addEventListener('click', () => {
        this.hideBlunderBanner();
        this.cb.onBlunderUndo?.();
      });
      this.elBlunderDismissBtn?.addEventListener('click', () => this.hideBlunderBanner());
      this.elBtnResumeSaved?.addEventListener('click', () => {
        this.hideResumeModal();
        this.cb.onResumeSavedGame?.();
      });
      this.elBtnDiscardSaved?.addEventListener('click', () => {
        this.hideResumeModal();
        this.cb.onDiscardSavedGame?.();
      });
      document.getElementById('btn-view-toggle')?.addEventListener('click', () => this.cb.onToggleView?.());
      document.getElementById('btn-sound-toggle')?.addEventListener('click', () => this.cb.onToggleSound?.());
      document.getElementById('btn-csv-export')?.addEventListener('click', () => this.cb.onExportCSV?.());
      document.getElementById('btn-pgn-export')?.addEventListener('click', () => this.cb.onExportPGN?.());

      document.getElementById('btn-exit-puzzle')?.addEventListener('click', () => this.cb.onExitPuzzle?.());
      this.elBtnPuzzleHint?.addEventListener('click', () => this.cb.onPuzzleHint?.());
      this.elBtnPuzzleNext?.addEventListener('click', () => this.cb.onNextPuzzle?.());
      this.elFlipBoardBtn?.addEventListener('click', () => this.cb.onFlipBoard?.());

      // v1.0.8 Mode Hub, Online Room, Pass & Play, Puzzles, Master Games, Share PGN
      document.getElementById('btn-modes-hub')?.addEventListener('click', () => this.toggleMenuModal(true));
      document.getElementById('btn-open-online')?.addEventListener('click', () => {
        this.closeMobileSheet();
        this.showOnlineModal();
      });
      document.getElementById('btn-open-puzzles')?.addEventListener('click', () => {
        this.closeMobileSheet();
        this.cb.onOpenPuzzlesModal?.();
      });
      document.getElementById('btn-open-masters')?.addEventListener('click', () => {
        this.closeMobileSheet();
        this.cb.onOpenMastersModal?.();
      });
      this.elPassPlayRotateBtn?.addEventListener('click', () => this.cb.onTogglePassPlayRotate?.());

      document.getElementById('menu-open-online')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.showOnlineModal();
      });
      document.getElementById('menu-pass-play')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onScenarioSelect?.('pass_play');
      });
      document.getElementById('menu-open-puzzles')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onOpenPuzzlesModal?.();
      });
      document.getElementById('menu-open-masters')?.addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onOpenMastersModal?.();
      });
      document.getElementById('menu-share-pgn')?.addEventListener('click', () => this.cb.onSharePGN?.());
      document.getElementById('go-share-pgn')?.addEventListener('click', () => this.cb.onSharePGN?.());
      this.elGoRematchBtn?.addEventListener('click', () => {
        this.hideGameOverModal();
        this.cb.onOnlineRematch?.();
      });

      document.getElementById('btn-close-online')?.addEventListener('click', () => this.hideOnlineModal());
      document.getElementById('btn-online-host')?.addEventListener('click', () => this.cb.onOnlineHost?.());
      document.getElementById('btn-online-share-code')?.addEventListener('click', () => this.cb.onOnlineShareCode?.());
      document.getElementById('btn-online-join')?.addEventListener('click', () => {
        this.cb.onOnlineJoin?.(this.elOnlineCodeInput ? this.elOnlineCodeInput.value : '');
      });
      this.elOnlineCodeInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.cb.onOnlineJoin?.(this.elOnlineCodeInput.value);
        }
      });
      document.getElementById('btn-online-disconnect')?.addEventListener('click', () => this.cb.onOnlineDisconnect?.());
      document.getElementById('btn-online-leave')?.addEventListener('click', () => this.cb.onOnlineDisconnect?.());
      this.elBtnOnlineRematch?.addEventListener('click', () => this.cb.onOnlineRematch?.());
      document.getElementById('btn-online-to-passplay')?.addEventListener('click', () => {
        this.hideOnlineModal();
        this.cb.onScenarioSelect?.('pass_play');
      });

      document.getElementById('btn-close-puzzles')?.addEventListener('click', () => this.hidePuzzlesModal());
      document.querySelectorAll('#puzzle-filter-row button').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#puzzle-filter-row button').forEach((b) => b.classList.remove('active', 'cyan'));
          btn.classList.add('active', 'cyan');
          this.cb.onFilterPuzzles?.(btn.dataset.diff || 'all');
        });
      });

      document.getElementById('btn-close-masters')?.addEventListener('click', () => this.hideMastersModal());
      document.getElementById('btn-master-first')?.addEventListener('click', () => this.cb.onMasterStep?.('first'));
      document.getElementById('btn-master-prev')?.addEventListener('click', () => this.cb.onMasterStep?.('prev'));
      document.getElementById('btn-master-play')?.addEventListener('click', () => this.cb.onMasterTogglePlay?.());
      document.getElementById('btn-master-next')?.addEventListener('click', () => this.cb.onMasterStep?.('next'));
      document.getElementById('btn-master-last')?.addEventListener('click', () => this.cb.onMasterStep?.('last'));
      document.getElementById('btn-master-exit')?.addEventListener('click', () => this.cb.onMasterExit?.());

      const bindCardCareer = (el, sideColor) => {
        if (!el) return;
        const trigger = () => {
          if (!this._isAiBattle && this._humanColor === sideColor) {
            this.cb.onOpenCareer?.();
          }
        };
        el.addEventListener('click', trigger);
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            if (!this._isAiBattle && this._humanColor === sideColor) {
              e.preventDefault();
              this.cb.onOpenCareer?.();
            }
          }
        });
      };
      bindCardCareer(this.elCardWhite, 'w');
      bindCardCareer(this.elCardBlack, 'b');

      document.querySelectorAll('.side-btn[data-side]').forEach((btn) => {
        if (btn.closest('#new-game-sheet')) return;
        btn.addEventListener('click', () => {
          this.setSideActive(btn.dataset.side);
          this.cb.onSideSelect?.(btn.dataset.side);
        });
      });

      // PGN Import Modal
      document.getElementById('btn-close-pgn-import')?.addEventListener('click', () => this.hidePgnImportModal());
      document.getElementById('btn-cancel-pgn-import')?.addEventListener('click', () => this.hidePgnImportModal());
      document.getElementById('btn-sample-opera')?.addEventListener('click', () => {
        if (this.elPgnTextarea) {
          this.elPgnTextarea.value = `[Event "Paris Opera Game"]\n[White "Paul Morphy"]\n[Black "Duke Karl / Count Isouard"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;
        }
      });
      document.getElementById('btn-sample-kasparov')?.addEventListener('click', () => {
        if (this.elPgnTextarea) {
          this.elPgnTextarea.value = `[Event "Sicilian Najdorf Master Demo"]\n[White "Grandmaster W"]\n[Black "Grandmaster B"]\n[Result "1-0"]\n\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bg5 e6 7. f4 Be7 8. Qf3 Qc7 9. O-O-O Nbd7 10. g4 b5 11. Bxf6 Nxf6 12. g5 Nd7 1-0`;
        }
      });
      document.getElementById('btn-run-pgn-import')?.addEventListener('click', () => {
        const text = this.elPgnTextarea ? this.elPgnTextarea.value : '';
        this.cb.onImportPGN?.(text);
      });

      // Career Modal & Dynamic Player Name Editing
      document.getElementById('btn-close-career')?.addEventListener('click', () => this.hideCareerModal());
      document.getElementById('btn-close-career-2')?.addEventListener('click', () => this.hideCareerModal());
      this.elBtnEditPlayerName?.addEventListener('click', () => {
        if (!this.elCareerNameEditRow) return;
        const willShow = this.elCareerNameEditRow.classList.contains('hidden');
        this.elCareerNameEditRow.classList.toggle('hidden', !willShow);
        if (willShow && this.elCareerNameInput) {
          this.elCareerNameInput.value = this._playerName === 'OYUNCU' ? '' : this._playerName;
          setTimeout(() => this.elCareerNameInput?.focus(), 30);
        }
      });
      const saveCareerName = () => {
        const val = this.elCareerNameInput ? this.elCareerNameInput.value : '';
        this.cb.onSavePlayerName?.(val);
        this.elCareerNameEditRow?.classList.add('hidden');
      };
      document.getElementById('btn-save-player-name')?.addEventListener('click', saveCareerName);
      this.elCareerNameInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          saveCareerName();
        }
      });

      // Welcome First-Launch Name Modal
      const finishWelcome = () => {
        const val = this.elWelcomeNameInput ? this.elWelcomeNameInput.value : '';
        this.hideWelcomeNameModal();
        this.cb.onSavePlayerName?.(val);
      };
      document.getElementById('btn-welcome-start')?.addEventListener('click', finishWelcome);
      this.elWelcomeNameInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finishWelcome();
        }
      });
      // Two-click confirmation for destructive actions (Clear Career & Resign)
      this.elClearCareerBtn?.addEventListener('click', () => {
        if (this.elClearCareerBtn.classList.contains('confirm-armed')) {
          clearTimeout(this._clearConfirmTimer);
          this.elClearCareerBtn.classList.remove('confirm-armed');
          this.elClearCareerBtn.textContent = 'İstatistikleri Sıfırla';
          this.cb.onClearCareer?.();
          return;
        }
        this.elClearCareerBtn.classList.add('confirm-armed');
        this.elClearCareerBtn.textContent = 'Emin misin? (Tekrar Tıkla)';
        clearTimeout(this._clearConfirmTimer);
        this._clearConfirmTimer = setTimeout(() => {
          this.elClearCareerBtn?.classList.remove('confirm-armed');
          if (this.elClearCareerBtn) this.elClearCareerBtn.textContent = 'İstatistikleri Sıfırla';
        }, 2500);
      });

      this.elSkillSlider?.addEventListener('input', (e) => {
        this.cb.onSkillChange?.(parseInt(e.target.value, 10));
      });

      document.querySelectorAll('.tc-btn').forEach((btn) => {
        if (btn.closest('#new-game-sheet')) return;
        btn.addEventListener('click', () => {
          this.setTimeControlActive(parseInt(btn.dataset.minutes, 10));
          this.cb.onTimeControlChange?.(parseInt(btn.dataset.minutes, 10));
        });
      });

      document.getElementById('btn-add-1m').addEventListener('click', () => this.cb.onAddTime?.(60));
      document.getElementById('btn-add-5m').addEventListener('click', () => this.cb.onAddTime?.(300));

      document.getElementById('btn-undo').addEventListener('click', () => this.cb.onUndo?.());
      this.elResignBtn?.addEventListener('click', () => {
        if (this.elResignBtn.classList.contains('confirm-armed')) {
          clearTimeout(this._resignConfirmTimer);
          this.elResignBtn.classList.remove('confirm-armed');
          this.elResignBtn.innerHTML = '<span>⚑</span> TERK ET';
          this.cb.onResign?.();
          return;
        }
        this.elResignBtn.classList.add('confirm-armed');
        this.elResignBtn.innerHTML = '<span>⚠</span> EMİN MİSİN?';
        clearTimeout(this._resignConfirmTimer);
        this._resignConfirmTimer = setTimeout(() => {
          this.elResignBtn?.classList.remove('confirm-armed');
          if (this.elResignBtn) this.elResignBtn.innerHTML = '<span>⚑</span> TERK ET';
        }, 2500);
      });
      document.getElementById('btn-draw').addEventListener('click', () => this.cb.onDraw?.());
      document.getElementById('btn-menu').addEventListener('click', () => this.toggleMenuModal(true));

      document.querySelectorAll('.scenario-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.scenario-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.cb.onScenarioSelect?.(btn.dataset.scenario);
        });
      });

      document.getElementById('btn-resume-live').addEventListener('click', () => this.cb.onResumeLive?.());

      // Promotion buttons
      document.querySelectorAll('.promo-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.hidePromotionModal();
          this.cb.onPromotionPick?.(btn.dataset.piece);
        });
      });

      // Menu modal buttons
      document.getElementById('btn-close-menu').addEventListener('click', () => this.toggleMenuModal(false));
      document.getElementById('menu-new-game').addEventListener('click', () => {
        this.toggleMenuModal(false);
        this.cb.onNewGame?.();
      });
      document.getElementById('menu-flip-board').addEventListener('click', () => this.cb.onFlipBoard?.());
      document.getElementById('menu-toggle-arrow').addEventListener('click', () => this.cb.onToggleBestArrow?.());

      // Game over buttons
      document.getElementById('go-new-game').addEventListener('click', () => {
        this.hideGameOverModal();
        this.cb.onNewGame?.();
      });
      this.elGoCriticalBtn?.addEventListener('click', () => {
        this.hideGameOverModal();
        this.cb.onJumpCriticalMistake?.();
      });
      document.getElementById('go-review-mistakes').addEventListener('click', () => {
        this.hideGameOverModal();
        this.cb.onReviewMistakes?.();
      });
      document.getElementById('go-download-pgn').addEventListener('click', () => this.cb.onExportPGN?.());
      document.getElementById('go-download-csv').addEventListener('click', () => this.cb.onExportCSV?.());
      document.getElementById('go-inspect-board').addEventListener('click', () => this.hideGameOverModal());

      // Single delegated listener for notation cells & retry buttons (zero per-row closures)
      this.elNotationTbody?.addEventListener('click', (e) => {
        const retryBtn = e.target.closest('.retry-btn[data-ply]');
        if (retryBtn) {
          e.stopPropagation();
          const p = parseInt(retryBtn.dataset.ply, 10);
          if (!Number.isNaN(p)) {
            this.closeMobileSheet();
            this.cb.onRetryMistake?.(p);
          }
          return;
        }
        const cell = e.target.closest('td.move-cell[data-ply]');
        if (cell) {
          const p = parseInt(cell.dataset.ply, 10);
          if (!Number.isNaN(p)) this.cb.onSelectPly?.(p);
        }
      });

      // Mobile Top Bar, Action Bar, Bottom Nav, Tab Screens & New Game Bottom Sheet
      this.elMobBtnView?.addEventListener('click', () => this.cb.onToggleView?.());
      this.elMobBtnSound?.addEventListener('click', () => this.cb.onToggleSound?.());

      document.getElementById('mob-btn-undo')?.addEventListener('click', () => this.cb.onUndo?.());
      document.getElementById('mob-btn-flip')?.addEventListener('click', () => this.cb.onFlipBoard?.());
      this.elMobBtnXray?.addEventListener('click', () => this.cb.onToggleBestArrow?.());
      this.elMobBtnNewGameSheet?.addEventListener('click', () => {
        if (this._ngSheetOpen) this.closeNewGameSheet();
        else this.openNewGameSheet('bot');
      });
      this.elMobBtnAnalysis?.addEventListener('click', () => {
        if (this._sheetOpen && this._sheetTab === 'analysis') this.closeMobileSheet();
        else this.openMobileSheet('analysis');
      });

      // Inline Resume Strip
      document.getElementById('mob-btn-resume-inline')?.addEventListener('click', () => {
        this.setResumeStrip(false);
        this.cb.onResumeSavedGame?.();
      });
      document.getElementById('mob-btn-resume-dismiss')?.addEventListener('click', () => {
        this.setResumeStrip(false);
        this.cb.onDiscardSavedGame?.();
      });

      // Post-Game / Analysis Floating Strip
      document.getElementById('mob-post-heatmap')?.addEventListener('click', () => {
        this.cb.onOpenPieceHeatmap?.('all');
      });
      this.elMobPostPawnStructBtn?.addEventListener('click', () => {
        this.cb.onTogglePawnStructure?.();
      });
      document.getElementById('mob-post-sandbox')?.addEventListener('click', () => {
        this.cb.onEnterSandbox?.();
      });
      this.elMobPostShareCard?.addEventListener('click', () => {
        this.cb.onShareMatchCard?.();
      });

      // 4-Tab Fixed Bottom Navigation Bar
      this.mobNavBtns?.forEach((btn) => {
        btn.addEventListener('click', () => {
          this.setMobileNavTab(btn.dataset.mobTab || 'play');
        });
      });

      // Study Tab 2x2 Grid
      document.getElementById('mob-study-puzzles')?.addEventListener('click', () => this.cb.onOpenPuzzlesModal?.());
      document.getElementById('mob-study-endgames')?.addEventListener('click', () => this.cb.onOpenEndgamesModal?.());
      document.getElementById('mob-study-mistakes')?.addEventListener('click', () => this.cb.onOpenMistakesModal?.());
      document.getElementById('mob-study-masters')?.addEventListener('click', () => this.cb.onOpenMastersModal?.());

      // Tools Tab List Cards
      document.getElementById('mob-tool-editor')?.addEventListener('click', () => this.cb.onOpenBoardEditor?.());
      document.getElementById('mob-tool-tournament')?.addEventListener('click', () => this.cb.onOpenTournamentModal?.());
      document.getElementById('mob-tool-pgn-import')?.addEventListener('click', () => this.showPgnImportModal());
      document.getElementById('mob-tool-pgn-export')?.addEventListener('click', () => this.cb.onExportPGN?.());
      document.getElementById('mob-tool-pgn-share')?.addEventListener('click', () => this.cb.onSharePGN?.());
      document.getElementById('mob-tool-csv-export')?.addEventListener('click', () => this.cb.onExportCSV?.());

      // Profile Tab Accordions & Toggles
      document.getElementById('mob-prof-open-career')?.addEventListener('click', () => this.cb.onOpenCareer?.());
      this.elMobProfVoiceBtn?.addEventListener('click', () => this.cb.onToggleVoice?.());
      this.elMobProfVoiceCmdBtn?.addEventListener('click', () => {
        this.setMobileNavTab('play');
        this.cb.onVoiceCommandTrigger?.();
      });
      this.elMobProfBlindfoldBtn?.addEventListener('click', () => this.cb.onToggleBlindfold?.());
      this.elMobProfCinematicBtn?.addEventListener('click', () => this.cb.onToggleCinematicMate?.());
      document.getElementById('mob-prof-backup-export')?.addEventListener('click', () => this.cb.onExportBackup?.());
      document.getElementById('mob-prof-backup-import')?.addEventListener('click', () => {
        if (this.elBackupFileInput) {
          this.elBackupFileInput.value = '';
          this.elBackupFileInput.click();
        }
      });

      // New Game 3-Tab Bottom Sheet
      document.getElementById('btn-close-ng-sheet')?.addEventListener('click', () => this.closeNewGameSheet());
      this.elNewGameSheetBackdrop?.addEventListener('click', () => this.closeNewGameSheet());
      this.elNewGameSheet?.querySelectorAll('.sheet-tab-btn[data-ng-tab]').forEach((btn) => {
        btn.addEventListener('click', () => this.setNewGameSheetTab(btn.dataset.ngTab || 'bot'));
      });
      this.elNewGameSheet?.querySelectorAll('.bot-profile-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._ngDraft.bot = btn.dataset.bot || 'gm';
          this.elNewGameSheet.querySelectorAll('.bot-profile-btn').forEach((b) => b.classList.toggle('active', b === btn));
        });
      });
      this.elNewGameSheet?.querySelectorAll('.tc-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._ngDraft.minutes = parseInt(btn.dataset.minutes, 10) || 10;
          this.elNewGameSheet.querySelectorAll('.tc-btn').forEach((b) => b.classList.toggle('active', b === btn));
        });
      });
      document.getElementById('ng-var-standard')?.addEventListener('click', () => {
        this._ngDraft.chess960 = false;
        document.getElementById('ng-var-standard')?.classList.add('active');
        document.getElementById('ng-var-chess960')?.classList.remove('active');
      });
      document.getElementById('ng-var-chess960')?.addEventListener('click', () => {
        this._ngDraft.chess960 = true;
        document.getElementById('ng-var-chess960')?.classList.add('active');
        document.getElementById('ng-var-standard')?.classList.remove('active');
      });
      this.elNewGameSheet?.querySelectorAll('.side-btn[data-side]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._ngDraft.side = btn.dataset.side || 'w';
          this.elNewGameSheet.querySelectorAll('.side-btn[data-side]').forEach((b) => b.classList.toggle('active', b === btn));
        });
      });
      this.elNewGameSheet?.querySelectorAll('.handicap-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this._ngDraft.handicap = btn.dataset.handicap || 'none';
          this.elNewGameSheet.querySelectorAll('.handicap-btn').forEach((b) => b.classList.toggle('active', b === btn));
        });
      });
      document.getElementById('mob-ng-start-bot')?.addEventListener('click', () => {
        const cfg = { ...this._ngDraft };
        this.closeNewGameSheet();
        this.setMobileNavTab('play');
        this.cb.onStartConfiguredBotGame?.(cfg);
      });
      document.getElementById('mob-ng-open-online-modal')?.addEventListener('click', () => {
        this.closeNewGameSheet();
        this.showOnlineModal();
      });
      document.getElementById('mob-ng-start-pass')?.addEventListener('click', () => {
        this.closeNewGameSheet();
        this.setMobileNavTab('play');
        this.cb.onScenarioSelect?.('pass_play');
      });
      this.elMobNgPassRotateBtn?.addEventListener('click', () => this.cb.onTogglePassPlayRotate?.());

      document.getElementById('mob-sheet-pgn-import')?.addEventListener('click', () => {
        this.closeMobileSheet();
        this.showPgnImportModal();
      });
      document.getElementById('mob-sheet-pgn-export')?.addEventListener('click', () => this.cb.onExportPGN?.());
      document.getElementById('mob-sheet-csv-export')?.addEventListener('click', () => this.cb.onExportCSV?.());

      const bindMobileCardCareer = (el, slot) => {
        if (!el) return;
        const trigger = () => {
          const side = slot === 'top' ? (this._boardFlipped ? 'w' : 'b') : (this._boardFlipped ? 'b' : 'w');
          if (!this._isAiBattle && !this._isPgnMode && this._humanColor === side) {
            this.cb.onOpenCareer?.();
          }
        };
        el.addEventListener('click', trigger);
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            trigger();
          }
        });
      };
      bindMobileCardCareer(this.elMobOppCard, 'top');
      bindMobileCardCareer(this.elMobUserCard, 'bot');

      this.elDrawerShell?.querySelectorAll('.sheet-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.setMobileSheetTab(btn.dataset.sheetTab || 'analysis');
        });
      });
      document.getElementById('btn-close-sheet')?.addEventListener('click', () => this.closeMobileSheet());
      this.elSheetBackdrop?.addEventListener('click', () => this.closeMobileSheet());

      const bindSheetSwipeDown = (chromeEl, shellEl, isOpenFn, closeFn) => {
        if (!chromeEl || !shellEl) return;
        let dragStartY = 0;
        let dragDelta = 0;
        let dragging = false;
        chromeEl.addEventListener('touchstart', (e) => {
          if (!isOpenFn() || e.touches.length !== 1) return;
          if (e.target.closest('button')) return;
          dragStartY = e.touches[0].clientY;
          dragDelta = 0;
          dragging = true;
          shellEl.style.transition = 'none';
        }, { passive: true });
        chromeEl.addEventListener('touchmove', (e) => {
          if (!dragging || e.touches.length !== 1) return;
          dragDelta = Math.max(0, e.touches[0].clientY - dragStartY);
          shellEl.style.transform = `translateY(${dragDelta}px)`;
        }, { passive: true });
        const finishDrag = () => {
          if (!dragging) return;
          dragging = false;
          shellEl.style.transition = '';
          shellEl.style.transform = '';
          if (dragDelta > 70) closeFn();
        };
        chromeEl.addEventListener('touchend', finishDrag);
        chromeEl.addEventListener('touchcancel', finishDrag);
      };
      bindSheetSwipeDown(this.elSheetChrome, this.elDrawerShell, () => this._sheetOpen, () => this.closeMobileSheet());
      bindSheetSwipeDown(this.elNewGameChrome, this.elNewGameSheet, () => this._ngSheetOpen, () => this.closeNewGameSheet());

      document.getElementById('btn-exit-cancel')?.addEventListener('click', () => this.hideExitConfirmModal());
      document.getElementById('btn-exit-confirm')?.addEventListener('click', () => this.cb.onConfirmExit?.());

      // v2.3.0 Mobile Tools Quick-Launch Chips
      document.getElementById('mob-tool-online')?.addEventListener('click', () => this.showOnlineModal());
      document.getElementById('mob-tool-passplay')?.addEventListener('click', () => {
        this.setMobileNavTab('play');
        this.cb.onScenarioSelect?.('pass_play');
      });
      document.getElementById('mob-tool-chess960')?.addEventListener('click', () => {
        this.setMobileNavTab('play');
        this.cb.onScenarioSelect?.('chess960');
      });

      // v2.3.0 Desktop Left Studio Tab Switcher
      this.studioTabBtns?.forEach((btn) => {
        btn.addEventListener('click', () => this.setStudioTab(btn.dataset.studioTab || 'play'));
      });

      // v2.3.0 Desktop Command Palette (Ctrl+K) & Mobile Hub Quick-Search
      document.getElementById('btn-command-palette')?.addEventListener('click', () => this.openCommandPalette());
      document.getElementById('btn-close-command-palette')?.addEventListener('click', () => this.hideCommandPalette());
      this.elCommandPaletteModal?.addEventListener('click', (e) => {
        if (e.target === this.elCommandPaletteModal) this.hideCommandPalette();
      });
      this.elCommandPaletteInput?.addEventListener('input', () => {
        this._cmdSelectedIndex = 0;
        this._renderCommandPalette(this.elCommandPaletteInput.value);
      });
      this.elCommandPaletteInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.hideCommandPalette();
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (this._cmdFilteredItems.length > 0) {
            this._cmdSelectedIndex = (this._cmdSelectedIndex + 1) % this._cmdFilteredItems.length;
            this._updateCommandSelection();
          }
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (this._cmdFilteredItems.length > 0) {
            this._cmdSelectedIndex = (this._cmdSelectedIndex - 1 + this._cmdFilteredItems.length) % this._cmdFilteredItems.length;
            this._updateCommandSelection();
          }
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          const item = this._cmdFilteredItems[this._cmdSelectedIndex];
          if (item) {
            this.hideCommandPalette();
            item.run();
          }
        }
      });

      window.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (this.elCommandPaletteModal?.classList.contains('hidden')) {
            this.openCommandPalette();
          } else {
            this.hideCommandPalette();
          }
        }
      });

      this.elMobHubSearchInput?.addEventListener('input', () => {
        this._renderMobileHubSearch(this.elMobHubSearchInput.value);
      });
      this.elMobHubSearchClear?.addEventListener('click', () => {
        if (this.elMobHubSearchInput) this.elMobHubSearchInput.value = '';
        this._renderMobileHubSearch('');
      });

      this._syncMobilePlayerBars();
    }

    setPassPlayPlayers(whiteName = '1. Oyuncu', blackName = '2. Oyuncu') {
      const SVG_P = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
      this._isPgnMode = false;
      this._isAiBattle = false;
      this._isLocalHumanMatch = true;
      this.setAiThinking(false);
      if (this.elAvatarWhite) { this.elAvatarWhite.className = 'avatar-badge human-avatar'; this.elAvatarWhite.innerHTML = SVG_P; }
      if (this.elAvatarBlack) { this.elAvatarBlack.className = 'avatar-badge human-avatar'; this.elAvatarBlack.innerHTML = SVG_P; }
      if (this.elNameWhite) this.elNameWhite.textContent = whiteName;
      if (this.elNameBlack) this.elNameBlack.textContent = blackName;
      if (this.elSideTagWhite) this.elSideTagWhite.textContent = '(Beyaz)';
      if (this.elSideTagBlack) this.elSideTagBlack.textContent = '(Siyah)';
      if (this.elRatingWhite) this.elRatingWhite.textContent = 'Pass & Play • Yerel';
      if (this.elRatingBlack) this.elRatingBlack.textContent = 'Pass & Play • Yerel';
      if (this.elCareerChipWhite) this.elCareerChipWhite.classList.add('hidden');
      if (this.elCareerChipBlack) this.elCareerChipBlack.classList.add('hidden');
      this._syncMobilePlayerBars();
    }

    setOnlinePlayers({ myColor = 'w', myName = 'OYUNCU', opponentName = 'Rakip Oyuncu', roomCode = '' } = {}) {
      const SVG_NET = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
      this._isPgnMode = false;
      this._isAiBattle = false;
      this._isLocalHumanMatch = false;
      this._humanColor = myColor === 'b' ? 'b' : 'w';
      this.setAiThinking(false);
      if (this.elAvatarWhite) { this.elAvatarWhite.className = 'avatar-badge human-avatar'; this.elAvatarWhite.innerHTML = SVG_NET; }
      if (this.elAvatarBlack) { this.elAvatarBlack.className = 'avatar-badge ai-avatar'; this.elAvatarBlack.innerHTML = SVG_NET; }
      if (this.elNameWhite) this.elNameWhite.textContent = myColor === 'w' ? myName : opponentName;
      if (this.elNameBlack) this.elNameBlack.textContent = myColor === 'b' ? myName : opponentName;
      if (this.elSideTagWhite) this.elSideTagWhite.textContent = '(Beyaz)';
      if (this.elSideTagBlack) this.elSideTagBlack.textContent = '(Siyah)';
      const tag = roomCode ? `Online • ${roomCode}` : 'Online P2P';
      if (this.elRatingWhite) this.elRatingWhite.textContent = tag;
      if (this.elRatingBlack) this.elRatingBlack.textContent = tag;
      if (this.elCareerChipWhite) this.elCareerChipWhite.classList.add('hidden');
      if (this.elCareerChipBlack) this.elCareerChipBlack.classList.add('hidden');
      this._syncMobilePlayerBars();
    }

    updatePassPlayRotateOption(visible, enabled) {
      if (this.elPassPlayRotateBtn) {
        this.elPassPlayRotateBtn.classList.toggle('hidden', !visible);
        this.elPassPlayRotateBtn.classList.toggle('is-on', !!enabled);
        this.elPassPlayRotateBtn.setAttribute('aria-pressed', String(!!enabled));
      }
      if (this.elMobNgPassRotateBtn) {
        this.elMobNgPassRotateBtn.classList.toggle('is-on', !!enabled);
        this.elMobNgPassRotateBtn.setAttribute('aria-pressed', String(!!enabled));
        this.elMobNgPassRotateBtn.textContent = enabled
          ? '🔄 Her Hamlede 180° Döndür: AÇIK'
          : '🔄 Her Hamlede 180° Döndür: KAPALI';
      }
    }

    updateEngineStatus({ mode, skill, elo, scenarioLabel }) {
      const prefix = mode === 'FALLBACK' ? 'ALPHA-BETA ENGINE' : `STOCKFISH ${mode === 'WASM' ? 'WASM' : 'ENGINE'} ACTIVE`;
      const scen = scenarioLabel || 'TOURNAMENT MODE';
      this.elStatusText.textContent = `${prefix} • LEVEL ${skill} • ${scen.toUpperCase()}`;
      if (this.elMobSheetEngineTag) {
        this.elMobSheetEngineTag.textContent = mode === 'FALLBACK' ? `FALLBACK • LVL ${skill}` : `SF ${mode === 'WASM' ? 'WASM' : 'JS'} • LVL ${skill}`;
      }
      this.elSkillSlider.value = String(skill);
      this.elSkillBadge.textContent = `LVL ${skill} • ${elo} ELO`;
      if (this._isPgnMode) return;
      if (this._isAiBattle) {
        if (this.elRatingWhite) this.elRatingWhite.textContent = `ELO ${elo} • Spectator Mode`;
        if (this.elRatingBlack) this.elRatingBlack.textContent = `ELO ${elo} • Spectator Mode`;
      } else {
        const aiRatingEl = this._humanColor === 'w' ? this.elRatingBlack : this.elRatingWhite;
        if (aiRatingEl) aiRatingEl.textContent = `ELO ${elo} • GM Engine`;
      }
      this._syncMobilePlayerBars();
    }

    setPgnPlayers(whiteTitle, blackTitle, eventTitle) {
      this._isPgnMode = true;
      this._isAiBattle = false;
      this.setAiThinking(false);
      if (this.elNameWhite) this.elNameWhite.textContent = whiteTitle || 'Beyaz';
      if (this.elNameBlack) this.elNameBlack.textContent = blackTitle || 'Siyah';
      if (this.elSideTagWhite) this.elSideTagWhite.textContent = '(Beyaz)';
      if (this.elSideTagBlack) this.elSideTagBlack.textContent = '(Siyah)';
      if (this.elRatingWhite) this.elRatingWhite.textContent = eventTitle || 'Imported PGN';
      if (this.elRatingBlack) this.elRatingBlack.textContent = 'PGN Analysis';
      if (this.elCareerChipWhite) this.elCareerChipWhite.classList.add('hidden');
      if (this.elCareerChipBlack) this.elCareerChipBlack.classList.add('hidden');
      [this.elCardWhite, this.elCardBlack].forEach((c) => {
        if (!c) return;
        c.classList.remove('clickable-card');
        c.removeAttribute('tabindex');
        c.removeAttribute('role');
        c.removeAttribute('title');
      });
      this._syncMobilePlayerBars();
    }

    updatePlayersForMode(isAiBattle, elo, humanColor = 'w') {
      this._isPgnMode = false;
      this._isLocalHumanMatch = false;
      const FLAG_SVG = `<svg viewBox="0 0 36 24" width="24" height="16"><rect width="36" height="24" rx="2" fill="#E30A17"/><circle cx="14.5" cy="12" r="5.5" fill="#FFFFFF"/><circle cx="15.9" cy="12" r="4.4" fill="#E30A17"/><polygon points="21.5,12 23.8,12.75 22.4,10.8 22.4,13.2 23.8,11.25" fill="#FFFFFF" transform="rotate(-12 22.5 12)"/></svg>`;
      const AI_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 4a3.5 3.5 0 0 0-3.3 4.7A3 3 0 0 0 5 11.5c0 1.2.7 2.2 1.7 2.7A3 3 0 0 0 9.5 18h1V4h-1z"/><path d="M14.5 4a3.5 3.5 0 0 1 3.3 4.7A3 3 0 0 1 19 11.5c0 1.2-.7 2.2-1.7 2.7A3 3 0 0 1 14.5 18h-1V4h1z"/><circle cx="9.5" cy="9.5" r="0.8" fill="currentColor"/><circle cx="14.5" cy="9.5" r="0.8" fill="currentColor"/><circle cx="9.5" cy="14" r="0.8" fill="currentColor"/><circle cx="14.5" cy="14" r="0.8" fill="currentColor"/></svg>`;

      this._isAiBattle = !!isAiBattle;
      this._humanColor = humanColor === 'b' ? 'b' : 'w';

      const setCardRole = (isHuman, cardEl, avatarEl, nameEl, sideTagEl, chipEl, ratingEl, sideText) => {
        if (sideTagEl) sideTagEl.textContent = sideText;
        if (isHuman) {
          if (avatarEl) {
            avatarEl.className = 'avatar-badge human-avatar';
            avatarEl.title = 'Türkiye';
            avatarEl.innerHTML = FLAG_SVG;
          }
          if (nameEl) nameEl.textContent = this._playerName || 'OYUNCU';
          if (ratingEl) ratingEl.textContent = 'Candidate Master • TR';
          if (chipEl) chipEl.classList.remove('hidden');
          if (cardEl) {
            cardEl.classList.add('clickable-card');
            cardEl.setAttribute('tabindex', '0');
            cardEl.setAttribute('role', 'button');
            cardEl.title = 'Kariyer İstatistiklerini Aç';
          }
        } else {
          if (avatarEl) {
            avatarEl.className = 'avatar-badge ai-avatar';
            avatarEl.title = 'Stockfish Neural Engine';
            avatarEl.innerHTML = AI_SVG;
          }
          if (nameEl) nameEl.textContent = 'STOCKFISH AI';
          if (ratingEl) ratingEl.textContent = isAiBattle ? `ELO ${elo} • Spectator Mode` : `ELO ${elo} • GM Engine`;
          if (chipEl) chipEl.classList.add('hidden');
          if (cardEl) {
            cardEl.classList.remove('clickable-card');
            cardEl.removeAttribute('tabindex');
            cardEl.removeAttribute('role');
            cardEl.removeAttribute('title');
          }
        }
      };

      if (isAiBattle) {
        setCardRole(false, this.elCardWhite, this.elAvatarWhite, this.elNameWhite, this.elSideTagWhite, this.elCareerChipWhite, this.elRatingWhite, '(Beyaz)');
        setCardRole(false, this.elCardBlack, this.elAvatarBlack, this.elNameBlack, this.elSideTagBlack, this.elCareerChipBlack, this.elRatingBlack, '(Siyah)');
        if (this.elNameWhite) this.elNameWhite.textContent = 'STOCKFISH AI (B)';
        if (this.elNameBlack) this.elNameBlack.textContent = 'STOCKFISH AI (S)';
      } else {
        setCardRole(this._humanColor === 'w', this.elCardWhite, this.elAvatarWhite, this.elNameWhite, this.elSideTagWhite, this.elCareerChipWhite, this.elRatingWhite, '(Beyaz)');
        setCardRole(this._humanColor === 'b', this.elCardBlack, this.elAvatarBlack, this.elNameBlack, this.elSideTagBlack, this.elCareerChipBlack, this.elRatingBlack, '(Siyah)');
      }
      this._syncMobilePlayerBars();
    }

    setSideActive(sidePref) {
      if (sidePref) this._ngDraft.side = sidePref;
      document.querySelectorAll('.side-btn[data-side]').forEach((b) => {
        b.classList.toggle('active', b.dataset.side === sidePref);
      });
    }

    setBoardFlipped(flipped) {
      const f = !!flipped;
      this._boardFlipped = f;
      if (this.elRightPanel) this.elRightPanel.classList.toggle('is-flipped', f);
      if (this.elFlipBoardBtn) this.elFlipBoardBtn.classList.toggle('is-flipped', f);
      this._syncMobilePlayerBars();
    }

    updateCheckWarning(checkedColor, isCheckmate = false) {
      this._latestCheckColor = checkedColor || null;
      this.elCardWhite?.classList.toggle('in-check', checkedColor === 'w');
      this.elCardBlack?.classList.toggle('in-check', checkedColor === 'b');
      this._syncMobilePlayerBars();
      if (!this.elCheckWarningPill || !this.elCheckWarningText) return;
      if (!checkedColor) {
        this.elCheckWarningPill.classList.add('hidden');
        return;
      }
      const sideLabel = checkedColor === 'w' ? 'Beyaz' : 'Siyah';
      this.elCheckWarningText.textContent = isCheckmate
        ? `♚ ŞAH-MAT! • ${sideLabel} Mat Oldu`
        : `⚠ ŞAH! • ${sideLabel} Şah Tehdit Altında`;
      this.elCheckWarningPill.classList.remove('hidden');
    }

    setAiThinking(active, thinkingColor = null) {
      const targetColor = thinkingColor || (this._humanColor === 'w' ? 'b' : 'w');
      this._thinkState.b = !!(active && targetColor === 'b');
      this._thinkState.w = !!(active && targetColor === 'w');
      if (this.elAiSpinnerB) {
        this.elAiSpinnerB.classList.toggle('hidden', !this._thinkState.b);
      }
      if (this.elAiSpinnerW) {
        this.elAiSpinnerW.classList.toggle('hidden', !this._thinkState.w);
      }
      this._syncMobilePlayerBars();
    }

    updateViewLabel(mode) {
      this.elViewLabel.textContent = mode === '3D' ? 'VIEW 3D / 2D' : 'VIEW 2D / 3D';
      if (this.elMobBtnView) this.elMobBtnView.textContent = mode;
    }

    updateSoundState(enabled) {
      this.elSoundIcon.textContent = enabled ? '🔊' : '🔇';
      this.elSoundLabel.textContent = enabled ? 'SES AÇIK' : 'SES KAPALI';
      if (this.elMobBtnSound) this.elMobBtnSound.textContent = enabled ? '🔊' : '🔇';
    }

    updateTurnAndClocks(turn, whiteSec, blackSec) {
      const wTxt = formatClock(whiteSec);
      const bTxt = formatClock(blackSec);
      const wLow = whiteSec > 0 && whiteSec <= 30;
      const bLow = blackSec > 0 && blackSec <= 30;
      if (
        this._latestTurn === turn &&
        this._lastClockTextW === wTxt &&
        this._lastClockTextB === bTxt &&
        this._lastLowW === wLow &&
        this._lastLowB === bLow
      ) {
        this._latestWhiteSec = whiteSec;
        this._latestBlackSec = blackSec;
        return;
      }
      const turnChanged = this._latestTurn !== turn;
      this._latestTurn = turn;
      this._latestWhiteSec = whiteSec;
      this._latestBlackSec = blackSec;
      this._lastClockTextW = wTxt;
      this._lastClockTextB = bTxt;
      this._lastLowW = wLow;
      this._lastLowB = bLow;

      this.elCardWhite.classList.toggle('active-turn', turn === 'w');
      this.elCardBlack.classList.toggle('active-turn', turn === 'b');

      this.elClockWhite.textContent = wTxt;
      this.elClockBlack.textContent = bTxt;

      this.elClockWhite.classList.toggle('low-time', wLow);
      this.elClockBlack.classList.toggle('low-time', bLow);
      this.elClockShellWhite?.classList.toggle('low-time-shell', wLow && turn === 'w');
      this.elClockShellBlack?.classList.toggle('low-time-shell', bLow && turn === 'b');
      if (this.elZenClockW) this.elZenClockW.textContent = `⬜ ${wTxt}`;
      if (this.elZenClockB) this.elZenClockB.textContent = `⬛ ${bTxt}`;
      this._syncMobileClocksOnly(turnChanged);
    }

    _syncMobileClocksOnly(turnChanged = false) {
      const topSide = this._boardFlipped ? 'w' : 'b';
      const botSide = this._boardFlipped ? 'b' : 'w';
      const applyClock = (side, cardEl, clockShellEl, clockEl) => {
        const isW = side === 'w';
        const txt = isW ? this._lastClockTextW : this._lastClockTextB;
        const low = isW ? this._lastLowW : this._lastLowB;
        if (clockEl && txt !== undefined) {
          clockEl.textContent = txt;
          clockEl.classList.toggle('low-time', !!low);
        }
        clockShellEl?.classList.toggle('low-time-shell', !!(low && this._latestTurn === side));
        if (turnChanged) {
          cardEl?.classList.toggle('active-turn', this._latestTurn === side);
          clockShellEl?.classList.toggle('active-turn', this._latestTurn === side);
        }
      };
      applyClock(topSide, this.elMobOppCard, this.elMobOppClockShell, this.elMobOppClock);
      applyClock(botSide, this.elMobUserCard, this.elMobUserClockShell, this.elMobUserClock);
    }

    setTimeControlActive(minutes) {
      if (minutes) this._ngDraft.minutes = minutes;
      document.querySelectorAll('.tc-btn').forEach((b) => {
        b.classList.toggle('active', parseInt(b.dataset.minutes, 10) === minutes);
      });
    }

    updateEvaluation(cp, mate) {
      const { ChessRules } = global;
      const winPct = ChessRules.cpToWinPct(cp, mate);

      let readout = '';
      if (mate !== null && mate !== undefined) {
        readout = mate > 0 ? `+M${mate} White` : `-M${Math.abs(mate)} Black`;
      } else {
        const pawns = (cp || 0) / 100;
        if (Math.abs(pawns) < 0.05) {
          readout = '0.0 Equal';
        } else {
          readout = `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)} ${pawns > 0 ? 'White' : 'Black'}`;
        }
      }
      this.elEvalReadout.textContent = readout;
      if (this.elMobEvalReadout) this.elMobEvalReadout.textContent = readout;

      // Map winPct [0..100] to angle [-84deg..+84deg] around instrument dial pivot (110, 102)
      const angle = ((winPct - 50) / 50) * 84;
      this.elNeedleGroup.setAttribute('transform', `rotate(${angle.toFixed(1)} 110 102)`);
      this.elAdvBarWhite.style.width = `${winPct.toFixed(1)}%`;
      this.elChartWinPct.textContent = `White Win: ${winPct.toFixed(1)}%`;
    }

    updateCapturedStrips(capturedWhite = [], capturedBlack = []) {
      const VAL = { P: 1, N: 3, B: 3, R: 5, Q: 9 };
      const GLYPH_W = { P: '♙', N: '♘', B: '♗', R: '♖', Q: '♕' };
      const GLYPH_B = { P: '♟', N: '♞', B: '♝', R: '♜', Q: '♛' };
      const ORDER = { Q: 0, R: 1, B: 2, N: 3, P: 4 };

      const sortCaps = (arr) => arr.slice().sort((a, b) => (ORDER[a.toUpperCase()] ?? 9) - (ORDER[b.toUpperCase()] ?? 9));
      const sumMat = (arr) => arr.reduce((acc, p) => acc + (VAL[p.toUpperCase()] || 0), 0);

      const blackGained = sortCaps(capturedWhite); // White pieces captured by Black
      const whiteGained = sortCaps(capturedBlack); // Black pieces captured by White
      const delta = sumMat(whiteGained) - sumMat(blackGained);

      if (this.elCapturedBlack) {
        const glyphs = blackGained.map((p) => GLYPH_W[p.toUpperCase()] || '').join('');
        const adv = delta < 0 ? `<span class="mat-adv-badge">+${Math.abs(delta)}</span>` : '';
        this.elCapturedBlack.innerHTML = `<span class="captured-glyphs">${glyphs || '—'}</span>${adv}`;
      }
      if (this.elCapturedWhite) {
        const glyphs = whiteGained.map((p) => GLYPH_B[p.toUpperCase()] || '').join('');
        const adv = delta > 0 ? `<span class="mat-adv-badge">+${delta}</span>` : '';
        this.elCapturedWhite.innerHTML = `<span class="captured-glyphs">${glyphs || '—'}</span>${adv}`;
      }
      this._latestCapWhite = capturedWhite;
      this._latestCapBlack = capturedBlack;
      this._syncMobilePlayerBars();
    }

    updateArrowsToggle(enabled) {
      const on = !!enabled;
      if (this.elArrowsBtn) {
        this.elArrowsBtn.classList.toggle('is-on', on);
        this.elArrowsBtn.setAttribute('aria-pressed', String(on));
      }
      if (this.elXrayHeaderBtn) {
        this.elXrayHeaderBtn.classList.toggle('is-on', on);
        this.elXrayHeaderBtn.setAttribute('aria-pressed', String(on));
      }
      if (this.elXrayHeaderLabel) {
        this.elXrayHeaderLabel.textContent = on ? 'AÇIK' : 'KAPALI';
      }
      if (this.elMobBtnXray) {
        this.elMobBtnXray.classList.toggle('is-active', on);
        this.elMobBtnXray.setAttribute('aria-pressed', String(on));
      }
      this.updateArrowStateLabel(on);
    }

    setBotProfileActive(botKey) {
      if (botKey) this._ngDraft.bot = botKey;
      document.querySelectorAll('.bot-profile-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.bot === botKey);
      });
    }

    setThemeActive(themeKey, label) {
      document.body.classList.toggle('theme-marble', themeKey === 'marble');
      document.body.classList.toggle('theme-tournament', themeKey === 'tournament');
      this.themePickBtns?.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.theme === themeKey);
      });
      if (label) {
        this.updateThemeLabel(label);
        if (this.elMobProfThemeBadge) this.elMobProfThemeBadge.textContent = label;
      }
    }

    showBlunderBanner(msg, autoHideMs = 6000) {
      if (!this.elBlunderBanner) return;
      if (this.elBlunderMsg && msg) this.elBlunderMsg.textContent = msg;
      this.elBlunderBanner.classList.remove('hidden');
      clearTimeout(this._blunderTimer);
      this._blunderTimer = setTimeout(() => this.hideBlunderBanner(), autoHideMs);
    }

    hideBlunderBanner() {
      clearTimeout(this._blunderTimer);
      this._blunderTimer = null;
      this.elBlunderBanner?.classList.add('hidden');
    }

    showResumeModal(summaryText) {
      if (!this.elResumeModal) return;
      this._closeAllOverlays(this.elResumeModal);
      if (this.elResumeSummary && summaryText) this.elResumeSummary.textContent = summaryText;
      this.elResumeModal.classList.remove('hidden');
    }

    hideResumeModal() {
      this.elResumeModal?.classList.add('hidden');
    }

    updateHeatmapToggle(enabled) {
      if (this.elHeatmapBtn) {
        this.elHeatmapBtn.classList.toggle('heatmap-on', enabled);
        this.elHeatmapBtn.setAttribute('aria-pressed', String(enabled));
      }
    }

    updateThemeLabel(label) {
      if (this.elThemeLabel) {
        this.elThemeLabel.textContent = label;
      }
    }

    updateCoachTip(text) {
      const msg = text || 'Konum dengeli, taş koordinasyonu korunuyor.';
      if (this.elCoachTipText) {
        this.elCoachTipText.textContent = msg;
      }
      if (this.elMobCoachTipText) {
        this.elMobCoachTipText.textContent = msg;
      }
    }

    setPuzzleBanner(active, text, opts = {}) {
      if (!this.elPuzzleBanner) return;
      this.elPuzzleBanner.classList.toggle('hidden', !active);
      if (text && this.elPuzzleBannerText) {
        this.elPuzzleBannerText.textContent = text;
      }
      if (this.elPuzzleStreakPill) {
        if (opts.rushScore !== undefined) {
          this.elPuzzleStreakPill.textContent = `⚡ ${opts.rushScore}`;
        } else if (opts.streak !== undefined) {
          this.elPuzzleStreakPill.textContent = `🔥 ${opts.streak}`;
        }
      }
      if (this.elPuzzleRushLives) {
        const isRush = opts.isRush === true;
        this.elPuzzleRushLives.classList.toggle('hidden', !isRush);
        if (isRush && typeof opts.rushLives === 'number') {
          this.elPuzzleRushLives.textContent = '❤️'.repeat(Math.max(0, opts.rushLives)) + '🖤'.repeat(Math.max(0, 3 - opts.rushLives));
        }
      }
      if (this.elPuzzleRushClock) {
        const isRush = opts.isRush === true;
        this.elPuzzleRushClock.classList.toggle('hidden', !isRush);
        if (isRush && typeof opts.rushSec === 'number') {
          this.elPuzzleRushClock.textContent = `⏱ ${formatClock(opts.rushSec)}`;
        }
      }
      if (this.elBtnPuzzleHint) {
        this.elBtnPuzzleHint.classList.toggle('hidden', !opts.hasHint);
      }
      if (this.elBtnPuzzleNext) {
        this.elBtnPuzzleNext.classList.toggle('hidden', !opts.showNext);
      }
    }

    showOnlineModal() {
      if (!this.elOnlineModal) return;
      this._closeAllOverlays(this.elOnlineModal);
      this.elOnlineModal.classList.remove('hidden');
    }

    hideOnlineModal() {
      this.elOnlineModal?.classList.add('hidden');
    }

    updateOnlineStatusUI(status, info = {}) {
      const { roomCode = '', detail = '', opponentName = 'Rakip' } = info;
      if (this.elOnlineModalStatus && detail) {
        this.elOnlineModalStatus.textContent = detail;
      }
      if (this.elOnlineRoomDisplay && this.elOnlineRoomCode) {
        const showCode = !!roomCode && status !== 'idle';
        this.elOnlineRoomDisplay.classList.toggle('hidden', !showCode);
        if (roomCode) this.elOnlineRoomCode.textContent = roomCode;
      }
      if (this.elBtnOnlineDisconnect) {
        this.elBtnOnlineDisconnect.classList.toggle('hidden', status === 'idle');
      }
      if (this.elOnlineBanner) {
        const showBanner = status === 'connected' || status === 'reconnecting' || status === 'waiting';
        this.elOnlineBanner.classList.toggle('hidden', !showBanner);
        if (this.elOnlineDot) {
          this.elOnlineDot.classList.toggle('is-connected', status === 'connected');
          this.elOnlineDot.classList.toggle('is-reconnecting', status === 'reconnecting');
        }
        if (this.elOnlineConnText) {
          if (status === 'connected') {
            this.elOnlineConnText.textContent = info.role === 'spectator'
              ? `👁 İzleniyor • ${roomCode}`
              : `Bağlı • ${roomCode} • ${opponentName}`;
          } else if (status === 'reconnecting') {
            this.elOnlineConnText.textContent = `Yeniden bağlanıyor... (${roomCode})`;
          } else if (status === 'waiting') {
            this.elOnlineConnText.textContent = `Rakip bekleniyor • ${roomCode}`;
          }
        }
        if (this.elBtnOnlineRematch) {
          this.elBtnOnlineRematch.style.display = status === 'connected' && info.role !== 'spectator' ? '' : 'none';
        }
      }
      if (this.elOnlineReactionBar) {
        this.elOnlineReactionBar.classList.toggle('hidden', status !== 'connected');
      }
    }

    showReactionBubble(sender, text) {
      if (!this.elOnlineReactionBubble) return;
      this.elOnlineReactionBubble.textContent = `${sender}: ${text}`;
      this.elOnlineReactionBubble.classList.remove('hidden');
      clearTimeout(this._reactionTimer);
      this._reactionTimer = setTimeout(() => {
        this.elOnlineReactionBubble?.classList.add('hidden');
      }, 2500);
    }

    setPieceStyleActive(styleKey) {
      this.pieceStyleBtns?.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.pieceStyle === styleKey);
      });
    }

    setBlindfoldToggle(enabled, lastMoveSan = '') {
      const on = !!enabled;
      if (this.elBlindfoldBtn) {
        this.elBlindfoldBtn.classList.toggle('is-on', on);
        this.elBlindfoldBtn.setAttribute('aria-pressed', String(on));
      }
      if (this.elMobProfBlindfoldBtn) {
        this.elMobProfBlindfoldBtn.classList.toggle('is-on', on);
        this.elMobProfBlindfoldBtn.setAttribute('aria-pressed', String(on));
        this.elMobProfBlindfoldBtn.textContent = `🙈 Körleme Modu: ${on ? 'AÇIK' : 'KAPALI'}`;
      }
      if (this.elBlindfoldPill) {
        this.elBlindfoldPill.classList.toggle('hidden', !on);
      }
      if (this.elBlindfoldPillText) {
        this.elBlindfoldPillText.textContent = lastMoveSan ? `🙈 Körleme • Son: ${lastMoveSan}` : '🙈 Körleme Modu Açık';
      }
    }

    setCinematicMateToggle(enabled) {
      const on = !!enabled;
      if (this.elCinematicBtn) {
        this.elCinematicBtn.classList.toggle('is-on', on);
        this.elCinematicBtn.setAttribute('aria-pressed', String(on));
      }
      if (this.elMobProfCinematicBtn) {
        this.elMobProfCinematicBtn.classList.toggle('is-on', on);
        this.elMobProfCinematicBtn.setAttribute('aria-pressed', String(on));
        this.elMobProfCinematicBtn.textContent = `🎬 Sinematik Mat Kamerası: ${on ? 'AÇIK' : 'KAPALI'}`;
      }
    }

    setVoiceToggle(enabled) {
      const on = !!enabled;
      if (this.elVoiceBtn) {
        this.elVoiceBtn.classList.toggle('is-on', on);
        this.elVoiceBtn.setAttribute('aria-pressed', String(on));
      }
      if (this.elMobProfVoiceBtn) {
        this.elMobProfVoiceBtn.classList.toggle('is-on', on);
        this.elMobProfVoiceBtn.setAttribute('aria-pressed', String(on));
        this.elMobProfVoiceBtn.textContent = `🗣 Türkçe Sesli Spiker: ${on ? 'AÇIK' : 'KAPALI'}`;
      }
    }

    populateTurkishVoices(voices = [], selectedUri = 'auto') {
      if (!this.elVoiceSelect) return;
      this.elVoiceSelect.innerHTML = '<option value="auto">Otomatik En Doğal Ses</option>';
      for (const v of voices) {
        const opt = document.createElement('option');
        opt.value = v.voiceURI;
        opt.textContent = `${v.name} (${v.lang})`;
        if (v.voiceURI === selectedUri) opt.selected = true;
        this.elVoiceSelect.appendChild(opt);
      }
    }

    showUpdateBanner(info) {
      if (!this.elUpdateBanner || !info) return;
      if (this.elUpdateBannerText) {
        this.elUpdateBannerText.textContent = `✨ Yeni sürüm mevcut (${info.tagName})!`;
      }
      if (this.elUpdateBannerLink) {
        this.elUpdateBannerLink.href = info.apkUrl || info.releaseUrl;
      }
      this.elUpdateBanner.classList.remove('hidden');
    }

    setZenMode(enabled) {
      const on = !!enabled;
      document.body.classList.toggle('zen-mode', on);
      if (this.elZenBtn) {
        this.elZenBtn.classList.toggle('is-active', on);
        this.elZenBtn.setAttribute('aria-pressed', String(on));
      }
      if (this.elZenBtnLabel) this.elZenBtnLabel.textContent = on ? 'Çık' : 'Zen';
      if (this.elZenClocksPill) this.elZenClocksPill.classList.toggle('hidden', !on);
    }

    setVoiceCommandListening(listening) {
      this.elVoiceCmdBtn?.classList.toggle('listening', !!listening);
      this.elMobProfVoiceCmdBtn?.classList.toggle('is-on', !!listening);
    }

    updateThreatRadarToggle(enabled) {
      if (this.elThreatRadarBtn) {
        this.elThreatRadarBtn.classList.toggle('is-on', !!enabled);
        this.elThreatRadarBtn.setAttribute('aria-pressed', String(!!enabled));
      }
    }

    updatePawnStructureToggle(enabled) {
      const on = !!enabled;
      if (this.elPawnStructBtn) {
        this.elPawnStructBtn.classList.toggle('is-on', on);
        this.elPawnStructBtn.setAttribute('aria-pressed', String(on));
      }
      if (this.elMobPostPawnStructBtn) {
        this.elMobPostPawnStructBtn.classList.toggle('is-on', on);
        this.elMobPostPawnStructBtn.setAttribute('aria-pressed', String(on));
      }
    }

    setHandicapState(handicapKey = 'none', target = 'ai') {
      if (handicapKey) this._ngDraft.handicap = handicapKey;
      document.querySelectorAll('.handicap-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.handicap === handicapKey);
      });
      if (this.elBtnHandicapTarget) {
        this.elBtnHandicapTarget.dataset.target = target;
        this.elBtnHandicapTarget.textContent = target === 'human' ? 'Oyuncuya Eksik' : 'Rakibe Eksik';
      }
    }

    setSandboxBanner(active, aiEnabled = false, infoText = '') {
      if (!this.elSandboxBanner) return;
      this.elSandboxBanner.classList.toggle('hidden', !active);
      if (infoText && this.elSandboxBannerText) {
        this.elSandboxBannerText.textContent = infoText;
      }
      if (this.elBtnSandboxAi) {
        this.elBtnSandboxAi.textContent = aiEnabled ? '🤖 SF Açık' : '🤖 SF Kapalı';
        this.elBtnSandboxAi.classList.toggle('active', !!aiEnabled);
      }
    }

    setEndgameGoalBanner(active, text = '') {
      if (!this.elEndgameGoalBanner) return;
      this.elEndgameGoalBanner.classList.toggle('hidden', !active);
      if (text && this.elEndgameGoalText) {
        this.elEndgameGoalText.textContent = text;
      }
    }

    setPieceHeatmapPill(visible, mode = 'all') {
      if (!this.elPieceHeatmapPill) return;
      this.elPieceHeatmapPill.classList.toggle('hidden', !visible);
      if (this.elHeatmapFilterSelect && mode) {
        this.elHeatmapFilterSelect.value = mode;
      }
    }

    showEndgamesModal(drills = []) {
      if (!this.elEndgamesModal || !this.elEndgamesList) return;
      this._closeAllOverlays(this.elEndgamesModal);
      this.elEndgamesList.innerHTML = '';
      for (const d of drills) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'puzzle-list-item';

        const top = document.createElement('div');
        top.className = 'puzzle-item-top';
        const title = document.createElement('span');
        title.textContent = `🎓 ${d.title}`;
        const pill = document.createElement('span');
        const diffCls = d.difficulty === 'Kolay' ? 'diff-kolay' : d.difficulty === 'Orta' ? 'diff-orta' : 'diff-zor';
        pill.className = `diff-pill ${diffCls}`;
        pill.textContent = `${d.category} • ${d.difficulty}`;
        top.append(title, pill);

        const goal = document.createElement('div');
        goal.className = 'master-card-summary';
        goal.textContent = d.goal;

        card.append(top, goal);
        card.addEventListener('click', () => {
          this.hideEndgamesModal();
          this.cb.onSelectEndgameDrill?.(d.id);
        });
        this.elEndgamesList.appendChild(card);
      }
      this.elEndgamesModal.classList.remove('hidden');
    }

    hideEndgamesModal() {
      this.elEndgamesModal?.classList.add('hidden');
    }

    showTournamentModal(league, standings = []) {
      if (!this.elTournamentModal) return;
      this._closeAllOverlays(this.elTournamentModal);
      const players = league?.players || [this._playerName || '1. Oyuncu', '2. Oyuncu', '3. Oyuncu', '4. Oyuncu'];
      for (let i = 0; i < 4; i++) {
        const inp = document.getElementById(`tourn-p${i + 1}`);
        if (inp) inp.value = players[i] || `${i + 1}. Oyuncu`;
      }

      if (this.elTournStandingsBody) {
        this.elTournStandingsBody.innerHTML = '';
        standings.forEach((row, idx) => {
          const tr = document.createElement('tr');
          const cRank = document.createElement('td'); cRank.textContent = String(idx + 1);
          const cName = document.createElement('td'); cName.textContent = row.name;
          const cP = document.createElement('td'); cP.textContent = String(row.played);
          const cW = document.createElement('td'); cW.textContent = String(row.wins);
          const cD = document.createElement('td'); cD.textContent = String(row.draws);
          const cL = document.createElement('td'); cL.textContent = String(row.losses);
          const cPts = document.createElement('td'); cPts.textContent = row.points % 1 === 0 ? String(row.points) : row.points.toFixed(1);
          tr.append(cRank, cName, cP, cW, cD, cL, cPts);
          this.elTournStandingsBody.appendChild(tr);
        });
      }

      if (this.elTournFixturesList) {
        this.elTournFixturesList.innerHTML = '';
        for (const m of league?.matches || []) {
          const row = document.createElement('div');
          row.className = 'tourn-fixture-row';
          const names = document.createElement('div');
          names.className = 'tourn-fixture-names';
          const wName = players[m.wIdx] || 'Beyaz';
          const bName = players[m.bIdx] || 'Siyah';
          names.textContent = `Tur ${m.round}: ${wName} (♔) vs ${bName} (♚)`;

          const act = document.createElement('div');
          act.className = 'tourn-fixture-actions';
          if (m.result) {
            const resPill = document.createElement('span');
            resPill.className = 'tourn-res-pill';
            resPill.textContent = m.result === '1/2-1/2' ? '½-½' : m.result;
            const resetBtn = document.createElement('button');
            resetBtn.type = 'button';
            resetBtn.className = 'mini-btn';
            resetBtn.textContent = '↺';
            resetBtn.title = 'Sonucu sıfırla';
            resetBtn.addEventListener('click', () => this.cb.onTournamentSetResult?.(m.id, null));
            act.append(resPill, resetBtn);
          } else {
            const playBtn = document.createElement('button');
            playBtn.type = 'button';
            playBtn.className = 'mini-btn cyan';
            playBtn.textContent = '▶ Oyna';
            playBtn.addEventListener('click', () => {
              this.hideTournamentModal();
              this.cb.onTournamentPlayMatch?.(m.id);
            });
            act.appendChild(playBtn);
            for (const [lbl, val] of [['1-0', '1-0'], ['½', '1/2-1/2'], ['0-1', '0-1']]) {
              const rb = document.createElement('button');
              rb.type = 'button';
              rb.className = 'mini-btn';
              rb.textContent = lbl;
              rb.addEventListener('click', () => this.cb.onTournamentSetResult?.(m.id, val));
              act.appendChild(rb);
            }
          }
          row.append(names, act);
          this.elTournFixturesList.appendChild(row);
        }
      }
      this.elTournamentModal.classList.remove('hidden');
    }

    hideTournamentModal() {
      this.elTournamentModal?.classList.add('hidden');
    }

    hideUpdateBanner() {
      this.elUpdateBanner?.classList.add('hidden');
    }

    // === BOARD EDITOR ===
    openBoardEditor(fen) {
      if (!this.elBoardEditorModal) return;
      this._closeAllOverlays(this.elBoardEditorModal);
      this.loadEditorFEN(fen || global.ChessRules.START_FEN);
      this.elBoardEditorModal.classList.remove('hidden');
    }

    hideBoardEditor() {
      this.elBoardEditorModal?.classList.add('hidden');
    }

    loadEditorFEN(fen) {
      const { ChessRules } = global;
      try {
        const st = ChessRules.parseFEN(fen);
        this._editorBoard = st.board.slice();
        this._setEditorTurn(st.turn);
        const map = { K: st.castling.wK, Q: st.castling.wQ, k: st.castling.bK, q: st.castling.bQ };
        ['K', 'Q', 'k', 'q'].forEach((flag) => {
          const cb = document.getElementById(`ed-cast-${flag}`);
          if (cb) cb.checked = !!map[flag];
        });
        this._renderEditorBoard();
        this._syncEditorFenInput();
        this.elEditorError?.classList.add('hidden');
      } catch (_) {
        if (this.elEditorError) {
          this.elEditorError.textContent = 'Geçersiz FEN formatı!';
          this.elEditorError.classList.remove('hidden');
        }
      }
    }

    _setEditorTurn(turn) {
      this._editorTurn = turn === 'b' ? 'b' : 'w';
      document.getElementById('btn-ed-turn-w')?.classList.toggle('active', this._editorTurn === 'w');
      document.getElementById('btn-ed-turn-w')?.classList.toggle('cyan', this._editorTurn === 'w');
      document.getElementById('btn-ed-turn-b')?.classList.toggle('active', this._editorTurn === 'b');
      document.getElementById('btn-ed-turn-b')?.classList.toggle('cyan', this._editorTurn === 'b');
      this._syncEditorFenInput();
    }

    _renderEditorBoard() {
      if (!this.elEditorGrid) return;
      const UNICODE = {
        K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
        k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'
      };
      this.elEditorGrid.innerHTML = '';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = (r << 3) | c;
          const cell = document.createElement('button');
          cell.type = 'button';
          cell.className = `ed-sq ${(r + c) % 2 === 0 ? 'light' : 'dark'}`;
          const p = this._editorBoard[sq];
          if (p) {
            const sp = document.createElement('span');
            sp.className = p === p.toUpperCase() ? 'ed-w' : 'ed-b';
            sp.textContent = UNICODE[p] || '';
            cell.appendChild(sp);
          }
          cell.addEventListener('click', () => {
            if (!this._editorBrush) {
              this._editorBoard[sq] = null;
            } else if (this._editorBoard[sq] === this._editorBrush) {
              this._editorBoard[sq] = null;
            } else {
              this._editorBoard[sq] = this._editorBrush;
            }
            this._renderEditorBoard();
            this._syncEditorFenInput();
          });
          this.elEditorGrid.appendChild(cell);
        }
      }
    }

    _buildEditorFEN() {
      let fen = '';
      for (let r = 0; r < 8; r++) {
        let empty = 0;
        for (let c = 0; c < 8; c++) {
          const p = this._editorBoard[(r << 3) | c];
          if (!p) empty++;
          else {
            if (empty > 0) { fen += empty; empty = 0; }
            fen += p;
          }
        }
        if (empty > 0) fen += empty;
        if (r < 7) fen += '/';
      }
      let cast = '';
      if (document.getElementById('ed-cast-K')?.checked && this._editorBoard[60] === 'K' && this._editorBoard[63] === 'R') cast += 'K';
      if (document.getElementById('ed-cast-Q')?.checked && this._editorBoard[60] === 'K' && this._editorBoard[56] === 'R') cast += 'Q';
      if (document.getElementById('ed-cast-k')?.checked && this._editorBoard[4] === 'k' && this._editorBoard[7] === 'r') cast += 'k';
      if (document.getElementById('ed-cast-q')?.checked && this._editorBoard[4] === 'k' && this._editorBoard[0] === 'r') cast += 'q';
      return `${fen} ${this._editorTurn} ${cast || '-'} - 0 1`;
    }

    _syncEditorFenInput() {
      if (this.elEditorFenInput) {
        this.elEditorFenInput.value = this._buildEditorFEN();
      }
    }

    _validateAndBuildEditorFEN() {
      const { ChessRules } = global;
      let wk = 0;
      let bk = 0;
      for (let i = 0; i < 64; i++) {
        if (this._editorBoard[i] === 'K') wk++;
        if (this._editorBoard[i] === 'k') bk++;
      }
      if (wk !== 1 || bk !== 1) {
        if (this.elEditorError) {
          this.elEditorError.textContent = 'Tahtada tam olarak 1 Beyaz Şah ve 1 Siyah Şah bulunmalıdır.';
          this.elEditorError.classList.remove('hidden');
        }
        return null;
      }
      const fen = this._buildEditorFEN();
      const st = ChessRules.parseFEN(fen);
      const otherColor = st.turn === 'w' ? 'b' : 'w';
      const otherKingSq = ChessRules.findKing(st.board, otherColor);
      if (otherKingSq >= 0 && ChessRules.isSquareAttacked(st.board, otherKingSq, st.turn)) {
        if (this.elEditorError) {
          this.elEditorError.textContent = 'Sıra kendisine olmayan şah şu anda şah tehdidi altında kalamaz.';
          this.elEditorError.classList.remove('hidden');
        }
        return null;
      }
      this.elEditorError?.classList.add('hidden');
      return fen;
    }

    // === MISTAKE NOTEBOOK ===
    showMistakesModal(mistakes = []) {
      if (!this.elMistakesModal || !this.elMistakesList) return;
      this._closeAllOverlays(this.elMistakesModal);
      this.elMistakesList.innerHTML = '';
      if (!mistakes.length) {
        const empty = document.createElement('div');
        empty.style.cssText = 'padding: 16px; text-align: center; color: #94a3b8; font-family: var(--font-mono); font-size: 11px;';
        empty.textContent = 'Henüz kaydedilmiş hata yok! Oynadığınız maçlardaki ? ve ?? hataları otomatik buraya eklenir.';
        this.elMistakesList.appendChild(empty);
      } else {
        const frag = document.createDocumentFragment();
        for (const m of mistakes) {
          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'puzzle-list-item';
          const badge = m.cpLoss >= 220 ? '?? Büyük Hata' : '? Hata';
          const diffCls = m.cpLoss >= 220 ? 'diff-zor' : 'diff-orta';
          item.innerHTML = `<div class="puzzle-item-top"><span>${m.opening || 'Turnuva Maçı'} • ${m.playedSan || m.playedMove}</span><span class="diff-pill ${diffCls}">${badge} (-${m.cpLoss} cp)</span></div><div class="puzzle-item-meta">${m.date || ''} • Tıkla &amp; Doğru Hamleyi Bul</div>`;
          item.addEventListener('click', () => {
            this.hideMistakesModal();
            this.cb.onSelectMistakeBookItem?.(m.id);
          });
          frag.appendChild(item);
        }
        this.elMistakesList.appendChild(frag);
      }
      this.elMistakesModal.classList.remove('hidden');
    }

    hideMistakesModal() {
      this.elMistakesModal?.classList.add('hidden');
    }

    showPuzzlesModal({ puzzles, stats, filter = 'all', solvedIds = {} }) {
      if (!this.elPuzzlesModal || !this.elPuzzlesList) return;
      this._closeAllOverlays(this.elPuzzlesModal);
      if (this.elModalPuzzleStreak) this.elModalPuzzleStreak.textContent = String(stats.streak || 0);
      if (this.elModalPuzzleBest) this.elModalPuzzleBest.textContent = String(stats.bestStreak || 0);
      if (this.elModalRushBest) this.elModalRushBest.textContent = String(stats.rushBest || 0);
      if (this.elModalPuzzleSolved) this.elModalPuzzleSolved.textContent = `${stats.solvedCount || 0}/${puzzles.length}`;

      this.elPuzzlesList.innerHTML = '';
      const filtered = filter === 'all' ? puzzles : puzzles.filter((p) => p.difficulty === filter);
      const frag = document.createDocumentFragment();
      for (const p of filtered) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'puzzle-list-item';
        const diffCls = p.difficulty === 'Kolay' ? 'diff-kolay' : p.difficulty === 'Orta' ? 'diff-orta' : 'diff-zor';
        const solvedMark = solvedIds[p.id] ? '✅ ' : '';
        item.innerHTML = `<div class="puzzle-item-top"><span>${solvedMark}${p.title}</span><span class="diff-pill ${diffCls}">${p.difficulty}</span></div><div class="puzzle-item-meta">${p.category} • ${p.id.toUpperCase()}</div>`;
        item.addEventListener('click', () => {
          this.hidePuzzlesModal();
          this.cb.onSelectLibraryPuzzle?.(p.id);
        });
        frag.appendChild(item);
      }
      this.elPuzzlesList.appendChild(frag);
      this.elPuzzlesModal.classList.remove('hidden');
    }

    hidePuzzlesModal() {
      this.elPuzzlesModal?.classList.add('hidden');
    }

    showMastersModal(games) {
      if (!this.elMastersModal || !this.elMastersList) return;
      this._closeAllOverlays(this.elMastersModal);
      this.elMastersList.innerHTML = '';
      const frag = document.createDocumentFragment();
      for (const g of games) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'master-list-card';
        card.innerHTML = `<div class="master-card-top"><span>🏛 ${g.title}</span><span class="elo-badge">${g.year} • ${g.result}</span></div><div class="master-card-meta">${g.players} • ${g.event}</div><div class="master-card-summary">${g.summary}</div>`;
        card.addEventListener('click', () => {
          this.hideMastersModal();
          this.cb.onSelectMasterGame?.(g.id);
        });
        frag.appendChild(card);
      }
      this.elMastersList.appendChild(frag);
      this.elMastersModal.classList.remove('hidden');
    }

    hideMastersModal() {
      this.elMastersModal?.classList.add('hidden');
    }

    setMasterPlaybackBar(visible, title = '', playing = false, plyText = '') {
      if (!this.elMasterBar) return;
      this.elMasterBar.classList.toggle('hidden', !visible);
      if (this.elMasterBarTitle) {
        this.elMasterBarTitle.textContent = plyText ? `🏛 ${title} (${plyText})` : `🏛 ${title}`;
      }
      if (this.elBtnMasterPlay) {
        this.elBtnMasterPlay.textContent = playing ? '⏸ Durdur' : '▶ Oynat';
      }
    }

    showPgnImportModal() {
      this._closeAllOverlays(this.elPgnImportModal);
      if (this.elPgnImportErr) this.elPgnImportErr.classList.add('hidden');
      this.elPgnImportModal?.classList.remove('hidden');
    }

    hidePgnImportModal() {
      this.elPgnImportModal?.classList.add('hidden');
    }

    showPgnImportError(msg) {
      if (!this.elPgnImportErr) return;
      this.elPgnImportErr.textContent = msg;
      this.elPgnImportErr.classList.remove('hidden');
    }

    setPlayerName(name) {
      const clean = (name || '').trim().slice(0, 20) || 'OYUNCU';
      this._playerName = clean;
      if (this.elCareerModalTitle) {
        this.elCareerModalTitle.textContent = `${clean.toUpperCase()} • KARİYER İSTATİSTİĞİ`;
      }
      if (this.elMobProfNameBadge) {
        this.elMobProfNameBadge.textContent = clean.toUpperCase();
      }
      if (!this._isAiBattle && !this._isPgnMode) {
        const humanNameEl = this._humanColor === 'b' ? this.elNameBlack : this.elNameWhite;
        if (humanNameEl) humanNameEl.textContent = clean;
      }
      this._syncMobilePlayerBars();
    }

    showWelcomeNameModal() {
      if (!this.elWelcomeModal) return;
      this._closeAllOverlays(this.elWelcomeModal);
      if (this.elWelcomeNameInput) this.elWelcomeNameInput.value = '';
      this.elWelcomeModal.classList.remove('hidden');
      setTimeout(() => this.elWelcomeNameInput?.focus(), 60);
    }

    hideWelcomeNameModal() {
      this.elWelcomeModal?.classList.add('hidden');
    }

    showCareerModal(stats) {
      if (!this.elCareerModal) return;
      this._closeAllOverlays(this.elCareerModal);
      this.elCareerNameEditRow?.classList.add('hidden');
      if (this.elCareerModalTitle) {
        this.elCareerModalTitle.textContent = `${(this._playerName || 'OYUNCU').toUpperCase()} • KARİYER İSTATİSTİĞİ`;
      }
      this.elCareerTotal.textContent = String(stats.total);
      this.elCareerWinrate.textContent = `${stats.winRate.toFixed(0)}%`;
      this.elCareerAvgAcc.textContent = `${stats.avgAccuracy.toFixed(1)}%`;
      this.elCareerWdl.textContent = `${stats.wins} Galibiyet • ${stats.draws} Beraberlik • ${stats.losses} Mağlubiyet`;

      if (this.elCareerBadgesGrid) {
        const badges = stats.badges || [];
        const unlockedCount = badges.filter((b) => b.unlocked).length;
        if (this.elCareerBadgesCount) {
          this.elCareerBadgesCount.textContent = `${unlockedCount}/${badges.length}`;
        }
        this.elCareerBadgesGrid.innerHTML = '';
        for (const b of badges) {
          const tile = document.createElement('div');
          tile.className = `badge-tile${b.unlocked ? ' unlocked' : ''}`;
          const ico = document.createElement('span');
          ico.className = 'badge-tile-ico';
          ico.textContent = b.icon;
          const info = document.createElement('div');
          const t = document.createElement('div');
          t.className = 'badge-tile-title';
          t.textContent = b.title;
          const d = document.createElement('div');
          d.className = 'badge-tile-desc';
          d.textContent = b.desc;
          info.append(t, d);
          tile.append(ico, info);
          this.elCareerBadgesGrid.appendChild(tile);
        }
      }

      this.elCareerList.innerHTML = '';
      if (stats.matches.length === 0) {
        const empty = document.createElement('div');
        empty.style.cssText = 'padding: 14px; text-align: center; color: #94a3b8; font-family: var(--font-mono); font-size: 11px;';
        empty.textContent = 'Henüz tamamlanmış maç yok.';
        this.elCareerList.appendChild(empty);
      } else {
        for (const m of stats.matches.slice(0, 20)) {
          const row = document.createElement('div');
          row.className = 'career-history-row';
          const resSpan = document.createElement('span');
          resSpan.className = m.result === 'win' ? 'res-win' : m.result === 'draw' ? 'res-draw' : 'res-loss';
          resSpan.textContent = m.result === 'win' ? 'GALİBİYET' : m.result === 'draw' ? 'BERABERE' : 'MAĞLUBİYET';

          const opSpan = document.createElement('span');
          opSpan.style.overflow = 'hidden';
          opSpan.style.textOverflow = 'ellipsis';
          opSpan.style.whiteSpace = 'nowrap';
          opSpan.textContent = m.opening || 'Turnuva Maçı';

          const accSpan = document.createElement('span');
          accSpan.textContent = `${(m.accuracy || 0).toFixed(1)}%`;

          const dateSpan = document.createElement('span');
          dateSpan.style.color = '#94a3b8';
          dateSpan.textContent = m.date || '';

          row.append(resSpan, opSpan, accSpan, dateSpan);
          this.elCareerList.appendChild(row);
        }
      }
      this.elCareerModal.classList.remove('hidden');
    }

    hideCareerModal() {
      this.elCareerModal?.classList.add('hidden');
    }

    updateOpening(opening) {
      if (opening) {
        const txt = `${opening.name} • ${opening.eco}`;
        if (this.elOpeningBadge) this.elOpeningBadge.textContent = txt;
        if (this.elMobOpeningBadge) this.elMobOpeningBadge.textContent = txt;
        if (this.elMobSheetOpening) this.elMobSheetOpening.textContent = txt;
      }
    }

    updateBestMoveBar({ bestMove, pv, depth, nps, fen, lines }) {
      const { ChessRules } = global;
      this.elBmMove.textContent = bestMove || '--';
      if (pv && pv.length > 0 && fen) {
        const sanLine = ChessRules.pvUciToSan(fen, pv, 5);
        this.elBmPv.textContent = sanLine ? `(${sanLine})` : '';
      } else {
        this.elBmPv.textContent = '';
      }
      this.elBmDepth.textContent = depth ? String(depth) : '--';
      this.elBmNps.textContent = formatNps(nps);
      if (this.elMobSheetDepth) this.elMobSheetDepth.textContent = depth ? String(depth) : '--';
      if (this.elMobSheetNps) this.elMobSheetNps.textContent = formatNps(nps);

      const items = (lines && lines.length > 0) ? lines.slice(0, 3) : [];
      const stripHtml = items.length === 0 ? '' : items.map((ln, idx) => {
        const rank = idx + 1;
        const sc = ChessRules.formatEvalShort(ln.scoreCp, ln.scoreMate);
        const sanShort = fen && ln.pv ? ChessRules.pvUciToSan(fen, ln.pv, 3) : (ln.bestMove || '');
        return `<span class="mpv-item mpv-${rank}"><span>#${rank}</span><span class="mpv-score">${sc}</span><span>${sanShort}</span></span>`;
      }).join('');

      if (stripHtml !== this._lastMultiPvHtml) {
        this._lastMultiPvHtml = stripHtml;
        if (this.elMultiPvStrip) this.elMultiPvStrip.innerHTML = stripHtml;
        if (this.elMobSheetMultiPv) this.elMobSheetMultiPv.innerHTML = stripHtml;
      }
    }

    updateNotationAndChart(game, activePly) {
      const { ChessRules } = global;
      const rows = game.getMoveRows();
      const prevScrollTop = this.elNotationScroll.scrollTop;
      const tbody = this.elNotationTbody;
      tbody.innerHTML = '';
      const frag = document.createDocumentFragment();

      const buildMoveCell = (ply, san, classif) => {
        const td = document.createElement('td');
        td.className = 'move-cell' + (activePly === ply ? ' active-ply' : '');
        td.dataset.ply = String(ply);
        const textSpan = document.createElement('span');
        textSpan.textContent = san;
        td.appendChild(textSpan);
        if (classif && classif.symbol) {
          const b = document.createElement('span');
          b.className = `mq-badge ${classif.cssClass}`;
          b.title = classif.label;
          b.textContent = classif.symbol;
          td.appendChild(b);
          if (classif.key === 'mistake' || classif.key === 'blunder') {
            const retry = document.createElement('button');
            retry.className = 'retry-btn';
            retry.dataset.ply = String(ply);
            retry.textContent = 'Tekrar Dene';
            retry.title = 'Bu hatadan bulmaca olarak tekrar dene';
            td.appendChild(retry);
          }
        }
        return td;
      };

      for (const row of rows) {
        const tr = document.createElement('tr');
        tr.className = 'notation-row';

        const tdNum = document.createElement('td');
        tdNum.className = 'move-num';
        tdNum.textContent = `${row.moveNumber}.`;

        const wEntry = game.history[row.whitePly];
        const tdW = buildMoveCell(row.whitePly, row.whiteSan, wEntry?.classification);

        let tdB;
        if (row.blackPly) {
          const bEntry = game.history[row.blackPly];
          tdB = buildMoveCell(row.blackPly, row.blackSan, bEntry?.classification);
        } else {
          tdB = document.createElement('td');
          tdB.className = 'move-cell';
        }

        const tdEval = document.createElement('td');
        tdEval.className = 'eval-cell';
        tdEval.textContent = ChessRules.formatEvalShort(row.displayEvalCp, row.displayEvalMate);

        const tdWin = document.createElement('td');
        tdWin.className = 'win-cell';
        const wp = row.displayWinPct !== null && row.displayWinPct !== undefined ? row.displayWinPct : 50;
        tdWin.textContent = `${wp.toFixed(0)}%`;

        tr.append(tdNum, tdW, tdB, tdEval, tdWin);
        frag.appendChild(tr);
      }
      tbody.appendChild(frag);

      if (activePly === game.getPlyCount() && this._lastRenderedPly !== activePly) {
        this.elNotationScroll.scrollTop = this.elNotationScroll.scrollHeight;
      } else {
        this.elNotationScroll.scrollTop = prevScrollTop;
      }
      this._lastRenderedPly = activePly;

      // History review banner
      if (activePly < game.getPlyCount()) {
        this.elHistoryBanner.classList.remove('hidden');
        this.elHistoryBannerText.textContent = `GEÇMİŞ HAMLE: ${activePly} / ${game.getPlyCount()}`;
      } else {
        this.elHistoryBanner.classList.add('hidden');
      }

      this._renderEvalChart(game.history);
    }

    _renderEvalChart(history) {
      const W = 310;
      const H = 76;
      const MID = 38;
      if (!history || history.length === 0) return;

      const pts = [];
      const count = history.length;
      for (let i = 0; i < count; i++) {
        const e = history[i];
        const x = count === 1 ? W : (i / (count - 1)) * W;
        const winPct = e.winPct !== undefined ? e.winPct : 50;
        // 100% -> y = 4, 50% -> y = 38, 0% -> y = 72
        const y = H - 4 - (winPct / 100) * (H - 8);
        pts.push({ x, y });
      }

      if (pts.length === 1) {
        pts.unshift({ x: 0, y: pts[0].y });
      }

      let lineD = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        lineD += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
      }
      if (lineD === this._lastChartLineD) return;
      this._lastChartLineD = lineD;
      const areaD = `${lineD} L ${W} ${MID} L 0 ${MID} Z`;
      this.elChartLine.setAttribute('d', lineD);
      if (this.elChartAreaPos) this.elChartAreaPos.setAttribute('d', areaD);
      if (this.elChartAreaNeg) this.elChartAreaNeg.setAttribute('d', areaD);
    }

    _closeAllOverlays(exceptEl = null) {
      if (this._sheetOpen && exceptEl !== this.elDrawerShell) this.closeMobileSheet();
      if (this._ngSheetOpen && exceptEl !== this.elNewGameSheet) this.closeNewGameSheet();
      const modals = [
        this.elCommandPaletteModal,
        this.elMenuModal,
        this.elPgnImportModal,
        this.elCareerModal,
        this.elGameOverModal,
        this.elResumeModal,
        this.elOnlineModal,
        this.elPuzzlesModal,
        this.elMastersModal,
        this.elBoardEditorModal,
        this.elMistakesModal,
        this.elEndgamesModal,
        this.elTournamentModal,
        this.elExitConfirmModal,
        this.elWelcomeModal,
        this.elPromoModal
      ];
      for (const m of modals) {
        if (m && m !== exceptEl) m.classList.add('hidden');
      }
    }

    setMobileNavTab(tab = 'play') {
      const valid = ['play', 'study', 'tools', 'profile'].includes(tab) ? tab : 'play';
      const changed = this._activeMobTab !== valid;
      this._activeMobTab = valid;
      if (document.body) document.body.dataset.mobTab = valid;
      this.mobNavBtns?.forEach((btn) => {
        const active = btn.dataset.mobTab === valid;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-current', active ? 'page' : 'false');
      });
      this.elMobTabStudy?.classList.toggle('hidden', valid !== 'study');
      this.elMobTabTools?.classList.toggle('hidden', valid !== 'tools');
      this.elMobTabProfile?.classList.toggle('hidden', valid !== 'profile');
      if (this.elMobHubSearchInput) this.elMobHubSearchInput.value = '';
      this._renderMobileHubSearch('');
      this._closeAllOverlays();
      if (changed) this.cb.onMobileTabChange?.(valid);
    }

    setStudioTab(tab = 'play') {
      const valid = ['play', 'modes', 'studio'].includes(tab) ? tab : 'play';
      if (this.elLeftStudioPanel) {
        this.elLeftStudioPanel.dataset.studioTab = valid;
      }
      this.studioTabBtns?.forEach((btn) => {
        const active = btn.dataset.studioTab === valid;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
      });
    }

    _getQuickCatalog() {
      const isMobile = typeof window !== 'undefined' && window.innerWidth <= 900;
      const toPlay = () => { if (isMobile) this.setMobileNavTab('play'); };
      return [
        { id: 'new-bot', ico: '♟', title: 'Yeni Maç (Bot\'a Karşı)', desc: 'Stockfish zorluğu, süre ve taraf seçerek yeni maç başlat', cat: 'Oyun', keywords: 'yeni maç oyun bot stockfish başlat', run: () => { if (isMobile) { toPlay(); this.openNewGameSheet('bot'); } else { this.setStudioTab('play'); this.cb.onNewGame?.(); } } },
        { id: 'online', ico: '🌐', title: 'Online Oda (P2P Multiplayer)', desc: 'Oda kodu paylaşarak arkadaşınla canlı oyna', cat: 'Oyun', keywords: 'online oda multiplayer arkadaş p2p webrtc', run: () => this.showOnlineModal() },
        { id: 'passplay', ico: '👥', title: '2 Kişilik (Aynı Cihaz)', desc: 'İnternetsiz karşılıklı Pass & Play maçı', cat: 'Oyun', keywords: '2 kişilik pass play yerel iki kişi', run: () => { toPlay(); this.cb.onScenarioSelect?.('pass_play'); } },
        { id: 'chess960', ico: '🎲', title: 'Chess960 (Fischer Random)', desc: 'Rastgele arka sıra dizilimiyle oyna', cat: 'Oyun', keywords: 'chess960 fischer random varyant', run: () => { toPlay(); this.cb.onScenarioSelect?.('chess960'); } },
        { id: 'blitz', ico: '⚡', title: 'Blitz Modu (3 Dk)', desc: 'Hızlı 3 dakikalık yıldırım maçı', cat: 'Oyun', keywords: 'blitz 3 dk hızlı', run: () => { toPlay(); this.cb.onScenarioSelect?.('blitz'); } },
        { id: 'classic', ico: '🏆', title: 'Classic Modu (10 Dk)', desc: 'Standart 10 dakikalık rapid maçı', cat: 'Oyun', keywords: 'classic rapid 10 dk standart', run: () => { toPlay(); this.cb.onScenarioSelect?.('classic'); } },
        { id: 'aibattle', ico: '🤖', title: 'AI vs AI İzle', desc: 'İki yapay zeka motorunu canlı izle', cat: 'Oyun', keywords: 'ai battle yapay zeka izle', run: () => { toPlay(); this.cb.onScenarioSelect?.('ai_battle'); } },
        { id: 'puzzles', ico: '🧩', title: 'Taktik Bulmacalar (32) & Rush', desc: 'Bulmaca çöz veya 3 dakikalık Puzzle Rush başlat', cat: 'Çalış', keywords: 'bulmaca puzzle rush taktik soru', run: () => this.cb.onOpenPuzzlesModal?.() },
        { id: 'endgames', ico: '🎓', title: 'Oyun Sonu Eğitimi', desc: 'Lucena, Philidor ve mat kalıplarını pratik et', cat: 'Çalış', keywords: 'oyun sonu endgame mat eğitim', run: () => this.cb.onOpenEndgamesModal?.() },
        { id: 'mistakes', ico: '📓', title: 'Hata Defteri', desc: 'Maçlardaki ? ve ?? hatalarını tekrar çöz', cat: 'Çalış', keywords: 'hata defteri blunder yanlış tekrar', run: () => this.cb.onOpenMistakesModal?.() },
        { id: 'masters', ico: '🏛', title: 'Efsanevi Büyükusta Maçları', desc: 'Morphy, Fischer, Kasparov ve Carlsen maçları', cat: 'Çalış', keywords: 'efsanevi büyükusta maçlar tarih master', run: () => this.cb.onOpenMastersModal?.() },
        { id: 'editor', ico: '📐', title: 'Pozisyon Kur (Board Editor & FEN)', desc: 'Taşları serbestçe diz, FEN yapıştır ve analiz et', cat: 'Araç', keywords: 'pozisyon kur board editor fen tahta', run: () => this.cb.onOpenBoardEditor?.() },
        { id: 'tournament', ico: '🏆', title: 'Mini Turnuva (4 Kişilik Lig)', desc: 'Round-Robin fikstür ve puan tablosu', cat: 'Araç', keywords: 'turnuva lig fikstür puan', run: () => this.cb.onOpenTournamentModal?.() },
        { id: 'pgn-import', ico: '📥', title: 'PGN İçe Aktar & Analiz Et', desc: 'PGN metni yapıştırıp 3D tahtada izle', cat: 'Araç', keywords: 'pgn içe aktar import analiz', run: () => this.showPgnImportModal() },
        { id: 'pgn-export', ico: '⬇', title: 'PGN İndir', desc: 'Aktif maçın resmi PGN dosyasını indir', cat: 'Araç', keywords: 'pgn indir export dışa aktar', run: () => this.cb.onExportPGN?.() },
        { id: 'pgn-share', ico: '📤', title: 'PGN Paylaş / Kopyala', desc: 'PGN metnini paylaş veya panoya kopyala', cat: 'Araç', keywords: 'pgn paylaş kopyala', run: () => this.cb.onSharePGN?.() },
        { id: 'csv-export', ico: '📊', title: 'CSV Analiz Raporu İndir', desc: 'Hamle değerlendirme verilerini CSV indir', cat: 'Araç', keywords: 'csv indir rapor analiz', run: () => this.cb.onExportCSV?.() },
        { id: 'career', ico: '📊', title: 'Kariyer, İsim & Rozetler', desc: 'İstatistikler, maç geçmişi ve 7 başarım rozeti', cat: 'Profil', keywords: 'kariyer istatistik rozet isim değiştir profil', run: () => this.cb.onOpenCareer?.() },
        { id: 'theme-walnut', ico: '🪵', title: 'Tema: Klasik Ceviz', desc: 'Sıcak ahşap ceviz ve şampanya altın stüdyo', cat: 'Tema', keywords: 'tema ceviz ahşap kahve walnut', run: () => this.cb.onSelectTheme?.('walnut') },
        { id: 'theme-marble', ico: '🏛', title: 'Tema: Mermer', desc: 'Soğuk arduvaz ve buz mavisi mermer stüdyo', cat: 'Tema', keywords: 'tema mermer mavi marble', run: () => this.cb.onSelectTheme?.('marble') },
        { id: 'theme-tournament', ico: '♟', title: 'Tema: Turnuva Yeşili', desc: 'Klasik yeşil turnuva tahtası ve zümrüt stüdyo', cat: 'Tema', keywords: 'tema yeşil turnuva tournament', run: () => this.cb.onSelectTheme?.('tournament') },
        { id: 'piece-staunton', ico: '♔', title: 'Taş Tasarımı: Staunton', desc: 'Klasik turnuva Staunton taşları', cat: 'Tema', keywords: 'taş tasarım staunton', run: () => this.cb.onSelectPieceStyle?.('staunton') },
        { id: 'piece-marble', ico: '🪨', title: 'Taş Tasarımı: Mat Mermer', desc: 'Mat taş dokulu mermer satranç taşları', cat: 'Tema', keywords: 'taş tasarım mat mermer', run: () => this.cb.onSelectPieceStyle?.('matte_marble') },
        { id: 'piece-gold', ico: '🏆', title: 'Taş Tasarımı: Altın / Bronz', desc: 'Metalik altın ve bronz taş seti', cat: 'Tema', keywords: 'taş tasarım altın bronz gold', run: () => this.cb.onSelectPieceStyle?.('gold_bronze') },
        { id: 'view', ico: '◈', title: '3D / 2D Görünüm Geçişi (V)', desc: 'Üç boyutlu sahne ile kuşbakışı 2D arasında geç', cat: 'Ayar', keywords: '3d 2d görünüm kamera açı', run: () => { toPlay(); this.cb.onToggleView?.(); } },
        { id: 'xray', ico: '👁', title: 'Motoru Gör (X-Ray Top 3)', desc: 'Stockfish en iyi 3 hamle oklarını aç/kapat', cat: 'Ayar', keywords: 'xray oklar motor analiz en iyi hamle', run: () => { toPlay(); this.cb.onToggleBestArrow?.(); } },
        { id: 'heatmap', ico: '❖', title: 'Kare Isı Haritası (Heatmap)', desc: 'Kare kontrolü ve taş baskı haritası', cat: 'Ayar', keywords: 'heatmap ısı haritası kontrol', run: () => { toPlay(); this.cb.onToggleHeatmap?.(); } },
        { id: 'radar', ico: '🎯', title: 'Tehdit Radarı', desc: 'Tehlike altındaki taşları ve saldırıları vurgula', cat: 'Ayar', keywords: 'tehdit radar saldırı', run: () => { toPlay(); this.cb.onToggleThreatRadar?.(); } },
        { id: 'pawn-struct', ico: '♟', title: 'Piyon Yapısı Analizi', desc: 'İzole, duble ve geçer piyonları işaretle', cat: 'Ayar', keywords: 'piyon yapısı geçer duble izole', run: () => { toPlay(); this.cb.onTogglePawnStructure?.(); } },
        { id: 'blindfold', ico: '🙈', title: 'Körleme Modu Aç / Kapat', desc: 'Taşları gizleyerek hafıza antrenmanı yap', cat: 'Ayar', keywords: 'körleme blindfold gizle', run: () => { toPlay(); this.cb.onToggleBlindfold?.(); } },
        { id: 'zen', ico: '⛶', title: 'Odak / Zen Modu', desc: 'Panelleri gizleyip tam ekran odaklan', cat: 'Ayar', keywords: 'zen odak tam ekran', run: () => { toPlay(); this.cb.onToggleZenMode?.(); } },
        { id: 'voice', ico: '🗣', title: 'Türkçe Sesli Spiker Aç / Kapat', desc: 'Hamleleri Türkçe sesli okuma', cat: 'Ses', keywords: 'ses spiker okuma türkçe', run: () => this.cb.onToggleVoice?.() },
        { id: 'voice-cmd', ico: '🎙', title: 'Sesli Komutla Hamle Yap', desc: 'Mikrofon ile konuşarak hamle oynat', cat: 'Ses', keywords: 'mikrofon sesli komut konuş', run: () => { toPlay(); this.cb.onVoiceCommandTrigger?.(); } },
        { id: 'backup-export', ico: '💾', title: 'JSON Yedek İndir', desc: 'Tüm istatistik ve ayarları yedekle', cat: 'Veri', keywords: 'yedek indir backup json', run: () => this.cb.onExportBackup?.() },
        { id: 'backup-import', ico: '📂', title: 'JSON Yedek Yükle', desc: 'Önceki yedek dosyasından geri yükle', cat: 'Veri', keywords: 'yedek yükle restore json', run: () => { if (this.elBackupFileInput) { this.elBackupFileInput.value = ''; this.elBackupFileInput.click(); } } }
      ];
    }

    _filterQuickCatalog(query = '') {
      const q = String(query || '').trim().toLocaleLowerCase('tr-TR');
      const items = this._getQuickCatalog();
      if (!q) return items;
      const terms = q.split(/\s+/).filter(Boolean);
      return items.filter((item) => {
        const hay = `${item.title} ${item.desc} ${item.cat} ${item.keywords}`.toLocaleLowerCase('tr-TR');
        return terms.every((t) => hay.includes(t));
      });
    }

    openCommandPalette() {
      if (!this.elCommandPaletteModal) return;
      this._closeAllOverlays(this.elCommandPaletteModal);
      this._cmdSelectedIndex = 0;
      if (this.elCommandPaletteInput) this.elCommandPaletteInput.value = '';
      this._renderCommandPalette('');
      this.elCommandPaletteModal.classList.remove('hidden');
      setTimeout(() => this.elCommandPaletteInput?.focus(), 20);
    }

    hideCommandPalette() {
      this.elCommandPaletteModal?.classList.add('hidden');
    }

    _renderCommandPalette(query = '') {
      if (!this.elCommandPaletteList) return;
      const list = this._filterQuickCatalog(query);
      this._cmdFilteredItems = list;
      this._cmdSelectedIndex = Math.min(this._cmdSelectedIndex, Math.max(0, list.length - 1));
      this.elCommandPaletteList.innerHTML = '';
      if (!list.length) {
        const empty = document.createElement('div');
        empty.className = 'cmd-empty';
        empty.textContent = 'Eşleşen mod veya ayar bulunamadı.';
        this.elCommandPaletteList.appendChild(empty);
        return;
      }
      list.forEach((item, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-item${idx === this._cmdSelectedIndex ? ' is-selected' : ''}`;
        btn.setAttribute('role', 'option');
        btn.innerHTML = `
          <span class="cmd-item-left">
            <span class="cmd-item-ico">${item.ico}</span>
            <span>
              <span class="cmd-item-title">${item.title}</span>
              <span class="cmd-item-desc">${item.desc}</span>
            </span>
          </span>
          <span class="cmd-item-cat">${item.cat}</span>
        `;
        btn.addEventListener('click', () => {
          this.hideCommandPalette();
          item.run();
        });
        this.elCommandPaletteList.appendChild(btn);
      });
    }

    _updateCommandSelection() {
      if (!this.elCommandPaletteList) return;
      const rows = this.elCommandPaletteList.querySelectorAll('.cmd-item');
      rows.forEach((row, i) => {
        const sel = i === this._cmdSelectedIndex;
        row.classList.toggle('is-selected', sel);
        if (sel) row.scrollIntoView({ block: 'nearest' });
      });
    }

    _renderMobileHubSearch(query = '') {
      if (!this.elMobHubSearchResults) return;
      const trimmed = String(query || '').trim();
      this.elMobHubSearchClear?.classList.toggle('hidden', !trimmed);
      if (!trimmed) {
        this.elMobHubSearchResults.classList.add('hidden');
        this.elMobHubSearchResults.innerHTML = '';
        return;
      }
      const list = this._filterQuickCatalog(trimmed).slice(0, 10);
      this.elMobHubSearchResults.innerHTML = '';
      if (!list.length) {
        const empty = document.createElement('div');
        empty.className = 'cmd-empty';
        empty.textContent = 'Sonuç bulunamadı.';
        this.elMobHubSearchResults.appendChild(empty);
      } else {
        list.forEach((item) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cmd-item';
          btn.innerHTML = `
            <span class="cmd-item-left">
              <span class="cmd-item-ico">${item.ico}</span>
              <span>
                <span class="cmd-item-title">${item.title}</span>
                <span class="cmd-item-desc">${item.desc}</span>
              </span>
            </span>
            <span class="cmd-item-cat">${item.cat}</span>
          `;
          btn.addEventListener('click', () => {
            if (this.elMobHubSearchInput) this.elMobHubSearchInput.value = '';
            this._renderMobileHubSearch('');
            item.run();
          });
          this.elMobHubSearchResults.appendChild(btn);
        });
      }
      this.elMobHubSearchResults.classList.remove('hidden');
    }

    setResumeStrip(visible, summaryText = '') {
      if (!this.elMobResumeStrip) return;
      if (summaryText && this.elMobResumeText) {
        this.elMobResumeText.textContent = summaryText;
      }
      this.elMobResumeStrip.classList.toggle('hidden', !visible);
    }

    setPostAnalysisStrip({ visible = false, isGameOver = false } = {}) {
      if (!this.elMobPostAnalysisStrip) return;
      this.elMobPostAnalysisStrip.classList.toggle('hidden', !visible);
      if (this.elMobPostShareCard) {
        this.elMobPostShareCard.classList.toggle('hidden', !isGameOver);
      }
    }

    updateProfileSummary({ name, matchesCount = 0, winRate = 0, badgesUnlocked = 0, badgesTotal = 7, themeLabel } = {}) {
      if (name && this.elMobProfNameBadge) {
        this.elMobProfNameBadge.textContent = name.toUpperCase();
      }
      if (themeLabel && this.elMobProfThemeBadge) {
        this.elMobProfThemeBadge.textContent = themeLabel;
      }
      if (this.elMobProfStatsSummary) {
        this.elMobProfStatsSummary.textContent = `${matchesCount} Maç • %${Math.round(winRate)} Kazanma • 🏆 ${badgesUnlocked}/${badgesTotal} Rozet`;
      }
    }

    openNewGameSheet(tab = 'bot') {
      if (!this.elNewGameSheet) return;
      this._closeAllOverlays(this.elNewGameSheet);
      this._ngSheetOpen = true;
      this.setNewGameSheetTab(tab);
      this.elNewGameSheet.classList.add('is-open');
      this.elNewGameSheetBackdrop?.classList.add('is-open');
      this.elNewGameSheet.setAttribute('aria-hidden', 'false');
      this.elNewGameSheetBackdrop?.setAttribute('aria-hidden', 'false');
      this.elMobBtnNewGameSheet?.classList.add('is-active');
      this.elMobBtnNewGameSheet?.setAttribute('aria-expanded', 'true');
    }

    closeNewGameSheet() {
      this._ngSheetOpen = false;
      this.elNewGameSheet?.classList.remove('is-open');
      this.elNewGameSheetBackdrop?.classList.remove('is-open');
      this.elNewGameSheet?.setAttribute('aria-hidden', 'true');
      this.elNewGameSheetBackdrop?.setAttribute('aria-hidden', 'true');
      this.elMobBtnNewGameSheet?.classList.remove('is-active');
      this.elMobBtnNewGameSheet?.setAttribute('aria-expanded', 'false');
    }

    setNewGameSheetTab(tab = 'bot') {
      const target = ['bot', 'online', 'pass'].includes(tab) ? tab : 'bot';
      this._ngTab = target;
      if (this.elNewGameSheet) {
        this.elNewGameSheet.dataset.ngTab = target;
        this.elNewGameSheet.querySelectorAll('.sheet-tab-btn[data-ng-tab]').forEach((b) => {
          b.classList.toggle('active', b.dataset.ngTab === target);
        });
        this.elNewGameSheet.querySelectorAll('.ng-pane[data-ng-pane]').forEach((p) => {
          p.classList.toggle('hidden', p.dataset.ngPane !== target);
        });
      }
    }

    showPromotionModal() {
      this._closeAllOverlays(this.elPromoModal);
      this.elPromoModal.classList.remove('hidden');
    }

    hidePromotionModal() {
      this.elPromoModal.classList.add('hidden');
    }

    toggleMenuModal(force) {
      if (force === undefined) {
        const willOpen = this.elMenuModal.classList.contains('hidden');
        if (willOpen) this._closeAllOverlays(this.elMenuModal);
        this.elMenuModal.classList.toggle('hidden', !willOpen);
      } else if (force) {
        this._closeAllOverlays(this.elMenuModal);
        this.elMenuModal.classList.remove('hidden');
      } else {
        this.elMenuModal.classList.add('hidden');
      }
    }

    openMobileSheet(tab = 'analysis') {
      this._closeAllOverlays(this.elDrawerShell);
      this._sheetOpen = true;
      this.setMobileSheetTab(tab);
      this.elDrawerShell?.classList.add('is-open');
      this.elSheetBackdrop?.classList.add('is-open');
      this.elDrawerShell?.setAttribute('aria-hidden', 'false');
      this.elSheetBackdrop?.setAttribute('aria-hidden', 'false');
      this.elMobBtnAnalysis?.classList.toggle('is-active', tab === 'analysis');
      this.elMobBtnAnalysis?.setAttribute('aria-expanded', String(tab === 'analysis'));
    }

    closeMobileSheet() {
      this._sheetOpen = false;
      this.elDrawerShell?.classList.remove('is-open');
      this.elSheetBackdrop?.classList.remove('is-open');
      this.elDrawerShell?.setAttribute('aria-hidden', 'true');
      this.elSheetBackdrop?.setAttribute('aria-hidden', 'true');
      this.elMobBtnAnalysis?.classList.remove('is-active');
      this.elMobBtnAnalysis?.setAttribute('aria-expanded', 'false');
    }

    isMobileSheetOpen() {
      return !!this._sheetOpen || !!this._ngSheetOpen;
    }

    setMobileSheetTab(tab) {
      const target = tab === 'settings' ? 'settings' : 'analysis';
      this._sheetTab = target;
      if (this.elDrawerShell) this.elDrawerShell.dataset.activeTab = target;
      this.elDrawerShell?.querySelectorAll('.sheet-tab-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.sheetTab === target);
      });
      if (this._sheetOpen) {
        this.elMobBtnAnalysis?.classList.toggle('is-active', target === 'analysis');
      }
    }

    showExitConfirmModal() {
      this._closeAllOverlays(this.elExitConfirmModal);
      this.elExitConfirmModal?.classList.remove('hidden');
    }

    hideExitConfirmModal() {
      this.elExitConfirmModal?.classList.add('hidden');
    }

    closeTopOpenModal() {
      if (this._ngSheetOpen) {
        this.closeNewGameSheet();
        return true;
      }
      if (this._sheetOpen) {
        this.closeMobileSheet();
        return true;
      }
      if (this.elWelcomeModal && !this.elWelcomeModal.classList.contains('hidden')) {
        this.hideWelcomeNameModal();
        this.cb.onSavePlayerName?.(this.elWelcomeNameInput ? this.elWelcomeNameInput.value : '');
        return true;
      }
      const order = [
        this.elCommandPaletteModal,
        this.elExitConfirmModal,
        this.elTournamentModal,
        this.elEndgamesModal,
        this.elBoardEditorModal,
        this.elMistakesModal,
        this.elOnlineModal,
        this.elPuzzlesModal,
        this.elMastersModal,
        this.elResumeModal,
        this.elMenuModal,
        this.elPgnImportModal,
        this.elCareerModal,
        this.elGameOverModal
      ];
      for (const m of order) {
        if (m && !m.classList.contains('hidden')) {
          m.classList.add('hidden');
          return true;
        }
      }
      if (this.elPromoModal && !this.elPromoModal.classList.contains('hidden')) {
        this.elPromoModal.classList.add('hidden');
        this.cb.onCancelPromotion?.();
        return true;
      }
      return false;
    }

    _syncMobilePlayerBars() {
      if (!this.elMobOppCard || !this.elMobUserCard) return;
      const topSide = this._boardFlipped ? 'w' : 'b';
      const botSide = this._boardFlipped ? 'b' : 'w';

      const applySlot = (side, cardEl, avatarEl, nameEl, ratingEl, spinnerEl, capEl, clockShellEl, clockEl, chipEl) => {
        const isWhite = side === 'w';
        const srcAvatar = isWhite ? this.elAvatarWhite : this.elAvatarBlack;
        const srcName = isWhite ? this.elNameWhite : this.elNameBlack;
        const srcRating = isWhite ? this.elRatingWhite : this.elRatingBlack;
        const srcCap = isWhite ? this.elCapturedWhite : this.elCapturedBlack;
        const sec = isWhite ? this._latestWhiteSec : this._latestBlackSec;

        if (avatarEl && srcAvatar) {
          avatarEl.className = `${srcAvatar.className} mob-avatar`;
          avatarEl.innerHTML = srcAvatar.innerHTML;
        }
        if (nameEl && srcName) nameEl.textContent = srcName.textContent;
        if (ratingEl && srcRating) ratingEl.textContent = srcRating.textContent;
        if (spinnerEl) spinnerEl.classList.toggle('hidden', !this._thinkState[side]);
        if (capEl && srcCap) capEl.innerHTML = srcCap.innerHTML;
        if (clockEl) {
          clockEl.textContent = formatClock(sec);
          clockEl.classList.toggle('low-time', sec <= 20);
        }
        if (clockShellEl) {
          clockShellEl.classList.toggle('dgt-cyan', isWhite);
          clockShellEl.classList.toggle('dgt-red', !isWhite);
          clockShellEl.classList.toggle('active-turn', this._latestTurn === side);
        }
        const isHumanSlot = !this._isAiBattle && !this._isPgnMode && !this._isLocalHumanMatch && this._humanColor === side;
        if (chipEl) chipEl.classList.toggle('hidden', !isHumanSlot);
        cardEl.classList.toggle('clickable-card', isHumanSlot);
        cardEl.classList.toggle('active-turn', this._latestTurn === side);
        cardEl.classList.toggle('in-check', this._latestCheckColor === side);
        if (isHumanSlot) {
          cardEl.setAttribute('role', 'button');
          cardEl.setAttribute('tabindex', '0');
          cardEl.setAttribute('title', 'Kariyer İstatistiklerini Aç');
        } else {
          cardEl.removeAttribute('role');
          cardEl.removeAttribute('tabindex');
          cardEl.removeAttribute('title');
        }
      };

      applySlot(
        topSide,
        this.elMobOppCard,
        this.elMobOppAvatar,
        this.elMobOppName,
        this.elMobOppRating,
        this.elMobOppSpinner,
        this.elMobOppCaptured,
        this.elMobOppClockShell,
        this.elMobOppClock,
        null
      );
      applySlot(
        botSide,
        this.elMobUserCard,
        this.elMobUserAvatar,
        this.elMobUserName,
        this.elMobUserRating,
        this.elMobUserSpinner,
        this.elMobUserCaptured,
        this.elMobUserClockShell,
        this.elMobUserClock,
        this.elMobUserCareerChip
      );
    }

    updateArrowStateLabel(enabled) {
      this.elArrowStateLabel.textContent = enabled ? 'AÇIK' : 'KAPALI';
    }

    showGameOverModal(result, review, history = [], opts = {}) {
      let badge = '½ - ½';
      let title = 'MAÇ ÖZETİ & BERABERE';
      if (result.winner === 'w') {
        badge = '1 - 0';
        title = result.status === 'checkmate' ? 'ŞAH-MAT! BEYAZ KAZANDI' : 'MAÇ ÖZETİ • BEYAZ KAZANDI';
      } else if (result.winner === 'b') {
        badge = '0 - 1';
        title = result.status === 'checkmate' ? 'ŞAH-MAT! SİYAH KAZANDI' : 'MAÇ ÖZETİ • SİYAH KAZANDI';
      }
      this.elGameOverBadge.textContent = badge;
      this.elGameOverTitle.textContent = title;
      this.elGameOverReason.textContent = result.reason;

      if (review) {
        if (this.elGoAccWhite) this.elGoAccWhite.textContent = `${review.white.accuracy.toFixed(1)}%`;
        if (this.elGoAccBlack) this.elGoAccBlack.textContent = `${review.black.accuracy.toFixed(1)}%`;
        if (this.elGoCountsWhite) {
          const c = review.white.counts;
          this.elGoCountsWhite.textContent = `!! ${c.brilliant} • ! ${c.best} • ? ${c.mistake} • ?? ${c.blunder}`;
        }
        if (this.elGoCountsBlack) {
          const c = review.black.counts;
          this.elGoCountsBlack.textContent = `!! ${c.brilliant} • ! ${c.best} • ? ${c.mistake} • ?? ${c.blunder}`;
        }
        if (review.perf) {
          if (this.elGoPerfElo) {
            this.elGoPerfElo.textContent = `Bu maçta ~${review.perf.elo} ELO seviyesinde oynadın!`;
          }
          if (this.elGoPerfTitle) {
            this.elGoPerfTitle.textContent = review.perf.title || 'Turnuva Seviyesi';
          }
          if (this.elGoCoachSummary) {
            this.elGoCoachSummary.textContent = review.perf.summary || '';
          }
          const setPhaseBar = (pctElId, fillElId, val) => {
            const pEl = document.getElementById(pctElId);
            const fEl = document.getElementById(fillElId);
            if (pEl) pEl.textContent = typeof val === 'number' ? `${val.toFixed(0)}%` : '—';
            if (fEl) fEl.style.width = typeof val === 'number' ? `${Math.max(4, Math.min(100, val))}%` : '0%';
          };
          setPhaseBar('go-phase-op-pct', 'go-phase-op-fill', review.perf.phases?.opening);
          setPhaseBar('go-phase-mid-pct', 'go-phase-mid-fill', review.perf.phases?.middlegame);
          setPhaseBar('go-phase-end-pct', 'go-phase-end-fill', review.perf.phases?.endgame);
        }
      }
      if (this.elGoRematchBtn) {
        this.elGoRematchBtn.classList.toggle('hidden', !opts.isOnline);
      }
      if (this.elGoRecordTournamentBtn) {
        this.elGoRecordTournamentBtn.classList.toggle('hidden', !opts.isTournamentMatch);
      }
      this._closeAllOverlays(this.elGameOverModal);
      this._renderGameOverEvalChart(history);
      this.elGameOverModal.classList.remove('hidden');
    }

    _renderGameOverEvalChart(history = []) {
      const svg = this.elGoEvalSvg;
      if (!svg) return;
      const W = 360;
      const H = 92;
      const MID = H / 2;
      const NS = 'http://www.w3.org/2000/svg';
      svg.innerHTML = '';

      const bgTop = document.createElementNS(NS, 'rect');
      bgTop.setAttribute('x', '0'); bgTop.setAttribute('y', '0'); bgTop.setAttribute('width', String(W)); bgTop.setAttribute('height', String(MID));
      bgTop.setAttribute('fill', 'rgba(255,255,255,0.03)');
      const bgBot = document.createElementNS(NS, 'rect');
      bgBot.setAttribute('x', '0'); bgBot.setAttribute('y', String(MID)); bgBot.setAttribute('width', String(W)); bgBot.setAttribute('height', String(MID));
      bgBot.setAttribute('fill', 'rgba(0,0,0,0.32)');
      const zeroLine = document.createElementNS(NS, 'line');
      zeroLine.setAttribute('x1', '0'); zeroLine.setAttribute('y1', String(MID)); zeroLine.setAttribute('x2', String(W)); zeroLine.setAttribute('y2', String(MID));
      zeroLine.setAttribute('stroke', 'rgba(255,255,255,0.28)'); zeroLine.setAttribute('stroke-width', '1');
      svg.append(bgTop, bgBot, zeroLine);

      for (const lblText of ['+5', '-5']) {
        const t = document.createElementNS(NS, 'text');
        t.setAttribute('x', '4');
        t.setAttribute('y', lblText === '+5' ? '11' : String(H - 4));
        t.setAttribute('fill', 'rgba(148,163,184,0.7)');
        t.setAttribute('font-size', '9');
        t.setAttribute('font-family', 'JetBrains Mono, monospace');
        t.textContent = lblText;
        svg.appendChild(t);
      }

      if (!history || history.length < 2) return;
      const count = history.length;
      const pts = [];
      for (let i = 0; i < count; i++) {
        const e = history[i];
        let pawns = 0;
        if (e.evalMate !== null && e.evalMate !== undefined) {
          pawns = e.evalMate > 0 ? 5 : -5;
        } else {
          pawns = Math.max(-5, Math.min(5, (e.evalCp || 0) / 100));
        }
        const x = count === 1 ? 0 : (i / (count - 1)) * (W - 12) + 6;
        const y = MID - (pawns / 5) * (MID - 8);
        pts.push({ x, y, ply: i, e });
      }

      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) d += ` L ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
      const areaD = `${d} L ${pts[pts.length - 1].x.toFixed(1)} ${MID} L ${pts[0].x.toFixed(1)} ${MID} Z`;

      const area = document.createElementNS(NS, 'path');
      area.setAttribute('d', areaD);
      area.setAttribute('fill', 'rgba(224,180,84,0.18)');
      const line = document.createElementNS(NS, 'path');
      line.setAttribute('d', d);
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', '#e0b454');
      line.setAttribute('stroke-width', '1.8');
      svg.append(area, line);

      for (const p of pts) {
        if (p.ply === 0) continue;
        const cl = p.e.classification;
        const isErr = cl && (cl.key === 'blunder' || cl.key === 'mistake');
        const dot = document.createElementNS(NS, 'circle');
        dot.setAttribute('cx', p.x.toFixed(1));
        dot.setAttribute('cy', p.y.toFixed(1));
        dot.setAttribute('r', isErr ? '4.2' : '2.4');
        dot.setAttribute('class', 'go-eval-pt');
        dot.setAttribute('fill', cl?.key === 'blunder' ? '#ef4444' : cl?.key === 'mistake' ? '#f59e0b' : 'rgba(244,236,225,0.45)');
        dot.setAttribute('stroke', isErr ? '#0b0805' : 'none');
        dot.setAttribute('stroke-width', '1.2');
        const titleEl = document.createElementNS(NS, 'title');
        titleEl.textContent = `${Math.ceil(p.ply / 2)}. ${p.e.san || ''} (${cl?.symbol || ''})`;
        dot.appendChild(titleEl);
        dot.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.hideGameOverModal();
          this.cb.onSelectPly?.(p.ply);
        });
        svg.appendChild(dot);
      }
    }

    hideGameOverModal() {
      this.elGameOverModal.classList.add('hidden');
    }

    downloadFile(filename, content, mimeType) {
      const blob = new Blob([content], { type: mimeType });
      this.downloadBlob(filename, blob);
    }

    downloadBlob(filename, blob) {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }

  global.ChessHUD = ChessHUD;
})(window);
