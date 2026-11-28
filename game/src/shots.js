// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from
// a fresh world for a fixed number of steps, steered by a simple autopilot (jump when an obstacle
// is close enough to reach and the turkey is on the ground; double-jump when the first jump
// still leaves it short), so the frame is what a short game really looks like and the same seed
// always gives the same frame. The play scene's pilot jumps in time; the end scene's jumps late,
// so it is caught out once the farm speeds up, as a hurried player is.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks for an obstacle: far for play, near for end. */
const HORIZON_PLAY = 0.9;
const HORIZON_END = 0.45;

/** True when an obstacle will reach the turkey within `horizon` seconds if it stays grounded. */
function obstacleAhead(state, horizon) {
  const player = state.player;
  const reach = state.speed * horizon;
  for (let index = 0; index < state.obstacles.length; index += 1) {
    const item = state.obstacles[index];
    if (!item.active) continue;
    const gap = item.x - (player.x + player.width);
    if (gap >= 0 && gap <= reach) return item;
  }
  return null;
}

function autopilot(state, horizon) {
  const player = state.player;
  const item = obstacleAhead(state, horizon);
  if (item === null) return false;
  // Jump when the obstacle is about a third of a second away; double-jump if already airborne
  // and still short of clearing a tall one.
  const gap = item.x - (player.x + player.width);
  if (player.onGround) return gap < state.speed * 0.32;
  return player.jumps < 2 && player.vy > 0 && gap < 150 && item.height > 55;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, false, true, true);
    return { screen: SCREEN_TITLE, best: 1250 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    const jump = autopilot(world.state, horizon);
    // Hold the jump key while airborne: a one-frame press would cut the jump short.
    const hold = jump || !world.state.player.onGround;
    if (world.step(STEP, jump, hold, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0 || world.state.escaped;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
