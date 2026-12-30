const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require('playwright');
const test = require('node:test');

const extensionRoot = join(__dirname, '..');
const fixture = readFile(join(__dirname, 'fixtures', 'read-screen.html'), 'utf8');
let browser;

test.before(async () => {
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
});

async function setupReadScreen(target) {
  await target.addScriptTag({ path: join(extensionRoot, 'content', 'captureGeometry.js') });
  await target.addScriptTag({ path: join(extensionRoot, 'content', 'core.js') });
  await target.addScriptTag({ path: join(extensionRoot, 'content', 'modules', 'readScreen.js') });
  await target.evaluate(() => {
    window.AED.settings = { speechLang: 'en-IN' };
    window.AED.getPrimaryVideo = () => document.querySelector('video');
    window.AED.say = () => {};
    window.AED.announce = () => {};
    window.AED.speak = () => {};
    window.AED.sendBG = async (message) => {
      if (message.type !== 'READ_SCREEN') throw new Error(`Unexpected message: ${message.type}`);
      const bytes = Uint8Array.from(atob(message.imageBase64), (character) => character.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
      window.mockApiCapture = {
        message,
        width: bitmap.width,
        height: bitmap.height,
        dataUrl: `data:image/jpeg;base64,${message.imageBase64}`
      };
      bitmap.close();
      return {
        text: 'x squared plus 2x equals 0',
        spokenText: 'x squared plus 2x equals zero',
        previewImageBase64: message.imageBase64,
        capture: {
          path: 'video-frame',
          width: message.imageWidth,
          height: message.imageHeight,
          sizeBytes: message.imageSizeBytes,
          cropRect: message.cropRect
        }
      };
    };
  });
}

async function preparePage(page) {
  await page.setContent(await fixture);
  await page.waitForFunction(() => {
    const video = document.querySelector('video');
    return video.readyState >= 2 && video.videoWidth === 640;
  });
  await setupReadScreen(page);
  await page.evaluate(async () => {
    window.AED.showPanel({ title: 'Old result', text: 'Text read from the screen' });
    window.AED.toast('Old toast');
    await window.AED.modules.readScreen.run();
  });
  await page.waitForFunction(() => !!window.mockApiCapture);
}

test('Read Screen sends only the video frame, not surrounding page text or extension UI', async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  try {
    await preparePage(page);
    const result = await page.evaluate(() => ({
      sentWidth: window.mockApiCapture.width,
      sentHeight: window.mockApiCapture.height,
      sourceWidth: document.querySelector('video').videoWidth,
      sourceHeight: document.querySelector('video').videoHeight,
      disclosure: document.querySelector('.aed-panel-capture summary')?.textContent,
      preview: document.querySelector('.aed-panel-capture img')?.src,
      oldPanelExists: [...document.querySelectorAll('.aed-panel')].some((panel) => panel.textContent.includes('Old result')),
      sentPreview: window.mockApiCapture.dataUrl
    }));
    assert.deepEqual([result.sentWidth, result.sentHeight], [640, 360]);
    assert.deepEqual([result.sentWidth, result.sentHeight], [result.sourceWidth, result.sourceHeight]);
    assert.equal(result.disclosure, 'Show what was sent');
    assert.match(result.preview, /^data:image\/jpeg;base64,/);
    assert.equal(result.oldPanelExists, false);
    assert.equal(result.preview, result.sentPreview);
    assert.equal(await page.locator('.aed-panel-capture').evaluate((element) => element.open), false);
  } finally {
    await page.close();
  }
});

test('Read Screen in an iframe sends the iframe video frame only', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent('<h1>Top page title</h1><iframe id="lesson-frame" width="720" height="600"></iframe>');
    await page.locator('#lesson-frame').evaluate((frame, html) => { frame.srcdoc = html; }, await fixture);
    const child = page.frames().find((frame) => frame !== page.mainFrame());
    await child.waitForFunction(() => {
      const video = document.querySelector('video');
      return video.readyState >= 2 && video.videoWidth === 640;
    });
    await setupReadScreen(page.mainFrame());
    await setupReadScreen(child);
    const topRect = await child.evaluate(async () => window.AED.topFrameRect(window.AED.videoGeometry(document.querySelector('video')).elementRect));
    assert.ok(topRect.rect.x > 0 && topRect.rect.y > 0);
    await child.evaluate(async () => {
      window.AED.showPanel({ title: 'Old result', text: 'Text read from the screen' });
      window.AED.toast('Old toast');
      await window.AED.modules.readScreen.run();
    });
    await child.waitForFunction(() => !!window.mockApiCapture);
    const result = await child.evaluate(() => ({
      width: window.mockApiCapture.width,
      height: window.mockApiCapture.height,
      videoWidth: document.querySelector('video').videoWidth,
      videoHeight: document.querySelector('video').videoHeight
    }));
    assert.deepEqual([result.width, result.height], [640, 360]);
    assert.deepEqual([result.width, result.height], [result.videoWidth, result.videoHeight]);
  } finally {
    await page.close();
  }
});

test('video geometry reaches the top through one nested iframe', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent('<iframe id="outer" width="800" height="700" style="margin:70px 0 0 90px"></iframe>');
    await page.locator('#outer').evaluate((frame) => {
      frame.srcdoc = '<iframe id="inner" width="720" height="600" style="margin:40px 0 0 55px"></iframe>';
    });
    const outer = page.frames().find((frame) => frame !== page.mainFrame());
    await outer.waitForSelector('#inner');
    await outer.evaluate((html) => { document.querySelector('#inner').srcdoc = html; }, await fixture);
    await page.waitForFunction(() =>
      document.querySelector('#outer')?.contentDocument?.querySelector('#inner')?.contentDocument?.readyState === 'complete'
    );
    const frames = page.frames();
    const nested = frames[2];
    await nested.waitForFunction(() => {
      const video = document.querySelector('video');
      return video.readyState >= 2 && video.videoWidth === 640;
    });
    await setupReadScreen(page.mainFrame());
    await setupReadScreen(outer);
    await setupReadScreen(nested);
    const topRect = await nested.evaluate(async () => window.AED.topFrameRect(window.AED.videoGeometry(document.querySelector('video')).elementRect));
    assert.ok(topRect.rect.x > 90);
    assert.ok(topRect.rect.y > 70);
    assert.equal(topRect.viewportWidth, await page.evaluate(() => window.innerWidth));
  } finally {
    await page.close();
  }
});

test('Read Screen retains video-only dimensions with DPR 2 and 125 percent page zoom', async () => {
  const context = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  try {
    await preparePage(page);
    await page.addStyleTag({ content: 'body { zoom: 1.25; }' });
    const result = await page.evaluate(() => ({
      dpr: window.devicePixelRatio,
      zoom: getComputedStyle(document.body).zoom,
      width: window.mockApiCapture.width,
      height: window.mockApiCapture.height
    }));
    assert.equal(result.dpr, 2);
    assert.equal(result.zoom, '1.25');
    assert.deepEqual([result.width, result.height], [640, 360]);
  } finally {
    await context.close();
  }
});

test('screenshot crop math maps iframe letterboxing to the captured viewport', async () => {
  const page = await browser.newPage();
  try {
    await page.addScriptTag({ path: join(extensionRoot, 'content', 'captureGeometry.js') });
    const crop = await page.evaluate(() => window.AED_CAPTURE_GEOMETRY.calculateVideoCrop({
      elementRect: { x: 200, y: 100, width: 640, height: 480 },
      videoWidth: 1280,
      videoHeight: 720,
      objectFit: 'contain',
      objectPosition: '50% 50%',
      viewportWidth: 1280,
      viewportHeight: 720,
      screenshotWidth: 2560,
      screenshotHeight: 1440
    }));
    assert.deepEqual(crop.pixelRect, { x: 400, y: 320, width: 1280, height: 720 });
  } finally {
    await page.close();
  }
});
