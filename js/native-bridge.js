/**
 * GRANDMASTER CHESS LAB - Native Capacitor & Mobile Haptics Bridge
 * Wraps @capacitor/haptics + @capacitor/app with safe navigator.vibrate fallbacks.
 */
(function (global) {
  'use strict';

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

    hapticCheck() {
      return notify('WARNING', [24, 36, 36]);
    },

    hapticCheckmate(isWin = true) {
      impact('HEAVY', 55);
      return notify(isWin ? 'SUCCESS' : 'ERROR', [40, 45, 75]);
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
    }
  };

  global.NativeBridge = NativeBridge;
})(window);
