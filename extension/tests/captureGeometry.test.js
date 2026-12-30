const assert = require('node:assert/strict');
const { calculateVideoCrop } = require('../content/captureGeometry.js');
const test = require('node:test');

const defaults = {
  elementRect: { x: 100, y: 50, width: 640, height: 360 },
  videoWidth: 1280,
  videoHeight: 720,
  viewportWidth: 1280,
  viewportHeight: 720,
  screenshotWidth: 1280,
  screenshotHeight: 720
};

test('contain fit excludes letterbox bars from the screenshot crop', () => {
  const crop = calculateVideoCrop({
    ...defaults,
    elementRect: { x: 100, y: 50, width: 640, height: 480 }
  });
  assert.deepEqual(crop.cssRect, { x: 100, y: 110, width: 640, height: 360 });
  assert.deepEqual(crop.pixelRect, { x: 100, y: 110, width: 640, height: 360 });
});

test('screenshot scale follows actual screenshot and viewport dimensions at DPR 2', () => {
  const crop = calculateVideoCrop({
    ...defaults,
    screenshotWidth: 2560,
    screenshotHeight: 1440
  });
  assert.deepEqual(crop.pixelRect, { x: 200, y: 100, width: 1280, height: 720 });
});

test('screenshot scale follows browser zoom instead of assuming DPR', () => {
  const crop = calculateVideoCrop({
    ...defaults,
    viewportWidth: 1024,
    viewportHeight: 576,
    screenshotWidth: 1280,
    screenshotHeight: 720
  });
  assert.deepEqual(crop.pixelRect, { x: 125, y: 62, width: 800, height: 451 });
});

test('cover fit clips the displayed media to the element viewport', () => {
  const crop = calculateVideoCrop({
    ...defaults,
    elementRect: { x: 20, y: 30, width: 640, height: 480 },
    objectFit: 'cover'
  });
  assert.deepEqual(crop.cssRect, { x: 20, y: 30, width: 640, height: 480 });
});

test('object-position offsets letterboxed content correctly', () => {
  const crop = calculateVideoCrop({
    ...defaults,
    elementRect: { x: 100, y: 50, width: 640, height: 480 },
    objectPosition: 'left top'
  });
  assert.deepEqual(crop.cssRect, { x: 100, y: 50, width: 640, height: 360 });
});

test('edge cases never turn an invalid video rectangle into a full-tab crop', () => {
  assert.equal(calculateVideoCrop({ ...defaults, elementRect: null }), null);
  assert.equal(calculateVideoCrop({ ...defaults, videoWidth: 0 }), null);
  assert.equal(calculateVideoCrop({ ...defaults, screenshotWidth: 0 }), null);
  assert.equal(calculateVideoCrop({
    ...defaults,
    elementRect: { x: 1400, y: 900, width: 50, height: 50 }
  }), null);
});
