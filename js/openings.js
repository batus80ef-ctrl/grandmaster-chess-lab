/**
 * GRANDMASTER CHESS LAB - v45.0 GRANDMASTER SUITE
 * Live Opening Explorer (ECO Encyclopedia)
 * Matches played UCI move sequences to exact opening & variation names.
 */
(function (global) {
  'use strict';

  // Ordered from general to deep variations; longest prefix match wins
  const OPENINGS = [
    { moves: ['e2e4'], eco: 'B00', name: "King's Pawn Opening" },
    { moves: ['d2d4'], eco: 'A40', name: "Queen's Pawn Opening" },
    { moves: ['c2c4'], eco: 'A10', name: 'English Opening' },
    { moves: ['g1f3'], eco: 'A06', name: 'Réti Opening' },
    { moves: ['f2f4'], eco: 'A02', name: "Bird's Opening" },

    // 1. e4 responses
    { moves: ['e2e4', 'e7e5'], eco: 'C20', name: "Open Game (King's Pawn)" },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], eco: 'C44', name: "King's Knight Opening" },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'], eco: 'C60', name: 'Ruy Lopez (Spanish Opening)' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'], eco: 'C70', name: 'Ruy Lopez: Morphy Defense' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1'], eco: 'C84', name: 'Ruy Lopez: Closed Morphy Defense' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6'], eco: 'C65', name: 'Ruy Lopez: Berlin Defense' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'], eco: 'C50', name: 'Italian Game' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'], eco: 'C50', name: 'Italian Game: Giuoco Piano' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6'], eco: 'C55', name: 'Italian Game: Two Knights Defense' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4'], eco: 'C45', name: 'Scotch Game' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'g8f6'], eco: 'C42', name: "Petrov's Defense (Russian Game)" },
    { moves: ['e2e4', 'e7e5', 'f2f4'], eco: 'C30', name: "King's Gambit" },
    { moves: ['e2e4', 'e7e5', 'b1c3'], eco: 'C25', name: 'Vienna Game' },

    // Sicilian Defense
    { moves: ['e2e4', 'c7c5'], eco: 'B20', name: 'Sicilian Defense' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3'], eco: 'B56', name: 'Sicilian Defense: Open' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6'], eco: 'B90', name: 'Sicilian Defense: Najdorf Variation' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'g7g6'], eco: 'B70', name: 'Sicilian Defense: Dragon Variation' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4'], eco: 'B32', name: 'Sicilian Defense: Open Classical' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'f1b5'], eco: 'B30', name: 'Sicilian Defense: Rossolimo Variation' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'e7e6'], eco: 'B40', name: 'Sicilian Defense: Kan / Taimanov' },
    { moves: ['e2e4', 'c7c5', 'c2c3'], eco: 'B22', name: 'Sicilian Defense: Alapin Variation' },
    { moves: ['e2e4', 'c7c5', 'b1c3'], eco: 'B23', name: 'Sicilian Defense: Closed' },

    // French, Caro-Kann, Scandinavian, Alekhine, Pirc
    { moves: ['e2e4', 'e7e6'], eco: 'C00', name: 'French Defense' },
    { moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'f8b4'], eco: 'C15', name: 'French Defense: Winawer Variation' },
    { moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1d2'], eco: 'C03', name: 'French Defense: Tarrasch Variation' },
    { moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4e5'], eco: 'C02', name: 'French Defense: Advance Variation' },
    { moves: ['e2e4', 'c7c6'], eco: 'B10', name: 'Caro-Kann Defense' },
    { moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4'], eco: 'B18', name: 'Caro-Kann Defense: Classical' },
    { moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4e5'], eco: 'B12', name: 'Caro-Kann Defense: Advance' },
    { moves: ['e2e4', 'd7d5'], eco: 'B01', name: 'Scandinavian Defense' },
    { moves: ['e2e4', 'd7d5', 'e4d5', 'd8d5'], eco: 'B01', name: 'Scandinavian Defense: Main Line' },
    { moves: ['e2e4', 'g8f6'], eco: 'B02', name: "Alekhine's Defense" },
    { moves: ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6'], eco: 'B07', name: 'Pirc Defense' },

    // 1. d4 systems
    { moves: ['d2d4', 'd7d5'], eco: 'D00', name: "Closed Game (Queen's Pawn)" },
    { moves: ['d2d4', 'd7d5', 'c2c4'], eco: 'D06', name: "Queen's Gambit" },
    { moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6'], eco: 'D30', name: "Queen's Gambit Declined" },
    { moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6'], eco: 'D10', name: "Queen's Gambit: Slav Defense" },
    { moves: ['d2d4', 'd7d5', 'c2c4', 'd5c4'], eco: 'D20', name: "Queen's Gambit Accepted" },
    { moves: ['d2d4', 'd7d5', 'c1f4'], eco: 'D02', name: 'London System' },
    { moves: ['d2d4', 'g8f6', 'c1f4'], eco: 'A45', name: 'London System' },
    { moves: ['d2d4', 'g8f6', 'c2c4'], eco: 'A50', name: 'Indian Defense' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4'], eco: 'E20', name: 'Nimzo-Indian Defense' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g1f3', 'b7b6'], eco: 'E12', name: "Queen's Indian Defense" },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7'], eco: 'E60', name: "King's Indian Defense" },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5'], eco: 'D80', name: 'Grünfeld Defense' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g2g3'], eco: 'E00', name: 'Catalan Opening' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'c7c5'], eco: 'A56', name: 'Benoni Defense' },
    { moves: ['d2d4', 'f7f5'], eco: 'A80', name: 'Dutch Defense' },

    // English & Flank
    { moves: ['c2c4', 'e7e5'], eco: 'A20', name: 'English Opening: Reversed Sicilian' },
    { moves: ['c2c4', 'g8f6'], eco: 'A15', name: 'English Opening: Anglo-Indian' },
    { moves: ['c2c4', 'c7c5'], eco: 'A30', name: 'English Opening: Symmetrical' },
    { moves: ['g1f3', 'd7d5', 'c2c4'], eco: 'A09', name: 'Réti Opening: Advance' }
  ];

  function identifyOpening(history) {
    if (!history || history.length <= 1) {
      return { eco: 'A00', name: 'Starting Position' };
    }
    const playedUci = [];
    for (let i = 1; i < history.length; i++) {
      if (history[i].uci) playedUci.push(history[i].uci);
    }

    let bestMatch = null;
    for (const op of OPENINGS) {
      if (op.moves.length > playedUci.length) continue;
      let match = true;
      for (let k = 0; k < op.moves.length; k++) {
        if (op.moves[k] !== playedUci[k]) {
          match = false;
          break;
        }
      }
      if (match && (!bestMatch || op.moves.length > bestMatch.moves.length)) {
        bestMatch = op;
      }
    }

    return bestMatch
      ? { eco: bestMatch.eco, name: bestMatch.name }
      : { eco: 'A00', name: 'Unclassified Tournament Line' };
  }

  global.OpeningExplorer = {
    identifyOpening
  };
})(window);
