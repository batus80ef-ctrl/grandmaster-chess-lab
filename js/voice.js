/**
 * GRANDMASTER CHESS LAB - Natural Turkish Chess Voice Announcer
 * Prioritizes Neural/Natural/Online tr-TR voices, smooth pauses, and authentic Turkish chess phrasing.
 */
(function (global) {
  'use strict';

  const ENABLED_KEY = 'gm_chess_lab_voice_enabled';
  const VOICE_URI_KEY = 'gm_chess_lab_voice_uri';

  const PIECE_NAMES = {
    K: 'Şah',
    Q: 'Vezir',
    R: 'Kale',
    B: 'Fil',
    N: 'At'
  };

  // Turkish vowel harmony accusative suffixes for ranks 1..8
  const RANK_ACCUSATIVE = {
    '1': "1'i",
    '2': "2'yi",
    '3': "3'ü",
    '4': "4'ü",
    '5': "5'i",
    '6': "6'yı",
    '7': "7'yi",
    '8': "8'i"
  };

  const RANK_LOCATIVE = {
    '1': "1'de",
    '2': "2'de",
    '3': "3'te",
    '4': "4'te",
    '5': "5'te",
    '6': "6'da",
    '7': "7'de",
    '8': "8'de"
  };

  const PROMO_NAMES = {
    Q: 'vezir',
    R: 'kale',
    B: 'fil',
    N: 'at'
  };

  function scoreTurkishVoice(v) {
    if (!v) return -999;
    const lang = (v.lang || '').toLowerCase();
    if (!lang.startsWith('tr')) return -999;
    const name = (v.name || '').toLowerCase();
    let score = 50;
    if (name.includes('natural')) score += 120;
    if (name.includes('neural')) score += 110;
    if (name.includes('online')) score += 90;
    if (name.includes('google')) score += 80;
    if (name.includes('microsoft')) score += 70;
    if (name.includes('emel') || name.includes('ahmet') || name.includes('yelda') || name.includes('tolga')) score += 65;
    if (v.localService === false) score += 25;
    if (v.default) score += 10;
    if (name.includes('espeak') || name.includes('compact')) score -= 60;
    return score;
  }

  function formatSquareSpeech(sq) {
    if (!sq || sq.length !== 2) return sq || '';
    return `${sq[0]} ${sq[1]}`;
  }

  function formatSquareAccusative(sq) {
    if (!sq || sq.length !== 2) return sq || '';
    const suf = RANK_ACCUSATIVE[sq[1]] || "'i";
    return `${sq[0]} ${suf}`;
  }

  function formatSquareLocative(sq) {
    if (!sq || sq.length !== 2) return sq || '';
    const suf = RANK_LOCATIVE[sq[1]] || "'de";
    return `${sq[0]} ${suf}`;
  }

  function sanToNaturalTurkish(san) {
    if (!san || typeof san !== 'string') return '';
    let s = san.trim();
    const isCheckmate = s.endsWith('#');
    const isCheck = s.endsWith('+');
    s = s.replace(/[+#!?]+$/g, '');

    let promoPiece = null;
    const promoMatch = s.match(/=([QRBN])/i);
    if (promoMatch) {
      promoPiece = PROMO_NAMES[promoMatch[1].toUpperCase()] || 'vezir';
      s = s.replace(/=[QRBN]/i, '');
    }

    let phrase = '';
    if (s === 'O-O-O' || s === '0-0-0') {
      phrase = 'Uzun rok';
    } else if (s === 'O-O' || s === '0-0') {
      phrase = 'Kısa rok';
    } else {
      const isCapture = s.includes('x');
      const clean = s.replace('x', '');
      const pieceChar = clean[0];
      const hasPiece = !!PIECE_NAMES[pieceChar];

      if (hasPiece) {
        const pieceWord = PIECE_NAMES[pieceChar];
        const rest = clean.slice(1);
        const dest = rest.slice(-2);
        const disambig = rest.slice(0, -2);
        const prefix = disambig ? `${disambig}'deki ` : '';
        if (isCapture) {
          phrase = `${prefix}${pieceWord} ${formatSquareAccusative(dest)} aldı`;
        } else {
          phrase = `${prefix}${pieceWord} ${formatSquareSpeech(dest)}`;
        }
      } else {
        const dest = clean.slice(-2);
        const srcFile = clean.length > 2 ? clean[0] : '';
        if (promoPiece) {
          if (isCapture && srcFile) {
            phrase = `${srcFile} piyonu ${formatSquareLocative(dest)} ${promoPiece} çıktı`;
          } else {
            phrase = `Piyon ${formatSquareLocative(dest)} ${promoPiece} çıktı`;
          }
        } else if (isCapture && srcFile) {
          phrase = `${srcFile} piyonu ${formatSquareAccusative(dest)} aldı`;
        } else {
          phrase = `Piyon ${formatSquareSpeech(dest)}`;
        }
      }
    }

    if (isCheckmate) {
      phrase += ', şah mat!';
    } else if (isCheck) {
      phrase += ', şah!';
    }
    return phrase;
  }

  class TurkishVoiceAnnouncer {
    constructor() {
      this.enabled = this._loadEnabled();
      this.preferredUri = this._loadVoiceUri();
      this._voices = [];
      this._initVoices();
    }

    _loadEnabled() {
      try {
        const raw = localStorage.getItem(ENABLED_KEY);
        return raw === null ? true : raw === 'true';
      } catch (_) {
        return true;
      }
    }

    _loadVoiceUri() {
      try {
        return localStorage.getItem(VOICE_URI_KEY) || 'auto';
      } catch (_) {
        return 'auto';
      }
    }

    _initVoices() {
      if (!global.speechSynthesis || typeof global.speechSynthesis.getVoices !== 'function') return;
      const refresh = () => {
        try {
          const all = global.speechSynthesis.getVoices() || [];
          this._voices = all
            .filter((v) => (v.lang || '').toLowerCase().startsWith('tr'))
            .sort((a, b) => scoreTurkishVoice(b) - scoreTurkishVoice(a));
          this.onVoicesChanged?.(this.getTurkishVoices());
        } catch (_) {}
      };
      refresh();
      try {
        global.speechSynthesis.addEventListener?.('voiceschanged', refresh);
      } catch (_) {
        global.speechSynthesis.onvoiceschanged = refresh;
      }
    }

    isSupported() {
      return !!(global.speechSynthesis && typeof global.SpeechSynthesisUtterance === 'function');
    }

    getTurkishVoices() {
      return this._voices.slice();
    }

    setEnabled(val) {
      this.enabled = !!val;
      try {
        localStorage.setItem(ENABLED_KEY, String(this.enabled));
      } catch (_) {}
      if (!this.enabled) this.stop();
      return this.enabled;
    }

    toggle() {
      return this.setEnabled(!this.enabled);
    }

    setPreferredVoice(uri) {
      this.preferredUri = uri || 'auto';
      try {
        localStorage.setItem(VOICE_URI_KEY, this.preferredUri);
      } catch (_) {}
    }

    _pickBestVoice() {
      if (!this._voices.length) {
        try {
          const all = global.speechSynthesis?.getVoices?.() || [];
          this._voices = all
            .filter((v) => (v.lang || '').toLowerCase().startsWith('tr'))
            .sort((a, b) => scoreTurkishVoice(b) - scoreTurkishVoice(a));
        } catch (_) {}
      }
      if (!this._voices.length) return null;
      if (this.preferredUri && this.preferredUri !== 'auto') {
        const match = this._voices.find((v) => v.voiceURI === this.preferredUri);
        if (match) return match;
      }
      return this._voices[0];
    }

    stop() {
      try {
        global.speechSynthesis?.cancel?.();
      } catch (_) {}
    }

    speakText(text, force = false) {
      if (!text || (!this.enabled && !force) || !this.isSupported()) return false;
      try {
        global.speechSynthesis.cancel();
        const utter = new global.SpeechSynthesisUtterance(text);
        const voice = this._pickBestVoice();
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang || 'tr-TR';
        } else {
          utter.lang = 'tr-TR';
        }
        utter.rate = 0.96;
        utter.pitch = 1.0;
        utter.volume = 0.92;
        global.speechSynthesis.speak(utter);
        return true;
      } catch (_) {
        return false;
      }
    }

    announceMove(san) {
      if (!this.enabled) return '';
      const phrase = sanToNaturalTurkish(san);
      if (phrase) this.speakText(phrase, false);
      return phrase;
    }

    testVoice() {
      const sample = 'Vezir h5, şah! Kısa rok ile şah güvenliği sağlandı.';
      return this.speakText(sample, true);
    }
  }

  // =========================================================================
  // HANDS-FREE TURKISH VOICE COMMAND RECOGNIZER (Web SpeechRecognition API)
  // =========================================================================
  const TURKISH_DIGITS = {
    bir: '1', biri: '1', bire: '1',
    iki: '2', ikiyi: '2', ikiye: '2',
    uc: '3', 'üç': '3', ucu: '3', uce: '3', 'üçü': '3', 'üçe': '3',
    dort: '4', 'dört': '4', dordu: '4', dorde: '4', 'dördü': '4', 'dörde': '4',
    bes: '5', 'beş': '5', besi: '5', bese: '5', 'beşi': '5', 'beşe': '5',
    alti: '6', 'altı': '6', altiyi: '6', altiya: '6', 'altıyı': '6', 'altıya': '6',
    yedi: '7', yediyi: '7', yediye: '7',
    sekiz: '8', sekizi: '8', sekize: '8'
  };

  const SPOKEN_PIECES = {
    at: 'N',
    fil: 'B',
    kale: 'R',
    vezir: 'Q',
    sah: 'K',
    'şah': 'K',
    piyon: 'P'
  };

  const LETTER_PHONETICS = {
    a: 'a', be: 'b', b: 'b', ce: 'c', c: 'c', de: 'd', d: 'd',
    e: 'e', fe: 'f', f: 'f', ge: 'g', g: 'g', he: 'h', 'haş': 'h', h: 'h'
  };

  function matchTurkishSpokenMove(transcript, legalMovesWithSan) {
    if (!transcript || !Array.isArray(legalMovesWithSan) || !legalMovesWithSan.length) return null;
    const raw = transcript.toLowerCase().trim()
      .replace(/['’`]/g, ' ')
      .replace(/[.,!?]/g, ' ')
      .replace(/\s+/g, ' ');

    if (raw.includes('uzun rok') || raw.includes('buyuk rok') || raw.includes('büyük rok')) {
      return legalMovesWithSan.find((m) => m.san === 'O-O-O' || m.move.castling === 'Q' || m.move.castling === 'q') || null;
    }
    if (raw.includes('kisa rok') || raw.includes('kısa rok') || raw.includes('kucuk rok') || raw.includes('küçük rok') || raw === 'rok') {
      return legalMovesWithSan.find((m) => m.san === 'O-O' || m.move.castling === 'K' || m.move.castling === 'k') || null;
    }

    // Replace number words and check for clean square like f3 / e4 / b5
    let normalized = raw;
    for (const [word, digit] of Object.entries(TURKISH_DIGITS)) {
      normalized = normalized.replace(new RegExp(`\\b${word}\\b`, 'g'), digit);
    }

    const tokens = normalized.split(/\s+/);
    let wantedPiece = null;
    for (const tk of tokens) {
      if (SPOKEN_PIECES[tk]) {
        wantedPiece = SPOKEN_PIECES[tk];
        break;
      }
    }

    // Collapse phonetic pairs e.g. "fe 3" -> "f3", "e 4" -> "e4", "e4e" -> "e4"
    const joined = normalized.replace(/\s+/g, '');
    let targetAlg = null;
    const directSqMatch = joined.match(/([a-h])([1-8])/);
    if (directSqMatch) {
      targetAlg = directSqMatch[1] + directSqMatch[2];
    } else {
      for (let i = 0; i < tokens.length - 1; i++) {
        const f = LETTER_PHONETICS[tokens[i]];
        const r = tokens[i + 1].match(/^[1-8]/)?.[0];
        if (f && r) {
          targetAlg = f + r;
          break;
        }
      }
    }
    if (!targetAlg) return null;

    const { ChessRules } = global;
    const toSq = ChessRules.algToSq(targetAlg);
    if (toSq < 0) return null;

    const candidates = legalMovesWithSan.filter((item) => item.move.to === toSq);
    if (!candidates.length) return null;
    if (wantedPiece) {
      const exact = candidates.find((c) => c.move.piece.toUpperCase() === wantedPiece);
      if (exact) return exact;
    } else {
      // Prefer pawn move if speaker didn't name a piece ("e4")
      const pawn = candidates.find((c) => c.move.piece.toUpperCase() === 'P');
      if (pawn) return pawn;
    }
    return candidates[0];
  }

  class VoiceCommandRecognizer {
    constructor() {
      this._Recognition = global.SpeechRecognition || global.webkitSpeechRecognition || null;
      this.active = false;
      this.rec = null;
    }

    isSupported() {
      return !!this._Recognition;
    }

    start({ onResult, onError, onEnd }) {
      if (!this._Recognition) {
        onError?.('unsupported');
        return false;
      }
      this.stop();
      try {
        const rec = new this._Recognition();
        rec.lang = 'tr-TR';
        rec.interimResults = false;
        rec.maxAlternatives = 5;
        this.rec = rec;
        this.active = true;

        rec.onresult = (ev) => {
          const resList = [];
          const res0 = ev.results && ev.results[0];
          if (res0) {
            for (let i = 0; i < res0.length; i++) {
              if (res0[i]?.transcript) resList.push(res0[i].transcript);
            }
          }
          onResult?.(resList);
        };
        rec.onerror = (ev) => {
          this.active = false;
          onError?.(ev?.error || 'error');
        };
        rec.onend = () => {
          this.active = false;
          onEnd?.();
        };
        rec.start();
        return true;
      } catch (_) {
        this.active = false;
        onError?.('error');
        return false;
      }
    }

    stop() {
      this.active = false;
      if (this.rec) {
        this.rec.onresult = null;
        this.rec.onerror = null;
        this.rec.onend = null;
        try { this.rec.abort ? this.rec.abort() : this.rec.stop?.(); } catch (_) {}
        this.rec = null;
      }
    }
  }

  global.TurkishVoiceAnnouncer = TurkishVoiceAnnouncer;
  global.VoiceCommandRecognizer = VoiceCommandRecognizer;
  global.sanToNaturalTurkish = sanToNaturalTurkish;
  global.matchTurkishSpokenMove = matchTurkishSpokenMove;
})(window);
