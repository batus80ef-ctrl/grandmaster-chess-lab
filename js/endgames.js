/**
 * GRANDMASTER CHESS LAB - v2.1.0 Endgame Trainer Library
 * 100% offline curated endgame drills with Turkish tactical objectives.
 */
(function (global) {
  'use strict';

  const DRILLS = [
    {
      id: 'k_r_vs_k',
      title: 'Kale + Şah vs Şah',
      category: 'Temel Mat',
      difficulty: 'Kolay',
      goalType: 'win',
      goalSide: 'w',
      goal: 'Beyaz oynar ve kazanır: Rakip şahı kaleyle keserek tahtanın kenarına sıkıştırıp mat et.',
      fen: '4k3/8/8/8/8/8/8/4K2R w - - 0 1'
    },
    {
      id: 'k_q_vs_k',
      title: 'Vezir + Şah vs Şah',
      category: 'Temel Mat',
      difficulty: 'Kolay',
      goalType: 'win',
      goalSide: 'w',
      goal: 'Beyaz oynar ve kazanır: Rakip şahı at sıçraması mesafesinden daralt; pat vermemeye dikkat et!',
      fen: '4k3/8/8/8/8/8/8/4K2Q w - - 0 1'
    },
    {
      id: 'k_bb_vs_k',
      title: 'İki Fil + Şah vs Şah',
      category: 'Temel Mat',
      difficulty: 'Orta',
      goalType: 'win',
      goalSide: 'w',
      goal: 'Beyaz oynar ve kazanır: İki fili yan yana çaprazlarda tutarak şahı herhangi bir köşeye sür ve mat et.',
      fen: '4k3/8/8/8/8/8/8/2B1KB2 w - - 0 1'
    },
    {
      id: 'lucena_bridge',
      title: 'Lucena Pozisyonu (Köprü)',
      category: 'Kale Oyun Sonu',
      difficulty: 'Zor',
      goalType: 'win',
      goalSide: 'w',
      goal: 'Beyaz oynar ve kazanır: 1.Kd1+ ile siyah şahı uzaklaştır, sonra 4. yatayda kaleden "köprü" kur!',
      fen: '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1'
    },
    {
      id: 'philidor_defense',
      title: 'Philidor Pozisyonu (Savunma)',
      category: 'Kale Oyun Sonu',
      difficulty: 'Orta',
      goalType: 'draw',
      goalSide: 'b',
      goal: 'Siyah oynar ve berabere kalır: Kaleyi 6. yatayda pasif beklet; piyon 6. yataya çıkınca arkadan şah yağmuruna başla!',
      fen: '3k4/8/r7/3PK3/8/8/8/4R3 b - - 0 1'
    },
    {
      id: 'pawn_opposition',
      title: 'Kritik Piyon & Opozisyon',
      category: 'Piyon Oyun Sonu',
      difficulty: 'Kolay',
      goalType: 'win',
      goalSide: 'w',
      goal: 'Beyaz oynar ve kazanır: Şahını piyonun önüne geçirip direkt opozisyonu alarak terfi yolunu aç.',
      fen: '4k3/8/8/8/4PK2/8/8/8 w - - 0 1'
    },
    {
      id: 'pawn_square_rule',
      title: 'Kare Kuralı & Geçer Yarışı',
      category: 'Piyon Oyun Sonu',
      difficulty: 'Orta',
      goalType: 'win',
      goalSide: 'w',
      goal: 'Beyaz oynar ve kazanır: Rakibin b4 piyonunu durdururken a-piyonunu vezire ulaştır.',
      fen: '8/8/8/8/1p4k1/8/P6K/8 w - - 0 1'
    },
    {
      id: 'outside_passed_pawn',
      title: 'Uzak Geçer Piyon Tekniği',
      category: 'Piyon Oyun Sonu',
      difficulty: 'Zor',
      goalType: 'win',
      goalSide: 'w',
      goal: 'Beyaz oynar ve kazanır: Uzak geçer piyonla siyah şahı oyalayıp şah kanadındaki piyonları topla.',
      fen: '8/6p1/3k2p1/p6p/P6P/1P4P1/3K4/8 w - - 0 1'
    }
  ];

  global.EndgameTrainer = {
    getAll: () => DRILLS.slice(),
    getById: (id) => DRILLS.find((d) => d.id === id) || null
  };
})(window);
