/**
 * GRANDMASTER CHESS LAB - v2.1.0 Persistent Achievements & Badges
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'gm_chess_lab_achievements';

  const BADGES = [
    {
      id: 'first_win',
      icon: '🏆',
      title: 'İlk Galibiyet',
      desc: 'Yapay zeka veya online rakibe karşı ilk zaferini kazan.'
    },
    {
      id: 'puzzle_streak_5',
      icon: '🔥',
      title: "5'li Bulmaca Serisi",
      desc: 'Taktik bulmacalarda üst üste 5 doğru çözüm yakala.'
    },
    {
      id: 'puzzle_rush_10',
      icon: '⚡',
      title: 'Puzzle Rush 10+',
      desc: 'Zamana karşı Puzzle Rush modunda 10 veya üzeri skor yap.'
    },
    {
      id: 'blunder_free',
      icon: '🎯',
      title: "Blunder'sız Maç",
      desc: 'En az 5 tam hamlelik bir maçı sıfır büyük hata (0 ??) ile bitir.'
    },
    {
      id: 'master_perf_1600',
      icon: '👑',
      title: 'Usta Performansı',
      desc: 'Bir maçta 1600+ Tahmini Performans ELO seviyesine ulaş.'
    },
    {
      id: 'chess960_explorer',
      icon: '♞',
      title: 'Chess960 Kaşifi',
      desc: 'Fischer Random (Chess960) varyantında bir oyun başlat.'
    },
    {
      id: 'endgame_student',
      icon: '🎓',
      title: 'Oyun Sonu Öğrencisi',
      desc: 'Oyun Sonu Eğitimi modunda hedef sonucu başarıyla tamamla.'
    }
  ];

  function loadUnlocked() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveUnlocked(map) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map || {}));
    } catch (_) {}
  }

  function unlock(id, onNewUnlock = null) {
    const badge = BADGES.find((b) => b.id === id);
    if (!badge) return false;
    const map = loadUnlocked();
    if (map[id]) return false;
    map[id] = {
      unlockedAt: new Date().toISOString()
    };
    saveUnlocked(map);
    if (typeof onNewUnlock === 'function') {
      onNewUnlock(badge);
    }
    return true;
  }

  function getAllWithStatus() {
    const map = loadUnlocked();
    return BADGES.map((b) => ({
      ...b,
      unlocked: !!map[b.id],
      unlockedAt: map[b.id]?.unlockedAt || null
    }));
  }

  function exportRaw() {
    return loadUnlocked();
  }

  function importRaw(obj) {
    if (!obj || typeof obj !== 'object') return;
    const validIds = new Set(BADGES.map((b) => b.id));
    const clean = {};
    for (const [k, v] of Object.entries(obj)) {
      if (validIds.has(k) && v) {
        clean[k] = typeof v === 'object' ? v : { unlockedAt: new Date().toISOString() };
      }
    }
    saveUnlocked(clean);
  }

  global.AchievementsSystem = {
    BADGES,
    unlock,
    getAllWithStatus,
    exportRaw,
    importRaw
  };
})(window);
