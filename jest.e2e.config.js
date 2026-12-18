export default {
  clearMocks: true,
  transform: {},
  setupFiles: ["<rootDir>/tests/setup-tokens.js"],
  testEnvironment: "node",
  coverageProvider: "v8",
  testMatch: ["<rootDir>/tests/e2e/**/*.test.js"],
};
