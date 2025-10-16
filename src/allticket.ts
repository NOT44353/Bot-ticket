import { chromium, Page, Route } from 'playwright';
import { assertMinimalConfig, loadConfig } from './config';

async function waitForClickable(page: Page, selector: string, timeoutMs = 30000) {
  await page.waitForSelector(selector, { state: 'visible', timeout: timeoutMs });
  await page.waitForSelector(selector, { state: 'attached', timeout: timeoutMs });
}

async function main() {
  const cfg = loadConfig();
  assertMinimalConfig(cfg);

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  if (cfg.blockHeavyResources) {
    await context.route('**/*', async (route: Route) => {
      const req = route.request();
      const type = req.resourceType();
      if (['image', 'media', 'font'].includes(type)) {
        return route.abort();
      }
      return route.continue();
    });
  }
  const page = await context.newPage();

  console.log('Opening event:', cfg.eventUrl.replace(/\?.*$/, ''));
  await page.goto(cfg.eventUrl, { waitUntil: 'domcontentloaded' });

  // NOTE: โฟลว์จริงของ All Ticket อาจเปลี่ยน UI/selector ได้ตลอดเวลา
  // ด้านล่างเป็นโครงกึ่งอัตโนมัติ: ช่วยคลิก/รอองค์ประกอบ, ไม่ข้ามคิว, ไม่แก้ CAPTCHA

  // 1) เข้าสู่ระบบถ้าจำเป็น
  if (page.url().includes('login')) {
    console.log('Login page detected, filling credentials');
    await page.fill('input[type="email"], input[name="email"]', cfg.email);
    await page.fill('input[type="password"], input[name="password"]', cfg.password);
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle' }),
      page.click('button[type="submit"], button:has-text("Login"), button:has-text("เข้าสู่ระบบ")')
    ]);
  }

  // 2) รอเปิดขาย / ปุ่มซื้อ / เลือกรอบ
  const buyButtonSelectors = [
    'button:has-text("ซื้อบัตร")',
    'button:has-text("Buy")',
    'a:has-text("Buy")',
    'a:has-text("ซื้อบัตร")'
  ];

  let clicked = false;
  const pollInterval = cfg.autoPollBuyMs ?? 1000;
  const maxWait = cfg.autoBuyMaxWaitMs ?? 10 * 60 * 1000;
  const start = Date.now();
  console.log(`Looking for buy button (poll=${pollInterval}ms, maxWait=${maxWait}ms)...`);
  while (!clicked && Date.now() - start < maxWait) {
    for (const sel of buyButtonSelectors) {
      const el = await page.$(sel);
      if (el) {
        try {
          await el.click({ timeout: 500 });
          clicked = true;
          break;
        } catch {}
      }
    }
    if (!clicked) await page.waitForTimeout(pollInterval);
  }
  if (!clicked) {
    throw new Error('Timed out waiting for buy button');
  }

  // 3) เลือกโซน/ที่นั่งอย่างง่าย (ถ้ามีหน้าเลือกโซน)
  // ปล่อยให้ผู้ใช้คลิกเองได้ แต่สคริปต์จะช่วยรอและยืนยันปุ่มถัดไป
  const nextSelectors = [
    'button:has-text("Next")',
    'button:has-text("ถัดไป")',
    'button:has-text("Confirm")',
    'button:has-text("ยืนยัน")'
  ];
  if (cfg.autoAdvance) {
    for (const s of nextSelectors) {
      const el = await page.$(s);
      if (el) {
        try { await el.click({ timeout: 300 }); } catch {}
      }
    }
  }

  // 3.5) เลือกโซน/ที่นั่งอย่างง่ายด้วยคีย์เวิร์ด/ราคา ถ้ามีข้อมูล
  if (cfg.seatKeywords || typeof cfg.seatMaxPrice === 'number') {
    try {
      // ตัวอย่างทั่วไป: ค้นหา card/row ที่มีข้อความราคาและชื่อโซน
      const seatItems = await page.$$('button, a, div');
      for (const item of seatItems) {
        const txt = ((await item.textContent()) || '').toLowerCase();
        let ok = true;
        if (cfg.seatKeywords && cfg.seatKeywords.length > 0) {
          ok = cfg.seatKeywords.some(k => txt.includes(k.toLowerCase()));
        }
        if (ok && typeof cfg.seatMaxPrice === 'number') {
          const priceMatch = txt.replace(/[,\s]/g, '').match(/(\d{2,})/);
          if (priceMatch) {
            const price = Number(priceMatch[1]);
            if (Number.isFinite(price) && price > cfg.seatMaxPrice) ok = false;
          }
        }
        if (ok) {
          try { await item.click({ timeout: 200 }); break; } catch {}
        }
      }
    } catch {}
  }

  // 4) หน้าชำระเงิน: กรอกบางส่วนถ้าคอนฟิกไว้ (จะไม่เก็บ/แสดงเลขบัตรเต็ม) 
  if (cfg.cardHolderName) {
    const holderSel = 'input[name="cardholder"], input[autocomplete="cc-name"]';
    if (await page.$(holderSel)) await page.fill(holderSel, cfg.cardHolderName);
  }
  if (cfg.expMonth) {
    const mSel = 'input[name="exp-month"], input[autocomplete="cc-exp-month"], select[name*="month"]';
    if (await page.$(mSel)) await page.fill(mSel, cfg.expMonth);
  }
  if (cfg.expYear) {
    const ySel = 'input[name="exp-year"], input[autocomplete="cc-exp-year"], select[name*="year"]';
    if (await page.$(ySel)) await page.fill(ySel, cfg.expYear);
  }
  if (cfg.cvv) {
    const cvvSel = 'input[name="cvc"], input[name="cvv"], input[autocomplete="cc-csc"]';
    if (await page.$(cvvSel)) await page.fill(cvvSel, cfg.cvv);
  }

  console.log('Manual steps may still be required (seat selection, captcha, 3DS).');
  console.log('Keep the window focused; script will not bypass queue/captcha.');

  // คงหน้าไว้ให้ผู้ใช้ทำขั้นตอนที่เหลือ
  await page.waitForTimeout(30 * 60 * 1000);

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});


