/**
 * GRANDMASTER CHESS LAB - P2P WebRTC Multiplayer Controller (PeerJS)
 * Serverless Online Rooms with CH-XXXX codes, clock sync, draw/resign/rematch & auto-reconnect.
 */
(function (global) {
  'use strict';

  const ROOM_PREFIX = 'gmchess-ch-';

  function normalizeRoomCode(input) {
    const raw = String(input || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!raw) return '';
    if (raw.startsWith('CH') && raw.length >= 6) {
      return `CH-${raw.slice(2, 6)}`;
    }
    if (/^\d{4}$/.test(raw)) {
      return `CH-${raw}`;
    }
    return raw.length >= 4 ? `CH-${raw.slice(-4)}` : '';
  }

  function randomRoomDigits() {
    return String(1000 + Math.floor(Math.random() * 9000));
  }

  function toPeerId(roomCode) {
    const digits = roomCode.replace(/^CH-/i, '').toLowerCase();
    return `${ROOM_PREFIX}${digits}`;
  }

  class PeerMultiplayer {
    constructor(callbacks = {}) {
      this.cb = callbacks;
      this.peer = null;
      this.conn = null;
      this.spectatorConns = [];
      this.isSpectator = false;
      this.role = null; // 'host' | 'guest' | 'spectator'
      this.myColor = 'w';
      this.roomCode = '';
      this.opponentName = 'Rakip Oyuncu';
      this.myName = 'OYUNCU';
      this.baseMinutes = 10;
      this.status = 'idle'; // 'idle' | 'creating' | 'waiting' | 'connecting' | 'connected' | 'reconnecting'
      this._heartbeatTimer = null;
      this._reconnectTimer = null;
      this._manualClose = false;
      this._hostAttempts = 0;
    }

    isActive() {
      return this.status === 'connected' || this.status === 'waiting' || this.status === 'connecting' || this.status === 'reconnecting';
    }

    isConnected() {
      return !!(this.conn && this.conn.open && this.status === 'connected');
    }

    _emitStatus(status, detail = '') {
      this.status = status;
      this.cb.onStatus?.(status, {
        roomCode: this.roomCode,
        role: this.role,
        myColor: this.myColor,
        opponentName: this.opponentName,
        detail
      });
    }

    hostRoom({ playerName = 'OYUNCU', baseMinutes = 10, chess960 = false, startFen = null, chess960Id = null } = {}) {
      if (typeof global.Peer !== 'function') {
        this._emitStatus('error', 'PeerJS modülü yüklenemedi.');
        return;
      }
      this.disconnect(true);
      this._manualClose = false;
      this.isSpectator = false;
      this.role = 'host';
      this.myColor = 'w';
      this.myName = playerName || 'OYUNCU';
      this.baseMinutes = baseMinutes || 10;
      this.hostMeta = { chess960: !!chess960, startFen: startFen || null, chess960Id: chess960Id || null };
      this._hostAttempts = 0;
      this._tryOpenHostPeer();
    }

    _tryOpenHostPeer() {
      if (this._manualClose) return;
      this._hostAttempts++;
      this.roomCode = `CH-${randomRoomDigits()}`;
      const peerId = toPeerId(this.roomCode);
      this._emitStatus('creating', 'Oda kuruluyor...');

      let peer;
      try {
        peer = new global.Peer(peerId, { debug: 0 });
      } catch (err) {
        this._emitStatus('error', 'Çevrimiçi oda başlatılamadı (internet bağlantınızı kontrol edin).');
        return;
      }
      this.peer = peer;

      peer.on('open', () => {
        if (this._manualClose || this.peer !== peer) return;
        this._emitStatus('waiting', 'Rakip bekleniyor...');
      });

      peer.on('connection', (conn) => {
        if (this._manualClose || this.peer !== peer) return;
        const wantsSpectator = !!(conn.metadata && conn.metadata.spectator);
        if (wantsSpectator || (this.conn && this.conn.open)) {
          this._attachSpectatorConnection(conn);
          return;
        }
        this._attachConnection(conn);
      });

      peer.on('disconnected', () => {
        if (this._manualClose || this.peer !== peer) return;
        this._schedulePeerReconnect();
      });

      peer.on('error', (err) => {
        if (this._manualClose || this.peer !== peer) return;
        const t = err && err.type ? err.type : '';
        if (t === 'unavailable-id' && this._hostAttempts < 4) {
          try { peer.destroy(); } catch (_) {}
          this._tryOpenHostPeer();
          return;
        }
        if (t === 'network' || t === 'server-error' || t === 'socket-error') {
          this._emitStatus('reconnecting', 'Yeniden bağlanıyor...');
          this._schedulePeerReconnect();
        } else {
          this._emitStatus('error', `Bağlantı hatası: ${t || 'Bilinmeyen hata'}`);
        }
      });
    }

    joinRoom(rawCode, { playerName = 'OYUNCU', spectator = false } = {}) {
      if (typeof global.Peer !== 'function') {
        this._emitStatus('error', 'PeerJS modülü yüklenemedi.');
        return;
      }
      const code = normalizeRoomCode(rawCode);
      if (!code) {
        this._emitStatus('error', 'Lütfen geçerli bir oda kodu girin (ör. CH-8421).');
        return;
      }
      this.disconnect(true);
      this._manualClose = false;
      this.isSpectator = !!spectator;
      this.role = spectator ? 'spectator' : 'guest';
      this.myColor = spectator ? 's' : 'b';
      this.roomCode = code;
      this.myName = playerName || 'OYUNCU';
      this._emitStatus('connecting', spectator ? `${code} odasına izleyici olarak bağlanıyor...` : `${code} odasına bağlanıyor...`);

      let peer;
      try {
        peer = new global.Peer({ debug: 0 });
      } catch (err) {
        this._emitStatus('error', 'Bağlantı istemcisi başlatılamadı.');
        return;
      }
      this.peer = peer;

      peer.on('open', () => {
        if (this._manualClose || this.peer !== peer) return;
        const targetId = toPeerId(this.roomCode);
        const conn = peer.connect(targetId, {
          reliable: true,
          metadata: { playerName: this.myName, spectator: !!spectator }
        });
        this._attachConnection(conn);
      });

      peer.on('disconnected', () => {
        if (this._manualClose || this.peer !== peer) return;
        this._schedulePeerReconnect();
      });

      peer.on('error', (err) => {
        if (this._manualClose || this.peer !== peer) return;
        const t = err && err.type ? err.type : '';
        if (t === 'peer-unavailable') {
          this._emitStatus('error', `${this.roomCode} odası bulunamadı veya kapatıldı.`);
          return;
        }
        if (t === 'network' || t === 'server-error' || t === 'socket-error') {
          this._emitStatus('reconnecting', 'Yeniden bağlanıyor...');
          this._schedulePeerReconnect();
        } else {
          this._emitStatus('error', `Odaya bağlanılamadı (${t || 'ağ hatası'})`);
        }
      });
    }

    _attachConnection(conn) {
      this.conn = conn;
      conn.on('open', () => {
        if (this._manualClose || this.conn !== conn) return;
        clearTimeout(this._reconnectTimer);
        this._emitStatus('connected', this.isSpectator ? `${this.roomCode} canlı izleme başladı` : `${this.roomCode} bağlantısı kuruldu`);
        this._startHeartbeat();
        this.send({
          type: 'hello',
          name: this.myName,
          role: this.role,
          spectator: this.isSpectator,
          color: this.myColor,
          baseMinutes: this.baseMinutes,
          chess960: !!(this.hostMeta && this.hostMeta.chess960),
          startFen: (this.hostMeta && this.hostMeta.startFen) || null,
          chess960Id: (this.hostMeta && this.hostMeta.chess960Id) || null
        });
      });

      conn.on('data', (data) => {
        if (this._manualClose || !data || typeof data !== 'object') return;
        if (data.type === 'ping') {
          this.send({ type: 'pong', ts: Date.now() });
          return;
        }
        if (data.type === 'pong') return;
        if (data.type === 'hello') {
          if (!data.spectator) {
            this.opponentName = (data.name || 'Rakip').trim().slice(0, 20) || 'Rakip';
          }
          this.cb.onMessage?.(data);
          return;
        }
        if (this.role === 'host' && (data.type === 'move' || data.type === 'reaction' || data.type === 'resign' || data.type === 'draw_response')) {
          this.broadcastSpectators(data);
        }
        this.cb.onMessage?.(data);
      });

      conn.on('close', () => {
        if (this._manualClose || this.conn !== conn) return;
        this._stopHeartbeat();
        this._emitStatus('reconnecting', 'Yeniden bağlanıyor...');
        if (this.role === 'guest' || this.role === 'spectator') {
          this._scheduleGuestReconnect();
        }
      });

      conn.on('error', () => {
        if (this._manualClose || this.conn !== conn) return;
        this._emitStatus('reconnecting', 'Yeniden bağlanıyor...');
      });
    }

    _attachSpectatorConnection(conn) {
      this.spectatorConns.push(conn);
      conn.on('open', () => {
        const snapshot = this.cb.onGetSpectatorState?.();
        if (snapshot) {
          try { conn.send({ type: 'spectator_sync', ...snapshot }); } catch (_) {}
        }
      });
      conn.on('data', (data) => {
        if (!data || typeof data !== 'object') return;
        if (data.type === 'ping') {
          try { conn.send({ type: 'pong', ts: Date.now() }); } catch (_) {}
        } else if (data.type === 'reaction') {
          this.broadcastSpectators(data);
          this.cb.onMessage?.(data);
        }
      });
      const remove = () => {
        this.spectatorConns = this.spectatorConns.filter((c) => c !== conn);
      };
      conn.on('close', remove);
      conn.on('error', remove);
    }

    broadcastSpectators(payload) {
      for (const sc of this.spectatorConns) {
        if (sc && sc.open) {
          try { sc.send(payload); } catch (_) {}
        }
      }
    }

    _startHeartbeat() {
      this._stopHeartbeat();
      this._heartbeatTimer = setInterval(() => {
        if (this.conn && this.conn.open) {
          this.send({ type: 'ping', ts: Date.now() });
        }
      }, 4500);
    }

    _stopHeartbeat() {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }

    _schedulePeerReconnect() {
      clearTimeout(this._reconnectTimer);
      if (this._manualClose || !this.peer) return;
      this._emitStatus('reconnecting', 'Yeniden bağlanıyor...');
      this._reconnectTimer = setTimeout(() => {
        if (this._manualClose || !this.peer) return;
        try {
          if (this.peer.disconnected && !this.peer.destroyed) {
            this.peer.reconnect();
          }
        } catch (_) {}
      }, 2200);
    }

    _scheduleGuestReconnect() {
      clearTimeout(this._reconnectTimer);
      if (this._manualClose || !this.peer || this.peer.destroyed || !this.roomCode) return;
      this._reconnectTimer = setTimeout(() => {
        if (this._manualClose || !this.peer || this.peer.destroyed || this.isConnected()) return;
        try {
          const targetId = toPeerId(this.roomCode);
          const conn = this.peer.connect(targetId, {
            reliable: true,
            metadata: { playerName: this.myName, spectator: this.isSpectator }
          });
          this._attachConnection(conn);
        } catch (_) {}
      }, 2600);
    }

    send(payload) {
      const allowedControl = payload && (payload.type === 'ping' || payload.type === 'pong' || payload.type === 'hello' || payload.type === 'reaction');
      if (this.isSpectator && !allowedControl) return false;
      if (this.role === 'host' && payload && ['move', 'reaction', 'resign', 'draw_response', 'rematch_accept'].includes(payload.type)) {
        this.broadcastSpectators(payload);
      }
      if (!this.conn || !this.conn.open) return false;
      try {
        this.conn.send(payload);
        return true;
      } catch (_) {
        return false;
      }
    }

    sendReaction(text) {
      return this.send({
        type: 'reaction',
        sender: this.myName,
        text: String(text || '').slice(0, 40)
      });
    }

    sendMove({ uci, from, to, promotion, preferCastling = false, whiteSeconds, blackSeconds }) {
      return this.send({
        type: 'move',
        uci,
        from,
        to,
        promotion: promotion || null,
        preferCastling: !!preferCastling,
        whiteSeconds,
        blackSeconds,
        ts: Date.now()
      });
    }

    sendDrawOffer() {
      return this.send({ type: 'draw_offer' });
    }

    sendDrawResponse(accepted) {
      return this.send({ type: 'draw_response', accepted: !!accepted });
    }

    sendResign() {
      return this.send({ type: 'resign' });
    }

    sendRematchRequest() {
      return this.send({ type: 'rematch_request' });
    }

    sendRematchAccept() {
      return this.send({ type: 'rematch_accept' });
    }

    disconnect(silent = false) {
      this._manualClose = true;
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
      this._stopHeartbeat();
      if (this.conn) {
        try { this.conn.removeAllListeners?.(); this.conn.close(); } catch (_) {}
        this.conn = null;
      }
      for (const sc of this.spectatorConns) {
        try { sc.removeAllListeners?.(); sc.close(); } catch (_) {}
      }
      this.spectatorConns = [];
      this.isSpectator = false;
      if (this.peer) {
        try { this.peer.removeAllListeners?.(); this.peer.destroy(); } catch (_) {}
        this.peer = null;
      }
      this.role = null;
      if (!silent) {
        this._emitStatus('idle', '');
      } else {
        this.status = 'idle';
      }
    }
  }

  global.PeerMultiplayer = PeerMultiplayer;
  global.normalizeRoomCode = normalizeRoomCode;
})(window);
