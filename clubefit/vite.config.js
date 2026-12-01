import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ler = (caminho) => readFileSync(fileURLToPath(new URL(caminho, import.meta.url)))

// Gera os arquivos que permitem instalar o site como aplicativo (ícone, manifesto e service worker)
function pwa() {
  const icones = {
    'clubefit-icon-192.png': './src/pwa/icon-192.png',
    'clubefit-icon-512.png': './src/pwa/icon-512.png',
    'clubefit-icon-maskable.png': './src/pwa/icon-maskable.png',
    'clubefit-apple-icon.png': './src/pwa/apple-icon.png',
  }
  const manifesto = {
    id: '/',
    name: 'CLUBEFIT Academia In CESC',
    short_name: 'Clube Fit',
    description: 'Treinos, agenda e indicadores da CLUBEFIT Academia In CESC.',
    lang: 'pt-BR',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#050505',
    theme_color: '#050505',
    prefer_related_applications: false,
    icons: [
      { src: '/clubefit-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/clubefit-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/clubefit-icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
  return {
    name: 'clubefit-pwa',
    generateBundle() {
      for (const [nome, caminho] of Object.entries(icones)) {
        this.emitFile({ type: 'asset', fileName: nome, source: ler(caminho) })
      }
      this.emitFile({ type: 'asset', fileName: 'clubefit-manifest.json', source: JSON.stringify(manifesto) })
      this.emitFile({ type: 'asset', fileName: 'service-worker.js', source: ler('./src/pwa/service-worker.js') })
    },
    transformIndexHtml() {
      return [
        { tag: 'link', attrs: { rel: 'manifest', href: '/clubefit-manifest.json' }, injectTo: 'head-prepend' },
        { tag: 'link', attrs: { rel: 'icon', type: 'image/png', href: '/clubefit-icon-192.png' }, injectTo: 'head-prepend' },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/clubefit-apple-icon.png' }, injectTo: 'head-prepend' },
      ]
    },
  }
}

export default defineConfig({ plugins: [react(), pwa()] })
