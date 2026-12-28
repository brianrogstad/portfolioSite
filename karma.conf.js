// Karma configuration file, see link for more information
// https://karma-runner.github.io/1.0/config/configuration-file.html

// Chrome on a Mac clones its whole app into the temp folder at every launch and only a clean quit
// removes it. Karma kills Chrome, so each run left one. This switch stops the clone being made.
const chromeLauncher = require('karma-chrome-launcher');
const ChromeHeadless = chromeLauncher['launcher:ChromeHeadless'][1];
function ChromeHeadlessWithoutClone(baseBrowserDecorator, args) {
  const flags = [...(args?.flags ?? []), '--disable-features=MacAppCodeSignClone'];
  ChromeHeadless.call(this, baseBrowserDecorator, { ...args, flags });
}
ChromeHeadlessWithoutClone.prototype = ChromeHeadless.prototype;
ChromeHeadlessWithoutClone.$inject = ChromeHeadless.$inject;

module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine', '@angular-devkit/build-angular'],
    plugins: [
      require('karma-jasmine'),
      { ...chromeLauncher, 'launcher:ChromeHeadless': ['type', ChromeHeadlessWithoutClone] },
      require('karma-jasmine-html-reporter'),
      require('karma-coverage'),
      require('@angular-devkit/build-angular/plugins/karma'),
    ],
    client: {
      clearContext: false,
      jasmine: {
        random: false,
        timeoutInterval: 10000,
      },
      captureConsole: false,
    },
    coverageReporter: {
      dir: require('path').join(__dirname, 'coverage'),
      subdir: '.',
      reporters: [
        { type: 'html' },
        { type: 'text-summary' },
        { type: 'text' },
        { type: 'lcovonly' },
        { type: 'json-summary' },
      ],
      // Launch gate (unwritten-ops projects/portfolio/specs/test-infrastructure-spec.md):
      // the T1 (data + routing) and T2 (components + non-SEO services) set must
      // clear the >85% user-facing floor. T3 purely presentational units ride the
      // boy-scout rule, so they are left out of the denominator, not hidden in it.
      check: {
        global: {
          statements: 85,
          branches: 85,
          functions: 85,
          lines: 85,
          excludes: ['src/app/components/parallax/**'],
        },
      },
    },
    reporters: ['dots', 'kjhtml', 'coverage'],
    port: 9876,
    colors: true,
    logLevel: config.LOG_ERROR,
    autoWatch: true,
    browsers: ['ChromeHeadless'],
    singleRun: false,
    browserNoActivityTimeout: 60000,
    browserDisconnectTimeout: 10000,
    browserDisconnectTolerance: 3,
    captureTimeout: 210000,
    customLaunchers: {
      ChromeHeadlessCI: {
        base: 'ChromeHeadless',
        flags: ['--no-sandbox', '--disable-gpu'],
      },
    },
  });
};
