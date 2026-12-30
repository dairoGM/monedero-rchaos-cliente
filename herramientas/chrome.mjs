import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const RUTAS = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
export function abrirChrome(args = []) {
  const executablePath = RUTAS.find((r) => r && existsSync(r));
  if (!executablePath) throw new Error('No encuentro Chrome: pon su ruta en la variable CHROME.');
  return puppeteer.launch({ executablePath, headless: true, args });
}
