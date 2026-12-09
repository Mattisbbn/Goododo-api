const { withGradleProperties } = require('expo/config-plugins');

module.exports = function withAndroidArchitecture(config) {
  return withGradleProperties(config, config => {
    const key = 'reactNativeArchitectures';
    config.modResults = config.modResults.filter(item => item.type !== 'property' || item.key !== key);
    config.modResults.push({ type: 'property', key, value: 'arm64-v8a' });
    return config;
  });
};
