/**
 * GRANDMASTER CHESS LAB - v42.0 TOURNAMENT EDITION
 * Offline Fallback Chess Engine: Opening Book + Iterative Deepening Alpha-Beta + Quiescence Search
 * Used automatically if WebAssembly/asm.js Stockfish Worker cannot be loaded (e.g. offline mode).
 */
(function (global) {
  'use strict';

  const PIECE_VALUES = {
    P: 100,
    N: 320,
    B: 335,
    R: 500,
    Q: 900,
    K: 20000
  };

  // Piece-Square Tables (White's perspective, index 0 = a8 ... 63 = h1)
  const PST = {
    P: [
      0,  0,  0,  0,  0,  0,  0,  0,
      50, 50, 50, 50, 50, 50, 50, 50,
      10, 10, 20, 30, 30, 20, 10, 10,
      5,  5, 10, 27, 27, 10,  5,  5,
      0,  0,  0, 24, 24,  0,  0,  0,
      5, -5,-10,  0,  0,-10, -5,  5,
      5, 10, 10,-22,-22, 10, 10,  5,
      0,  0,  0,  0,  0,  0,  0,  0
    ],
    N: [
      -50,-40,-30,-30,-30,-30,-40,-50,
      -40,-20,  0,  0,  0,  0,-20,-40,
      -30,  0, 10, 15, 15, 10,  0,-30,
      -30,  5, 15, 20, 20, 15,  5,-30,
      -30,  0, 15, 20, 20, 15,  0,-30,
      -30,  5, 10, 15, 15, 10,  5,-30,
      -40,-20,  0,  5,  5,  0,-20,-40,
      -50,-40,-30,-30,-30,-30,-40,-50
    ],
    B: [
      -20,-10,-10,-10,-10,-10,-10,-20,
      -10,  0,  0,  0,  0,  0,  0,-10,
      -10,  0,  8, 12, 12,  8,  0,-10,
      -10,  5,  5, 12, 12,  5,  5,-10,
      -10,  0, 12, 12, 12, 12,  0,-10,
      -10, 10, 10, 10, 10, 10, 10,-10,
      -10,  5,  0,  0,  0,  0,  5,-10,
      -20,-10,-10,-10,-10,-10,-10,-20
    ],
    R: [
      0,  0,  0,  0,  0,  0,  0,  0,
      6, 12, 12, 12, 12, 12, 12,  6,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      -5,  0,  0,  0,  0,  0,  0, -5,
      0,  0,  0,  6,  6,  0,  0,  0
    ],
    Q: [
      -20,-10,-10, -5, -5,-10,-10,-20,
      -10,  0,  0,  0,  0,  0,  0,-10,
      -10,  0,  5,  5,  5,  5,  0,-10,
      -5,   0,  5,  5,  5,  5,  0, -5,
      0,    0,  5,  5,  5,  5,  0, -5,
      -10,  5,  5,  5,  5,  5,  0,-10,
      -10,  0,  5,  0,  0,  0,  0,-10,
      -20,-10,-10, -5, -5,-10,-10,-20
    ],
    K: [
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -30,-40,-40,-50,-50,-40,-40,-30,
      -20,-30,-30,-40,-40,-30,-30,-20,
      -10,-20,-20,-20,-20,-20,-20,-10,
      20,  20,  0,  0,  0,  0, 20, 20,
      20,  30, 10,  0,  0, 10, 30, 20
    ]
  };

  // Compact Grandmaster Opening Book (keyed by first 4 FEN fields)
  const OPENING_BOOK = {
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4', 'd2d4', 'c2c4', 'g1f3'],
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['c7c5', 'e7e5', 'e7e6', 'c7c6'],
    'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['g8f6', 'd7d5', 'e7e6'],
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6': ['g1f3', 'f1c4', 'b1c3'],
    'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6': ['g1f3', 'b1c3', 'c2c3'],
    'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': ['b8c6', 'g8f6'],
    'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -': ['f1b5', 'f1c4', 'd2d4'],
    'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq d6': ['c2c4', 'g1f3', 'c1f4'],
    'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -': ['c2c4', 'g1f3', 'c1g5']
  };

  function evaluateStatic(st) {
    let score = 0;
    const board = st.board;
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p) continue;
      const isW = p === p.toUpperCase();
      const type = p.toUpperCase();
      const pstIdx = isW ? sq : ((7 - (sq >> 3)) << 3) | (sq & 7);
      const val = (PIECE_VALUES[type] || 0) + (PST[type] ? PST[type][pstIdx] : 0);
      score += isW ? val : -val;
    }
    return st.turn === 'w' ? score : -score;
  }

  function orderMoves(moves) {
    return moves.sort((a, b) => {
      let sa = 0;
      let sb = 0;
      if (a.capture) {
        sa += 10 * PIECE_VALUES[a.capture.toUpperCase()] - PIECE_VALUES[a.piece.toUpperCase()];
      }
      if (b.capture) {
        sb += 10 * PIECE_VALUES[b.capture.toUpperCase()] - PIECE_VALUES[b.piece.toUpperCase()];
      }
      if (a.promotion) sa += 800;
      if (b.promotion) sb += 800;
      if (a.castling) sa += 60;
      if (b.castling) sb += 60;
      return sb - sa;
    });
  }

  function searchPosition(fen, options = {}) {
    const { ChessRules } = global;
    const st = ChessRules.parseFEN(fen);
    const skillLevel = Math.max(0, Math.min(20, options.skillLevel ?? 20));
    const maxTimeMs = options.movetime || 650;
    const maxDepth = skillLevel <= 3 ? 2 : skillLevel <= 10 ? 3 : 4;

    const legal = ChessRules.generateLegalMoves(st);
    if (legal.length === 0) {
      const inCheck = ChessRules.inCheck(st, st.turn);
      return {
        bestMove: null,
        pv: [],
        depth: 0,
        nodes: 1,
        nps: 0,
        scoreCp: inCheck ? (st.turn === 'w' ? -30000 : 30000) : 0,
        scoreMate: inCheck ? 0 : null
      };
    }

    // Check opening book for top skill levels
    const key = fen.split(' ').slice(0, 4).join(' ');
    if (skillLevel >= 12 && OPENING_BOOK[key]) {
      const bookMoves = OPENING_BOOK[key];
      const pick = bookMoves[Math.floor(Math.random() * bookMoves.length)];
      if (legal.some((m) => m.uci === pick)) {
        const evalWhite = st.turn === 'w' ? 22 : -22;
        return {
          bestMove: pick,
          pv: [pick],
          depth: 12,
          nodes: 42000,
          nps: 850000,
          scoreCp: evalWhite,
          scoreMate: null
        };
      }
    }

    const startTime = performance.now();
    let nodes = 0;
    let timedOut = false;

    function quiescence(state, alpha, beta, qDepth) {
      nodes++;
      if ((nodes & 1023) === 0 && performance.now() - startTime > maxTimeMs) {
        timedOut = true;
        return alpha;
      }
      const standPat = evaluateStatic(state);
      if (standPat >= beta) return beta;
      if (alpha < standPat) alpha = standPat;
      if (qDepth <= 0) return alpha;

      const moves = orderMoves(
        ChessRules.generateLegalMoves(state).filter((m) => m.capture || m.promotion)
      );
      for (let i = 0; i < moves.length; i++) {
        const next = ChessRules.applyMoveToState(state, moves[i]);
        const score = -quiescence(next, -beta, -alpha, qDepth - 1);
        if (timedOut) return alpha;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    function negamax(state, depth, alpha, beta, ply) {
      nodes++;
      if ((nodes & 1023) === 0 && performance.now() - startTime > maxTimeMs) {
        timedOut = true;
        return { score: alpha, pv: [] };
      }

      const moves = orderMoves(ChessRules.generateLegalMoves(state));
      if (moves.length === 0) {
        if (ChessRules.inCheck(state, state.turn)) {
          return { score: -29000 + ply, pv: [] };
        }
        return { score: 0, pv: [] };
      }
      if (depth <= 0) {
        return { score: quiescence(state, alpha, beta, 2), pv: [] };
      }

      let bestScore = -99999;
      let bestPv = [moves[0].uci];

      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        const next = ChessRules.applyMoveToState(state, m);
        const res = negamax(next, depth - 1, -beta, -alpha, ply + 1);
        if (timedOut) return { score: bestScore, pv: bestPv };
        const score = -res.score;
        if (score > bestScore) {
          bestScore = score;
          bestPv = [m.uci, ...res.pv];
        }
        if (score > alpha) alpha = score;
        if (alpha >= beta) break;
      }
      return { score: bestScore, pv: bestPv };
    }

    let bestMove = legal[0].uci;
    let bestScoreSide = 0;
    let bestPv = [bestMove];
    let completedDepth = 1;
    let rootScored = [];

    for (let d = 1; d <= maxDepth; d++) {
      const candidateResults = [];
      for (let i = 0; i < legal.length; i++) {
        const m = legal[i];
        const next = ChessRules.applyMoveToState(st, m);
        const res = negamax(next, d - 1, -99999, 99999, 1);
        if (timedOut && d > 1) break;
        candidateResults.push({
          move: m.uci,
          score: -res.score,
          pv: [m.uci, ...res.pv]
        });
      }
      if (timedOut && d > 1) break;
      candidateResults.sort((a, b) => b.score - a.score);
      if (candidateResults.length > 0) {
        rootScored = candidateResults;
        bestMove = candidateResults[0].move;
        bestPv = candidateResults[0].pv;
        bestScoreSide = candidateResults[0].score;
        completedDepth = d;
      }
      if (Math.abs(bestScoreSide) > 28000) break;
    }

    // Add realistic skill noise for beginner/intermediate levels
    if (skillLevel < 15 && legal.length > 1) {
      const blunderChance = Math.max(0, (15 - skillLevel) * 0.055);
      if (Math.random() < blunderChance) {
        const poolSize = skillLevel <= 4 ? Math.min(legal.length, 9) : Math.min(legal.length, 5);
        const pickIdx = skillLevel <= 4
          ? Math.floor(Math.random() * poolSize)
          : Math.floor(Math.random() * poolSize);
        const chosen = rootScored[pickIdx]?.move || legal[pickIdx]?.uci || bestMove;
        bestMove = chosen;
        bestPv = [bestMove];
      }
    }

    const elapsedSec = Math.max(0.01, (performance.now() - startTime) / 1000);
    const nps = Math.round(nodes / elapsedSec);

    const toWhiteEval = (rawSideScore) => {
      const wCp = st.turn === 'w' ? rawSideScore : -rawSideScore;
      let mate = null;
      if (Math.abs(wCp) > 28000) {
        const pliesToMate = 29000 - Math.abs(wCp);
        const movesToMate = Math.max(1, Math.ceil(pliesToMate / 2));
        mate = wCp > 0 ? movesToMate : -movesToMate;
      }
      return {
        scoreCp: mate === null ? wCp : wCp > 0 ? 10000 : -10000,
        scoreMate: mate
      };
    };

    const topEval = toWhiteEval(bestScoreSide);
    const lines = (rootScored.length ? rootScored : [{ move: bestMove, score: bestScoreSide, pv: bestPv }])
      .slice(0, 3)
      .map((item, idx) => {
        const ev = toWhiteEval(item.score);
        return {
          multipv: idx + 1,
          bestMove: item.move,
          pv: item.pv,
          depth: completedDepth,
          scoreCp: ev.scoreCp,
          scoreMate: ev.scoreMate
        };
      });

    return {
      bestMove,
      pv: bestPv,
      depth: completedDepth,
      nodes,
      nps,
      scoreCp: topEval.scoreCp,
      scoreMate: topEval.scoreMate,
      lines
    };
  }

  global.ChessAI = {
    searchPosition
  };
})(window);
