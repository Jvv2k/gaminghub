const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyDirRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

function withAndroidWidgetFiles(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const androidRoot = modConfig.modRequest.platformProjectRoot;
      const packageName = modConfig.android?.package || 'com.gaminghub.app';
      const packagePath = packageName.replace(/\./g, '/');

      const sourceResDir = path.join(projectRoot, 'native-widgets', 'android', 'res');
      const targetResDir = path.join(androidRoot, 'app', 'src', 'main', 'res');
      copyDirRecursive(sourceResDir, targetResDir);

      const sourceKotlin = path.join(
        projectRoot,
        'native-widgets',
        'android',
        'kotlin',
        'GamingHubWidgetProvider.kt',
      );
      const targetKotlinDir = path.join(androidRoot, 'app', 'src', 'main', 'java', packagePath);
      if (!fs.existsSync(targetKotlinDir)) {
        fs.mkdirSync(targetKotlinDir, { recursive: true });
      }

      const rawKotlin = fs.readFileSync(sourceKotlin, 'utf8');
      const renderedKotlin = rawKotlin.replace(/__WIDGET_PACKAGE__/g, packageName);
      fs.writeFileSync(path.join(targetKotlinDir, 'GamingHubWidgetProvider.kt'), renderedKotlin);

      return modConfig;
    },
  ]);
}

function withAndroidWidgetManifest(config) {
  return withAndroidManifest(config, async (modConfig) => {
    const manifest = modConfig.modResults;
    const app = manifest.manifest.application?.[0];
    if (!app) return modConfig;

    if (!app.receiver) app.receiver = [];

    const packageName = modConfig.android?.package || 'com.gaminghub.app';
    const receiverName = '.GamingHubWidgetProvider';
    const exists = app.receiver.some((r) => r.$ && r.$['android:name'] === receiverName);

    if (!exists) {
      app.receiver.push({
        $: {
          'android:name': receiverName,
          'android:exported': 'true',
          'android:label': 'GamingHub · Partidos',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
              { $: { 'android:name': `${packageName}.ACTION_REFRESH_WIDGET` } },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/gaminghub_widget_info',
            },
          },
        ],
      });
    }

    return modConfig;
  });
}

module.exports = function withAndroidWidget(config) {
  let next = withAndroidWidgetFiles(config);
  next = withAndroidWidgetManifest(next);
  return next;
};
