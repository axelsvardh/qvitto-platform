// Spec 016: lint the API. Plain JS (ESM) on Node.
import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/**", "prisma/migrations/**"] },
  js.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.node },
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrors: "none" }],
      // Swedish typography uses a narrow no-break space (U+202F) before "kr"/"SEK".
      "no-irregular-whitespace": ["error", { skipComments: true, skipTemplates: true }],
    },
  },
];
