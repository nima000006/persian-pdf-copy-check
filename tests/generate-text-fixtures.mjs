/** Regenerate the text-layer PDFs using Noto Naskh Arabic and Chromium. */
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const font = await readFile(process.env.NOTO_FONT || '/usr/share/fonts/truetype/noto/NotoNaskhArabic-Regular.ttf');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  for (const [name, phrase] of [
    ['browser-export', 'پیگیری درخواست'],
  ]) {
    await page.setContent(`<!doctype html><html lang="fa"><meta charset="utf-8">
      <style>@font-face{font-family:TestNoto;src:url(data:font/ttf;base64,${font.toString('base64')})}
      body{margin:2rem;font:26px TestNoto,serif}</style>
      <p dir="rtl">${phrase}</p></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: new URL(`./fixtures/${name}.pdf`, import.meta.url).pathname, format: 'A4' });
  }
} finally {
  await browser.close();
}
