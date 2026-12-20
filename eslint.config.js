import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default [
  { ignores: ['dist', 'public', 'scripts/vendor'] },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...js.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]', argsIgnorePattern: '^_' }],
      // Aturan baru untuk React Compiler. Di Sonar, setState di dalam efek dipakai dengan sengaja untuk menyelaraskan
      // dengan API browser (kamera, URL objek foto, lokasi, animasi), dan semuanya sudah diuji. Sonar tidak memakai
      // React Compiler, jadi aturan ini dimatikan daripada mengubah kode yang sudah berjalan.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  { files: ['scripts/**', 'tests/**', '*.config.js'], languageOptions: { globals: { ...globals.node } } },
]
