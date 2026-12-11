'use strict';
// Keyboard / mouse / touch input -> unified state.
(function () {
  const I = (MC.input = {
    keys: {}, mx: 0, my: 0, lookX: 0, lookY: 0, fire: false, aim: false, pressed: {},
    touch: false, joy: { x: 0, y: 0, active: false }, locked: false,
  });
  const press = (k) => { I.pressed[k] = true; };
  I.consume = (k) => { const v = !!I.pressed[k]; I.pressed[k] = false; return v; };
  I.down = (k) => !!I.keys[k];

  window.addEventListener('keydown', (e) => {
    if (e.repeat) { if (e.code === 'Tab') e.preventDefault(); return; }
    I.keys[e.code] = true;
    press(e.code);
    if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { I.keys[e.code] = false; });
  window.addEventListener('blur', () => { I.keys = {}; I.fire = false; I.aim = false; });

  I.bindCanvas = function (canvas) {
    canvas.addEventListener('mousedown', (e) => {
      if (I.touch) return;
      if (MC.phone && MC.phone.isOpen()) return;
      if (!I.locked && MC.game.running && !MC.hud.modalOpen()) { canvas.requestPointerLock && canvas.requestPointerLock(); }
      if (e.button === 0) { I.fire = true; press('Fire'); }
      if (e.button === 2) I.aim = true;
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) I.fire = false; if (e.button === 2) I.aim = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { I.locked = document.pointerLockElement === canvas; });
    window.addEventListener('mousemove', (e) => {
      I.mx = e.clientX; I.my = e.clientY;
      if (I.locked) { I.lookX += e.movementX; I.lookY += e.movementY; }
    });
    window.addEventListener('wheel', (e) => { I.wheelDelta = (I.wheelDelta || 0) + Math.sign(e.deltaY); }, { passive: true });
  };

  // ---------------- touch controls ----------------
  I.setupTouch = function () {
    I.touch = true;
    document.body.classList.add('touch');
    const joyEl = document.getElementById('joy'), knob = document.getElementById('joyKnob');
    let joyId = null, jx = 0, jy = 0, lookId = null, lx = 0, ly = 0;
    const R = 55;
    const layer = document.getElementById('touchLayer');
    layer.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.clientX < window.innerWidth * 0.42 && joyId === null) {
          joyId = t.identifier; jx = t.clientX; jy = t.clientY;
          joyEl.style.left = jx - 70 + 'px'; joyEl.style.top = jy - 70 + 'px'; joyEl.classList.add('on');
          I.joy.active = true;
        } else if (lookId === null) { lookId = t.identifier; lx = t.clientX; ly = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    layer.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          let dx = t.clientX - jx, dy = t.clientY - jy;
          const d = Math.hypot(dx, dy);
          if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
          I.joy.x = dx / R; I.joy.y = dy / R;
          knob.style.transform = `translate(${dx}px,${dy}px)`;
        } else if (t.identifier === lookId) {
          I.lookX += (t.clientX - lx) * 1.6; I.lookY += (t.clientY - ly) * 1.6; lx = t.clientX; ly = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) { joyId = null; I.joy.x = I.joy.y = 0; I.joy.active = false; knob.style.transform = ''; joyEl.classList.remove('on'); }
        if (t.identifier === lookId) lookId = null;
      }
    };
    layer.addEventListener('touchend', end); layer.addEventListener('touchcancel', end);
    // buttons
    const btn = (id, onDown, onUp) => {
      const el = document.getElementById(id);
      if (!el) return;
      let tid = null, bx = 0, by = 0;
      el.addEventListener('touchstart', (e) => {
        e.preventDefault(); e.stopPropagation();
        const t = e.changedTouches[0]; tid = t.identifier; bx = t.clientX; by = t.clientY;
        el.classList.add('down'); onDown && onDown();
      }, { passive: false });
      el.addEventListener('touchmove', (e) => {
        e.preventDefault(); e.stopPropagation();
        // fire button doubles as look while held
        if (id === 'bFire') for (const t of e.changedTouches) if (t.identifier === tid) { I.lookX += (t.clientX - bx) * 1.6; I.lookY += (t.clientY - by) * 1.6; bx = t.clientX; by = t.clientY; }
      }, { passive: false });
      const up = (e) => { e.preventDefault(); el.classList.remove('down'); onUp && onUp(); tid = null; };
      el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
    };
    btn('bFire', () => { I.fire = true; press('Fire'); }, () => { I.fire = false; });
    btn('bAim', () => { I.aimToggle = !I.aimToggle; document.getElementById('bAim').classList.toggle('lit', I.aimToggle); });
    btn('bJump', () => { I.keys.Space = true; press('Space'); }, () => { I.keys.Space = false; });
    btn('bEnter', () => press('KeyF'));
    btn('bUse', () => { I.keys.KeyE = true; press('KeyE'); }, () => { I.keys.KeyE = false; });
    btn('bReload', () => press('KeyR'));
    btn('bWheel', () => { I.wheelHeld = true; }, () => { I.wheelHeld = false; I.wheelRelease = true; });
    btn('bInv', () => press('Tab'));
    btn('bSprint', () => { I.sprintToggle = !I.sprintToggle; document.getElementById('bSprint').classList.toggle('lit', I.sprintToggle); });
    btn('bBrake', () => { I.keys.Space = true; }, () => { I.keys.Space = false; });
    btn('bMap', () => press('KeyM'));
    btn('bPhone', () => press('KeyT'));
    btn('bCrouch', () => { press('KeyC'); });
    btn('bNos', () => { I.nitroHeld = true; }, () => { I.nitroHeld = false; });
    btn('bSteerL', () => { I.steerL = true; }, () => { I.steerL = false; });
    btn('bSteerR', () => { I.steerR = true; }, () => { I.steerR = false; });
    btn('bGas', () => { I.gas = true; }, () => { I.gas = false; });
    btn('bRev', () => { I.rev = true; }, () => { I.rev = false; });
    btn('bSwap', () => press('Swap'));
  };
})();
