import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores([
    'dist',
    'functions',
    'snapshot-producao', // bundle e assets já minificados, arquivo histórico
    'tailwind.config.js',
    'vite.config.js',
    'src/worker',
    'node_modules',
    '.wrangler',
  ]),
  {
    files: ['**/*.{js,jsx}'],
    ignores: ['GAS_CODE_UPDATE.js', 'google-apps-script/**', 'scripts/**', 'deploy/**'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: { reportUnusedDisableDirectives: false },
    // Regras herdadas do código original: avisos, não bloqueiam o build.
    // Ver docs/AUDITORIA.md (mudanças intencionais).
    rules: {
      'no-empty': 'warn',
      'no-unused-vars': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/immutability': 'warn',
    },
  },
  // Google Apps Script roda no ambiente do Google, não no browser/Node.
  {
    files: ['GAS_CODE_UPDATE.js', 'google-apps-script/**/*.js', 'scripts/**/*.cjs', 'deploy/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.node,
        GmailApp: 'readonly',
        Utilities: 'readonly',
        ContentService: 'readonly',
        PropertiesService: 'readonly',
        ScriptApp: 'readonly',
        HtmlService: 'readonly',
        Logger: 'readonly',
        SpreadsheetApp: 'readonly',
        MailApp: 'readonly',
      },
    },
    rules: {
      'no-undef': 'off',
      'no-unused-vars': 'off',
      'no-redeclare': 'off',
      'no-useless-assignment': 'off',
    },
  },
])
