'use strict';
// Dialog: floating speech bubbles over characters, subtitle line, and a choice box.
(function () {
  const U = MC.U;
  const D = (MC.dialog = { open: false });
  const bubbles = [];
  const v = new THREE.Vector3();
  let layer, sub, box, subT = 0;

  D.LINES = {
    greet: ['Welcome in!', 'Hey, how you doin\'?', 'Let me know if you need anything.', 'What can I get you?', 'Hot coneys, fresh today.'],
    bump: ['Watch it!', 'Hey, back off!', 'You got a problem?', 'Excuse YOU.', 'Move, man!'],
    scared: ['Oh my God!', 'Somebody call 911!', 'Don\'t shoot!', 'Run!', 'He\'s got a gun!', 'Help!'],
    carjacked: ['Hey! That\'s my car!', 'Are you serious?!', 'Somebody stop him!', 'My car! I just paid that off!'],
    cop: ['Police! Freeze!', 'Drop the weapon!', 'Suspect spotted!', 'Get on the ground!', 'Shots fired, need backup!'],
    clerkRobbed: ['Okay, okay! Take it!', 'Please, I got kids!', 'It\'s all yours, just don\'t shoot!', 'Here, here! That\'s everything!', 'Not again...'],
    clerkAlarm: ['I hit the alarm! Cops are on the way!', 'You\'re done, the cops are coming!'],
    clerkFight: ['Not in my store!', 'Get out of here!', 'You picked the wrong shop!'],
    guard: ['Drop it, now!', 'Bank security! Hands where I can see them!', 'Code red! Robbery in progress!'],
    gangWarn: ['This our block. Keep walkin\'.', 'You lost? Wrong neighborhood.', 'Better turn around, homie.', 'Ain\'t nothin\' for you here.'],
    gangFight: ['You done messed up now!', 'Light him up!', 'Get him!', 'You want smoke? You got it!'],
    playerRob: ['Empty the register! Now!', 'Hands up! Money in the bag!', 'Nobody move! Cash, now!', 'This is a robbery! Don\'t be a hero!'],
    talk: ['Detroit vs everybody.', 'You hear the Lions game last night?', 'Coney or nothing, man.', 'Eight Mile traffic is crazy today.', 'Ain\'t seen you round here before.', 'The river looks nice tonight.', 'Spare a dollar?', 'Busy day.'],
  };
  D.line = (k) => U.pick(D.LINES[k]);

  D.init = function () {
    layer = document.getElementById('bubbles');
    sub = document.getElementById('subtitle');
    box = document.getElementById('dialogBox');
    window.addEventListener('keydown', (e) => {
      if (!D.open) return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4 && D.choices && D.choices[n - 1]) { e.preventDefault(); MC.input.pressed['Digit' + n] = false; setTimeout(() => { MC.input.pressed['Digit' + n] = false; }, 0); pickChoice(n - 1); }
    });
  };
  // speech bubble over an entity {x,y,z} or ped
  D.say = function (who, text, dur) {
    if (!layer || !who) return;
    let b = bubbles.find((q) => q.who === who);
    if (!b) {
      b = { who, el: document.createElement('div') };
      b.el.className = 'bubble';
      layer.appendChild(b.el);
      bubbles.push(b);
    }
    b.el.textContent = text;
    b.t = dur || 2.6;
    b.el.style.display = 'block';
  };
  D.subtitle = function (name, text, dur) {
    if (!sub) return;
    sub.innerHTML = name ? `<b>${name}:</b> ${text}` : text;
    sub.classList.add('on');
    subT = dur || 3;
  };
  // choice box: {speaker, text, choices:[{text, fn}]}
  D.ask = function (o) {
    D.open = true;
    D.choices = o.choices;
    box.innerHTML = `<div class="dSpeaker">${o.speaker || ''}</div><div class="dText">${o.text}</div><div class="dChoices"></div>`;
    const cl = box.querySelector('.dChoices');
    o.choices.forEach((c, k) => {
      const b = document.createElement('button');
      b.innerHTML = `<i>${k + 1}</i>${c.text}`;
      b.addEventListener('click', (e) => { e.stopPropagation(); pickChoice(k); });
      b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); pickChoice(k); }, { passive: false });
      cl.appendChild(b);
    });
    box.classList.add('on');
    document.exitPointerLock && document.exitPointerLock();
  };
  function pickChoice(k) {
    const c = D.choices && D.choices[k];
    D.close();
    if (c && c.fn) c.fn();
  }
  D.close = function () {
    D.open = false; D.choices = null;
    box.classList.remove('on');
    if (!MC.input.touch && MC.game.running) { const c = document.getElementById('game'); c.requestPointerLock && c.requestPointerLock(); }
  };
  D.update = function (dt, camera) {
    if (subT > 0) { subT -= dt; if (subT <= 0) sub.classList.remove('on'); }
    const w = window.innerWidth, h = window.innerHeight;
    for (let k = bubbles.length - 1; k >= 0; k--) {
      const b = bubbles[k];
      b.t -= dt;
      const who = b.who;
      if (b.t <= 0 || who.removed || (who.char && who.char.dead) || who.inCar) { b.el.remove(); bubbles.splice(k, 1); continue; }
      v.set(who.x, (who.y || 0) + 2.25, who.z);
      const d = camera.position.distanceTo(v);
      v.project(camera);
      if (v.z > 1 || d > 40) { b.el.style.display = 'none'; continue; }
      b.el.style.display = 'block';
      b.el.style.transform = `translate(-50%,-100%) translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px) scale(${U.clamp(14 / d, 0.6, 1.1)})`;
    }
  };
})();
