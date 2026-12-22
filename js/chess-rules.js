/**
 * GRANDMASTER CHESS LAB - v42.0 TOURNAMENT EDITION
 * Complete FIDE-Compliant Chess Rules Engine
 * Handles: Legal moves, Castling (O-O / O-O-O), En Passant, Promotion,
 * Check, Checkmate, Stalemate, 50-Move Rule, Threefold Repetition,
 * Insufficient Material, SAN formatting, FEN import/export, and PGN/UCI helpers.
 */
(function (global) {
  'use strict';

  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const ENDGAME_DRILLS = [
    {
      name: 'Lucena Bridge & Rook Endgame',
      fen: '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1'
    },
    {
      name: 'Queen & Pawn Breakthrough',
      fen: '8/5pk1/6p1/4P2p/4Q3/6P1/5PK1/3q4 w - - 0 1'
    },
    {
      name: 'Bishop vs Knight Technical Endgame',
      fen: '8/3k4/1p3pp1/p1p4p/P1P1B2P/1P3PP1/3K1n2/8 w - - 0 1'
    },
    {
      name: 'Passed Pawn Tactical Endgame',
      fen: '8/p4pk1/1p4p1/3P3p/1P3P1P/6P1/5K2/8 w - - 0 1'
    }
  ];

  function isWhitePiece(p) {
    return p !== null && p === p.toUpperCase();
  }

  function pieceColor(p) {
    if (!p) return null;
    return p === p.toUpperCase() ? 'w' : 'b';
  }

  function sqToRC(sq) {
    return { r: sq >> 3, c: sq & 7 };
  }

  function rcToSq(r, c) {
    return (r << 3) | c;
  }

  function sqToAlg(sq) {
    if (sq < 0 || sq > 63) return '-';
    return FILES[sq & 7] + RANKS[sq >> 3];
  }

  function algToSq(alg) {
    if (!alg || alg.length < 2 || alg === '-') return -1;
    const c = FILES.indexOf(alg[0]);
    const r = RANKS.indexOf(alg[1]);
    if (c === -1 || r === -1) return -1;
    return (r << 3) | c;
  }

  function cloneState(st) {
    return {
      board: st.board.slice(),
      turn: st.turn,
      castling: { ...st.castling },
      ep: st.ep,
      halfmove: st.halfmove,
      fullmove: st.fullmove
    };
  }

  function parseFEN(fen) {
    const parts = fen.trim().split(/\s+/);
    const board = new Array(64).fill(null);
    const rows = parts[0].split('/');
    for (let r = 0; r < 8; r++) {
      let c = 0;
      const rowStr = rows[r] || '';
      for (let i = 0; i < rowStr.length; i++) {
        const ch = rowStr[i];
        if (ch >= '1' && ch <= '8') {
          c += parseInt(ch, 10);
        } else {
          board[(r << 3) | c] = ch;
          c++;
        }
      }
    }
    const turn = parts[1] === 'b' ? 'b' : 'w';
    const castlingStr = parts[2] || '-';
    const castling = {
      wK: castlingStr.includes('K'),
      wQ: castlingStr.includes('Q'),
      bK: castlingStr.includes('k'),
      bQ: castlingStr.includes('q')
    };
    const ep = parts[3] && parts[3] !== '-' ? algToSq(parts[3]) : -1;
    const halfmove = parseInt(parts[4] || '0', 10) || 0;
    const fullmove = parseInt(parts[5] || '1', 10) || 1;
    return { board, turn, castling, ep, halfmove, fullmove };
  }

  function stateToFEN(st) {
    let fen = '';
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const p = st.board[(r << 3) | c];
        if (!p) {
          empty++;
        } else {
          if (empty > 0) {
            fen += empty;
            empty = 0;
          }
          fen += p;
        }
      }
      if (empty > 0) fen += empty;
      if (r < 7) fen += '/';
    }
    let cast = '';
    if (st.castling.wK) cast += 'K';
    if (st.castling.wQ) cast += 'Q';
    if (st.castling.bK) cast += 'k';
    if (st.castling.bQ) cast += 'q';
    if (!cast) cast = '-';
    const epStr = st.ep >= 0 ? sqToAlg(st.ep) : '-';
    return `${fen} ${st.turn} ${cast} ${epStr} ${st.halfmove} ${st.fullmove}`;
  }

  function positionKey(st) {
    return stateToFEN(st).split(' ').slice(0, 4).join(' ');
  }

  function findKing(board, color) {
    const target = color === 'w' ? 'K' : 'k';
    for (let i = 0; i < 64; i++) {
      if (board[i] === target) return i;
    }
    return -1;
  }

  function computeSquareControl(board) {
    const white = new Uint8Array(64);
    const black = new Uint8Array(64);

    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p) continue;
      const isW = isWhitePiece(p);
      const arr = isW ? white : black;
      const r = sq >> 3;
      const c = sq & 7;
      const type = p.toUpperCase();

      if (type === 'P') {
        const nr = r + (isW ? -1 : 1);
        if (nr >= 0 && nr < 8) {
          if (c - 1 >= 0) arr[(nr << 3) | (c - 1)]++;
          if (c + 1 < 8) arr[(nr << 3) | (c + 1)]++;
        }
      } else if (type === 'N') {
        const kD = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (let i = 0; i < 8; i++) {
          const nr = r + kD[i][0];
          const nc = c + kD[i][1];
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) arr[(nr << 3) | nc]++;
        }
      } else if (type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) arr[(nr << 3) | nc]++;
          }
        }
      } else {
        const dirs =
          type === 'B'
            ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
            : type === 'R'
              ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
              : [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let d = 0; d < dirs.length; d++) {
          let nr = r + dirs[d][0];
          let nc = c + dirs[d][1];
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const tSq = (nr << 3) | nc;
            arr[tSq]++;
            if (board[tSq]) break;
            nr += dirs[d][0];
            nc += dirs[d][1];
          }
        }
      }
    }
    return { white, black };
  }

  function isSquareAttacked(board, sq, byColor) {
    const r = sq >> 3;
    const c = sq & 7;

    // Pawn attacks
    if (byColor === 'w') {
      if (r + 1 < 8) {
        if (c - 1 >= 0 && board[((r + 1) << 3) | (c - 1)] === 'P') return true;
        if (c + 1 < 8 && board[((r + 1) << 3) | (c + 1)] === 'P') return true;
      }
    } else {
      if (r - 1 >= 0) {
        if (c - 1 >= 0 && board[((r - 1) << 3) | (c - 1)] === 'p') return true;
        if (c + 1 < 8 && board[((r - 1) << 3) | (c + 1)] === 'p') return true;
      }
    }

    // Knight attacks
    const knight = byColor === 'w' ? 'N' : 'n';
    const kD = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    for (let i = 0; i < 8; i++) {
      const nr = r + kD[i][0];
      const nc = c + kD[i][1];
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[(nr << 3) | nc] === knight) {
        return true;
      }
    }

    // King attacks
    const king = byColor === 'w' ? 'K' : 'k';
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[(nr << 3) | nc] === king) {
          return true;
        }
      }
    }

    // Orthogonal (Rook / Queen)
    const rook = byColor === 'w' ? 'R' : 'r';
    const queen = byColor === 'w' ? 'Q' : 'q';
    const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let d = 0; d < 4; d++) {
      let nr = r + ortho[d][0];
      let nc = c + ortho[d][1];
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[(nr << 3) | nc];
        if (p) {
          if (p === rook || p === queen) return true;
          break;
        }
        nr += ortho[d][0];
        nc += ortho[d][1];
      }
    }

    // Diagonal (Bishop / Queen)
    const bishop = byColor === 'w' ? 'B' : 'b';
    const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (let d = 0; d < 4; d++) {
      let nr = r + diag[d][0];
      let nc = c + diag[d][1];
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[(nr << 3) | nc];
        if (p) {
          if (p === bishop || p === queen) return true;
          break;
        }
        nr += diag[d][0];
        nc += diag[d][1];
      }
    }

    return false;
  }

  function inCheck(st, color) {
    const kSq = findKing(st.board, color);
    if (kSq < 0) return false;
    return isSquareAttacked(st.board, kSq, color === 'w' ? 'b' : 'w');
  }

  function generatePseudoMoves(st) {
    const moves = [];
    const board = st.board;
    const turn = st.turn;
    const enemy = turn === 'w' ? 'b' : 'w';

    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p || pieceColor(p) !== turn) continue;
      const r = sq >> 3;
      const c = sq & 7;
      const type = p.toUpperCase();

      if (type === 'P') {
        const dir = turn === 'w' ? -1 : 1;
        const startRow = turn === 'w' ? 6 : 1;
        const promoRow = turn === 'w' ? 0 : 7;

        const r1 = r + dir;
        if (r1 >= 0 && r1 < 8) {
          const sq1 = (r1 << 3) | c;
          if (!board[sq1]) {
            if (r1 === promoRow) {
              for (const pr of ['q', 'r', 'b', 'n']) {
                moves.push({ from: sq, to: sq1, piece: p, promotion: pr, capture: null });
              }
            } else {
              moves.push({ from: sq, to: sq1, piece: p, promotion: null, capture: null });
              if (r === startRow) {
                const r2 = r + dir * 2;
                const sq2 = (r2 << 3) | c;
                if (!board[sq2]) {
                  moves.push({ from: sq, to: sq2, piece: p, promotion: null, capture: null, doublePush: true });
                }
              }
            }
          }

          // Captures + En Passant
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (nc < 0 || nc >= 8) continue;
            const cSq = (r1 << 3) | nc;
            const target = board[cSq];
            if (target && pieceColor(target) === enemy) {
              if (r1 === promoRow) {
                for (const pr of ['q', 'r', 'b', 'n']) {
                  moves.push({ from: sq, to: cSq, piece: p, promotion: pr, capture: target });
                }
              } else {
                moves.push({ from: sq, to: cSq, piece: p, promotion: null, capture: target });
              }
            } else if (cSq === st.ep) {
              const epVictim = board[(r << 3) | nc];
              if (epVictim && pieceColor(epVictim) === enemy) {
                moves.push({ from: sq, to: cSq, piece: p, promotion: null, capture: epVictim, enPassant: true });
              }
            }
          }
        }
      } else if (type === 'N') {
        const kD = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (let i = 0; i < 8; i++) {
          const nr = r + kD[i][0];
          const nc = c + kD[i][1];
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const tSq = (nr << 3) | nc;
          const target = board[tSq];
          if (!target || pieceColor(target) === enemy) {
            moves.push({ from: sq, to: tSq, piece: p, promotion: null, capture: target || null });
          }
        }
      } else if (type === 'B' || type === 'R' || type === 'Q') {
        const dirs =
          type === 'B'
            ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
            : type === 'R'
              ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
              : [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];
        for (let d = 0; d < dirs.length; d++) {
          let nr = r + dirs[d][0];
          let nc = c + dirs[d][1];
          while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const tSq = (nr << 3) | nc;
            const target = board[tSq];
            if (!target) {
              moves.push({ from: sq, to: tSq, piece: p, promotion: null, capture: null });
            } else {
              if (pieceColor(target) === enemy) {
                moves.push({ from: sq, to: tSq, piece: p, promotion: null, capture: target });
              }
              break;
            }
            nr += dirs[d][0];
            nc += dirs[d][1];
          }
        }
      } else if (type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
            const tSq = (nr << 3) | nc;
            const target = board[tSq];
            if (!target || pieceColor(target) === enemy) {
              moves.push({ from: sq, to: tSq, piece: p, promotion: null, capture: target || null });
            }
          }
        }
        // Castling
        if (turn === 'w' && sq === 60) {
          if (st.castling.wK && !board[61] && !board[62] && board[63] === 'R') {
            if (!isSquareAttacked(board, 60, 'b') && !isSquareAttacked(board, 61, 'b') && !isSquareAttacked(board, 62, 'b')) {
              moves.push({ from: 60, to: 62, piece: p, promotion: null, capture: null, castling: 'K' });
            }
          }
          if (st.castling.wQ && !board[59] && !board[58] && !board[57] && board[56] === 'R') {
            if (!isSquareAttacked(board, 60, 'b') && !isSquareAttacked(board, 59, 'b') && !isSquareAttacked(board, 58, 'b')) {
              moves.push({ from: 60, to: 58, piece: p, promotion: null, capture: null, castling: 'Q' });
            }
          }
        } else if (turn === 'b' && sq === 4) {
          if (st.castling.bK && !board[5] && !board[6] && board[7] === 'r') {
            if (!isSquareAttacked(board, 4, 'w') && !isSquareAttacked(board, 5, 'w') && !isSquareAttacked(board, 6, 'w')) {
              moves.push({ from: 4, to: 6, piece: p, promotion: null, capture: null, castling: 'k' });
            }
          }
          if (st.castling.bQ && !board[3] && !board[2] && !board[1] && board[0] === 'r') {
            if (!isSquareAttacked(board, 4, 'w') && !isSquareAttacked(board, 3, 'w') && !isSquareAttacked(board, 2, 'w')) {
              moves.push({ from: 4, to: 2, piece: p, promotion: null, capture: null, castling: 'q' });
            }
          }
        }
      }
    }
    return moves;
  }

  function applyMoveToState(st, move) {
    const next = cloneState(st);
    const board = next.board;
    const movingPiece = move.piece;
    const color = st.turn;

    board[move.from] = null;

    if (move.enPassant) {
      const capR = move.from >> 3;
      const capC = move.to & 7;
      board[(capR << 3) | capC] = null;
    }

    if (move.promotion) {
      board[move.to] = color === 'w' ? move.promotion.toUpperCase() : move.promotion.toLowerCase();
    } else {
      board[move.to] = movingPiece;
    }

    // Castling rook movement
    if (move.castling === 'K') {
      board[61] = 'R';
      board[63] = null;
    } else if (move.castling === 'Q') {
      board[59] = 'R';
      board[56] = null;
    } else if (move.castling === 'k') {
      board[5] = 'r';
      board[7] = null;
    } else if (move.castling === 'q') {
      board[3] = 'r';
      board[0] = null;
    }

    // Update castling rights
    if (movingPiece === 'K') {
      next.castling.wK = false;
      next.castling.wQ = false;
    } else if (movingPiece === 'k') {
      next.castling.bK = false;
      next.castling.bQ = false;
    }
    if (move.from === 63 || move.to === 63) next.castling.wK = false;
    if (move.from === 56 || move.to === 56) next.castling.wQ = false;
    if (move.from === 7 || move.to === 7) next.castling.bK = false;
    if (move.from === 0 || move.to === 0) next.castling.bQ = false;

    // En passant square
    if (move.doublePush) {
      const midR = ((move.from >> 3) + (move.to >> 3)) >> 1;
      next.ep = (midR << 3) | (move.from & 7);
    } else {
      next.ep = -1;
    }

    // Clocks
    if (movingPiece.toUpperCase() === 'P' || move.capture) {
      next.halfmove = 0;
    } else {
      next.halfmove = st.halfmove + 1;
    }
    if (color === 'b') {
      next.fullmove = st.fullmove + 1;
    }
    next.turn = color === 'w' ? 'b' : 'w';
    return next;
  }

  function generateLegalMoves(st) {
    const pseudo = generatePseudoMoves(st);
    const legal = [];
    const us = st.turn;
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      const next = applyMoveToState(st, m);
      if (!inCheck(next, us)) {
        m.uci = sqToAlg(m.from) + sqToAlg(m.to) + (m.promotion || '');
        legal.push(m);
      }
    }
    return legal;
  }

  function formatSAN(st, move, allLegalMoves, nextState) {
    if (move.castling === 'K' || move.castling === 'k') {
      const oppLegal = generateLegalMoves(nextState);
      const check = inCheck(nextState, nextState.turn);
      const suffix = check ? (oppLegal.length === 0 ? '#' : '+') : '';
      return 'O-O' + suffix;
    }
    if (move.castling === 'Q' || move.castling === 'q') {
      const oppLegal = generateLegalMoves(nextState);
      const check = inCheck(nextState, nextState.turn);
      const suffix = check ? (oppLegal.length === 0 ? '#' : '+') : '';
      return 'O-O-O' + suffix;
    }

    const type = move.piece.toUpperCase();
    let san = '';
    if (type === 'P') {
      if (move.capture) {
        san += FILES[move.from & 7] + 'x';
      }
      san += sqToAlg(move.to);
      if (move.promotion) {
        san += '=' + move.promotion.toUpperCase();
      }
    } else {
      san += type;
      // Disambiguation
      const sameTypeMoves = allLegalMoves.filter(
        (m) => m.to === move.to && m.from !== move.from && m.piece.toUpperCase() === type
      );
      if (sameTypeMoves.length > 0) {
        const fromC = move.from & 7;
        const fromR = move.from >> 3;
        const sameFile = sameTypeMoves.some((m) => (m.from & 7) === fromC);
        const sameRank = sameTypeMoves.some((m) => (m.from >> 3) === fromR);
        if (!sameFile) {
          san += FILES[fromC];
        } else if (!sameRank) {
          san += RANKS[fromR];
        } else {
          san += FILES[fromC] + RANKS[fromR];
        }
      }
      if (move.capture) san += 'x';
      san += sqToAlg(move.to);
    }

    const oppLegal = generateLegalMoves(nextState);
    const check = inCheck(nextState, nextState.turn);
    if (check) {
      san += oppLegal.length === 0 ? '#' : '+';
    }
    return san;
  }

  function hasInsufficientMaterial(board) {
    const white = [];
    const black = [];
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p) continue;
      const t = p.toUpperCase();
      if (t === 'K') continue;
      if (t === 'P' || t === 'R' || t === 'Q') return false;
      const entry = { type: t, color: (sq >> 3) + (sq & 7) & 1 };
      if (isWhitePiece(p)) white.push(entry);
      else black.push(entry);
    }
    if (white.length === 0 && black.length === 0) return true; // K vs K
    if (white.length === 1 && black.length === 0) return true; // K+B/N vs K
    if (black.length === 1 && white.length === 0) return true; // K vs K+B/N
    if (white.length === 1 && black.length === 1) {
      if (white[0].type === 'B' && black[0].type === 'B' && white[0].color === black[0].color) {
        return true; // Same colored bishops
      }
    }
    return false;
  }

  function pvUciToSan(fen, pvTokens, maxPlies = 8) {
    if (!pvTokens || pvTokens.length === 0) return '';
    let st = parseFEN(fen);
    const out = [];
    const limit = Math.min(pvTokens.length, maxPlies);
    for (let i = 0; i < limit; i++) {
      const uci = pvTokens[i];
      const legal = generateLegalMoves(st);
      const found = legal.find((m) => m.uci === uci);
      if (!found) break;
      const next = applyMoveToState(st, found);
      const san = formatSAN(st, found, legal, next);
      if (st.turn === 'w') {
        out.push(`${st.fullmove}. ${san}`);
      } else if (i === 0) {
        out.push(`${st.fullmove}... ${san}`);
      } else {
        out.push(san);
      }
      st = next;
    }
    return out.join(' ');
  }

  class ChessGame {
    constructor(fen = START_FEN) {
      this.reset(fen);
    }

    reset(fen = START_FEN) {
      this.initialFen = fen;
      this.state = parseFEN(fen);
      this.history = [
        {
          state: cloneState(this.state),
          fen: stateToFEN(this.state),
          key: positionKey(this.state),
          move: null,
          san: null,
          uci: null,
          evalCp: 20, // slight initial white advantage
          evalMate: null,
          winPct: 51.5,
          capturedWhite: [],
          capturedBlack: []
        }
      ];
      this.result = null; // { status: 'ongoing'|'checkmate'|'stalemate'|'draw_50'|'draw_repetition'|'draw_insufficient'|'resign'|'timeout'|'draw_agreed', winner: 'w'|'b'|'draw'|null, reason: '' }
    }

    getPlyCount() {
      return this.history.length - 1;
    }

    getTurn() {
      return this.state.turn;
    }

    getLegalMovesForSquare(sq) {
      const all = generateLegalMoves(this.state);
      return all.filter((m) => m.from === sq);
    }

    getAllLegalMoves() {
      return generateLegalMoves(this.state);
    }

    isKingInCheck(color = this.state.turn) {
      return inCheck(this.state, color);
    }

    getKingSquare(color = this.state.turn) {
      return findKing(this.state.board, color);
    }

    makeMove(fromSq, toSq, promotion = null) {
      if (this.result) return null;
      const legal = generateLegalMoves(this.state);
      const candidates = legal.filter((m) => m.from === fromSq && m.to === toSq);
      if (candidates.length === 0) return null;

      let chosen = candidates[0];
      if (candidates.some((m) => m.promotion)) {
        const p = (promotion || 'q').toLowerCase();
        chosen = candidates.find((m) => m.promotion === p) || candidates[0];
      }

      const nextState = applyMoveToState(this.state, chosen);
      const san = formatSAN(this.state, chosen, legal, nextState);
      const prevEntry = this.history[this.history.length - 1];
      const capW = prevEntry.capturedWhite.slice();
      const capB = prevEntry.capturedBlack.slice();
      if (chosen.capture) {
        if (isWhitePiece(chosen.capture)) capW.push(chosen.capture);
        else capB.push(chosen.capture);
      }

      this.state = nextState;
      const entry = {
        state: cloneState(nextState),
        fen: stateToFEN(nextState),
        key: positionKey(nextState),
        move: chosen,
        san,
        uci: chosen.uci,
        evalCp: prevEntry.evalCp,
        evalMate: prevEntry.evalMate,
        winPct: prevEntry.winPct,
        classification: null,
        capturedWhite: capW,
        capturedBlack: capB
      };
      this.history.push(entry);
      this._evaluateGameOver();
      return { move: chosen, san, entry, gameOver: this.result };
    }

    makeUciMove(uci) {
      if (!uci || uci.length < 4) return null;
      const from = algToSq(uci.slice(0, 2));
      const to = algToSq(uci.slice(2, 4));
      const promo = uci.length > 4 ? uci[4].toLowerCase() : null;
      return this.makeMove(from, to, promo);
    }

    undo() {
      if (this.history.length <= 1) return false;
      this.history.pop();
      const top = this.history[this.history.length - 1];
      this.state = cloneState(top.state);
      this.result = null;
      return true;
    }

    _evaluateGameOver() {
      const legal = generateLegalMoves(this.state);
      const check = inCheck(this.state, this.state.turn);
      if (legal.length === 0) {
        if (check) {
          const winner = this.state.turn === 'w' ? 'b' : 'w';
          this.result = {
            status: 'checkmate',
            winner,
            reason: winner === 'w' ? 'Beyaz Şah-Mat ile kazandı!' : 'Siyah Şah-Mat ile kazandı!'
          };
        } else {
          this.result = {
            status: 'stalemate',
            winner: 'draw',
            reason: 'Pat (Stalemate) — Berabere!'
          };
        }
        return;
      }

      if (this.state.halfmove >= 100) {
        this.result = {
          status: 'draw_50',
          winner: 'draw',
          reason: '50 Hamle Kuralı — Berabere!'
        };
        return;
      }

      const curKey = this.history[this.history.length - 1].key;
      let repCount = 0;
      for (let i = 0; i < this.history.length; i++) {
        if (this.history[i].key === curKey) repCount++;
      }
      if (repCount >= 3) {
        this.result = {
          status: 'draw_repetition',
          winner: 'draw',
          reason: 'Üç Kez Konum Tekrarı — Berabere!'
        };
        return;
      }

      if (hasInsufficientMaterial(this.state.board)) {
        this.result = {
          status: 'draw_insufficient',
          winner: 'draw',
          reason: 'Yetersiz Materyal — Berabere!'
        };
        return;
      }

      this.result = null;
    }

    resign(color) {
      const winner = color === 'w' ? 'b' : 'w';
      this.result = {
        status: 'resign',
        winner,
        reason: color === 'w' ? 'Beyaz terk etti — Siyah kazandı!' : 'Siyah terk etti — Beyaz kazandı!'
      };
      return this.result;
    }

    timeout(color) {
      const winner = color === 'w' ? 'b' : 'w';
      this.result = {
        status: 'timeout',
        winner,
        reason: color === 'w' ? 'Beyazın süresi doldu — Siyah kazandı!' : 'Siyahın süresi doldu — Beyaz kazandı!'
      };
      return this.result;
    }

    agreeDraw() {
      this.result = {
        status: 'draw_agreed',
        winner: 'draw',
        reason: 'Karşılıklı Anlaşma — Berabere!'
      };
      return this.result;
    }

    getFEN() {
      return stateToFEN(this.state);
    }

    getMoveRows() {
      const rows = [];
      for (let i = 1; i < this.history.length; i += 2) {
        const wEntry = this.history[i];
        const bEntry = this.history[i + 1] || null;
        const latest = bEntry || wEntry;
        rows.push({
          moveNumber: Math.ceil(i / 2),
          whitePly: i,
          whiteSan: wEntry.san,
          whiteEvalCp: wEntry.evalCp,
          whiteEvalMate: wEntry.evalMate,
          whiteWinPct: wEntry.winPct,
          blackPly: bEntry ? i + 1 : null,
          blackSan: bEntry ? bEntry.san : '',
          blackEvalCp: bEntry ? bEntry.evalCp : null,
          blackEvalMate: bEntry ? bEntry.evalMate : null,
          blackWinPct: bEntry ? bEntry.winPct : null,
          displayEvalCp: latest.evalCp,
          displayEvalMate: latest.evalMate,
          displayWinPct: latest.winPct
        });
      }
      return rows;
    }

    exportPGN(meta = {}) {
      const whiteName = meta.whiteName || 'BATU (Candidate Master)';
      const blackName = meta.blackName || 'STOCKFISH AI (Grandmaster)';
      const eventName = meta.event || 'Grandmaster Chess Lab v42.0 Tournament';
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
      let pgnResult = '*';
      if (this.result) {
        if (this.result.winner === 'w') pgnResult = '1-0';
        else if (this.result.winner === 'b') pgnResult = '0-1';
        else if (this.result.winner === 'draw') pgnResult = '1/2-1/2';
      }

      const headers = [
        `[Event "${eventName}"]`,
        `[Site "Grandmaster Chess Lab v42.0"]`,
        `[Date "${dateStr}"]`,
        `[Round "1"]`,
        `[White "${whiteName}"]`,
        `[Black "${blackName}"]`,
        `[Result "${pgnResult}"]`
      ];
      if (this.initialFen !== START_FEN) {
        headers.push(`[SetUp "1"]`, `[FEN "${this.initialFen}"]`);
      }

      const tokens = [];
      for (let i = 1; i < this.history.length; i++) {
        const e = this.history[i];
        const moveNo = Math.ceil(i / 2);
        const evalStr = formatEvalShort(e.evalCp, e.evalMate);
        if (i % 2 === 1) {
          tokens.push(`${moveNo}. ${e.san} {[%eval ${evalStr}]}`);
        } else {
          tokens.push(`${e.san} {[%eval ${evalStr}]}`);
        }
      }
      tokens.push(pgnResult);
      return headers.join('\n') + '\n\n' + tokens.join(' ') + '\n';
    }

    exportCSV() {
      const lines = ['Ply,MoveNumber,Side,SAN,UCI,Eval,WinPct,FEN'];
      for (let i = 1; i < this.history.length; i++) {
        const e = this.history[i];
        const side = i % 2 === 1 ? 'White' : 'Black';
        const moveNo = Math.ceil(i / 2);
        const evalStr = formatEvalShort(e.evalCp, e.evalMate);
        const winStr = e.winPct !== null ? e.winPct.toFixed(1) : '50.0';
        lines.push(`${i},${moveNo},${side},"${e.san}","${e.uci}","${evalStr}",${winStr},"${e.fen}"`);
      }
      return lines.join('\n');
    }
  }

  function formatEvalShort(cp, mate) {
    if (mate !== null && mate !== undefined) {
      return mate > 0 ? `+M${mate}` : `-M${Math.abs(mate)}`;
    }
    const pawns = (cp || 0) / 100;
    return (pawns >= 0 ? '+' : '') + pawns.toFixed(2);
  }

  function cpToWinPct(cp, mate) {
    if (mate !== null && mate !== undefined) {
      return mate > 0 ? 99.9 : 0.1;
    }
    // Standard Lichess logistic win probability curve from White's perspective
    const clamped = Math.max(-2000, Math.min(2000, cp || 0));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  }

  function parsePGN(pgnText) {
    if (!pgnText || !pgnText.trim()) {
      return { ok: false, error: 'PGN metni boş.' };
    }
    const headers = {};
    const headerRegex = /^\s*\[([A-Za-z0-9_]+)\s+"([^"]*)"\]\s*$/gm;
    let hm;
    while ((hm = headerRegex.exec(pgnText)) !== null) {
      headers[hm[1]] = hm[2];
    }

    // Strip headers and comments/variations
    let body = pgnText.replace(/^\s*\[[^\]]*\]\s*$/gm, ' ');
    body = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
    // Strip nested (...) variations iteratively
    let prev;
    do {
      prev = body;
      body = body.replace(/\([^()]*\)/g, ' ');
    } while (body !== prev);

    body = body.replace(/\$\d+/g, ' ');
    const tokens = body.trim().split(/\s+/).filter(Boolean);
    const startFen = headers.FEN || START_FEN;
    const game = new ChessGame(startFen);

    const normalizeSan = (s) => s.replace(/[+#!?]+$/g, '').replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O');

    let parsedMoves = 0;
    for (const raw of tokens) {
      if (/^\d+\.+$/.test(raw) || raw === '...' || raw === '1-0' || raw === '0-1' || raw === '1/2-1/2' || raw === '*') {
        continue;
      }
      const cleanToken = raw.replace(/^\d+\.+/, '');
      if (!cleanToken) continue;

      const norm = normalizeSan(cleanToken);
      const legal = generateLegalMoves(game.state);
      let matched = null;
      for (let i = 0; i < legal.length; i++) {
        const m = legal[i];
        const nextSt = applyMoveToState(game.state, m);
        const san = formatSAN(game.state, m, legal, nextSt);
        if (normalizeSan(san) === norm || m.uci === cleanToken.toLowerCase()) {
          matched = m;
          break;
        }
      }
      if (!matched) {
        return {
          ok: false,
          error: `Geçersiz veya tanınmayan hamle: "${raw}" (${parsedMoves}. hamleden sonra)`
        };
      }
      game.makeMove(matched.from, matched.to, matched.promotion);
      parsedMoves++;
    }

    if (parsedMoves === 0) {
      return { ok: false, error: 'PGN içinde geçerli hamle bulunamadı.' };
    }
    return { ok: true, game, headers, moveCount: parsedMoves };
  }

  function describeMoveCoachTR(fen, uci) {
    if (!fen || !uci || uci.length < 4) return '';
    const st = parseFEN(fen);
    const legal = generateLegalMoves(st);
    const move = legal.find((m) => m.uci === uci);
    if (!move) return '';

    const next = applyMoveToState(st, move);
    const oppLegal = generateLegalMoves(next);
    const givesCheck = inCheck(next, next.turn);
    const enemy = st.turn === 'w' ? 'b' : 'w';
    const pieceNames = { P: 'piyon', N: 'at', B: 'fil', R: 'kale', Q: 'vezir', K: 'şah' };
    const pieceVals = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 99 };
    const pType = move.piece.toUpperCase();

    if (givesCheck && oppLegal.length === 0) {
      return 'Mat eden bitirici hamle!';
    }
    if (move.promotion) {
      return 'Piyonu terfi ettirip belirleyici üstünlük kuruyor.';
    }
    if (move.castling) {
      return 'Şahı güvene alıp kaleyi oyuna sokan rok hamlesi.';
    }
    if (givesCheck) {
      return 'Rakip şaha şah çekerek inisiyatifi ele alıyor.';
    }

    const wasUnderAttack = isSquareAttacked(st.board, move.from, enemy);
    if (move.capture) {
      const capType = move.capture.toUpperCase();
      if ((pieceVals[capType] || 0) > (pieceVals[pType] || 0)) {
        return `Değerli ${pieceNames[capType]} kazanarak materyal öne geçiyor.`;
      }
      return `Rakip ${pieceNames[capType]} taşını alıp baskıyı azaltıyor.`;
    }

    if (inCheck(st, st.turn)) {
      return 'Şah çekişini savuşturup güvenli konuma geçiyor.';
    }
    if (wasUnderAttack && (pieceVals[pType] || 0) >= 3) {
      return `Tehdit altındaki ${pieceNames[pType]} taşını güvenli kareye çekiyor.`;
    }

    const toR = move.to >> 3;
    const toC = move.to & 7;
    const fromR = move.from >> 3;
    const isCenter = (toR === 3 || toR === 4) && (toC === 3 || toC === 4);
    const isExtendedCenter = toR >= 2 && toR <= 5 && toC >= 2 && toC <= 5;

    if ((pType === 'N' || pType === 'B') && (fromR === 0 || fromR === 7)) {
      return isExtendedCenter
        ? `Hafif taşı merkeze geliştirip baskı kuruyor.`
        : `Taş gelişimini tamamlayarak rok hazırlığı yapıyor.`;
    }
    if (pType === 'P' && isCenter) {
      return 'Merkez karelere hakimiyet kurup alan kazanıyor.';
    }
    if (pType === 'R') {
      return 'Kaleyi aktif açık/yarı açık hatta yerleştiriyor.';
    }
    if (pType === 'Q') {
      return 'Veziri kilit çapraz ve hatlara bağlayarak tehdit oluşturuyor.';
    }
    if (pType === 'P') {
      return 'Piyon sürüşüyle alan kazanıp rakip yapıyı zorluyor.';
    }
    return 'Konumsal üstünlüğü ve taş koordinasyonunu artırıyor.';
  }

  function computeHangingSquares(st) {
    const PIECE_VALS = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 99 };
    const pseudoByColor = {};
    const getPseudo = (color) => {
      if (!pseudoByColor[color]) {
        const tmp = cloneState(st);
        tmp.turn = color;
        pseudoByColor[color] = generatePseudoMoves(tmp);
      }
      return pseudoByColor[color];
    };
    const hanging = [];
    for (let sq = 0; sq < 64; sq++) {
      const p = st.board[sq];
      if (!p) continue;
      const pType = p.toUpperCase();
      if (pType === 'K') continue;
      const myColor = pieceColor(p);
      const oppColor = myColor === 'w' ? 'b' : 'w';
      if (!isSquareAttacked(st.board, sq, oppColor)) continue;

      const isProtected = isSquareAttacked(st.board, sq, myColor);
      const pVal = PIECE_VALS[pType] || 1;
      let minAttackerVal = 99;
      const oppMoves = getPseudo(oppColor);
      for (let i = 0; i < oppMoves.length; i++) {
        const m = oppMoves[i];
        if (m.to === sq) {
          const av = PIECE_VALS[m.piece.toUpperCase()] || 1;
          if (av < minAttackerVal) minAttackerVal = av;
        }
      }
      if (!isProtected || minAttackerVal < pVal) {
        hanging.push(sq);
      }
    }
    return hanging;
  }

  function moveToSan(st, move, allLegal) {
    const all = allLegal || generateLegalMoves(st);
    return formatSAN(st, move, all, applyMoveToState(st, move));
  }

  global.ChessRules = {
    START_FEN,
    ENDGAME_DRILLS,
    FILES,
    RANKS,
    ChessGame,
    parseFEN,
    stateToFEN,
    generateLegalMoves,
    applyMoveToState,
    inCheck,
    isSquareAttacked,
    findKing,
    computeSquareControl,
    computeHangingSquares,
    moveToSan,
    sqToRC,
    rcToSq,
    sqToAlg,
    algToSq,
    isWhitePiece,
    pieceColor,
    pvUciToSan,
    formatEvalShort,
    cpToWinPct,
    parsePGN,
    describeMoveCoachTR
  };
})(window);
