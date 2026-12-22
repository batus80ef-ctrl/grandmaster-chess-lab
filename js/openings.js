/**
 * GRANDMASTER CHESS LAB - v1.0.7
 * Offline Turkish Chess Opening Explorer (ECO Encyclopedia)
 * 45+ classic openings matched locally by UCI/SAN prefix without network calls.
 */
(function (global) {
  'use strict';

  // Longest prefix match wins
  const OPENINGS = [
    { moves: ['e2e4'], eco: 'B00', name: 'Şah Piyonu Açılışı' },
    { moves: ['d2d4'], eco: 'A40', name: 'Vezir Piyonu Açılışı' },
    { moves: ['c2c4'], eco: 'A10', name: 'İngiliz Açılışı' },
    { moves: ['g1f3'], eco: 'A06', name: 'Réti Açılışı' },
    { moves: ['f2f4'], eco: 'A02', name: 'Bird Açılışı' },
    { moves: ['b2b3'], eco: 'A01', name: 'Nimzo-Larsen Atak' },

    // 1. e4 e5 Açılışları
    { moves: ['e2e4', 'e7e5'], eco: 'C20', name: 'Açık Oyun (1.e4 e5)' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6'], eco: 'C44', name: 'Şah Atı Açılışı' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'], eco: 'C60', name: 'İspanyol Açılışı (Ruy Lopez)' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'], eco: 'C70', name: 'İspanyol: Morphy Savunması' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1'], eco: 'C84', name: 'İspanyol: Kapalı Varyant' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'g8f6'], eco: 'C65', name: 'İspanyol: Berlin Savunması' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'], eco: 'C50', name: 'İtalyan Açılışı' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'], eco: 'C50', name: 'İtalyan: Giuoco Piano' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'b2b4'], eco: 'C51', name: 'Evans Gambiti' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6'], eco: 'C55', name: 'İtalyan: İki At Savunması' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'd2d4'], eco: 'C45', name: 'İskoç Açılışı' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'g8f6'], eco: 'C42', name: 'Petroff Savunması' },
    { moves: ['e2e4', 'e7e5', 'g1f3', 'd7d6'], eco: 'C41', name: 'Philidor Savunması' },
    { moves: ['e2e4', 'e7e5', 'f2f4'], eco: 'C30', name: 'Şah Gambiti' },
    { moves: ['e2e4', 'e7e5', 'b1c3'], eco: 'C25', name: 'Viyana Açılışı' },
    { moves: ['e2e4', 'e7e5', 'f1c4'], eco: 'C23', name: 'Fil Açılışı' },

    // Sicilya Savunması
    { moves: ['e2e4', 'c7c5'], eco: 'B20', name: 'Sicilya Savunması' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3'], eco: 'B56', name: 'Sicilya: Açık Varyant' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'a7a6'], eco: 'B90', name: 'Sicilya: Najdorf Varyantı' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'd7d6', 'd2d4', 'c5d4', 'f3d4', 'g8f6', 'b1c3', 'g7g6'], eco: 'B70', name: 'Sicilya: Ejderha Varyantı' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4', 'c5d4', 'f3d4'], eco: 'B32', name: 'Sicilya: Klasik Açık' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'f1b5'], eco: 'B30', name: 'Sicilya: Rossolimo Varyantı' },
    { moves: ['e2e4', 'c7c5', 'g1f3', 'e7e6'], eco: 'B40', name: 'Sicilya: Kan / Taimanov' },
    { moves: ['e2e4', 'c7c5', 'c2c3'], eco: 'B22', name: 'Sicilya: Alapin Varyantı' },
    { moves: ['e2e4', 'c7c5', 'b1c3'], eco: 'B23', name: 'Sicilya: Kapalı Varyant' },

    // Fransız, Caro-Kann, İskandinav, Alekhine, Pirc
    { moves: ['e2e4', 'e7e6'], eco: 'C00', name: 'Fransız Savunması' },
    { moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1c3', 'f8b4'], eco: 'C15', name: 'Fransız: Winawer Varyantı' },
    { moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'b1d2'], eco: 'C03', name: 'Fransız: Tarrasch Varyantı' },
    { moves: ['e2e4', 'e7e6', 'd2d4', 'd7d5', 'e4e5'], eco: 'C02', name: 'Fransız: İlerleme Varyantı' },
    { moves: ['e2e4', 'c7c6'], eco: 'B10', name: 'Caro-Kann Savunması' },
    { moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'b1c3', 'd5e4'], eco: 'B18', name: 'Caro-Kann: Klasik Varyant' },
    { moves: ['e2e4', 'c7c6', 'd2d4', 'd7d5', 'e4e5'], eco: 'B12', name: 'Caro-Kann: İlerleme Varyantı' },
    { moves: ['e2e4', 'd7d5'], eco: 'B01', name: 'İskandinav Savunması' },
    { moves: ['e2e4', 'd7d5', 'e4d5', 'd8d5'], eco: 'B01', name: 'İskandinav: Ana Varyant' },
    { moves: ['e2e4', 'g8f6'], eco: 'B02', name: 'Alekhine Savunması' },
    { moves: ['e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6'], eco: 'B07', name: 'Pirc Savunması' },
    { moves: ['e2e4', 'g7g6'], eco: 'B06', name: 'Modern Savunma' },

    // 1. d4 Sistemleri
    { moves: ['d2d4', 'd7d5'], eco: 'D00', name: 'Kapalı Oyun (1.d4 d5)' },
    { moves: ['d2d4', 'd7d5', 'c2c4'], eco: 'D06', name: 'Vezir Gambiti' },
    { moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6'], eco: 'D30', name: 'Kabul Edilmeyen Vezir Gambiti' },
    { moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6'], eco: 'D10', name: 'Slav Savunması' },
    { moves: ['d2d4', 'd7d5', 'c2c4', 'd5c4'], eco: 'D20', name: 'Kabul Edilen Vezir Gambiti' },
    { moves: ['d2d4', 'd7d5', 'c1f4'], eco: 'D02', name: 'Londra Sistemi' },
    { moves: ['d2d4', 'g8f6', 'c1f4'], eco: 'A45', name: 'Londra Sistemi' },
    { moves: ['d2d4', 'd7d5', 'g1f3', 'g8f6', 'c1f4'], eco: 'D02', name: 'Londra Sistemi' },
    { moves: ['d2d4', 'g8f6', 'c2c4'], eco: 'A50', name: 'Hint Savunması' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4'], eco: 'E20', name: 'Nimzo-Hint Savunması' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g1f3', 'b7b6'], eco: 'E12', name: 'Vezir Hint Savunması' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7'], eco: 'E60', name: 'Şah Hint Savunması' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'd7d5'], eco: 'D80', name: 'Grünfeld Savunması' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'g2g3'], eco: 'E00', name: 'Katalan Açılışı' },
    { moves: ['d2d4', 'g8f6', 'c2c4', 'c7c5'], eco: 'A56', name: 'Benoni Savunması' },
    { moves: ['d2d4', 'f7f5'], eco: 'A80', name: 'Hollanda Savunması' },

    // İngiliz & Kanat
    { moves: ['c2c4', 'e7e5'], eco: 'A20', name: 'İngiliz: Ters Sicilya' },
    { moves: ['c2c4', 'g8f6'], eco: 'A15', name: 'İngiliz: Anglo-Hint' },
    { moves: ['c2c4', 'c7c5'], eco: 'A30', name: 'İngiliz: Simetrik Varyant' },
    { moves: ['g1f3', 'd7d5', 'c2c4'], eco: 'A09', name: 'Réti: İlerleme Varyantı' }
  ];

  function identifyOpening(history) {
    if (!history || history.length <= 1) {
      return { eco: 'A00', name: 'Başlangıç Konumu' };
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
      : { eco: 'A00', name: 'Turnuva Pozisyonu' };
  }

  global.OpeningExplorer = {
    identifyOpening,
    OPENINGS
  };
})(window);
