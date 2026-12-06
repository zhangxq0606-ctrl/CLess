import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import { cpSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

// 公开构建 / CI / 正式发包（CLESS_RELEASE=1）时自动屏蔽本地 key.local.js，回退到空密钥模块
function resolveKeyLocalFallback() {
  const localKeyPath = resolve(__dirname, 'src/composables/key.local.js')
  const emptyKeyPath = resolve(__dirname, 'src/composables/key.empty.js')
  return {
    name: 'resolve-key-local-fallback',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer) return null
      if (source === './key.local.js' || source.endsWith('/key.local.js')) {
        if (process.env.CLESS_RELEASE === '1' || !existsSync(localKeyPath)) {
          return emptyKeyPath
        }
      }
      return null
    },
  }
}

function copyPwaPublicOnH5() {
  let outDir = ''
  return {
    name: 'copy-pwa-public-on-h5',
    configResolved(cfg) {
      outDir = cfg.build.outDir
    },
    closeBundle() {
      if (process.env.UNI_PLATFORM !== 'h5') return
      const pubDir = resolve(__dirname, 'public')
      if (existsSync(pubDir) && outDir) {
        cpSync(pubDir, resolve(__dirname, outDir), { recursive: true })
      }
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    resolveKeyLocalFallback(),
    uni(),
    copyPwaPublicOnH5(),
  ],
})
