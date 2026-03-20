export default {
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.js', '**/?(*.)+(spec|test).js'],
  collectCoverageFrom: ['src/**/*.js'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  coverageThreshold: {
    global: {
      branches: 0,
      functions: 0,
      lines: 0,
      statements: 0,
    },
  },
  // setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],
  testTimeout: 10000,
  transform: {},
  transformIgnorePatterns: ['node_modules/(?!(.*\\.mjs$|@azure|@microsoft))'],
  moduleNameMapper: {
    // Map .js imports to work with ES modules
    // Only apply to import statements, not require()
    '^(\\.{1,2}/.*)\\.js$': '$1',
    // Mock pg-copy-streams for tests that load s3-import.controller (ESM default export)
    '^pg-copy-streams$': '<rootDir>/tests/mocks/pg-copy-streams.js',
  },
};
