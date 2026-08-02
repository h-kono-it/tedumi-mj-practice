// test の設定を型付きで書くため vitest 側の defineConfig を使う
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    // テスト対象はルールのロジック（src/core）だけなので DOM は要らない
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
