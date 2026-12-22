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

  function resolveCastlingRooks(board, castlingStr) {
    const rooks = { wK: -1, wQ: -1, bK: -1, bQ: -1 };
    const wKing = findKing(board, 'w');
    const bKing = findKing(board, 'b');
    const wKc = wKing >= 0 ? (wKing & 7) : 4;
    const bKc = bKing >= 0 ? (bKing & 7) : 4;

    if (castlingStr && castlingStr !== '-') {
      for (let i = 0; i < castlingStr.length; i++) {
        const ch = castlingStr[i];
        if (ch === 'K') {
          for (let c = 7; c > wKc; c--) {
            if (board[(7 << 3) | c] === 'R') { rooks.wK = (7 << 3) | c; break; }
          }
        } else if (ch === 'Q') {
          for (let c = 0; c < wKc; c++) {
            if (board[(7 << 3) | c] === 'R') { rooks.wQ = (7 << 3) | c; break; }
          }
        } else if (ch === 'k') {
          for (let c = 7; c > bKc; c--) {
            if (board[c] === 'r') { rooks.bK = c; break; }
          }
        } else if (ch === 'q') {
          for (let c = 0; c < bKc; c++) {
            if (board[c] === 'r') { rooks.bQ = c; break; }
          }
        } else if (ch >= 'A' && ch <= 'H') {
          const col = ch.charCodeAt(0) - 65;
          const sq = (7 << 3) | col;
          if (board[sq] === 'R') {
            if (col > wKc) rooks.wK = sq;
            else if (col < wKc) rooks.wQ = sq;
          }
        } else if (ch >= 'a' && ch <= 'h') {
          const col = ch.charCodeAt(0) - 97;
          if (board[col] === 'r') {
            if (col > bKc) rooks.bK = col;
            else if (col < bKc) rooks.bQ = col;
          }
        }
      }
    }
    return rooks;
  }

  function cloneState(st) {
    return {
      board: st.board.slice(),
      turn: st.turn,
      castling: { ...st.castling },
      castlingRooks: st.castlingRooks ? { ...st.castlingRooks } : resolveCastlingRooks(st.board, ''),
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
    const castlingRooks = resolveCastlingRooks(board, castlingStr);
    const castling = {
      wK: castlingRooks.wK >= 0,
      wQ: castlingRooks.wQ >= 0,
      bK: castlingRooks.bK >= 0,
      bQ: castlingRooks.bQ >= 0
    };
    const ep = parts[3] && parts[3] !== '-' ? algToSq(parts[3]) : -1;
    const halfmove = parseInt(parts[4] || '0', 10) || 0;
    const fullmove = parseInt(parts[5] || '1', 10) || 1;
    return { board, turn, castling, castlingRooks, ep, halfmove, fullmove };
  }

  function serializeCastling(st) {
    const c = st.castling || {};
    const b = st.board;
    const rooks = st.castlingRooks || resolveCastlingRooks(b, 'KQkq');
    const hasRight = c.wK || c.wQ || c.bK || c.bQ;
    if (!hasRight) return '-';

    let needShredder = false;
    if (c.wK) {
      if (rooks.wK !== 63) needShredder = true;
      else {
        for (let col = 0; col < 7; col++) {
          // Standard 'K' already picks outermost rook on rank 1 if 63 is 'R'; only need Shredder if another rook is outside
        }
      }
    }
    if ((c.wK && rooks.wK >= 0 && rooks.wK !== 63) || (c.wQ && rooks.wQ >= 0 && rooks.wQ !== 56) ||
        (c.bK && rooks.bK >= 0 && rooks.bK !== 7) || (c.bQ && rooks.bQ >= 0 && rooks.bQ !== 0)) {
      needShredder = true;
    }
    if (!needShredder) {
      const checkOuter = (rookSq, sideDir, rChar, kSq) => {
        if (rookSq < 0 || kSq < 0) return false;
        const r = rookSq >> 3;
        const col = rookSq & 7;
        for (let cc = col + sideDir; cc >= 0 && cc < 8; cc += sideDir) {
          if (b[(r << 3) | cc] === rChar) return true;
        }
        return false;
      };
      const wK = findKing(b, 'w');
      const bK = findKing(b, 'b');
      if (c.wK && checkOuter(rooks.wK, 1, 'R', wK)) needShredder = true;
      if (c.wQ && checkOuter(rooks.wQ, -1, 'R', wK)) needShredder = true;
      if (c.bK && checkOuter(rooks.bK, 1, 'r', bK)) needShredder = true;
      if (c.bQ && checkOuter(rooks.bQ, -1, 'r', bK)) needShredder = true;
    }

    let cast = '';
    if (needShredder) {
      if (c.wK && rooks.wK >= 0) cast += FILES[rooks.wK & 7].toUpperCase();
      if (c.wQ && rooks.wQ >= 0) cast += FILES[rooks.wQ & 7].toUpperCase();
      if (c.bK && rooks.bK >= 0) cast += FILES[rooks.bK & 7];
      if (c.bQ && rooks.bQ >= 0) cast += FILES[rooks.bQ & 7];
    } else {
      if (c.wK) cast += 'K';
      if (c.wQ) cast += 'Q';
      if (c.bK) cast += 'k';
      if (c.bQ) cast += 'q';
    }
    return cast || '-';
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
    const cast = serializeCastling(st);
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
        // Castling (Standard & Chess960 / X-FEN compliant)
        const canCastle = (rookSq, kTarget, rTarget, rookChar, attacker) => {
          if (rookSq < 0 || board[rookSq] !== rookChar) return false;
          const kRank = turn === 'w' ? 7 : 0;
          if ((sq >> 3) !== kRank || (rookSq >> 3) !== kRank) return false;
          const lo = Math.min(sq, kTarget, rookSq, rTarget);
          const hi = Math.max(sq, kTarget, rookSq, rTarget);
          for (let s = lo; s <= hi; s++) {
            const onKingPath = (s >= Math.min(sq, kTarget) && s <= Math.max(sq, kTarget));
            const onRookPath = (s >= Math.min(rookSq, rTarget) && s <= Math.max(rookSq, rTarget));
            if (onKingPath || onRookPath) {
              if (board[s] && s !== sq && s !== rookSq) return false;
            }
          }
          const kLo = Math.min(sq, kTarget);
          const kHi = Math.max(sq, kTarget);
          for (let s = kLo; s <= kHi; s++) {
            if (isSquareAttacked(board, s, attacker)) return false;
          }
          return true;
        };

        const rooks = st.castlingRooks || resolveCastlingRooks(board, 'KQkq');
        if (turn === 'w' && (sq >> 3) === 7) {
          const rK = rooks.wK >= 0 ? rooks.wK : 63;
          const rQ = rooks.wQ >= 0 ? rooks.wQ : 56;
          if (st.castling.wK && canCastle(rK, 62, 61, 'R', 'b')) {
            moves.push({ from: sq, to: 62, piece: p, promotion: null, capture: null, castling: 'K', rookFrom: rK, rookTo: 61 });
          }
          if (st.castling.wQ && canCastle(rQ, 58, 59, 'R', 'b')) {
            moves.push({ from: sq, to: 58, piece: p, promotion: null, capture: null, castling: 'Q', rookFrom: rQ, rookTo: 59 });
          }
        } else if (turn === 'b' && (sq >> 3) === 0) {
          const rK = rooks.bK >= 0 ? rooks.bK : 7;
          const rQ = rooks.bQ >= 0 ? rooks.bQ : 0;
          if (st.castling.bK && canCastle(rK, 6, 5, 'r', 'w')) {
            moves.push({ from: sq, to: 6, piece: p, promotion: null, capture: null, castling: 'k', rookFrom: rK, rookTo: 5 });
          }
          if (st.castling.bQ && canCastle(rQ, 2, 3, 'r', 'w')) {
            moves.push({ from: sq, to: 2, piece: p, promotion: null, capture: null, castling: 'q', rookFrom: rQ, rookTo: 3 });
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

    if (move.castling) {
      const defaults = {
        K: { rFrom: 63, rTo: 61, rook: 'R' },
        Q: { rFrom: 56, rTo: 59, rook: 'R' },
        k: { rFrom: 7, rTo: 5, rook: 'r' },
        q: { rFrom: 0, rTo: 3, rook: 'r' }
      };
      const def = defaults[move.castling];
      const rFrom = typeof move.rookFrom === 'number' ? move.rookFrom : def.rFrom;
      const rTo = typeof move.rookTo === 'number' ? move.rookTo : def.rTo;
      board[move.from] = null;
      board[rFrom] = null;
      board[move.to] = movingPiece;
      board[rTo] = def.rook;
    } else {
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
    }

    // Update castling rights (handles standard and Chess960 rook coordinates)
    const rooks = next.castlingRooks || { wK: 63, wQ: 56, bK: 7, bQ: 0 };
    if (movingPiece === 'K') {
      next.castling.wK = false;
      next.castling.wQ = false;
    } else if (movingPiece === 'k') {
      next.castling.bK = false;
      next.castling.bQ = false;
    }
    if (rooks.wK >= 0 && (move.from === rooks.wK || move.to === rooks.wK)) next.castling.wK = false;
    if (rooks.wQ >= 0 && (move.from === rooks.wQ || move.to === rooks.wQ)) next.castling.wQ = false;
    if (rooks.bK >= 0 && (move.from === rooks.bK || move.to === rooks.bK)) next.castling.bK = false;
    if (rooks.bQ >= 0 && (move.from === rooks.bQ || move.to === rooks.bQ)) next.castling.bQ = false;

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
      const fromSq = uci && uci.length >= 4 ? algToSq(uci.slice(0, 2)) : -1;
      const toSq = uci && uci.length >= 4 ? algToSq(uci.slice(2, 4)) : -1;
      const found = legal.find((m) => m.uci === uci || (m.castling && m.from === fromSq && m.rookFrom === toSq));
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

    makeMove(fromSq, toSq, promotion = null, preferCastling = false) {
      if (this.result) return null;
      const legal = generateLegalMoves(this.state);
      const candidates = legal.filter((m) => m.from === fromSq && m.to === toSq);
      if (candidates.length === 0) return null;

      let chosen = candidates[0];
      if (candidates.some((m) => m.promotion)) {
        const p = (promotion || 'q').toLowerCase();
        chosen = candidates.find((m) => m.promotion === p) || candidates[0];
      } else if (candidates.length > 1) {
        chosen = preferCastling
          ? (candidates.find((m) => m.castling) || candidates[0])
          : (candidates.find((m) => !m.castling) || candidates[0]);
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
      const direct = this.makeMove(from, to, promo);
      if (direct) return direct;
      // Support Chess960 UCI castling format (kingSq + rookSq from Stockfish)
      const legal = generateLegalMoves(this.state);
      const cMatch = legal.find((m) => m.castling && m.from === from && m.rookFrom === to);
      if (cMatch) {
        return this.makeMove(cMatch.from, cMatch.to, null, true);
      }
      return null;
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
    const fromSq = algToSq(uci.slice(0, 2));
    const toSq = algToSq(uci.slice(2, 4));
    const move = legal.find((m) => m.uci === uci || (m.castling && m.from === fromSq && m.rookFrom === toSq));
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

  /**
   * Generate official Scharnagl Chess960 starting position (#001..#960).
   * Opposite-colored bishops and King strictly between the two Rooks are guaranteed.
   */
  function generateChess960(spIndex = null) {
    const KNIGHT_PAIRS = [
      [0, 1], [0, 2], [0, 3], [0, 4], [1, 2],
      [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]
    ];
    let n;
    if (typeof spIndex === 'number' && spIndex >= 0 && spIndex < 960) {
      n = Math.floor(spIndex);
    } else {
      do {
        n = Math.floor(Math.random() * 960);
      } while (n === 518); // skip standard chess so Chess960 feels distinct immediately
    }

    const rank = new Array(8).fill(null);
    const b1 = n % 4;
    rank[b1 * 2 + 1] = 'B';
    const n2 = Math.floor(n / 4);
    const b2 = n2 % 4;
    rank[b2 * 2] = 'B';

    const n3 = Math.floor(n2 / 4);
    const q = n3 % 6;
    const emptyAfterB = [];
    for (let i = 0; i < 8; i++) if (!rank[i]) emptyAfterB.push(i);
    rank[emptyAfterB[q]] = 'Q';

    const n4 = Math.floor(n3 / 6);
    const emptyAfterQ = emptyAfterB.filter((_, idx) => idx !== q);
    const pair = KNIGHT_PAIRS[n4] || KNIGHT_PAIRS[0];
    rank[emptyAfterQ[pair[0]]] = 'N';
    rank[emptyAfterQ[pair[1]]] = 'N';

    const remaining = emptyAfterQ.filter((_, idx) => idx !== pair[0] && idx !== pair[1]);
    rank[remaining[0]] = 'R';
    rank[remaining[1]] = 'K';
    rank[remaining[2]] = 'R';

    const whiteRow = rank.join('');
    const blackRow = whiteRow.toLowerCase();
    return {
      spIndex: n,
      displayId: `#${String(n + 1).padStart(3, '0')}`,
      backRank: whiteRow,
      fen: `${blackRow}/pppppppp/8/8/8/8/PPPPPPPP/${whiteRow} w KQkq - 0 1`
    };
  }

  function applyHandicapToFEN(fen, handicapKey = 'none', sideToWeaken = 'b') {
    if (!handicapKey || handicapKey === 'none' || handicapKey === 'time_odds') return fen;
    const st = parseFEN(fen);
    const isB = sideToWeaken === 'b';
    const targetRow = isB ? 0 : 7;

    const removeFirstPiece = (upperChar) => {
      const ch = isB ? upperChar.toLowerCase() : upperChar.toUpperCase();
      for (let c = 0; c < 8; c++) {
        const sq = (targetRow << 3) | c;
        if (st.board[sq] === ch) {
          st.board[sq] = null;
          return sq;
        }
      }
      for (let sq = 0; sq < 64; sq++) {
        if (st.board[sq] === ch) {
          st.board[sq] = null;
          return sq;
        }
      }
      return -1;
    };

    if (handicapKey === 'no_queen') {
      removeFirstPiece('Q');
    } else if (handicapKey === 'no_rook') {
      const removedSq = removeFirstPiece('R');
      if (isB) {
        if (st.castlingRooks?.bQ === removedSq || removedSq === 0) st.castling.bQ = false;
        if (st.castlingRooks?.bK === removedSq || removedSq === 7) st.castling.bK = false;
      } else {
        if (st.castlingRooks?.wQ === removedSq || removedSq === 56) st.castling.wQ = false;
        if (st.castlingRooks?.wK === removedSq || removedSq === 63) st.castling.wK = false;
      }
    } else if (handicapKey === 'no_knight') {
      removeFirstPiece('N');
    }
    return stateToFEN(st);
  }

  function analyzePawnStructure(board) {
    const fileWhite = Array.from({ length: 8 }, () => []);
    const fileBlack = Array.from({ length: 8 }, () => []);
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (p === 'P') fileWhite[sq & 7].push(sq >> 3);
      else if (p === 'p') fileBlack[sq & 7].push(sq >> 3);
    }

    const markers = [];
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (p !== 'P' && p !== 'p') continue;
      const isW = p === 'P';
      const r = sq >> 3;
      const c = sq & 7;
      const ownFiles = isW ? fileWhite : fileBlack;
      const oppFiles = isW ? fileBlack : fileWhite;

      const tags = [];
      const hasLeft = c > 0 && ownFiles[c - 1].length > 0;
      const hasRight = c < 7 && ownFiles[c + 1].length > 0;
      if (!hasLeft && !hasRight) tags.push('isolated');
      if (ownFiles[c].length >= 2) tags.push('doubled');

      let passed = true;
      for (let fc = Math.max(0, c - 1); fc <= Math.min(7, c + 1); fc++) {
        for (const er of oppFiles[fc]) {
          if ((isW && er < r) || (!isW && er > r)) {
            passed = false;
            break;
          }
        }
        if (!passed) break;
      }
      if (passed) tags.push('passed');

      if (tags.length > 0) {
        const primaryTag = tags.includes('passed')
          ? 'passed'
          : tags.includes('isolated')
            ? 'isolated'
            : 'doubled';
        markers.push({ sq, color: isW ? 'w' : 'b', tags, primaryTag });
      }
    }
    return markers;
  }

  function computePieceActivityHeatmap(history = [], filter = 'all') {
    const counts = new Float32Array(64);
    const matchesPiece = (p) => {
      if (!p) return false;
      if (filter === 'all') return true;
      if (filter === 'w') return isWhitePiece(p);
      if (filter === 'b') return !isWhitePiece(p);
      if (filter === 'Q') return p.toUpperCase() === 'Q';
      return p === filter;
    };

    for (let i = 0; i < history.length; i++) {
      const entry = history[i];
      if (!entry || !entry.state?.board) continue;
      if (i > 0 && entry.move && matchesPiece(entry.move.piece)) {
        counts[entry.move.to] += 3.0;
        counts[entry.move.from] += 1.0;
      }
      const b = entry.state.board;
      for (let sq = 0; sq < 64; sq++) {
        if (matchesPiece(b[sq])) counts[sq] += 0.28;
      }
    }

    let maxVal = 0;
    for (let sq = 0; sq < 64; sq++) {
      if (counts[sq] > maxVal) maxVal = counts[sq];
    }
    return { counts, maxVal };
  }

  global.ChessRules = {
    START_FEN,
    ENDGAME_DRILLS,
    FILES,
    RANKS,
    ChessGame,
    parseFEN,
    stateToFEN,
    generateChess960,
    applyHandicapToFEN,
    analyzePawnStructure,
    computePieceActivityHeatmap,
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
