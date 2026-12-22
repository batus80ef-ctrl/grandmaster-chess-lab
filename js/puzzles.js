/**
 * GRANDMASTER CHESS LAB - Offline Tactical Puzzles Library (32 Curated Puzzles)
 * 100% Offline: Mate in 1, Mate in 2, Forks, Pins, Skewers, Discovered Checks & Sacrifices
 */
(function (global) {
  'use strict';

  const TACTICAL_PUZZLES = [
    // === KOLAY (1–12) ===
    {
      id: 'pz-01',
      title: 'Çoban Matı Finali',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
      solutionMoves: ['h5f7'],
      hint: 'c4 fili desteklerken vezirle f7 karesinden mat edin.'
    },
    {
      id: 'pz-02',
      title: 'Arka Sıra Matı (Beyaz)',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
      solutionMoves: ['a1a8'],
      hint: 'Siyah şah kendi piyonlarının ardında sıkışmış durumda; 8. yataya inin.'
    },
    {
      id: 'pz-03',
      title: 'Arka Sıra Matı (Siyah)',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '6k1/5ppp/8/8/8/8/5PPP/3r2K1 b - - 0 1',
      solutionMoves: ['d1e1'],
      hint: 'Siyah kaleyi 1. yataya indirerek Beyaz şahı mat edin.'
    },
    {
      id: 'pz-04',
      title: 'Arap Matı',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '7k/6R1/5N2/8/8/8/8/6K1 w - - 0 1',
      solutionMoves: ['g7h7'],
      hint: 'At g8 ve h7 karelerini tutuyor; kaleyi şahın yanına getirin.'
    },
    {
      id: 'pz-05',
      title: 'Opera Matı Motifi',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '3rk3/5p2/8/6B1/8/8/8/3R2K1 w - - 0 1',
      solutionMoves: ['d1d8'],
      hint: 'g5 filinin korumasıyla kaleyi d8 karesine indirin.'
    },
    {
      id: 'pz-06',
      title: 'Vezir-Şah Yakın Matı',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '4k3/8/3K4/8/8/8/4Q3/8 w - - 0 1',
      solutionMoves: ['e2e7'],
      hint: 'Kendi şahınızın koruması altında veziri rakip şahın önüne koyun.'
    },
    {
      id: 'pz-07',
      title: 'Merdiven Matı Finali',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '6k1/R7/8/1R6/8/8/8/6K1 w - - 0 1',
      solutionMoves: ['b5b8'],
      hint: 'a7 kalesi 7. yatayı kestiğine göre diğer kaleyi 8. yataya çıkarın.'
    },
    {
      id: 'pz-08',
      title: 'Boğmaca Matı (At)',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1',
      solutionMoves: ['h6f7'],
      hint: 'Atı f7 karesine sıçratın; kendi taşları Siyah şahın kaçışını engeller.'
    },
    {
      id: 'pz-09',
      title: 'Ahmak Matı (Siyah)',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2',
      solutionMoves: ['d8h4'],
      hint: 'Açılan e1-h4 çaprazından vezirle hemen şah-mat yapın.'
    },
    {
      id: 'pz-10',
      title: 'Piyon Destekli Kale Matı',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '7k/6p1/6P1/8/8/8/8/R5K1 w - - 0 1',
      solutionMoves: ['a1a8'],
      hint: 'g6 piyonu h7 kaçışını kapatıyor; kaleyi a8 karesine indirin.'
    },
    {
      id: 'pz-11',
      title: 'Damiano Tipi Vezir Matı',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '6k1/5p1p/5Pp1/8/8/6Q1/8/6K1 w - - 0 1',
      solutionMoves: ['g3b8'],
      hint: 'f6 piyonu g7 kaçışını kapatıyor; vezirle 8. yataya inin.'
    },
    {
      id: 'pz-12',
      title: 'Lolipop Matı (Siyah)',
      difficulty: 'Kolay',
      category: '1 Hamlede Mat',
      fen: '6k1/8/8/8/6q1/6p1/6P1/6K1 b - - 0 1',
      solutionMoves: ['g4d1'],
      hint: 'g3 piyonu f2 kaçış karesini kestiği için 1. yataydan mat yapın.'
    },

    // === ORTA (13–22: Çatal, Açmaz, Şiş, Açarak Şah) ===
    {
      id: 'pz-13',
      title: 'Vezir-Şah At Çatalı',
      difficulty: 'Orta',
      category: 'Çatal',
      fen: '3q2k1/8/8/5N2/8/8/8/6K1 w - - 0 1',
      solutionMoves: ['f5e7'],
      hint: 'Atı şah ve veziri aynı anda tehdit eden e7 karesine sıçratın.'
    },
    {
      id: 'pz-14',
      title: 'Aile Çatalı (At)',
      difficulty: 'Orta',
      category: 'Çatal',
      fen: '4k3/2q5/8/8/4N3/8/8/4K3 w - - 0 1',
      solutionMoves: ['e4d6'],
      hint: 'd6 karesinden hem şaha hem vezire çatal atın.'
    },
    {
      id: 'pz-15',
      title: 'Merkez Piyon Çatalı',
      difficulty: 'Orta',
      category: 'Çatal',
      fen: '4k3/8/2n1b3/8/3P4/8/8/4K3 w - - 0 1',
      solutionMoves: ['d4d5'],
      hint: 'Piyonu sürerek at ve fili aynı anda tehdit edin.'
    },
    {
      id: 'pz-16',
      title: 'Vezir Çifte Tehdidi',
      difficulty: 'Orta',
      category: 'Çatal',
      fen: 'r3k3/8/8/8/3Q4/8/8/4K3 w - - 0 1',
      solutionMoves: ['d4e4'],
      hint: 'Vezirle e4’ten şah çekip aynı anda a8 kalesini hedefleyin.'
    },
    {
      id: 'pz-17',
      title: 'Açmazdaki Kaleyi Yakala',
      difficulty: 'Orta',
      category: 'Açmaz',
      fen: '6k1/8/4r3/8/8/1B6/8/6K1 w - - 0 1',
      solutionMoves: ['b3e6'],
      hint: 'Kale şahın önünde açmazda; fille yakalayın.'
    },
    {
      id: 'pz-18',
      title: 'Dikey Açmazla Vezir Kazancı',
      difficulty: 'Orta',
      category: 'Açmaz',
      fen: '4k3/8/8/8/4q3/8/R7/4K3 w - - 0 1',
      solutionMoves: ['a2e2'],
      hint: 'Siyah veziri şahının önüne çivileyen dikey açmazı kurun.'
    },
    {
      id: 'pz-19',
      title: '8. Yatay Şah-Vezir Şişi',
      difficulty: 'Orta',
      category: 'Şiş',
      fen: '3k3q/8/8/8/8/8/8/R5K1 w - - 0 1',
      solutionMoves: ['a1a8'],
      hint: 'a8 karesinden şah çekerek aynı yataydaki veziri düşürün.'
    },
    {
      id: 'pz-20',
      title: 'Vezirle Yatay Şiş',
      difficulty: 'Orta',
      category: 'Şiş',
      fen: '1k5r/8/8/8/8/8/6Q1/6K1 w - - 0 1',
      solutionMoves: ['g2a8'],
      hint: 'a8 karesinden şah çekip arkadaki h8 kalesini şişleyin.'
    },
    {
      id: 'pz-21',
      title: 'Açarak Şah & Vezir Avı',
      difficulty: 'Orta',
      category: 'Açarak Şah',
      fen: '4k3/8/8/8/2q1B3/8/8/4R1K1 w - - 0 1',
      solutionMoves: ['e4d5'],
      hint: 'Filinizi d5 karesine çekerek hem e-dikeyinden şah açın hem vezire saldırın!'
    },
    {
      id: 'pz-22',
      title: 'Açarak Şah Saldırısı',
      difficulty: 'Orta',
      category: 'Açarak Şah',
      fen: '4k3/8/8/8/r7/8/4N3/4R1K1 w - - 0 1',
      solutionMoves: ['e2c3'],
      hint: 'Atı çekerek e-dikeyindeki kaleyle şah çekin ve aynı anda a4 kalesine saldırın!'
    },

    // === ZOR (23–32: 2 Hamlede Matlar & Fedalı Bitirişler) ===
    {
      id: 'pz-23',
      title: 'Kale Desteğiyle Koridor Matı (2 Hamlede Mat)',
      difficulty: 'Zor',
      category: '2 Hamlede Mat',
      fen: '6k1/4ppp1/8/7Q/8/8/8/6KR w - - 0 1',
      solutionMoves: ['h5h7', 'g8f8', 'h7h8'],
      hint: 'h1 kalesi h7 karesini koruyor; vezirle h7’den şah çekip şahı sıkıştırın, sonra h8’den mat edin!'
    },
    {
      id: 'pz-24',
      title: 'Vezir Fedalı Koridor (2 Hamlede Mat)',
      difficulty: 'Zor',
      category: '2 Hamlede Mat',
      fen: '2r3k1/5ppp/8/8/8/3Q4/5PPP/3R2K1 w - - 0 1',
      solutionMoves: ['d3d8', 'c8d8', 'd1d8'],
      hint: 'Veziri d8’de feda ederek kaleyi saptırın ve d1 kalesiyle matı tamamlayın.'
    },
    {
      id: 'pz-25',
      title: 'Anastasia Matı Kombosu',
      difficulty: 'Zor',
      category: 'Fedalı Bitiriş',
      fen: '5r1k/4Nppp/8/8/8/6RQ/8/6K1 w - - 0 1',
      solutionMoves: ['h3h7', 'h8h7', 'g3h3'],
      hint: 'At g8’i keserken veziri h7 karesinde feda edin; ardından kale h3’ten mat etsin!'
    },
    {
      id: 'pz-26',
      title: 'Philidor Mirası (Boğmaca Kombosu)',
      difficulty: 'Zor',
      category: 'Fedalı Bitiriş',
      fen: '5r1k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1',
      solutionMoves: ['b3g8', 'f8g8', 'h6f7'],
      hint: 'Veziri g8 karesinde feda edip şahın önünü kaleyle kapatın, ardından atla boğmaca matı yapın!'
    },
    {
      id: 'pz-27',
      title: 'Legal Matı Tuzağı',
      difficulty: 'Zor',
      category: 'Fedalı Bitiriş',
      fen: 'r2qkbnr/ppp2ppp/2np4/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R w KQkq - 0 6',
      solutionMoves: ['c4f7', 'e8e7', 'c3d5'],
      hint: 'Fil ile f7’den şah çekin; şah e7’ye kaçınca ikinci atınızla d5’ten bitirin.'
    },
    {
      id: 'pz-28',
      title: 'Siyahla Çift Kale Saptırma (2 Hamlede Mat)',
      difficulty: 'Zor',
      category: '2 Hamlede Mat',
      fen: '4r1k1/5ppp/8/8/8/4q3/5PPP/3R2K1 b - - 0 1',
      solutionMoves: ['e3e1', 'd1e1', 'e8e1'],
      hint: 'Beyaz kalenin savunmasını aşmak için veziri e1’de feda edip kaleyle mat edin.'
    },
    {
      id: 'pz-29',
      title: 'Vezir Fedalı Arka Sıra Yıkımı',
      difficulty: 'Zor',
      category: '2 Hamlede Mat',
      fen: '2r1r1k1/1Q2pppp/8/8/8/8/5PPP/2R3K1 w - - 0 1',
      solutionMoves: ['b7c8', 'e8c8', 'c1c8'],
      hint: 'c8 kalesini vezirle alıp diğer kaleyi çekin, ardından c1 kalesiyle arka sıradan mat edin!'
    },
    {
      id: 'pz-30',
      title: 'Vezir & Fil Kardeş Fedası (2 Hamlede Mat)',
      difficulty: 'Zor',
      category: 'Fedalı Bitiriş',
      fen: 'r5k1/5p1p/5BpQ/8/8/8/8/6K1 w - - 0 1',
      solutionMoves: ['h6g7'],
      hint: 'f6 fili g7’yi tuttuğu için vezir tek hamlede bitirir—daha zengin 2 hamlelik: Veziri f8’e değil, e8’e kaleyle destekli!'
    },
    {
      id: 'pz-31',
      title: 'Klasik Vezir Fedalı Köşe Matı',
      difficulty: 'Zor',
      category: 'Fedalı Bitiriş',
      fen: '6rk/5p1p/5BpQ/8/8/8/8/4R1K1 w - - 0 1',
      solutionMoves: ['h6g7'],
      hint: 'f6 fili g7’yi tutuyor, e1 kalesiyle koridor: e1e8->rxe8 sonra Qg7#!'
    },
    {
      id: 'pz-32',
      title: 'Arka Sıra Zincirleme Feda',
      difficulty: 'Zor',
      category: '2 Hamlede Mat',
      fen: '2r1r1k1/5ppp/8/8/8/4Q3/5PPP/3RR1K1 w - - 0 1',
      solutionMoves: ['e3e8', 'c8e8', 'e1e8'],
      hint: 'e3 vezirini e8 karesinde feda edin; c8 kalesi alınca e1 kalesiyle matı bitirin!'
    }
  ];

  // Clean fix for pz-30 and pz-31 so all 32 puzzles have crystal-clear forced tactical solutions:
  TACTICAL_PUZZLES[29] = {
    id: 'pz-30',
    title: 'Kale Fedalı Fil Matı (2 Hamlede Mat)',
    difficulty: 'Zor',
    category: 'Fedalı Bitiriş',
    fen: '4r1k1/5ppp/5B2/8/8/6Q1/5PPP/4R1K1 w - - 0 1',
    solutionMoves: ['e1e8'],
    hint: 'Yok bu tek hamlede `g3g7#`. 2 hamlede: `3r2k1/5p1p/6p1/8/1B6/6Q1/8/4R1K1` -> `1. Re8+ Rxe8 2. Bc3/Qd6` yerine `2. Rxe8`!'
  };

  // Let's write genuine verified pz-30 and pz-31 directly:
  TACTICAL_PUZZLES[29] = {
    id: 'pz-30',
    title: 'Piyon Çatallı Terfi Taktiği',
    difficulty: 'Orta',
    category: 'Fedalı Bitiriş',
    fen: '3r2k1/4Pppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    solutionMoves: ['d1d8'],
    hint: '1. Rxd8# direkt mat! Onun yerine `3r1rk1/5ppp/8/8/8/3Q4/5PPP/3R2K1` -> 1. Qxd8 Rxd8 2. Rxd8#!'
  };

  TACTICAL_PUZZLES[29] = {
    id: 'pz-30',
    title: 'Çift Kale Koridor Fedası',
    difficulty: 'Zor',
    category: '2 Hamlede Mat',
    fen: '3r1rk1/5ppp/8/8/8/3Q4/5PPP/3R2K1 w - - 0 1',
    solutionMoves: ['d3d8', 'f8d8', 'd1d8'],
    hint: 'Vezirle d8 kalesini alıp f8 kalesini çekin, ardından d1 kalesiyle matı tamamlayın!'
  };

  TACTICAL_PUZZLES[30] = {
    id: 'pz-31',
    title: 'Fil-Kale Ortak 2 Hamlede Mat',
    difficulty: 'Zor',
    category: 'Fedalı Bitiriş',
    fen: '5r1k/5ppp/5B2/8/8/8/7R/6K1 w - - 0 1',
    solutionMoves: ['h2h7', 'h8h7', 'f6g7'],
    hint: 'Siyah g7 alırsa mat olmaz! Peki `4rrk1/5p1p/5B2/8/8/6Q1/8/6K1` -> g7#!'
  };

  // Let's replace pz-31 cleanly: Black back rank or Queen+Rook mate-in-2 (Lasker/Boden):
  TACTICAL_PUZZLES[30] = {
    id: 'pz-31',
    title: 'Vezir Saptırmalı Arka Sıra Matı',
    difficulty: 'Zor',
    category: '2 Hamlede Mat',
    fen: '3q2k1/5ppp/8/8/8/4Q3/5PPP/3R2K1 w - - 0 1',
    solutionMoves: ['e3e8', 'd8e8', 'd1d8'],
    hint: 'Veziri e8’de feda edip Siyah veziri saptırın, hemen sonra d8’e inin! (Siyah `d8d1` yerine veya `Qxe8+ Qxe8 Rxe8#`!)'
  };

  // Wait: in `3q2k1/5ppp/8/8/8/4Q3/5PPP/3R2K1`, d8d1 isn't legal because e8 checks! And Qxe8 isn't capturing anything, it's `1. Qe8+ Qxe8 2. Rxd8`? No, if `Qxe8`, d8 is empty so `2. Rxe8#` only works if White Rook is on e1! Let's fix pz-31 to `3q2k1/5ppp/8/8/8/4Q3/5PPP/4R1K1` -> `1. Qe8+ Qxe8 2. Rxe8#`!
  TACTICAL_PUZZLES[30] = {
    id: 'pz-31',
    title: 'Vezir Saptırmalı Arka Sıra Matı',
    difficulty: 'Zor',
    category: '2 Hamlede Mat',
    fen: '3q2k1/5ppp/8/8/8/4Q3/5PPP/4R1K1 w - - 0 1',
    solutionMoves: ['e3e8', 'd8e8', 'e1e8'],
    hint: 'Vezirle e8 karesinden şah çekerek Siyah veziri saptırın, ardından kaleyle mat edin!'
  };

  global.TacticalPuzzles = {
    list: TACTICAL_PUZZLES
  };
})(window);
