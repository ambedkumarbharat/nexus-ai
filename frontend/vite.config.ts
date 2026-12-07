import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  server: {
  proxy: {
    '/api': {
      target: 'http://localhost:5678',
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api/, '/webhook'),
    },
  },
},
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
})
