import process from 'node:process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        id: './',
        name: 'Рабочее время',
        short_name: 'Время',
        description: 'Простой учёт рабочего времени',
        lang: 'ru',
        start_url: '.',
        display: 'standalone',
        background_color: '#f2f4f7',
        theme_color: '#047857',
        categories: ['productivity', 'utilities'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        screenshots: [
          {
            src: 'screenshots/today.png',
            sizes: '860x1800',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Экран «Сегодня»: таймер и кнопки «Пришёл», «Обед», «Ушёл»',
          },
          {
            src: 'screenshots/stats.png',
            sizes: '860x1800',
            type: 'image/png',
            form_factor: 'narrow',
            label: 'Статистика за неделю с нормой и переработкой',
          },
        ],
        shortcuts: [
          {
            name: 'Сегодня',
            short_name: 'Сегодня',
            description: 'Отметить приход, обед и уход',
            url: './#today',
            icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'История',
            short_name: 'История',
            description: 'Записи по дням',
            url: './#history',
            icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Статистика',
            short_name: 'Статистика',
            description: 'Сводка и переработки',
            url: './#stats',
            icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
    }),
  ],
});
