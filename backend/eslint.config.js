import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  globalIgnores(['dist', 'drizzle']),
  js.configs.recommended,
  { files: ['**/*.ts'], extends: [tseslint.configs.recommended] },
)
