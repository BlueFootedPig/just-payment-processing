import { resolve } from 'path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import dts from 'vite-plugin-dts';

export default defineConfig(({ mode }) => ({
  envPrefix: ['VITE_', 'REACT_APP_'],
  publicDir: false,
  plugins: [
    react(),
    dts({
      entryRoot: 'src',
      include: ['src/core.ts', 'src/react.ts', 'src/vite-env.d.ts', 'src/module.ts', 'src/lib.tsx', 'src/core', 'src/chains', 'src/adapters', 'src/Components/PaymentPopup', 'src/config', 'src/types', 'src/utils', 'src/localization'],
      exclude: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'src/setupTests.ts']
    })
  ],
  build: {
    emptyOutDir: mode !== 'adapters',
    lib: {
      entry: mode === 'adapters' ? { core: resolve(__dirname, 'src/core.ts'), react: resolve(__dirname, 'src/react.ts') } : resolve(__dirname, 'src/module.ts'),
      name: 'JustPaymentProcessing',
      formats: mode === 'adapters' ? ['es'] : ['es', 'umd'],
      cssFileName: 'just-payment-processing',
      fileName: (format, entryName) => mode === 'adapters' ? `${entryName}.js` : `just-payment-processing.${format}.js`
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react-dom/client'],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react-dom/client': 'ReactDOM'
        }
      }
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/setupTests.ts'
  }
}));
