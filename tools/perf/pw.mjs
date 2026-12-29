// playwright-core lives outside the repo (`npm i playwright-core` in a scratch dir); set PW_DIR to that dir.
import { createRequire } from 'node:module';
const req = createRequire((process.env.PW_DIR ?? process.cwd()) + '/');
export const { chromium } = req('playwright-core');
export const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const ARGS = ['--force_high_performance_gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'];
