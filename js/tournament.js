/**
 * GRANDMASTER CHESS LAB - v2.1.0 Offline 4-Player Round-Robin Mini Tournament
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'gm_chess_lab_tournament_v1';

  // Standard 4-player Round-Robin pairings (6 matches across 3 rounds)
  const PAIRINGS = [
    { round: 1, w: 0, b: 3 },
    { round: 1, w: 1, b: 2 },
    { round: 2, w: 0, b: 2 },
    { round: 2, w: 3, b: 1 },
    { round: 3, w: 0, b: 1 },
    { round: 3, w: 2, b: 3 }
  ];

  function createLeague(names = []) {
    const cleanNames = [0, 1, 2, 3].map((idx) => {
      const raw = String(names[idx] || '').trim();
      return raw || `${idx + 1}. Oyuncu`;
    });
    const league = {
      players: cleanNames,
      createdAt: new Date().toISOString(),
      matches: PAIRINGS.map((p, idx) => ({
        id: `m_${idx + 1}`,
        round: p.round,
        wIdx: p.w,
        bIdx: p.b,
        result: null // '1-0' | '1/2-1/2' | '0-1'
      }))
    };
    saveLeague(league);
    return league;
  }

  function loadLeague() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.players) || !Array.isArray(data.matches)) return null;
      return data;
    } catch (_) {
      return null;
    }
  }

  function saveLeague(league) {
    try {
      if (!league) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(league));
    } catch (_) {}
  }

  function recordMatchResult(matchId, resultStr) {
    const league = loadLeague();
    if (!league) return null;
    const match = league.matches.find((m) => m.id === matchId);
    if (!match) return league;
    if (resultStr === '1-0' || resultStr === '1/2-1/2' || resultStr === '0-1' || resultStr === null) {
      match.result = resultStr;
      saveLeague(league);
    }
    return league;
  }

  function computeStandings(league) {
    if (!league || !Array.isArray(league.players)) return [];
    const rows = league.players.map((name, idx) => ({
      idx,
      name,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0
    }));

    for (const m of league.matches || []) {
      const w = rows[m.wIdx];
      const b = rows[m.bIdx];
      if (!w || !b || !m.result) continue;
      w.played++;
      b.played++;
      if (m.result === '1-0') {
        w.wins++;
        w.points += 1;
        b.losses++;
      } else if (m.result === '0-1') {
        b.wins++;
        b.points += 1;
        w.losses++;
      } else if (m.result === '1/2-1/2') {
        w.draws++;
        b.draws++;
        w.points += 0.5;
        b.points += 0.5;
      }
    }

    return rows.sort((a, b) => (b.points - a.points) || (b.wins - a.wins) || (a.losses - b.losses) || (a.idx - b.idx));
  }

  global.MiniTournament = {
    createLeague,
    loadLeague,
    saveLeague,
    recordMatchResult,
    computeStandings
  };
})(window);
