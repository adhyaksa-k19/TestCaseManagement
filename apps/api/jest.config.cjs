module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  transform: {
    "^.+\\.tsx?$": ["ts-jest", { tsconfig: "<rootDir>/tsconfig.spec.json" }]
  },
  moduleNameMapper: {
    "^@tcm/contracts$": "<rootDir>/../../packages/contracts/src/index.ts"
  }
};
