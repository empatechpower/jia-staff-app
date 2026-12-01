const { withAndroidManifest } = require("expo/config-plugins");

// Locking orientation to portrait (app.json's "orientation": "portrait")
// makes Android's build tools auto-infer a *required* hardware feature,
// android.hardware.screen.portrait, which blocks install on devices that
// can't guarantee portrait-only (tablets, foldables, Android XR, desktop
// mode) — flagged by Play Console as restricting availability. The app
// doesn't actually need that guarantee, just a UI designed for portrait,
// so this marks the feature optional instead of removing the orientation
// lock.
module.exports = function withOptionalPortraitFeature(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    if (!manifest["uses-feature"]) {
      manifest["uses-feature"] = [];
    }

    const existing = manifest["uses-feature"].find(
      (f) => f.$ && f.$["android:name"] === "android.hardware.screen.portrait",
    );
    if (existing) {
      existing.$["android:required"] = "false";
    } else {
      manifest["uses-feature"].push({
        $: {
          "android:name": "android.hardware.screen.portrait",
          "android:required": "false",
        },
      });
    }

    return config;
  });
};
