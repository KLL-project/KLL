import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests', testMatch: '**/*.spec.ts', timeout: 20000, workers: 1, use: { baseURL: 'http://127.0.0.1:5000', headless: true, viewport: { width: 1366, height: 768 }, launchOptions: process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } : {} }, reporter: [['list']] });
