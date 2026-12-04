module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  globals: {
    Uint8Array: Uint8Array,
    ArrayBuffer: ArrayBuffer,
  },
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  testTimeout: 60000,
  transform: {
    '^.+\\.ts$': ['ts-jest', {
      tsconfig: {
        // Override tsconfig for tests — include jest types
        types: ['jest', 'node'],
        esModuleInterop: true,
        strict: false,
        skipLibCheck: true,
      }
    }]
  }
};
