/**
 * GRANDMASTER CHESS LAB - Native Capacitor, Haptics & Self-Hosted OTA Bridge
 * Wraps @capacitor/haptics, @capacitor/app, and @capgo/capacitor-updater
 * with safe browser/offline fallbacks.
 */
(function (global) {
  'use strict';

  const RELEASES_LATEST_API = 'https://api.github.com/repos/batus80ef-ctrl/grandmaster-chess-lab/releases/latest';
  const OTA_STAGED_KEY = 'gm_chess_lab_ota_staged_build';
  let wakeLockSentinel = null;

  function getCapacitorPlugins() {
    return global.Capacitor && global.Capacitor.Plugins ? global.Capacitor.Plugins : null;
  }

  function isNative() {
    try {
      return !!(
        (global.Capacitor && typeof global.Capacitor.isNativePlatform === 'function' && global.Capacitor.isNativePlatform()) ||
        (getCapacitorPlugins() && getCapacitorPlugins().App)
      );
    } catch (_) {
      return false;
    }
  }

  function vibrateFallback(pattern) {
    try {
      if (global.navigator && typeof global.navigator.vibrate === 'function') {
        global.navigator.vibrate(pattern);
      }
    } catch (_) {}
  }

  async function impact(style, fallbackMs) {
    const plugins = getCapacitorPlugins();
    if (plugins && plugins.Haptics && typeof plugins.Haptics.impact === 'function') {
      try {
        await plugins.Haptics.impact({ style });
        return;
      } catch (_) {}
    }
    vibrateFallback(fallbackMs);
  }

  async function notify(type, fallbackPattern) {
    const plugins = getCapacitorPlugins();
    if (plugins && plugins.Haptics && typeof plugins.Haptics.notification === 'function') {
      try {
        await plugins.Haptics.notification({ type });
        return;
      } catch (_) {}
    }
    vibrateFallback(fallbackPattern);
  }

  function parseSemver(verStr) {
    if (!verStr || typeof verStr !== 'string') return [0, 0, 0];
    const clean = verStr.trim().replace(/^v/i, '').split(/[-+]/)[0];
    const parts = clean.split('.').map((n) => {
      const parsed = parseInt(n, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    });
    return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
  }

  function compareSemver(a, b) {
    const pa = parseSemver(a);
    const pb = parseSemver(b);
    for (let i = 0; i < 3; i++) {
      if (pa[i] > pb[i]) return 1;
      if (pa[i] < pb[i]) return -1;
    }
    return 0;
  }

  function isRemoteUpdateNewer(remoteVer, localVer, remoteBuild = 0, localBuild = 0) {
    const cmp = compareSemver(remoteVer, localVer);
    if (cmp !== 0) return cmp > 0;
    const rb = Number(remoteBuild) || 0;
    const lb = Number(localBuild) || 0;
    return rb > 0 && rb > lb;
  }

  function readStagedMarker() {
    try {
      const raw = localStorage.getItem(OTA_STAGED_KEY);
      if (!raw) return null;
      if (raw.startsWith('{')) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            version: typeof parsed.version === 'string' ? parsed.version : '0.0.0',
            build: Number(parsed.build) || 0
          };
        }
      }
      // Legacy numeric build marker (from v1.0.x); never treat as newer than v2.x
      const legacyBuild = parseInt(raw, 10);
      if (Number.isFinite(legacyBuild) && legacyBuild > 0) {
        return { version: `1.0.${legacyBuild}`, build: legacyBuild };
      }
    } catch (_) {}
    return null;
  }

  async function fetchRemoteVersionJson(assets, parentSignal) {
    if (!Array.isArray(assets)) return null;
    const verAsset = assets.find((a) => a && a.name === 'version.json' && a.browser_download_url);
    if (!verAsset) return null;
    try {
      const res = await fetch(verAsset.browser_download_url, {
        cache: 'no-store',
        signal: parentSignal
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && typeof data === 'object') return data;
    } catch (_) {}
    return null;
  }

  async function resolveRemoteRelease(localVersion, localBuild) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 5000) : null;
    try {
      const res = await fetch(RELEASES_LATEST_API, {
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github+json' },
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!res.ok) {
        if (timer) clearTimeout(timer);
        return null;
      }

      const rel = await res.json();
      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      const versionMeta = await fetchRemoteVersionJson(assets, ctrl ? ctrl.signal : undefined);
      if (timer) clearTimeout(timer);

      const tag = String(rel.tag_name || '');
      const tagVer = tag.replace(/^v/i, '');
      const metaVer = versionMeta && typeof versionMeta.version === 'string'
        ? versionMeta.version.replace(/^v/i, '')
        : '';
      // Prefer the higher of tag version and version.json version (CI interim tags start at v1.0.<run>)
      const remoteVersion = metaVer && compareSemver(metaVer, tagVer) >= 0 ? metaVer : (tagVer || metaVer || '0.0.0');
      const remoteBuild = Number(versionMeta?.build || 0) || 0;

      if (!isRemoteUpdateNewer(remoteVersion, localVersion, remoteBuild, localBuild)) {
        return null;
      }

      const bundleAsset = assets.find((a) => a && a.name === 'www-bundle.zip');
      const apkAsset = assets.find((a) => a && a.name && a.name.endsWith('.apk'));
      const releaseUrl = rel.html_url || 'https://github.com/batus80ef-ctrl/grandmaster-chess-lab/releases/latest';

      return {
        tagName: `v${remoteVersion}`,
        version: remoteVersion,
        build: remoteBuild,
        releaseUrl,
        apkUrl: (apkAsset && apkAsset.browser_download_url) || (versionMeta && versionMeta.apkUrl) || releaseUrl,
        bundleUrl: (bundleAsset && bundleAsset.browser_download_url) || (versionMeta && versionMeta.bundleUrl) || null
      };
    } catch (_) {
      if (timer) clearTimeout(timer);
      return null;
    }
  }

  const NativeBridge = {
    isNative,

    hapticSelect() {
      return impact('LIGHT', 10);
    },

    hapticMove() {
      return impact('LIGHT', 18);
    },

    hapticCapture() {
      return impact('MEDIUM', 34);
    },

    hapticCastle() {
      return impact('MEDIUM', 32);
    },

    hapticCheck() {
      return notify('WARNING', [28, 40, 40]);
    },

    hapticCheckmate(isWin = true) {
      impact('HEAVY', 55);
      return notify(isWin ? 'SUCCESS' : 'ERROR', [45, 50, 80]);
    },

    async requestWakeLock() {
      try {
        if (!global.navigator || !global.navigator.wakeLock || typeof global.navigator.wakeLock.request !== 'function') {
          return false;
        }
        if (wakeLockSentinel && !wakeLockSentinel.released) return true;
        wakeLockSentinel = await global.navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener?.('release', () => {
          wakeLockSentinel = null;
        });
        return true;
      } catch (_) {
        return false;
      }
    },

    releaseWakeLock() {
      try {
        if (wakeLockSentinel && typeof wakeLockSentinel.release === 'function') {
          wakeLockSentinel.release().catch(() => {});
        }
        wakeLockSentinel = null;
      } catch (_) {}
    },

    registerAppStateChange(handler) {
      if (typeof handler !== 'function') return null;
      try {
        const plugins = getCapacitorPlugins();
        if (plugins && plugins.App && typeof plugins.App.addListener === 'function') {
          return plugins.App.addListener('appStateChange', handler);
        }
      } catch (_) {}
      return null;
    },

    registerBackButton(handler) {
      if (typeof handler !== 'function') return null;
      try {
        const plugins = getCapacitorPlugins();
        if (plugins && plugins.App && typeof plugins.App.addListener === 'function') {
          return plugins.App.addListener('backButton', handler);
        }
      } catch (_) {}
      return null;
    },

    exitApp() {
      try {
        const plugins = getCapacitorPlugins();
        if (plugins && plugins.App && typeof plugins.App.exitApp === 'function') {
          plugins.App.exitApp();
        }
      } catch (_) {}
    },

    notifyAppReady() {
      try {
        const updater = getCapacitorPlugins()?.CapacitorUpdater;
        if (updater && typeof updater.notifyAppReady === 'function') {
          updater.notifyAppReady().catch(() => {});
        }
      } catch (_) {}
    },

    async checkForOtaUpdate({ canApplyImmediately, onStatus } = {}) {
      if (!isNative()) return false;
      if (global.navigator && global.navigator.onLine === false) return false;
      const updater = getCapacitorPlugins()?.CapacitorUpdater;
      if (!updater || typeof updater.download !== 'function') return false;

      const localVersion = String(global.APP_META?.version || '0.0.0');
      const localBuild = Number(global.APP_META?.build || 0) || 0;

      try {
        const info = await resolveRemoteRelease(localVersion, localBuild);
        if (!info || !info.bundleUrl) return false;

        const staged = readStagedMarker();
        if (staged && !isRemoteUpdateNewer(info.version, staged.version, info.build, staged.build)) {
          return false;
        }

        const bundle = await updater.download({
          url: info.bundleUrl,
          version: info.version
        });
        if (!bundle || !bundle.id) return false;

        try {
          localStorage.setItem(OTA_STAGED_KEY, JSON.stringify({
            version: info.version,
            build: info.build
          }));
        } catch (_) {}

        if (typeof canApplyImmediately === 'function' && canApplyImmediately()) {
          if (typeof onStatus === 'function') {
            onStatus(`Yeni güncelleme yüklendi (v${info.version}) — Yenileniyor...`);
          }
          setTimeout(() => {
            updater.set({ id: bundle.id }).catch(() => {});
          }, 950);
        } else if (typeof updater.next === 'function') {
          await updater.next({ id: bundle.id });
          if (typeof onStatus === 'function') {
            onStatus(`Güncelleme hazır (v${info.version}) — Sonraki açılışta aktif olacak`);
          }
        }
        return true;
      } catch (_) {
        return false;
      }
    },

    async checkLatestReleaseInfo() {
      if (global.navigator && global.navigator.onLine === false) return null;
      const localVersion = String(global.APP_META?.version || '0.0.0');
      const localBuild = Number(global.APP_META?.build || 0) || 0;
      return resolveRemoteRelease(localVersion, localBuild);
    },

    _versionUtils: {
      parseSemver,
      compareSemver,
      isRemoteUpdateNewer
    }
  };

  global.NativeBridge = NativeBridge;
})(window);
