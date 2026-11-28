// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Every
// picture is drawn in code (a farm at dawn, a running turkey, the farmer behind it, fences, hay,
// ovens and knives); canvas text for the HUD and the panels. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.
import { ESCAPE_METRES, FARMER, FIELD, FONT, PALETTE, PLAYER } from './config.js';
import { KIND_CORN, KIND_FEATHER, KIND_PIE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 132, line: 32, bottom: 66 };
const HEART = 22;

/** A tiny deterministic hash, so scenery placed from the scroll position never flickers. */
function hash(n) {
  let h = (n * 2654435761) | 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const distanceLabel = cachedLabel('');
  const levelLabel = cachedLabel('Level ');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const escapedLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r) {
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  /** The farm behind the run: dawn sky, low sun, drifting clouds, hills, a barn and silo, fences. */
  function drawScenery(state) {
    const scroll = state.scrollX;
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Low sun, glowing through the haze.
    context.fillStyle = PALETTE.sunGlow;
    circle(1050, 150, 86);
    context.fillStyle = PALETTE.sun;
    circle(1050, 150, 52);

    // Clouds drift slower than the ground (parallax 0.15).
    context.fillStyle = PALETTE.cloud;
    for (let index = 0; index < 5; index += 1) {
      const span = FIELD.width + 400;
      const cx = (((index * 331 + 120 - scroll * 0.15) % span) + span) % span - 200;
      const cy = 70 + index * 36;
      circle(cx, cy, 34);
      circle(cx + 34, cy + 6, 26);
      circle(cx + 66, cy, 30);
    }

    // Far hills, then nearer hills (parallax 0.3 and 0.55).
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 150 - Math.sin((x + scroll * 0.3) * 0.004) * 46);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();

    // Barn and silo, fixed to the far hill so they scroll slowly past.
    const barnX = 880 - ((scroll * 0.3) % 1600);
    context.fillStyle = PALETTE.silo;
    context.fillRect(barnX + 150, FIELD.groundY - 210, 44, 96);
    context.beginPath();
    context.arc(barnX + 172, FIELD.groundY - 210, 22, Math.PI, 0);
    context.fill();
    context.fillStyle = PALETTE.barn;
    context.fillRect(barnX, FIELD.groundY - 150, 150, 110);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(barnX - 12, FIELD.groundY - 148);
    context.lineTo(barnX + 75, FIELD.groundY - 196);
    context.lineTo(barnX + 162, FIELD.groundY - 148);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.skyLow;
    context.fillRect(barnX + 62, FIELD.groundY - 96, 26, 26);

    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, FIELD.groundY - 84 - Math.sin((x + scroll * 0.55) * 0.006 + 2) * 30);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();

    // Fence posts and a cornfield row scrolling at full speed.
    context.fillStyle = PALETTE.fence;
    const postGap = 130;
    const firstPost = -((scroll % postGap) + postGap) % postGap;
    for (let x = firstPost; x < FIELD.width; x += postGap) {
      context.fillRect(x, FIELD.groundY - 62, 8, 62);
    }
    context.fillRect(0, FIELD.groundY - 56, FIELD.width, 6);
    context.fillRect(0, FIELD.groundY - 34, FIELD.width, 6);
    context.fillStyle = PALETTE.cornStalk;
    for (let index = 0; index < 14; index += 1) {
      const span = FIELD.width + 200;
      const cx = (((index * 173 + 60 - scroll) % span) + span) % span - 100;
      const sway = Math.sin(state.elapsed * 1.4 + index) * 4;
      context.fillRect(cx + sway, FIELD.groundY - 108, 5, 108);
      context.fillStyle = PALETTE.cornLeaf;
      context.beginPath();
      context.moveTo(cx + sway, FIELD.groundY - 70);
      context.lineTo(cx + sway - 22, FIELD.groundY - 92);
      context.lineTo(cx + sway - 4, FIELD.groundY - 62);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.cornStalk;
    }

    // The ground: warm earth, a grassy top edge, tufts and the odd pumpkin.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    context.fillStyle = PALETTE.grass;
    const tuftGap = 90;
    const firstTuft = -((scroll % tuftGap) + tuftGap) % tuftGap;
    for (let x = firstTuft; x < FIELD.width; x += tuftGap) {
      const h = hash(Math.floor((x + scroll) / tuftGap));
      context.fillRect(x, FIELD.groundY - 4 - h * 8, 3, 8 + h * 8);
      context.fillRect(x + 6, FIELD.groundY - 2 - h * 5, 3, 6 + h * 5);
    }
    for (let index = 0; index < 4; index += 1) {
      const span = FIELD.width + 300;
      const px = (((index * 397 + 240 - scroll * 0.9) % span) + span) % span - 150;
      context.fillStyle = PALETTE.pumpkin;
      context.beginPath();
      context.ellipse(px, FIELD.groundY + 62, 26, 18, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.pumpkinDark;
      context.fillRect(px - 2, FIELD.groundY + 40, 4, 8);
    }
  }

  /** The turkey in profile, running right: fanned tail, bobbing head, legs in mid-stride. */
  function drawTurkey(player, phase, airborne) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const legSwing = airborne ? 0.5 : Math.sin(phase) * 0.9;
    const bob = airborne ? 0 : Math.abs(Math.sin(phase)) * -3;

    // Tail fan: five feathers opening behind.
    for (let index = 0; index < 5; index += 1) {
      const angle = -Math.PI / 2 + (index - 2) * 0.42;
      const len = 46 - Math.abs(index - 2) * 5;
      const tipX = cx - 26 + Math.cos(angle) * len;
      const tipY = base - 34 + bob + Math.sin(angle) * len;
      context.strokeStyle = PALETTE.turkeyTail[index];
      context.lineWidth = 9;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(cx - 24, base - 30 + bob);
      context.lineTo(tipX, tipY);
      context.stroke();
    }
    // Legs: two orange sticks trading places with the stride.
    context.strokeStyle = PALETTE.turkeyLeg;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx - 6, base - 16);
    context.lineTo(cx - 6 + Math.sin(phase) * 12, base);
    context.moveTo(cx + 8, base - 16);
    context.lineTo(cx + 8 - Math.sin(phase) * 12, base);
    context.stroke();
    // Body: a plump brown ellipse, darker underneath.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, base - 26 + bob, 34, 24, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 2, base - 18 + bob, 26, 12, 0, 0, Math.PI * 2);
    context.fill();
    // Wing, raised when airborne.
    context.fillStyle = PALETTE.turkeyDark;
    context.beginPath();
    context.ellipse(cx - 6, base - 30 + bob - (airborne ? 8 : 0), 18, 10, airborne ? -0.7 : -0.2, 0, Math.PI * 2);
    context.fill();
    // Head, beak and wattle, held high at the front.
    context.fillStyle = PALETTE.turkeyHead;
    circle(cx + 26, base - 52 + bob, 11);
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(cx + 34, base - 54 + bob);
    context.lineTo(cx + 48, base - 49 + bob);
    context.lineTo(cx + 34, base - 46 + bob);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(cx + 30, base - 42 + bob, 4, 7, 0.3, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#241f26';
    circle(cx + 29, base - 55 + bob, 2);
    // A few pale chest feathers.
    context.fillStyle = 'rgba(232, 220, 200, 0.5)';
    circle(cx + 22, base - 22 + bob, 4);
    circle(cx + 14, base - 16 + bob, 3);
    void legSwing;
  }

  /** The farmer, chasing from the left with his cleaver, closer with every hit taken. */
  function drawFarmer(state) {
    const fx = state.player.x - state.farmerGap - FARMER.width;
    const base = FIELD.groundY;
    const bob = Math.abs(Math.sin(state.runPhase * 1.15)) * -4;
    // Legs in a run.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(fx + 26, base - 34 + bob);
    context.lineTo(fx + 14 + Math.sin(state.runPhase * 1.15) * 12, base);
    context.moveTo(fx + 36, base - 34 + bob);
    context.lineTo(fx + 48 - Math.sin(state.runPhase * 1.15) * 12, base);
    context.stroke();
    // Overalls and shirt.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(fx + 16, base - 62 + bob, 30, 30);
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(fx + 12, base - 78 + bob, 38, 20);
    // Head and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    circle(fx + 31, base - 86 + bob, 11);
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(fx + 14, base - 96 + bob, 34, 5);
    context.fillRect(fx + 20, base - 106 + bob, 22, 11);
    // The cleaver, raised and glinting.
    context.save();
    context.translate(fx + 48, base - 70 + bob);
    context.rotate(-0.5 + Math.sin(state.runPhase * 1.15) * 0.12);
    context.fillStyle = PALETTE.farmerCleaver;
    context.fillRect(0, -26, 7, 26);
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-2, 0, 11, 7);
    context.restore();
  }

  function drawFence(item) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x, item.y, 8, item.height);
    context.fillRect(item.x + item.width - 8, item.y, 8, item.height);
    context.fillRect(item.x, item.y + 8, item.width, 7);
    context.fillRect(item.x, item.y + item.height - 14, item.width, 7);
  }

  function drawHay(item) {
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 2 - 2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.hayBand;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height / 2, item.width / 2 - 8, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(item.x + 8, item.y + item.height / 2);
    context.lineTo(item.x + item.width - 8, item.y + item.height / 2);
    context.stroke();
  }

  function drawPumpkin(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    context.fillStyle = PALETTE.pumpkin;
    context.beginPath();
    context.ellipse(cx, cy, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.pumpkinDark;
    context.lineWidth = 3;
    for (let index = -1; index <= 1; index += 1) {
      context.beginPath();
      context.ellipse(cx, cy, item.width / 4 + Math.abs(index) * 6, item.height / 2 - 2, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = PALETTE.cornStalk;
    context.fillRect(cx - 2, item.y - 6, 5, 10);
  }

  function drawKnife(item) {
    const cx = item.x + item.width / 2;
    const blade = item.height * 0.72;
    context.fillStyle = PALETTE.knifeBlade;
    context.beginPath();
    context.moveTo(cx - item.width / 2, item.y + blade);
    context.lineTo(cx + item.width / 2, item.y + blade);
    context.lineTo(cx, item.y);
    context.closePath();
    context.fill();
    context.fillStyle = 'rgba(255, 255, 255, 0.65)';
    context.beginPath();
    context.moveTo(cx - 4, item.y + blade - 6);
    context.lineTo(cx + 2, item.y + blade - 6);
    context.lineTo(cx, item.y + 10);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(cx - item.width / 2, item.y + blade, item.width, item.height - blade);
  }

  function drawOven(item, elapsed) {
    const flicker = Math.sin(elapsed * 9) * 3;
    // Chimney smoke.
    context.fillStyle = 'rgba(220, 210, 200, 0.55)';
    circle(item.x + item.width - 18, item.y - 14 - ((elapsed * 24) % 30), 7);
    circle(item.x + item.width - 26, item.y - 30 - ((elapsed * 24 + 15) % 30), 5);
    // Body and chimney.
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(item.x, item.y, item.width, item.height);
    context.fillRect(item.x + item.width - 30, item.y - 18, 16, 18);
    // The door glows, flames licking out of it.
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(item.x + 14, item.y + item.height - 52, item.width - 28, 40);
    for (let index = 0; index < 3; index += 1) {
      context.fillStyle = PALETTE.flame[index];
      context.beginPath();
      context.ellipse(item.x + 26 + index * 28, item.y + item.height - 40 + flicker * (index - 1) * 0.4,
        10 - index * 2, 14 - index * 3 + flicker, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Hob rings on top.
    context.strokeStyle = '#4a4450';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(item.x + 24, item.y + 8, 10, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.arc(item.x + 58, item.y + 8, 10, 0, Math.PI * 2);
    context.stroke();
  }

  function drawObstacle(item, elapsed) {
    if (item.kind === 'fence') drawFence(item);
    else if (item.kind === 'hay') drawHay(item);
    else if (item.kind === 'pumpkin') drawPumpkin(item);
    else if (item.kind === 'knife') drawKnife(item);
    else drawOven(item, elapsed);
  }

  function drawPickup(item, elapsed) {
    const bobY = item.y + Math.sin(item.bob) * 3;
    if (item.kind === KIND_CORN) {
      context.fillStyle = PALETTE.cornHusk;
      context.beginPath();
      context.moveTo(item.x - 2, bobY + item.size);
      context.lineTo(item.x + item.size / 2, bobY + item.size + 10);
      context.lineTo(item.x + item.size + 2, bobY + item.size);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.ellipse(item.x + item.size / 2, bobY + item.size / 2, item.size / 3, item.size / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#d9a441';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(item.x + item.size / 2 - 4, bobY + 6);
      context.lineTo(item.x + item.size / 2 - 4, bobY + item.size - 6);
      context.moveTo(item.x + item.size / 2 + 4, bobY + 6);
      context.lineTo(item.x + item.size / 2 + 4, bobY + item.size - 6);
      context.stroke();
    } else if (item.kind === KIND_FEATHER) {
      context.save();
      context.globalAlpha = 0.35 + Math.sin(elapsed * 5) * 0.12;
      context.fillStyle = PALETTE.feather;
      circle(item.x + item.size / 2, bobY + item.size / 2, item.size * 0.75);
      context.restore();
      context.strokeStyle = PALETTE.feather;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(item.x + item.size / 2, bobY + item.size);
      context.quadraticCurveTo(item.x + item.size, bobY + item.size / 2, item.x + item.size / 2 + 6, bobY + 2);
      context.stroke();
    } else if (item.kind === KIND_PIE) {
      context.fillStyle = PALETTE.pieCrust;
      context.beginPath();
      context.moveTo(item.x, bobY + item.size);
      context.lineTo(item.x + item.size, bobY + item.size);
      context.lineTo(item.x + item.size, bobY + 8);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.pie;
      context.beginPath();
      context.moveTo(item.x, bobY + item.size - 6);
      context.lineTo(item.x + item.size, bobY + item.size - 6);
      context.lineTo(item.x + item.size, bobY + 10);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 255, 255, 0.7)';
      circle(item.x + item.size / 2, bobY + 6, 3);
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      const alpha = Math.max(0, particle.life / particle.maxLife);
      if (particle.kind === 0) {
        context.fillStyle = PALETTE.dust;
        context.globalAlpha = alpha * 0.8;
        circle(particle.x, particle.y, particle.size);
      } else {
        context.fillStyle = PALETTE.leaf[particle.color] || PALETTE.leaf[0];
        context.globalAlpha = alpha * 0.9;
        context.save();
        context.translate(particle.x, particle.y);
        context.rotate(particle.y * 0.05);
        context.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
        context.restore();
      }
    }
    context.globalAlpha = 1;
  }

  function drawField(state) {
    drawScenery(state);
    for (const item of state.obstacles) {
      if (item.active) drawObstacle(item, state.elapsed);
    }
    for (const item of state.pickups) {
      if (item.active) drawPickup(item, state.elapsed);
    }
    drawFarmer(state);
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state.runPhase, !player.onGround);
    }
    if (player.featherTime > 0) {
      context.strokeStyle = 'rgba(255, 210, 62, 0.8)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(player.x + player.width / 2, player.y + player.height / 2, 52 + Math.sin(state.elapsed * 6) * 4, 0, Math.PI * 2);
      context.stroke();
    }
    drawParticles(state);
  }

  function drawHeart(x, y, filled) {
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.beginPath();
    context.moveTo(x, y + 7);
    context.bezierCurveTo(x - 11, y - 4, x - 5, y - 12, x, y - 5);
    context.bezierCurveTo(x + 5, y - 12, x + 11, y - 4, x, y + 7);
    context.closePath();
    context.fill();
  }

  function drawHud(state, muted) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 20, 28, PALETTE.text, 'left');
    text(distanceLabel(Math.floor(state.distance)) + ' m', FIELD.width / 2 - 90, 20, 28, PALETTE.text, 'left');
    text(levelLabel(state.level), FIELD.width / 2 + 90, 20, 28, PALETTE.text, 'left');
    const firstHeart = FIELD.width - 24 - PLAYER.lives * (HEART + 10) + 10;
    for (let life = 0; life < PLAYER.lives; life += 1) {
      drawHeart(firstHeart + life * (HEART + 10) + 9, 32, life < state.lives);
    }
    // The farm gate: how far to freedom, as a thin progress bar under the HUD.
    const progress = Math.min(1, state.distance / ESCAPE_METRES);
    context.fillStyle = 'rgba(28, 16, 48, 0.6)';
    context.fillRect(24, 58, 260, 8);
    context.fillStyle = PALETTE.feather;
    context.fillRect(24, 58, 260 * progress, 8);
    text('Farm gate', 292, 54, 16, PALETTE.muted, 'left');
    if (state.player.featherTime > 0) {
      context.fillStyle = 'rgba(255, 210, 62, 0.85)';
      context.fillRect(24, 72, 120 * (state.player.featherTime / PLAYER.featherTime), 6);
      text('Golden feather!', 24, 82, 16, PALETTE.feather, 'left');
    }
    text(muted ? 'M: sound off' : 'M: sound on', FIELD.width - 24, FIELD.height - 28, 16, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving morning. The farmer is coming with his cleaver.',
    'Run for the farm gate, 1000 m away. Jump the fences, hay bales,',
    'pumpkins, knives and the hot oven. Corn is +10, pie heals a heart,',
    'a golden feather smashes straight through. Three hits and you are dinner.',
    'Space / ↑ / click to jump (twice for a double jump).  P pauses.  M mutes.',
    '',
  ];
  const PAUSED_LINES = ['The farmer will wait for you. Probably.'];
  const OVER_CAUGHT_LINES = ['', '', 'The farmer is sharpening his cleaver...'];
  const OVER_ESCAPED_LINES = ['', '', 'Past the farm gate and into the woods — free!'];

  /** Paint one frame: the farm, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[5] = bestLabel(best);
      drawPanel('Turkey Run', TITLE_LINES, 'Press Space or click to run for it');
      return;
    }
    drawHud(state, muted);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      if (state.escaped) {
        OVER_ESCAPED_LINES[0] = finalLabel(state.score);
        OVER_ESCAPED_LINES[1] = bestLabel(best);
        drawPanel('Escaped!', OVER_ESCAPED_LINES, 'Press Space or click to run again');
      } else {
        OVER_CAUGHT_LINES[0] = finalLabel(state.score);
        OVER_CAUGHT_LINES[1] = bestLabel(best);
        drawPanel('Caught for dinner', OVER_CAUGHT_LINES, 'Press Space or click to run again');
      }
    }
    void escapedLabel;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
