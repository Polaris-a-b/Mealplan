/**
 * app.json is the configuration. This adds one thing to it: when EXPO_PUBLIC_BASE_PATH is set,
 * the web build is made for that sub-path of a site instead of its root. Only
 * scripts/build-chud.mjs sets it. With it unset this returns app.json unchanged.
 */
module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_PUBLIC_BASE_PATH;
  return baseUrl ? { ...config, experiments: { ...config.experiments, baseUrl } } : config;
};
