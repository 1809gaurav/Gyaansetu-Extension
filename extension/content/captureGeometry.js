((root, factory) => {
  const geometry = factory();
  if (typeof module === 'object' && module.exports) module.exports = geometry;
  root.AED_CAPTURE_GEOMETRY = geometry;
})(globalThis, () => {
  const finitePositive = (value) => Number.isFinite(value) && value > 0;

  function positionFraction(value, axis) {
    const normalized = String(value || '50%').toLowerCase();
    if (normalized.endsWith('%')) return Number.parseFloat(normalized) / 100;
    if (axis === 'x') {
      if (normalized === 'left') return 0;
      if (normalized === 'right') return 1;
    } else {
      if (normalized === 'top') return 0;
      if (normalized === 'bottom') return 1;
    }
    return 0.5;
  }

  function calculateVideoCrop({
    elementRect,
    videoWidth,
    videoHeight,
    objectFit = 'contain',
    objectPosition = '50% 50%',
    viewportWidth,
    viewportHeight,
    screenshotWidth,
    screenshotHeight
  }) {
    if (!elementRect || !finitePositive(elementRect.width) || !finitePositive(elementRect.height)
      || !finitePositive(videoWidth) || !finitePositive(videoHeight)
      || !finitePositive(viewportWidth) || !finitePositive(viewportHeight)
      || !finitePositive(screenshotWidth) || !finitePositive(screenshotHeight)
      || !Number.isFinite(elementRect.x) || !Number.isFinite(elementRect.y)) return null;

    const [positionX = '50%', positionY = '50%'] = String(objectPosition).trim().split(/\s+/);
    const fit = ['contain', 'cover', 'none', 'scale-down', 'fill'].includes(objectFit) ? objectFit : 'contain';
    const scaleX = elementRect.width / videoWidth;
    const scaleY = elementRect.height / videoHeight;
    const scale = fit === 'cover'
      ? Math.max(scaleX, scaleY)
      : fit === 'none'
        ? 1
        : fit === 'scale-down'
          ? Math.min(1, scaleX, scaleY)
          : fit === 'contain'
            ? Math.min(scaleX, scaleY)
            : null;
    const contentWidth = fit === 'fill' ? elementRect.width : videoWidth * scale;
    const contentHeight = fit === 'fill' ? elementRect.height : videoHeight * scale;
    const contentX = elementRect.x + (elementRect.width - contentWidth) * positionFraction(positionX, 'x');
    const contentY = elementRect.y + (elementRect.height - contentHeight) * positionFraction(positionY, 'y');
    const left = Math.max(elementRect.x, contentX, 0);
    const top = Math.max(elementRect.y, contentY, 0);
    const right = Math.min(elementRect.x + elementRect.width, contentX + contentWidth, viewportWidth);
    const bottom = Math.min(elementRect.y + elementRect.height, contentY + contentHeight, viewportHeight);
    if (!(right > left && bottom > top)) return null;

    const pixelScaleX = screenshotWidth / viewportWidth;
    const pixelScaleY = screenshotHeight / viewportHeight;
    const pixelLeft = Math.max(0, Math.floor(left * pixelScaleX));
    const pixelTop = Math.max(0, Math.floor(top * pixelScaleY));
    const pixelRight = Math.min(screenshotWidth, Math.ceil(right * pixelScaleX));
    const pixelBottom = Math.min(screenshotHeight, Math.ceil(bottom * pixelScaleY));
    if (!(pixelRight > pixelLeft && pixelBottom > pixelTop)) return null;

    return {
      cssRect: { x: left, y: top, width: right - left, height: bottom - top },
      pixelRect: { x: pixelLeft, y: pixelTop, width: pixelRight - pixelLeft, height: pixelBottom - pixelTop },
      pixelScaleX,
      pixelScaleY
    };
  }

  return { calculateVideoCrop };
});
