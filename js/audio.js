/**
 * GRANDMASTER CHESS LAB - v45.0 GRANDMASTER SUITE
 * Web Audio API Studio Acoustic Sound Synthesizer
 * Heavy marble/wood thud, sharp double capture, castling double-tap,
 * crystalline check shimmer, epic piano/strings endgame chord, and <10s clock tick-tock.
 */
(function (global) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this._noiseBuf = null;
      this.enabled = true;
      this._boundUnlock = false;
      this._bindUnlock();
    }

    _bindUnlock() {
      if (this._boundUnlock || typeof global.addEventListener !== 'function') return;
      this._boundUnlock = true;
      const unlockHandler = () => {
        const ctx = this.unlock();
        if (ctx && ctx.state === 'running') {
          global.removeEventListener('pointerdown', unlockHandler, true);
          global.removeEventListener('touchstart', unlockHandler, true);
        }
      };
      global.addEventListener('pointerdown', unlockHandler, { capture: true, passive: true });
      global.addEventListener('touchstart', unlockHandler, { capture: true, passive: true });
    }

    unlock() {
      try {
        if (!this.ctx) {
          const AudioCtx = global.AudioContext || global.webkitAudioContext;
          if (!AudioCtx) return null;
          this.ctx = new AudioCtx();
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      } catch (_) {
        return null;
      }
    }

    _ensureCtx() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(val) {
      this.enabled = !!val;
      if (!this.enabled) this.suspend();
    }

    suspend() {
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    }

    dispose() {
      this._noiseBuf = null;
      if (this.ctx && typeof this.ctx.close === 'function') {
        this.ctx.close().catch(() => {});
        this.ctx = null;
      }
    }

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    playSelect() {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.04);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    _playWoodMarbleImpact(ctx, offset = 0, pitch = 195, gainLevel = 0.25, cutoff = 1350) {
      const now = ctx.currentTime + offset;

      // Low-pass filtered resonant wood/marble body
      const osc = ctx.createOscillator();
      const bodyFilter = ctx.createBiquadFilter();
      const oscGain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(54, now + 0.085);

      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(cutoff, now);

      oscGain.gain.setValueAtTime(gainLevel, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

      osc.connect(bodyFilter);
      bodyFilter.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);

      // Reused short acoustic transient click buffer (zero per-move allocation)
      const bufSize = Math.floor(ctx.sampleRate * 0.022);
      if (!this._noiseBuf || this._noiseBuf.length !== bufSize) {
        this._noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const data = this._noiseBuf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.22));
        }
      }
      const noise = ctx.createBufferSource();
      noise.buffer = this._noiseBuf;

      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(cutoff + 350, now);
      band.Q.setValueAtTime(2.0, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(gainLevel * 0.72, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

      noise.connect(band);
      band.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
    }

    playMove(isHeavy = false) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      this._playWoodMarbleImpact(ctx, 0, isHeavy ? 168 : 205, isHeavy ? 0.32 : 0.24, isHeavy ? 1650 : 1280);
    }

    playCapture() {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      // Sharp double impact (piece collision + board slam)
      this._playWoodMarbleImpact(ctx, 0, 290, 0.26, 2400);
      this._playWoodMarbleImpact(ctx, 0.042, 155, 0.34, 1550);
    }

    playCastle() {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      this._playWoodMarbleImpact(ctx, 0, 200, 0.24, 1300);
      this._playWoodMarbleImpact(ctx, 0.095, 225, 0.22, 1450);
    }

    playCheck() {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Tense crystalline metallic shimmer
      [880, 1318.5, 1760].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx === 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.04);
        gain.gain.setValueAtTime(idx === 2 ? 0.05 : 0.1, now + idx * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48 + idx * 0.04);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.04);
        osc.stop(now + 0.52 + idx * 0.04);
      });
    }

    playPromotion() {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        gain.gain.setValueAtTime(0.11, now + i * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.32);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.34);
      });
    }

    playTick(isTock = false) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Crisp realistic mechanical/wood clock escapement tick-tock
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isTock ? 980 : 1320, now);
      osc.frequency.exponentialRampToValueAtTime(isTock ? 310 : 420, now + 0.022);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(isTock ? 1400 : 1850, now);
      filter.Q.setValueAtTime(2.4, now);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.032);
    }

    playGameEnd(isWin = true) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Deep epic piano + warm strings chord progression
      const roots = isWin ? [130.81, 261.63, 329.63, 392.0, 523.25] : [130.81, 261.63, 311.13, 392.0, 466.16];
      roots.forEach((freq, i) => {
        // Piano-like percussive attack
        const pOsc = ctx.createOscillator();
        const pGain = ctx.createGain();
        pOsc.type = 'triangle';
        pOsc.frequency.setValueAtTime(freq, now + i * 0.045);
        pGain.gain.setValueAtTime(0.09, now + i * 0.045);
        pGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
        pOsc.connect(pGain);
        pGain.connect(ctx.destination);
        pOsc.start(now + i * 0.045);
        pOsc.stop(now + 1.2);

        // Warm low-pass strings pad
        const sOsc = ctx.createOscillator();
        const sFilter = ctx.createBiquadFilter();
        const sGain = ctx.createGain();
        sOsc.type = 'sawtooth';
        sOsc.frequency.setValueAtTime(freq, now);
        sFilter.type = 'lowpass';
        sFilter.frequency.setValueAtTime(680, now);
        sGain.gain.setValueAtTime(0.001, now);
        sGain.gain.linearRampToValueAtTime(0.032, now + 0.25);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
        sOsc.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(ctx.destination);
        sOsc.start(now);
        sOsc.stop(now + 1.7);
      });
    }
  }

  global.SoundEngine = SoundEngine;
})(window);
