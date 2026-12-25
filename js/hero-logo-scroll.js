/* ==========================================================================
   STiM OFFICIAL LOGO — SCROLL-LINKED BACKGROUND WATERMARK ANIMATION
   Smoothly transforms the Hero STiM crest into a large, subtle decorative
   background watermark behind page content as visitors scroll down.
   Pure GPU-composited transform & opacity, zero layout shift, respects
   prefers-reduced-motion.
   ========================================================================== */

(function () {
  'use strict';

  var watermark = document.getElementById('stim-scroll-watermark');
  var stage = document.getElementById('stim-scroll-watermark-stage');
  var heroCrest = document.querySelector('.hero-crest');

  if (!watermark || !stage || !heroCrest) return;

  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  var rafId = null;
  var crestBaseTop = 140;

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function measureCrest() {
    var rect = heroCrest.getBoundingClientRect();
    var scrollY = window.scrollY || window.pageYOffset || 0;
    crestBaseTop = rect.top + scrollY + rect.height * 0.5;
  }

  function resetForReducedMotion() {
    stage.style.opacity = '0';
    stage.style.transform = 'translate3d(-50%, -50%, 0) scale(0.2)';
    heroCrest.style.opacity = '';
    heroCrest.style.transform = '';
  }

  function update() {
    rafId = null;

    if (reducedMotionQuery && reducedMotionQuery.matches) {
      resetForReducedMotion();
      return;
    }

    var scrollY = window.scrollY || window.pageYOffset || 0;
    var vh = window.innerHeight || 800;
    var vw = window.innerWidth || 1280;

    // Total scroll distance over which the watermark emerges, expands, and fades out
    var animDistance = Math.max(1150, Math.min(1850, vh * 1.95));
    var progress = clamp(scrollY / animDistance, 0, 1);

    // Subtle handoff on the Hero crest itself as the user scrolls past the top
    var crestFade = smoothstep(0.01, 0.22, progress);
    if (scrollY <= 4) {
      heroCrest.style.opacity = '';
      heroCrest.style.transform = '';
    } else {
      heroCrest.style.opacity = String((1 - crestFade * 0.35).toFixed(3));
      heroCrest.style.transform = 'translate3d(0, ' + (crestFade * 10).toFixed(1) + 'px, 0) scale(' + (1 + crestFade * 0.06).toFixed(3) + ')';
    }

    if (progress <= 0.004 || progress >= 0.996) {
      stage.style.opacity = '0';
      return;
    }

    // Smooth cinematic scale: starts near crest size (~0.18) and expands to ~1.58x stage size
    var isCompact = vw < 640;
    var startScale = isCompact ? 0.20 : 0.16;
    var endScale = isCompact ? 1.35 : 1.56;
    var scaleEase = smoothstep(0, 0.78, progress);
    var scale = startScale + (endScale - startScale) * scaleEase;

    // Vertical position: starts at the Hero crest's Y center and glides toward viewport center with subtle parallax drift
    var startY = clamp(crestBaseTop, 96, vh * 0.32);
    var midY = vh * 0.50;
    var endY = vh * 0.56;
    var yMove = smoothstep(0, 0.45, progress);
    var yDrift = smoothstep(0.45, 1.0, progress);
    var currentY = startY + (midY - startY) * yMove + (endY - midY) * yDrift;

    // Subtle rotation for organic depth (barely perceptible, <= 4deg)
    var rotateDeg = (scaleEase - 0.15) * -3.5;

    // Opacity curve: emerges softly, peaks gently (~0.11 desktop / ~0.085 mobile), then dissolves into background
    var peakOpacity = isCompact ? 0.085 : 0.11;
    var fadeIn = smoothstep(0.01, 0.16, progress);
    var fadeOut = 1 - smoothstep(0.36, 0.96, progress);
    var opacity = peakOpacity * fadeIn * fadeOut;

    stage.style.opacity = opacity.toFixed(4);
    stage.style.transform =
      'translate3d(-50%, ' +
      currentY.toFixed(1) +
      'px, 0) translate3d(0, -50%, 0) scale(' +
      scale.toFixed(4) +
      ') rotate(' +
      rotateDeg.toFixed(2) +
      'deg)';
  }

  function scheduleUpdate() {
    if (rafId !== null) return;
    rafId = window.requestAnimationFrame(update);
  }

  function onResize() {
    measureCrest();
    scheduleUpdate();
  }

  measureCrest();
  update();

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });

  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', scheduleUpdate);
  }
})();
