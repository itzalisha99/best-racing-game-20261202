// Monsoon Grand Prix — the interface: HUD, menus, and results.
//
// The interface stays off the road: a slim bar across the top, the minimap
// tucked in a corner, and big centre banners only when the race itself
// stops to speak (countdown, finish, championship). Everything is drawn
// in canvas text, so no font file ever has to load.

import { VIEW_W, VIEW_H, LAPS, speedKmh } from './config.js';

// A race clock reads as M:SS.mmm — the same shape a real timing board uses.
export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

// 1st, 2nd, 3rd, 4th… — the little word the position number wears.
export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(8,12,24,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// The race HUD: lap, position and times on the left, the speed on the
// right, and the track name in the middle. The minimap lives bottom-right.
export function drawHud(ctx, race) {
  const player = race.player;
  const track = race.track;
  ctx.save();
  ctx.textBaseline = 'middle';

  // Top-left: lap and position.
  panel(ctx, 16, 14, 250, 64, 0.72);
  ctx.fillStyle = '#f2f2f2';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 30, 36);
  ctx.fillStyle = player.position <= 3 ? '#f2b705' : '#cfe0ff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(ordinal(player.position), 150, 36);
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '400 13px system-ui, sans-serif';
  ctx.fillText(`of ${race.cars.length} racers`, 30, 62);
  ctx.fillText(`Best ${formatTime(player.bestLap)}`, 150, 62);

  // Top-centre: the track and the race clock.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f2f2';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(track.def.name.toUpperCase(), VIEW_W / 2, 32);
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText(`RACE ${race.trackIndex + 1} OF 3   •   ${formatTime(race.raceTime)}`, VIEW_W / 2, 58);

  // Top-right: the speed, big enough to read at a glance.
  panel(ctx, VIEW_W - 236, 14, 220, 64, 0.72);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText(`${speedKmh(player.speed)}`, VIEW_W - 76, 40);
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '400 14px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW_W - 30, 42);
  ctx.textAlign = 'left';
  ctx.fillText(player.def.name, VIEW_W - 222, 62);

  // Boost and puddle hints, just above the minimap.
  if (player.onBoost) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2de2e6';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('BOOST!', VIEW_W - 120, VIEW_H - 170);
  }
  if (player.drifting) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2b705';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('DRIFT!', VIEW_W - 120, VIEW_H - 146);
  }

  drawMinimap(ctx, race);
  ctx.restore();
}

// The minimap: the whole loop shrunk into a corner, with every car a dot
// and the player a gold one, so the field's shape is always visible.
export function drawMinimap(ctx, race) {
  const { track, cars } = race;
  const size = 148;
  const x0 = VIEW_W - size - 18;
  const y0 = VIEW_H - size - 18;
  panel(ctx, x0 - 8, y0 - 8, size + 16, size + 16, 0.6);
  const scale = size / 3800;
  const offsetX = x0 + (size - 3400 * scale) / 2;
  const offsetY = y0 + (size - 2400 * scale) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(offsetX + track.samples[0].x * scale, offsetY + track.samples[0].y * scale);
  for (let i = 1; i < track.samples.length; i++) {
    ctx.lineTo(offsetX + track.samples[i].x * scale, offsetY + track.samples[i].y * scale);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(200,215,255,0.8)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(35,42,61,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.isPlayer ? '#f2b705' : car.def.body;
    ctx.beginPath();
    ctx.arc(offsetX + car.x * scale, offsetY + car.y * scale, car.isPlayer ? 5 : 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// The countdown: three red lights, then green. Big, centred, impossible
// to miss — a start that feels like a start.
export function drawCountdown(ctx, lights) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cy = VIEW_H / 2 - 120;
  for (let i = 0; i < 3; i++) {
    const x = VIEW_W / 2 + (i - 1) * 74;
    ctx.fillStyle = i < lights ? '#ff2e2e' : '#2a2f3d';
    ctx.beginPath();
    ctx.arc(x, cy, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (i < lights) {
      ctx.fillStyle = 'rgba(255,46,46,0.25)';
      ctx.beginPath();
      ctx.arc(x, cy, 38, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(lights >= 3 ? 'GO!' : 'GET READY…', VIEW_W / 2, cy + 70);
  ctx.restore();
}

// One big centre banner (a lap, a finish, a warning) with a smaller line
// under it. Fades by the caller's alpha.
export function drawBanner(ctx, big, small, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 54px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 18;
  ctx.fillText(big, VIEW_W / 2, VIEW_H / 2 - 40);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillText(small, VIEW_W / 2, VIEW_H / 2 + 18);
  ctx.restore();
}

// The title screen: the name, the three tracks, the four cars, and the
// keys. Click a car, or press 1–4, then Enter or click START to race.
export function drawTitle(ctx, race) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,9,18,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2b705';
  ctx.font = '700 64px system-ui, sans-serif';
  ctx.fillText('MONSOON GRAND PRIX', VIEW_W / 2, 92);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillText('Street-circuit racing in a rain-soaked Dhaka at dusk — 3 tracks, 4 cars, 8 racers, 1 champion.', VIEW_W / 2, 138);

  // Car picker: four cards across the middle.
  const cardW = 268;
  const cardH = 148;
  const gap = 22;
  const totalW = cardW * 4 + gap * 3;
  const startX = (VIEW_W - totalW) / 2;
  race.carButtons = [];
  for (let i = 0; i < 4; i++) {
    const car = race.carDefs[i];
    const x = startX + i * (cardW + gap);
    const y = 190;
    const picked = race.pickedCar === i;
    ctx.fillStyle = picked ? 'rgba(242,183,5,0.16)' : 'rgba(20,28,48,0.9)';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle = picked ? '#f2b705' : 'rgba(140,170,255,0.3)';
    ctx.lineWidth = picked ? 3 : 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${car.name}`, VIEW_W / 2 + (x + cardW / 2 - VIEW_W / 2), y + 30);
    ctx.fillStyle = '#9fb2d8';
    ctx.font = '400 14px system-ui, sans-serif';
    wrapText(ctx, car.blurb, x + cardW / 2, y + 66, cardW - 28, 18);
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '400 14px system-ui, sans-serif';
    ctx.fillText(`Top ${speedKmh(car.topSpeed)} km/h  •  Grip ${Math.round(car.grip * 100)}  •  Drift ${Math.round(car.drift * 100)}`, x + cardW / 2, y + 116);
    race.carButtons.push({ x, y, w: cardW, h: cardH, index: i });
  }

  // Track list.
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('THE CHAMPIONSHIP — 3 TRACKS', VIEW_W / 2, 392);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '400 17px system-ui, sans-serif';
  for (let i = 0; i < 3; i++) {
    ctx.fillText(`${i + 1}. ${race.trackDefs[i].name} — ${race.trackDefs[i].blurb}`, VIEW_W / 2, 426 + i * 26);
  }

  // Start button.
  const bx = VIEW_W / 2 - 130;
  const by = 520;
  ctx.fillStyle = '#f2b705';
  ctx.beginPath();
  ctx.roundRect(bx, by, 260, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('START RACE  ▶', VIEW_W / 2, by + 29);
  race.startButton = { x: bx, y: by, w: 260, h: 56 };

  ctx.fillStyle = '#9fb2d8';
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText('Drive: Arrows / WASD   •   Handbrake: Space   •   Pause: P   •   Restart: R   •   Mute: M', VIEW_W / 2, 616);
  ctx.fillText('Puddles slow you. Cyan strips boost you. Brake early for the hairpins.', VIEW_W / 2, 644);
  ctx.restore();
}

// The results of one race: every finisher in order, with lap times and
// the points each one takes into the championship.
export function drawResults(ctx, race) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,9,18,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2b705';
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText(`${race.track.def.name.toUpperCase()} — RESULTS`, VIEW_W / 2, 78);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '400 19px system-ui, sans-serif';
  ctx.fillText(`You finished ${ordinal(race.player.position)} — ${race.player.position === 1 ? 'a win in the rain!' : 'points on the board.'}`, VIEW_W / 2, 118);

  const rows = race.results;
  const rowH = 40;
  const topY = 160;
  ctx.textAlign = 'left';
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const y = topY + i * rowH;
    const isPlayer = row.car.isPlayer;
    ctx.fillStyle = isPlayer ? 'rgba(242,183,5,0.18)' : 'rgba(20,28,48,0.75)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 380, y, 760, rowH - 6, 8);
    ctx.fill();
    ctx.fillStyle = isPlayer ? '#f2b705' : '#ffffff';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(`${ordinal(i + 1)}`, VIEW_W / 2 - 360, y + 17);
    ctx.fillStyle = row.car.def.body;
    ctx.fillRect(VIEW_W / 2 - 300, y + 8, 22, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${row.car.name}  —  ${row.car.def.name}`, VIEW_W / 2 - 266, y + 17);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '400 17px system-ui, sans-serif';
    ctx.fillText(row.car.finished ? formatTime(row.car.finishTime) : 'DNF', VIEW_W / 2 + 240, y + 17);
    ctx.fillStyle = '#f2b705';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText(`+${row.points} pts`, VIEW_W / 2 + 360, y + 17);
    ctx.textAlign = 'left';
  }

  const isLast = race.trackIndex === 2;
  const bx = VIEW_W / 2 - 150;
  const by = topY + rows.length * rowH + 26;
  ctx.fillStyle = '#f2b705';
  ctx.beginPath();
  ctx.roundRect(bx, by, 300, 54, 12);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isLast ? 'CHAMPIONSHIP STANDINGS  ▶' : 'NEXT TRACK  ▶', VIEW_W / 2, by + 28);
  race.nextButton = { x: bx, y: by, w: 300, h: 54 };
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to continue. R restarts this race.', VIEW_W / 2, by + 84);
  ctx.restore();
}

// The championship table after the third race: all eight racers, points
// added up, the champion on top in gold.
export function drawChampionship(ctx, race) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,9,18,0.85)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2b705';
  ctx.font = '700 46px system-ui, sans-serif';
  ctx.fillText('MONSOON CHAMPION', VIEW_W / 2, 82);
  const champion = race.standings[0];
  ctx.fillStyle = '#ffffff';
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillText(
    champion.car.isPlayer
      ? `You win the Monsoon Grand Prix with ${champion.points} points!`
      : `${champion.car.name} takes the crown with ${champion.points} points — you finished ${ordinal(race.playerStanding)}.`,
    VIEW_W / 2, 126,
  );
  const rowH = 42;
  const topY = 168;
  ctx.textAlign = 'left';
  for (let i = 0; i < race.standings.length; i++) {
    const row = race.standings[i];
    const y = topY + i * rowH;
    ctx.fillStyle = row.car.isPlayer ? 'rgba(242,183,5,0.18)' : 'rgba(20,28,48,0.75)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 360, y, 720, rowH - 6, 8);
    ctx.fill();
    ctx.fillStyle = i === 0 ? '#f2b705' : '#ffffff';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(`${ordinal(i + 1)}`, VIEW_W / 2 - 340, y + 18);
    ctx.fillStyle = row.car.def.body;
    ctx.fillRect(VIEW_W / 2 - 280, y + 9, 22, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${row.car.name}  —  ${row.car.def.name}`, VIEW_W / 2 - 246, y + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f2b705';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(`${row.points} pts`, VIEW_W / 2 + 340, y + 18);
    ctx.textAlign = 'left';
  }
  const bx = VIEW_W / 2 - 150;
  const by = topY + race.standings.length * rowH + 24;
  ctx.fillStyle = '#f2b705';
  ctx.beginPath();
  ctx.roundRect(bx, by, 300, 54, 12);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RACE AGAIN  ▶', VIEW_W / 2, by + 28);
  race.nextButton = { x: bx, y: by, w: 300, h: 54 };
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '400 15px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to start a new championship.', VIEW_W / 2, by + 84);
  ctx.restore();
}

// The pause card: small, centred, out of the way of the road.
export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,9,18,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '400 19px system-ui, sans-serif';
  ctx.fillText('P to resume  •  R to restart the race', VIEW_W / 2, VIEW_H / 2 + 24);
  ctx.restore();
}

// Centre a short paragraph inside a card, wrapping at maxWidth.
function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lineY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, cx, lineY);
      line = word;
      lineY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, cx, lineY);
}
