// ui.js — DOM-based floating UI
import {
  playAnimation,
  pauseAnimation,
  resumeAnimation,
  resetAnimation,
  getClipNames,
  getCurrentClipName,
  getIsPaused,
  resetMovementState,
} from './animation.js';
import { resetCamera } from './controls.js';

let fpsElement = null;
let polyElement = null;
let currentAnimElement = null;
let animSelect = null;

// FPS tracking
let frameCount = 0;
let lastFpsTime = 0;
let currentFps = 0;

/**
 * Initialize the UI: wire up buttons, populate animation dropdown.
 */
export function initUI(camera, clipNames, polygonCount) {
  fpsElement = document.getElementById('fps-counter');
  polyElement = document.getElementById('poly-count');
  currentAnimElement = document.getElementById('current-anim');
  animSelect = document.getElementById('animation-select');

  // ─── Polygon count ─────────────────────────────────────────────
  if (polyElement) {
    polyElement.textContent = formatNumber(polygonCount);
  }

  // ─── Populate animation dropdown ───────────────────────────────
  if (animSelect && clipNames.length > 0) {
    animSelect.innerHTML = '';
    clipNames.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = formatAnimName(name);
      animSelect.appendChild(opt);
    });

    // Select the currently playing animation
    const current = getCurrentClipName();
    if (current) animSelect.value = current;

    animSelect.addEventListener('change', () => {
      resetMovementState(); // Allow manual override
      playAnimation(animSelect.value);
    });
  }

  // ─── Button handlers ───────────────────────────────────────────
  document.getElementById('btn-play')?.addEventListener('click', () => {
    if (getIsPaused()) {
      resumeAnimation();
    } else {
      // Play the currently selected animation
      const selected = animSelect?.value;
      if (selected) playAnimation(selected);
    }
  });

  document.getElementById('btn-pause')?.addEventListener('click', () => {
    pauseAnimation();
  });

  document.getElementById('btn-reset-anim')?.addEventListener('click', () => {
    resetAnimation();
  });

  document.getElementById('btn-reset-camera')?.addEventListener('click', () => {
    resetCamera(camera);
  });

  // ─── Show UI panels ───────────────────────────────────────────
  showPanels();
}

/**
 * Update UI each frame (FPS counter, current animation name).
 */
export function updateUI(timestamp) {
  // FPS calculation
  frameCount++;
  if (timestamp - lastFpsTime >= 1000) {
    currentFps = frameCount;
    frameCount = 0;
    lastFpsTime = timestamp;

    if (fpsElement) {
      fpsElement.textContent = currentFps;
    }
  }

  // Current animation
  if (currentAnimElement) {
    const name = getCurrentClipName();
    currentAnimElement.textContent = formatAnimName(name);
  }
}

/**
 * Update loading progress bar.
 */
export function updateLoadingProgress(percent) {
  const bar = document.getElementById('loading-bar');
  const percentText = document.getElementById('loading-percent');

  if (bar) bar.style.width = `${Math.min(percent, 100)}%`;
  if (percentText) percentText.textContent = `${Math.round(percent)}%`;
}

/**
 * Hide the loading screen with a fade-out effect and reveal UI.
 */
export function hideLoadingScreen() {
  const overlay = document.getElementById('loading-screen');
  if (overlay) {
    overlay.style.opacity = '0';
    setTimeout(() => {
      overlay.style.display = 'none';
      
      // Show UI panels
      document.getElementById('ui-top-left')?.classList.remove('hidden');
      document.getElementById('ui-bottom-left')?.classList.remove('hidden');
      document.getElementById('ui-bottom-right')?.classList.remove('hidden');
      document.getElementById('ui-bottom-gallery')?.classList.remove('hidden');
    }, 800); // match CSS transition duration
  }
}

// ─── Internal helpers ────────────────────────────────────────────

function showPanels() {
  ['ui-top-left', 'ui-bottom-left', 'ui-bottom-right', 'ui-bottom-gallery'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove('hidden');
      // Trigger reflow for transition
      void el.offsetHeight;
      el.classList.add('visible');
    }
  });
}

function formatNumber(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return String(n);
}

function formatAnimName(name) {
  if (!name) return 'None';
  // Clean up common prefixes and make readable
  return name
    .replace(/^mixamo\.com\|/i, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
}
