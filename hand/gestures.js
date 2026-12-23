// Distances use video-width units so portrait and landscape frames behave alike.
function measure(points, ratio) {
  if (points?.length !== 21 || !points.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y))) return;
  const dist = (i, j) => Math.hypot(points[i].x - points[j].x, (points[i].y - points[j].y) * ratio);
  const palm = Math.max(dist(5, 17), dist(0, 9) * .85);
  if (!(palm >= .04)) return;

  // Relative reach alone misreads a finger pointing toward the camera. Check
  // the bend at its middle joint as well. Leave intermediate curls unclassified.
  const fingers = [8, 12, 16, 20].map(tip => {
    const pip = tip - 2, base = tip - 3;
    const a = points[base], b = points[pip], c = points[tip];
    const ux = b.x - a.x, uy = (b.y - a.y) * ratio, uz = (b.z ?? 0) - (a.z ?? 0);
    const vx = c.x - b.x, vy = (c.y - b.y) * ratio, vz = (c.z ?? 0) - (b.z ?? 0);
    const scale = Math.hypot(ux, uy, uz) * Math.hypot(vx, vy, vz);
    if (scale < .006 * palm * palm) return 0;
    const alignment = (ux * vx + uy * vy + uz * vz) / scale;
    const reach = (dist(0, tip) - dist(0, pip)) / palm;
    const span = dist(base, tip) / palm;
    if (reach > .18 && alignment > .42 && span > .44) return 1;
    if (reach < -.055 && span < .74 && (alignment < .25 || reach < -.20)) return -1;
    return 0;
  });
  const others = fingers.slice(1);
  return {
    index: fingers[0],
    raised: others.filter(f => f === 1).length,
    curled: others.filter(f => f === -1).length,
    gap: dist(4, 8) / palm,
    thumbOut: dist(4,5) > .82*palm && dist(4,9) > 1.02*palm,
    // Mirror the palm, independent of thumb and fingertip movement.
    x: 1 - (points[0].x + points[5].x + points[9].x + points[17].x) / 4,
    palm
  };
}

export function createGestures(emit, onSwipeLock = () => {}) {
  let pose = '', since = 0, held = '', lastSeen = -Infinity;
  let pinchLocked = false, releaseSince, lastPinch = -Infinity;
  let center, threshold, locked = false, returnSince, direction = 0;

  function setLock(next) {
    if (locked === next) return;
    locked = next;
    onSwipeLock(next);
  }
  function resetCenter() {
    center = returnSince = undefined;
    direction = 0;
    setLock(false);
  }
  function swipe({ x, palm }, time) {
    if (center === undefined) {
      center = x;
      threshold = Math.max(.095, Math.min(.17, palm * .52));
      return;
    }
    const dx = x - center;
    if (locked) {
      // Time alone must never re-arm. Allow a slow return or a long hold.
      if (Math.abs(dx) > threshold * .55) returnSince = undefined;
      else if (returnSince === undefined) returnSince = time;
      else if (time - returnSince >= 50) {
        returnSince = undefined;
        setLock(false);
      }
      return;
    }
    const side = Math.abs(dx) >= threshold ? Math.sign(dx) : 0;
    if (side && side === direction) {
      direction = 0;
      setLock(true);
      emit(side > 0 ? 'right' : 'left');
    } else direction = side;
  }

  return function observe(points, time, ratio = 1) {
    const hand = measure(points, ratio);
    if (time - lastSeen > 1200) {
      resetCenter();
      held = '';
      // Keep a pinch locked until a real separation is observed.
    }
    if (!hand || time - lastSeen > 420) {
      pose = '';
      direction = 0;
      returnSince = releaseSince = undefined;
      if (!hand) return;
    }
    lastSeen = time;
    const { index, raised, curled, gap } = hand;
    const fist = index === -1 && curled === 3 && !hand.thumbOut;
    const pinch = raised >= 2 && gap < (pose === 'pinch' ? .315 : .245);
    const open = index === 1 && raised >= 2 && !curled && gap > .51;
    const next = pinch ? 'pinch' : fist ? 'fist' : open ? 'open' : '';

    if (gap > .46 && raised >= 2) {
      if (releaseSince === undefined) releaseSince = time;
      else if (time - releaseSince >= 52) pinchLocked = false;
    } else releaseSince = undefined;

    if (next !== pose) {
      pose = next;
      since = time;
      direction = 0;
      returnSince = undefined;
      return;
    }
    if (!pose) return;
    // Confirmation is elapsed-time based. Two observations suffice at low FPS.
    if (time - since < (pose === 'fist' ? 175 : 58)) return;
    if (pose === 'pinch') {
      if (!pinchLocked && time - lastPinch >= 270) {
        pinchLocked = true;
        held = pose;
        lastPinch = time;
        emit('pinch');
      }
      return;
    }
    if (held !== pose) {
      held = pose;
      if (pose === 'fist') resetCenter();
      emit(pose);
    }
    if (pose === 'open') swipe(hand, time);
  };
}
