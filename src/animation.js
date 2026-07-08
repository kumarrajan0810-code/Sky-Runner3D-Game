// animation.js — AnimationMixer with smooth crossfade + movement-driven switching
import * as THREE from 'three';

let mixer = null;
let currentAction = null;
let clipMap = new Map();
let clipNames = [];
let currentClipName = 'None';
let isPaused = false;
let onFinishedCallback = null;

// Movement animation mapping (resolved at init)
let movementClips = {
  idle: null,
  walk: null,
  run: null,
};
let lastMovementState = 'idle';

/**
 * Initialize the animation system with a model and its clips.
 */
export function initAnimations(model, clips) {
  if (!model || !clips || clips.length === 0) {
    console.warn('No animations to initialize');
    return [];
  }

  mixer = new THREE.AnimationMixer(model);
  
  // Add finished event listener for one-shot animations
  mixer.addEventListener('finished', (e) => {
    if (e.action === currentAction && onFinishedCallback) {
      onFinishedCallback(currentClipName);
    }
  });

  clipMap.clear();
  clipNames = [];

  clips.forEach((clip) => {
    const name = clip.name || `Clip_${clipNames.length}`;
    clipMap.set(name, clip);
    clipNames.push(name);
  });

  console.log('Animation clips:', clipNames);

  // ─── Resolve movement clips (fuzzy match) ────────────────────
  movementClips.idle = findClipByKeywordList(['idle', 'stand', 'breathe', 'wait']);
  movementClips.walk = findClipByKeywordList(['walk', 'trot', 'stroll']);
  movementClips.run = findClipByKeywordList(['run', 'sprint', 'jog', 'gallop', 'fast']);

  // Fallbacks: if walk not found, use run for walk (slowed). If run not found, use walk (sped up).
  if (!movementClips.walk && movementClips.run) movementClips.walk = movementClips.run;
  if (!movementClips.run && movementClips.walk) movementClips.run = movementClips.walk;

  console.log('Movement clips resolved:', {
    idle: movementClips.idle,
    walk: movementClips.walk,
    run: movementClips.run,
  });

  // Auto-play idle or first animation
  const idleClip = movementClips.idle || findIdleClip();
  if (idleClip) {
    playAnimation(idleClip);
  }

  return clipNames;
}

/**
 * Play an animation by name with smooth crossfade.
 * Safe to call every frame — won't reset if already playing.
 */
export function playAnimation(name, fadeTime = 0.4, options = {}) {
  if (!mixer) return;

  const clip = clipMap.get(name);
  if (!clip) {
    console.warn(`Animation "${name}" not found`);
    return;
  }

  const newAction = mixer.clipAction(clip);
  const loop = options.loop !== false;

  // CRITICAL: Don't reset if this action is already running
  // (per game-patterns guide — resetting a running action causes frame freezing)
  if (currentAction === newAction) {
    if (!newAction.isRunning()) {
      newAction.play();
    }
    return;
  }

  if (currentAction) {
    // Smooth crossfade
    newAction.reset();
    newAction.setEffectiveTimeScale(1);
    newAction.setEffectiveWeight(1);
    newAction.clampWhenFinished = !loop;
    newAction.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce;
    newAction.enabled = true;
    newAction.paused = false;

    currentAction.crossFadeTo(newAction, fadeTime, true);
    newAction.play();
  } else {
    newAction.reset();
    newAction.setEffectiveTimeScale(1);
    newAction.setEffectiveWeight(1);
    newAction.clampWhenFinished = !loop;
    newAction.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce;
    newAction.play();
  }

  currentAction = newAction;
  currentClipName = name;
  isPaused = false;
}

/**
 * Get the duration of an animation clip in seconds.
 */
export function getClipDuration(name) {
  const clip = clipMap.get(name);
  return clip ? clip.duration : null;
}

/**
 * Set a callback for when one-shot animations finish.
 */
export function setAnimationFinishedCallback(cb) {
  onFinishedCallback = cb;
}

/**
 * Set animation based on movement state ('idle', 'walk', 'run').
 * Called every frame from the game loop — safe, won't stutter.
 */
export function setMovementAnimation(movementState) {
  const clipName = movementClips[movementState];
  if (!clipName) return;

  // Only switch if movement state actually changed
  if (movementState === lastMovementState) return;
  lastMovementState = movementState;

  // Use faster crossfade for movement transitions
  const fadeTime = movementState === 'idle' ? 0.35 : 0.2;
  playAnimation(clipName, fadeTime);
}

/**
 * Pause the current animation.
 */
export function pauseAnimation() {
  if (currentAction) {
    currentAction.paused = true;
    isPaused = true;
  }
}

/**
 * Resume the current animation.
 */
export function resumeAnimation() {
  if (currentAction) {
    currentAction.paused = false;
    isPaused = false;
  }
}

/**
 * Reset the current animation to the beginning.
 */
export function resetAnimation() {
  if (currentAction) {
    currentAction.reset();
    currentAction.play();
    isPaused = false;
  }
}

/**
 * Toggle pause/play.
 */
export function togglePause() {
  if (isPaused) {
    resumeAnimation();
  } else {
    pauseAnimation();
  }
}

/**
 * Update the mixer each frame.
 */
export function updateAnimations(delta) {
  if (mixer) {
    mixer.update(delta);
  }
}

/**
 * Get all clip names.
 */
export function getClipNames() {
  return clipNames;
}

/**
 * Get the current playing clip name.
 */
export function getCurrentClipName() {
  return currentClipName;
}

/**
 * Get whether animation is paused.
 */
export function getIsPaused() {
  return isPaused;
}

/**
 * Reset the movement state tracker (e.g. after manual dropdown selection).
 */
export function resetMovementState() {
  lastMovementState = '__manual__';
}

// ─── Internal helpers ────────────────────────────────────────────

function findIdleClip() {
  for (const name of clipNames) {
    if (name.toLowerCase().includes('idle')) return name;
  }
  return clipNames.length > 0 ? clipNames[0] : null;
}

/**
 * Find a clip name matching any of the given keywords (case-insensitive).
 * Filters out death/die clips to avoid accidental matches.
 */
export function findClipByKeywordList(keywords) {
  for (const keyword of keywords) {
    for (const name of clipNames) {
      const lower = name.toLowerCase();
      // Skip death animations
      if (lower.includes('death') || lower.includes('die') || lower.includes('dead')) continue;
      if (lower.includes(keyword)) return name;
    }
  }
  return null;
}
