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

  function parseBuildNumber(tagName) {
    if (!tagName || typeof tagName !== 'string') return 0;
    const m = tagName.match(/(\d+)$/);
    return m ? parseInt(m[1], 10) : 0;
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

      const localBuild = Number(global.APP_META?.build || 1);
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 5000) : null;

      try {
        const res = await fetch(RELEASES_LATEST_API, {
          cache: 'no-store',
          headers: { Accept: 'application/vnd.github+json' },
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) return false;

        const rel = await res.json();
        const remoteVersion = String(rel.tag_name || '').replace(/^v/i, '');
        const remoteBuild = parseBuildNumber(rel.tag_name);
        if (!remoteBuild || remoteBuild <= localBuild) return false;

        try {
          if (Number(localStorage.getItem(OTA_STAGED_KEY) || 0) >= remoteBuild) {
            return false;
          }
        } catch (_) {}

        const assets = Array.isArray(rel.assets) ? rel.assets : [];
        const bundleAsset = assets.find((a) => a && a.name === 'www-bundle.zip');
        if (!bundleAsset || !bundleAsset.browser_download_url) return false;

        const bundle = await updater.download({
          url: bundleAsset.browser_download_url,
          version: remoteVersion || `1.0.${remoteBuild}`
        });
        if (!bundle || !bundle.id) return false;

        try {
          localStorage.setItem(OTA_STAGED_KEY, String(remoteBuild));
        } catch (_) {}

        if (typeof canApplyImmediately === 'function' && canApplyImmediately()) {
          if (typeof onStatus === 'function') {
            onStatus(`Yeni güncelleme yüklendi (v${remoteVersion}) — Yenileniyor...`);
          }
          setTimeout(() => {
            updater.set({ id: bundle.id }).catch(() => {});
          }, 950);
        } else if (typeof updater.next === 'function') {
          await updater.next({ id: bundle.id });
          if (typeof onStatus === 'function') {
            onStatus(`Güncelleme hazır (v${remoteVersion}) — Sonraki açılışta aktif olacak`);
          }
        }
        return true;
      } catch (_) {
        if (timer) clearTimeout(timer);
        return false;
      }
    },

    async checkLatestReleaseInfo() {
      if (global.navigator && global.navigator.onLine === false) return null;
      const localBuild = Number(global.APP_META?.build || 1);
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 5000) : null;
      try {
        const res = await fetch(RELEASES_LATEST_API, {
          cache: 'no-store',
          headers: { Accept: 'application/vnd.github+json' },
          signal: ctrl ? ctrl.signal : undefined
        });
        if (timer) clearTimeout(timer);
        if (!res.ok) return null;
        const rel = await res.json();
        const tag = String(rel.tag_name || '');
        const remoteBuild = parseBuildNumber(tag);
        if (!remoteBuild || remoteBuild <= localBuild) return null;
        const assets = Array.isArray(rel.assets) ? rel.assets : [];
        const apkAsset = assets.find((a) => a && a.name && a.name.endsWith('.apk'));
        return {
          tagName: tag,
          version: tag.replace(/^v/i, ''),
          build: remoteBuild,
          releaseUrl: rel.html_url || 'https://github.com/batus80ef-ctrl/grandmaster-chess-lab/releases/latest',
          apkUrl: (apkAsset && apkAsset.browser_download_url) || (rel.html_url || 'https://github.com/batus80ef-ctrl/grandmaster-chess-lab/releases/latest')
        };
      } catch (_) {
        if (timer) clearTimeout(timer);
        return null;
      }
    }
  };

  global.NativeBridge = NativeBridge;
})(window);
