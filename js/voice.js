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

  global.TurkishVoiceAnnouncer = TurkishVoiceAnnouncer;
  global.sanToNaturalTurkish = sanToNaturalTurkish;
})(window);
