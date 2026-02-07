/**
 * WhatsApp Web send (add-on). Usage:
 *   import { sendWhatsAppMessage } from './whatsapp.service.js';
 *   await sendWhatsAppMessage('91XXXXXXXXXX', 'Your message');
 */
import puppeteer from 'puppeteer';
import { mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import qrcode from 'qrcode-terminal';
import Jimp from 'jimp';
import jsQR from 'jsqr';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SESSION_DIR = join(__dirname, '.whatsapp-session');
const WA_URL = 'https://web.whatsapp.com';

let browser = null;
let page = null;
let initPromise = null;

function log(phone, message, success, err = null) {
  const ts = new Date().toISOString();
  const status = success ? 'success' : 'failure';
  console.log(`[WhatsApp] ${ts} | ${phone} | ${status} | ${message.slice(0, 50)}${message.length > 50 ? '...' : ''}${err ? ` | ${err.message}` : ''}`);
}

function normalizePhone(phone) {
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 10) return '91' + digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return '91' + digits.slice(-10);
}

async function showQrInTerminal(page) {
  const canvas = await page.$('canvas');
  if (!canvas) return false;
  const buf = await canvas.screenshot({ encoding: 'binary' });
  const image = await Jimp.read(Buffer.from(buf));
  const { data, width, height } = image.bitmap;
  const code = jsQR(new Uint8ClampedArray(data), width, height);
  if (code && code.data) {
    qrcode.generate(code.data, { small: true });
    return true;
  }
  return false;
}

async function ensureLoggedIn() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!existsSync(SESSION_DIR)) mkdirSync(SESSION_DIR, { recursive: true });
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      userDataDir: SESSION_DIR,
    });
    page = await browser.newPage();
    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );
    await page.goto(WA_URL, { waitUntil: 'networkidle2', timeout: 60000 });

    // Wait for either QR or logged-in (chat list / main panel)
    const loggedInSelector = '[data-testid="chat-list"], [data-testid="default-user"], #pane-side';
    const qrSelector = 'canvas';
    const loggedIn = await page.$(loggedInSelector).then(Boolean);
    if (loggedIn) return;

    for (let i = 0; i < 60; i++) {
      const hasQr = await page.$(qrSelector).then(Boolean);
      if (hasQr) {
        const shown = await showQrInTerminal(page);
        if (shown) console.log('Scan QR above with WhatsApp on your phone.');
      }
      const nowLogged = await page.$(loggedInSelector).then(Boolean);
      if (nowLogged) return;
      await new Promise((r) => setTimeout(r, 2000));
    }
    throw new Error('WhatsApp login timeout');
  })();
  return initPromise;
}

/**
 * Send a plain text WhatsApp message. Phone format: 91XXXXXXXXXX (or 10-digit Indian).
 */
export async function sendWhatsAppMessage(phone, message) {
  const normalized = normalizePhone(phone);
  try {
    await ensureLoggedIn();
    const sendUrl = `${WA_URL}/send?phone=${normalized.replace(/^91/, '')}&text=${encodeURIComponent(message)}`;
    await page.goto(sendUrl, { waitUntil: 'networkidle2', timeout: 30000 });

    const inputSelector = '[data-testid="compose-box-input"], [contenteditable="true"][data-tab="10"]';
    await page.waitForSelector(inputSelector, { timeout: 15000 });
    await page.click(inputSelector);
    await page.keyboard.type(message, { delay: 30 });
    const sendBtn = '[data-testid="send"], [data-icon="send"]';
    await page.waitForSelector(sendBtn, { timeout: 5000 }).catch(() => {});
    if (await page.$(sendBtn)) await page.click(sendBtn);
    else await page.keyboard.press('Enter');
    await new Promise((r) => setTimeout(r, 2000));

    log(normalized, message, true);
    return { ok: true };
  } catch (err) {
    log(normalized, message, false, err);
    return { ok: false };
  }
}

export async function closeWhatsApp() {
  if (browser) {
    await browser.close();
    browser = null;
    page = null;
    initPromise = null;
  }
}
