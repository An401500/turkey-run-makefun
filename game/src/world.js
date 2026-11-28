// The game's rules and state, with no drawing and no browser in it: the turkey runs in place
// while the farm scrolls past, jumping fences, hay bales, pumpkins, knives and ovens, catching
// corn, golden feathers and pie, with the farmer closing in behind on every hit. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound. Nothing here allocates after createWorld returns.
import {
  CORN, ESCAPE_METRES, FARMER, FEATHER, FIELD, OBSTACLES, OBSTACLE_KINDS, PIE,
  PLAYER, POOL_SIZE, PARTICLE_POOL, PX_PER_METRE, RUN, SCORE, SPAWN,
} from './config.js';

export const KIND_OBSTACLE = 0;
export const KIND_CORN = 1;
export const KIND_FEATHER = 2;
export const KIND_PIE = 3;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_PIE = 8;
export const EVENT_OVER = 16;
export const EVENT_ESCAPED = 32;
export const EVENT_LEVEL = 64;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** A forgiving collision box: the turkey's feet and beak may graze an obstacle's edge. */
function hitBox(entity, shrinkX, shrinkTop) {
  return {
    x: entity.x + shrinkX,
    y: entity.y + shrinkTop,
    width: entity.width - shrinkX * 2,
    height: entity.height - shrinkTop,
  };
}

export function createWorld(random) {
  const player = {
    x: PLAYER.x, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height,
    vy: 0, onGround: true, jumps: 0, invulnerable: 0, featherTime: 0,
  };
  const obstacles = [];
  const pickups = [];
  const particles = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({ active: false, kind: 'fence', x: 0, y: 0, width: 0, height: 0, passed: false });
    pickups.push({ active: false, kind: KIND_CORN, x: 0, y: 0, size: 0, bob: 0 });
  }
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 0, color: 0 });
  }
  const state = {
    player, obstacles, pickups, particles,
    score: 0, bonus: 0, lives: PLAYER.lives, level: 1, elapsed: 0,
    distance: 0, scrollX: 0, speed: RUN.speed0, farmerGap: FARMER.gap0,
    escaped: false, over: false,
    obstacleTimer: 1.0, cornTimer: 1.4, featherTimer: FEATHER.interval, pieTimer: PIE.interval,
    dustTimer: 0, leafTimer: 0, runPhase: 0,
  };

  function reset() {
    player.y = FIELD.groundY - PLAYER.height;
    player.vy = 0;
    player.onGround = true;
    player.jumps = 0;
    player.invulnerable = 0;
    player.featherTime = 0;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    for (const item of particles) item.active = false;
    state.score = 0;
    state.bonus = 0;
    state.lives = PLAYER.lives;
    state.level = 1;
    state.elapsed = 0;
    state.distance = 0;
    state.scrollX = 0;
    state.speed = RUN.speed0;
    state.farmerGap = FARMER.gap0;
    state.escaped = false;
    state.over = false;
    state.obstacleTimer = 1.0;
    state.cornTimer = 1.4;
    state.featherTimer = FEATHER.interval;
    state.pieTimer = PIE.interval;
    state.dustTimer = 0;
    state.leafTimer = 0;
    state.runPhase = 0;
  }

  function freeObstacle() {
    for (let index = 0; index < obstacles.length; index += 1) {
      if (!obstacles[index].active) return obstacles[index];
    }
    return null;
  }

  function freePickup() {
    for (let index = 0; index < pickups.length; index += 1) {
      if (!pickups[index].active) return pickups[index];
    }
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  function spawnParticle(kind, x, y, vx, vy, life, size, color) {
    const particle = freeParticle();
    if (particle === null) return;
    particle.active = true;
    particle.kind = kind;
    particle.x = x;
    particle.y = y;
    particle.vx = vx;
    particle.vy = vy;
    particle.life = life;
    particle.maxLife = life;
    particle.size = size;
    particle.color = color;
  }

  function pickKind() {
    let total = 0;
    for (const kind of OBSTACLE_KINDS) total += OBSTACLES[kind].weight;
    let roll = random() * total;
    for (const kind of OBSTACLE_KINDS) {
      roll -= OBSTACLES[kind].weight;
      if (roll <= 0) return kind;
    }
    return 'fence';
  }

  function placeObstacle(kind, x) {
    const spec = OBSTACLES[kind];
    const item = freeObstacle();
    if (item === null) return null;
    item.active = true;
    item.kind = kind;
    item.width = spec.width;
    item.height = spec.height;
    item.x = x;
    item.y = FIELD.groundY - spec.height;
    item.passed = false;
    return item;
  }

  function spawnObstacleGroup() {
    const kind = pickKind();
    const first = placeObstacle(kind, FIELD.width + 60);
    if (first === null) return;
    if (random() < SPAWN.pairChance) {
      const secondKind = pickKind();
      const gap = 200 + random() * 120;
      placeObstacle(secondKind, first.x + first.width + gap);
    }
    if (random() < SPAWN.cornChance) {
      spawnCornArc(first.x + first.width / 2 - 54, FIELD.groundY - first.height - 120);
    }
  }

  function spawnCornArc(centreX, topY) {
    for (let index = 0; index < CORN.arc; index += 1) {
      const cob = freePickup();
      if (cob === null) return;
      const t = index / (CORN.arc - 1);
      cob.active = true;
      cob.kind = KIND_CORN;
      cob.size = CORN.size;
      cob.x = centreX + index * 38;
      cob.y = topY + Math.sin(t * Math.PI) * 56;
      cob.bob = random() * Math.PI * 2;
    }
  }

  function spawnSingle(kind, size, y) {
    const item = freePickup();
    if (item === null) return;
    item.active = true;
    item.kind = kind;
    item.size = size;
    item.x = FIELD.width + 60;
    item.y = y;
    item.bob = 0;
  }

  function obstacleInterval() {
    return Math.max(SPAWN.minInterval, SPAWN.interval0 * SPAWN.intervalScale ** (state.level - 1));
  }

  function doJump() {
    if (player.onGround) {
      player.vy = -PLAYER.jumpVelocity;
      player.onGround = false;
      player.jumps = 1;
    } else if (player.jumps < 2) {
      player.vy = -PLAYER.doubleJumpVelocity;
      player.jumps = 2;
      for (let index = 0; index < 6; index += 1) {
        spawnParticle(0, player.x + 10 + random() * 44, player.y + player.height - 4,
          -40 - random() * 60, 20 + random() * 50, 0.4, 3 + random() * 3, 3);
      }
    }
  }

  /**
   * One fixed step. `jumpPressed` is a one-shot jump, `jumpHeld` keeps the jump high.
   * With `harmless` set (the title screen's backdrop) the turkey runs and jumps on its own,
   * nothing hits it and nothing scores.
   */
  function step(dt, jumpPressed, jumpHeld, harmless) {
    let events = 0;
    state.elapsed += dt;
    const level = Math.min(RUN.maxLevel, 1 + Math.floor(state.elapsed / RUN.secondsPerLevel));
    if (level !== state.level) {
      state.level = level;
      events |= EVENT_LEVEL;
    }
    let speed = Math.min(RUN.maxSpeed, RUN.speed0 + RUN.speedPerLevel * (state.level - 1));
    if (player.featherTime > 0) speed *= 1.25;
    state.speed = speed;
    state.scrollX += speed * dt;
    state.distance = state.scrollX / PX_PER_METRE;
    state.runPhase += dt * (6 + state.level);

    if (harmless) {
      // Attract mode: jump on its own when an obstacle looms.
      for (const item of obstacles) {
        if (!item.active) continue;
        const gap = item.x - (player.x + player.width);
        if (gap < 0 || gap > speed * 0.34) continue;
        if (player.onGround) {
          doJump();
          break;
        }
        if (player.jumps < 2 && player.vy > 0 && gap < 150 && item.height > 55) {
          doJump();
          break;
        }
      }
    } else if (jumpPressed) {
      doJump();
    }

    // Gravity, with a short hop when the jump key is let go early.
    if (!player.onGround) {
      player.vy += PLAYER.gravity * dt;
      if (!jumpHeld && player.vy < -320) player.vy = -320;
      if (player.vy > PLAYER.maxFall) player.vy = PLAYER.maxFall;
      player.y += player.vy * dt;
      if (player.y >= FIELD.groundY - player.height) {
        player.y = FIELD.groundY - player.height;
        player.vy = 0;
        player.onGround = true;
        player.jumps = 0;
        for (let index = 0; index < 5; index += 1) {
          spawnParticle(0, player.x + 8 + random() * 48, FIELD.groundY - 2,
            -30 - random() * 70, -20 - random() * 40, 0.35, 3 + random() * 3, 3);
        }
      }
    }
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.featherTime > 0) player.featherTime = Math.max(0, player.featherTime - dt);

    // Spawning.
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnObstacleGroup();
      state.obstacleTimer += obstacleInterval() * (0.85 + random() * 0.3);
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCornArc(FIELD.width + 60, FIELD.groundY - 150);
      state.cornTimer += CORN.interval + random() * CORN.jitter;
    }
    state.featherTimer -= dt;
    if (state.featherTimer <= 0) {
      spawnSingle(KIND_FEATHER, FEATHER.size, FIELD.groundY - 170);
      state.featherTimer += FEATHER.interval * (0.9 + random() * 0.2);
    }
    state.pieTimer -= dt;
    if (state.pieTimer <= 0) {
      spawnSingle(KIND_PIE, PIE.size, FIELD.groundY - 120);
      state.pieTimer += PIE.interval * (0.9 + random() * 0.2);
    }

    // The world scrolls left past the running turkey.
    for (const item of obstacles) {
      if (!item.active) continue;
      item.x -= speed * dt;
      if (item.x + item.width < -160) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < player.x) {
        item.passed = true;
        if (!harmless) state.bonus += 5;
      }
    }
    for (const item of pickups) {
      if (!item.active) continue;
      item.x -= speed * dt;
      item.bob += dt * 4;
      if (item.x + item.size < -80) item.active = false;
    }

    // Dust kicked up by running feet, and leaves drifting down over the farm.
    if (player.onGround && !harmless) {
      state.dustTimer -= dt;
      if (state.dustTimer <= 0) {
        spawnParticle(0, player.x + 6, FIELD.groundY - 2, -50 - random() * 40, -15 - random() * 25, 0.45, 3 + random() * 3, 3);
        state.dustTimer += 0.09;
      }
    }
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      spawnParticle(1, random() * FIELD.width, -12, -30 - random() * 30, 26 + random() * 30, 9, 5 + random() * 5, Math.floor(random() * 4));
      state.leafTimer += 0.45;
    }
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.kind === 1) particle.x += Math.sin(state.elapsed * 2 + particle.y * 0.05) * 18 * dt;
      if (particle.y > FIELD.groundY + 4) particle.active = false;
    }

    if (harmless) return events;

    // Collisions: obstacles first, then pickups.
    const body = hitBox(player, 8, 6);
    for (const item of obstacles) {
      if (!item.active) continue;
      if (!overlaps(body, hitBox(item, 2, 4))) continue;
      if (player.featherTime > 0) {
        item.active = false;
        state.bonus += 15;
        events |= EVENT_CORN;
        for (let index = 0; index < 8; index += 1) {
          spawnParticle(0, item.x + random() * item.width, item.y + random() * item.height,
            -60 + random() * 120, -40 - random() * 80, 0.5, 3 + random() * 4, 2);
        }
        continue;
      }
      if (player.invulnerable > 0) continue;
      item.active = false;
      state.lives -= 1;
      state.farmerGap = Math.max(60, state.farmerGap - FARMER.gapPerHit);
      player.invulnerable = PLAYER.invulnerable;
      events |= EVENT_HIT;
      for (let index = 0; index < 10; index += 1) {
        spawnParticle(0, player.x + random() * player.width, player.y + random() * player.height,
          -80 + random() * 160, -60 - random() * 60, 0.5, 3 + random() * 4, 1);
      }
      if (state.lives <= 0) {
        state.over = true;
        events |= EVENT_OVER;
        break;
      }
    }
    if (!state.over) {
      for (const item of pickups) {
        if (!item.active) continue;
        const box = { x: item.x, y: item.y + Math.sin(item.bob) * 3, width: item.size, height: item.size };
        if (!overlaps(body, box)) continue;
        item.active = false;
        if (item.kind === KIND_CORN) {
          state.bonus += CORN.points;
          events |= EVENT_CORN;
        } else if (item.kind === KIND_FEATHER) {
          state.bonus += FEATHER.points;
          player.featherTime = PLAYER.featherTime;
          events |= EVENT_FEATHER;
        } else {
          state.bonus += PIE.points;
          state.lives = Math.min(PLAYER.lives, state.lives + 1);
          events |= EVENT_PIE;
        }
      }
    }

    state.score = Math.floor(state.distance) * SCORE.perMetre + state.bonus;
    if (!state.over && state.distance >= ESCAPE_METRES) {
      state.escaped = true;
      state.over = true;
      state.bonus += SCORE.escapeBonus;
      state.score = Math.floor(state.distance) * SCORE.perMetre + state.bonus;
      events |= EVENT_ESCAPED | EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
