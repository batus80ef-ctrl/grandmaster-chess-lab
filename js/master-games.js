/**
 * GRANDMASTER CHESS LAB - Iconic Grandmaster Games Library (6 Masterpieces)
 * 100% Offline PGN Archive for Step-by-Step Playback & Engine Analysis
 */
(function (global) {
  'use strict';

  const MASTER_GAMES = [
    {
      id: 'opera-1858',
      title: 'Opera Maçı',
      players: 'Paul Morphy – Duke Karl / Count Isouard',
      white: 'Paul Morphy',
      black: 'Duke Karl / Count Isouard',
      event: 'Paris Opera House',
      year: '1858',
      result: '1-0',
      summary: 'Gelişim ve tempo üstünlüğünün en ünlü dersi; finaldeki d8 kale matıyla taçlanır.',
      pgn: `[Event "Paris Opera Game"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`
    },
    {
      id: 'century-1956',
      title: 'Yüzyılın Oyunu',
      players: 'Donald Byrne – Bobby Fischer',
      white: 'Donald Byrne',
      black: 'Bobby Fischer',
      event: 'Rosenwald Memorial, New York',
      year: '1956',
      result: '0-1',
      summary: '13 yaşındaki Bobby Fischer’ın vezirini feda edip tüm taşlarını koordineli atağa soktuğu başyapıt.',
      pgn: `[Event "Rosenwald Memorial (Game of the Century)"]
[Site "New York USA"]
[Date "1956.10.17"]
[White "Donald Byrne"]
[Black "Bobby Fischer"]
[Result "0-1"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`
    },
    {
      id: 'kasparov-1999',
      title: "Kasparov'un Ölümsüzü",
      players: 'Garry Kasparov – Veselin Topalov',
      white: 'Garry Kasparov',
      black: 'Veselin Topalov',
      event: 'Wijk aan Zee',
      year: '1999',
      result: '1-0',
      summary: '24. Rxd4! kale fedasıyla rakip şahı d1 karesine kadar avlayan derin taktik fırtına.',
      pgn: `[Event "Hoogovens Wijk aan Zee"]
[Site "Wijk aan Zee NED"]
[Date "1999.01.20"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[Result "1-0"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`
    },
    {
      id: 'deepblue-1997',
      title: 'Deep Blue – Kasparov (Maç 6)',
      players: 'Deep Blue – Garry Kasparov',
      white: 'Deep Blue',
      black: 'Garry Kasparov',
      event: 'IBM Rematch, New York',
      year: '1997',
      result: '1-0',
      summary: 'Bilgisayarların bir dünya şampiyonunu klasik zaman kontrolünde yendiği tarihi 6. maç.',
      pgn: `[Event "IBM Deep Blue vs Kasparov"]
[Site "New York USA"]
[Date "1997.05.11"]
[White "Deep Blue"]
[Black "Garry Kasparov"]
[Result "1-0"]

1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Ng5 Ngf6 6. Bd3 e6 7. N1f3 h6 8. Nxe6 Qe7 9. O-O fxe6 10. Bg6+ Kd8 11. Bf4 b5 12. a4 Bb7 13. Re1 Nd5 14. Bg3 Kc8 15. axb5 cxb5 16. Qd3 Bc6 17. Bf5 exf5 18. Rxe7 Bxe7 19. c4 1-0`
    },
    {
      id: 'immortal-1851',
      title: 'Ölümsüz Parti',
      players: 'Adolf Anderssen – Lionel Kieseritzky',
      white: 'Adolf Anderssen',
      black: 'Lionel Kieseritzky',
      event: 'London Exhibition',
      year: '1851',
      result: '1-0',
      summary: 'Şah Gambiti’nde bir fil, iki kale ve vezir fedasıyla tamamlanan romantik dönem şaheseri.',
      pgn: `[Event "Immortal Game"]
[Site "London ENG"]
[Date "1851.06.21"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Result "1-0"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`
    },
    {
      id: 'carlsen-2016',
      title: 'Dünya Şampiyonluğu Tiebreak (2016)',
      players: 'Magnus Carlsen – Sergey Karjakin',
      white: 'Magnus Carlsen',
      black: 'Sergey Karjakin',
      event: 'FIDE World Championship Rapid Tiebreak, New York',
      year: '2016',
      result: '1-0',
      summary: '50. Qh6+!! efsanevi vezir fedasıyla Carlsen’ın Dünya Şampiyonluğu unvanını koruduğu final oyunu.',
      pgn: `[Event "FIDE World Championship Rapid Tiebreak Game 4"]
[Site "New York USA"]
[Date "2016.11.30"]
[White "Magnus Carlsen"]
[Black "Sergey Karjakin"]
[Result "1-0"]

1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. f3 e5 6. Nb3 Be7 7. c4 a5 8. Be3 a4 9. Nc1 O-O 10. Nc3 Qa5 11. Qd2 Na6 12. Be2 Nc5 13. O-O Bd7 14. Rb1 Rfc8 15. b4 axb3 16. axb3 Qd8 17. Nd3 Ne6 18. Nb4 Bc6 19. Rfd1 h5 20. Bf1 h4 21. Qf2 Nd7 22. g3 Ra3 23. Bh3 Rca8 24. Nc2 R3a6 25. Nb4 Ra5 26. Nc2 b6 27. Rd2 Qc7 28. Rbd1 Bf8 29. gxh4 Nf4 30. Bxf4 exf4 31. Bxd7 Qxd7 32. Nb4 Ra3 33. Nxc6 Qxc6 34. Nb5 Rxb3 35. Nd4 Qxc4 36. Nxb3 Qxb3 37. Qe2 Be7 38. Kg2 Qe6 39. h5 Ra3 40. Rd3 Ra2 41. R3d2 Ra3 42. Rd3 Ra7 43. Rd5 Rc7 44. Qd2 Qf6 45. Rf5 Qh4 46. Rc1 Ra7 47. Qxf4 Ra2+ 48. Kh1 Qf2 49. Rc8+ Kh7 50. Qh6+ 1-0`
    }
  ];

  global.MasterGamesLibrary = MASTER_GAMES;
})(window);
