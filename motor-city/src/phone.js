'use strict';
// The phone (T): home screen of apps — Jobs, Map, Motorgram (social feed), Camera (photo mode + selfies),
// Contacts (car drop-off, mechanic, lawyer, ride-share fast travel), Realty, Exports, Radio, Stats, Settings.
(function () {
  const U = MC.U, M = MC.map;
  const PH = (MC.phone = {});
  let open = false, app = 'home', el = null, scr = null, notifs = [], unread = 0, feedT = 0;
  const $ = (id) => document.getElementById(id);
  const money = (n) => '$' + Math.round(n).toLocaleString();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const S = () => MC.life.state;

  const APPS = [
    { id: 'jobs', name: 'Jobs', icon: '💼', bg: '#f4a261' },
    { id: 'map', name: 'Maps', icon: '🗺️', bg: '#2a9d8f' },
    { id: 'gram', name: 'Motorgram', icon: '📸', bg: 'linear-gradient(45deg,#f58529,#dd2a7b,#8134af)' },
    { id: 'camera', name: 'Camera', icon: '📷', bg: '#3a3a3c' },
    { id: 'contacts', name: 'Contacts', icon: '📞', bg: '#34c759' },
    { id: 'ride', name: 'Ride313', icon: '🚕', bg: '#111' },
    { id: 'realty', name: 'Realty', icon: '🏠', bg: '#38b000' },
    { id: 'exports', name: 'Exports', icon: '🚢', bg: '#1d3557' },
    { id: 'radio', name: 'Radio', icon: '📻', bg: '#e63946' },
    { id: 'news', name: 'News', icon: '📰', bg: '#6c757d' },
    { id: 'stats', name: 'Stats', icon: '📊', bg: '#5e60ce' },
    { id: 'settings', name: 'Settings', icon: '⚙️', bg: '#8e8e93' },
  ];
  const NPCS = [
    ['lions_fan_313', 'Ford Field was LOUD tonight 🦁🦁'], ['coneyqueen', 'Lafayette > American. I will not be taking questions.'], ['detroit.drips', 'New drop at Threads this weekend 🔥'],
    ['belleislebae', 'Sunset at the giant slide hits different 🌅'], ['techno_tony', 'Movement fest lineup is CRAZY this year'], ['eastside_ray', 'Somebody just jumped a car off the Gratiot ramp 💀'],
    ['motorcitymom', 'Pothole on Woodward ate my hubcap AGAIN'], ['gym_rat_dre', 'Iron Gym leg day. Can\'t feel anything.'], ['realestate_rick', 'Midtown lofts are going FAST. DM me.'],
    ['cass_corridor_kid', 'Saw three cop cars chasing a Kaze down Michigan Ave lol'], ['dtw_foodie', 'Eastern Market Saturday haul 🍑🥬'], ['n0_chill_nina', 'If you see a guy fishing at 3am on the riverwalk, that\'s my ex'],
    ['wmcr313', 'Request line open — what we playing?'], ['slab_city', 'Monarch lowrider on whitewalls. Clean. 🧼'], ['shelby_sam', 'Shelby Twp is so quiet you can hear the deer think'],
  ];
  const HEADLINES = ['Police chief promises crackdown on street racing', 'Detroit Lions sell out season tickets', 'Mayor cuts ribbon on new riverwalk extension', 'Car thefts up 12% citywide, insurers warn', 'Eastern Market celebrates 135 years', 'Vaultline Security denies armored truck losses "are a problem"', 'Local DJ breaks record for longest techno set', 'Shelby Township votes down new traffic light'];

  // ------------------------------------------------------------------ lifecycle
  PH.init = function () {
    el = $('phone'); scr = $('phoneScreen');
    if (!el) return;
    el.addEventListener('click', onClick);
    const pb = $('phoneHome'); if (pb) pb.onclick = (e) => { e.stopPropagation(); if (app === 'home') PH.toggle(false); else go('home'); };
    $('shutter') && ($('shutter').onclick = (e) => { e.stopPropagation(); snap(); });
    $('selfieBtn') && ($('selfieBtn').onclick = (e) => { e.stopPropagation(); MC.player.selfie = !MC.player.selfie; });
    $('photoExit') && ($('photoExit').onclick = (e) => { e.stopPropagation(); photo(false); PH.toggle(true); go('gram'); });
    if (!S().news) S().news = [U.pick(HEADLINES)];
  };
  PH.isOpen = () => open;
  PH.toggle = function (on) {
    if (on === undefined) on = !open;
    if (on && (MC.player.dead || (MC.story && MC.story.cutscene) || MC.hud.modalOpen())) return;
    if (PH.photo) { photo(false); if (on) { /* fallthrough: reopen phone */ } }
    open = on;
    if (!el) return;
    el.classList.toggle('on', on);
    document.body.classList.toggle('phoneOpen', on);
    if (on) { document.exitPointerLock && document.exitPointerLock(); go(app === 'camera' ? 'home' : app); MC.audio && MC.audio.click(); }
  };
  PH.open = function (a) { PH.toggle(true); go(a); };
  function go(a) {
    app = a;
    if (a === 'camera') { open = false; el.classList.remove('on'); document.body.classList.remove('phoneOpen'); photo(true); return; }
    render();
  }
  PH.notify = function (who, text) {
    notifs.unshift({ who, text, t: MC.game.clockStr ? MC.game.clockStr() : '' }); notifs.length = Math.min(notifs.length, 20);
    unread++;
    MC.audio && MC.audio.ping && MC.audio.ping();
    const n = $('phoneNote');
    if (n) { n.innerHTML = `<b>${esc(who)}</b> ${esc(text)}`; n.classList.remove('on'); void n.offsetWidth; n.classList.add('on'); clearTimeout(n._t); n._t = setTimeout(() => n.classList.remove('on'), 3600); }
    badge();
  };
  function badge() { const b = $('phoneBadge'); if (b) { b.textContent = unread; b.style.display = unread ? 'block' : 'none'; } }
  PH.post = function (who, text, likes, img) {
    const st = S();
    const me = who === 'auto' || who === 'me';
    const p = { who: me ? 'you' : who, text, likes: Math.round(likes || 0), img: img || null, t: Date.now(), me, liked: 0 };
    st.posts.push(p); if (st.posts.length > 40) st.posts.shift();
    if (me) { const gain = Math.round(p.likes * U.rand(0.25, 0.5)); st.followers += gain; p.gain = gain; PH.notify('Motorgram', `Your post is blowing up — +${gain} followers`); }
    MC.life.save();
  };
  PH.news = function (text) { const st = S(); st.news = st.news || []; st.news.unshift(text); st.news.length = Math.min(st.news.length, 15); PH.notify('Detroit News', text); };

  // ------------------------------------------------------------------ rendering
  function bar(title) { return `<div class="phTop"><button data-a="home" class="phBack">‹</button><b>${title}</b><span></span></div>`; }
  function render() {
    if (!scr) return;
    const pl = MC.player, st = S();
    let h = '';
    const clock = MC.game.clockStr ? MC.game.clockStr() : '';
    $('phoneClock') && ($('phoneClock').textContent = clock);
    if (app === 'home') {
      unread = 0; badge();
      h += `<div class="phHero"><div class="phTime">${clock}</div><div class="phSub">${esc(M.districtAt(pl.x, pl.z))} · ${money(pl.cash)}</div></div>`;
      if (notifs.length) h += `<div class="phNotes">${notifs.slice(0, 3).map((n) => `<div><b>${esc(n.who)}</b> ${esc(n.text)}</div>`).join('')}</div>`;
      h += '<div class="phGrid">' + APPS.map((a) => `<button class="phApp" data-app="${a.id}"><i style="background:${a.bg}">${a.icon}</i><span>${a.name}</span></button>`).join('') + '</div>';
    } else if (app === 'jobs') {
      const j = MC.life.job;
      h += bar('Jobs');
      if (j) h += `<div class="phCard on"><b>Active: ${esc(j.type)}</b><br><small>Earned ${money(j.earned || 0)} · chain ${j.chain || 0}</small><button data-job="end" class="phBtn red">Quit job</button></div>`;
      const jobs = [
        ['taxi', '🚕 Ride313 Driver', 'Pick up fares. Drive smooth for tips, fast for bonuses.', `${st.jobs.taxi} rides`],
        ['delivery', '🍔 Coney Dash', 'Grab orders from diners and drop them off hot.', `${st.jobs.delivery} drops`],
        ['bounty', '🎯 Bail Bonds', 'Track down a fugitive. Tase + cuff for double pay.', `${st.jobs.bounties} caught`],
        ['exports', '🚢 Car Exports', 'Find the cars on today\'s list. Deliver to the docks.', `${st.jobs.exports} shipped`],
      ];
      for (const q of jobs) h += `<div class="phCard"><b>${q[1]}</b><small>${q[2]}</small><div class="phRow"><small>${q[3]}</small><button class="phBtn" data-job="${q[0]}">${j && j.type === q[0] ? 'Active' : 'Start'}</button></div></div>`;
      h += '<div class="phH">🏁 Street races</div>';
      for (const r of MC.life.RACES) { const best = st.races[r.id]; h += `<div class="phCard"><b>${r.name}</b><div class="phRow"><small>Entry ${money(r.entry)} · ${best ? 'best ' + best.toFixed(1) + 's' : 'not won'}</small><button class="phBtn" data-race="${r.id}">GPS</button></div></div>`; }
    } else if (app === 'map') {
      h += bar('Maps') + '<div class="phList">';
      const places = placeList();
      for (const p of places) h += `<button class="phItem" data-gps="${p.x},${p.z}" data-label="${esc(p.name)}"><span>${p.icon}</span><div><b>${esc(p.name)}</b><small>${Math.round(Math.hypot(p.x - pl.x, p.z - pl.z))} m</small></div></button>`;
      h += '<button class="phItem" data-gps="clear"><span>✖️</span><div><b>Clear route</b></div></button></div>';
    } else if (app === 'gram') {
      h += bar('Motorgram');
      const mine = st.posts.filter((p) => p.me);
      h += `<div class="phProfile"><div class="phAva">${(MC.player.name || 'Y')[0] || 'Y'}</div><div><b>@you</b><small>${st.followers.toLocaleString()} followers · ${mine.length} posts</small><small>Sponsor income: ${money(MC.life.sponsor())}/day</small></div><button class="phBtn" data-app="camera">📷 Post</button></div>`;
      const feed = st.posts.slice().reverse().slice(0, 25);
      for (let k = 0; k < feed.length; k++) {
        const p = feed[k];
        h += `<div class="phPost"><div class="phPostH"><b>@${esc(p.who)}</b><small>${ago(p.t)}</small></div>${p.img ? `<img src="${p.img}">` : ''}<div>${esc(p.text)}</div><div class="phRow"><small>❤️ ${p.likes.toLocaleString()}${p.gain ? ` · +${p.gain} followers` : ''}</small>${p.me ? '' : `<button class="phLike${p.liked ? ' on' : ''}" data-like="${st.posts.indexOf(p)}">♥</button>`}</div></div>`;
      }
      if (!feed.length) h += '<div class="phCard"><small>Nothing yet. Snap a photo with the Camera app.</small></div>';
    } else if (app === 'contacts') {
      h += bar('Contacts') + '<div class="phList">';
      const cs = [
        ['tay', '🚗', 'Tay', 'Drops a car off at your location — $250'],
        ['reggie', '🔧', 'Reggie (mechanic)', st.garage ? `Delivers your ${MC.CARS[st.garage.type] ? MC.CARS[st.garage.type].name : 'car'} — $150` : 'Register a car at an auto shop first'],
        ['marty', '⚖️', 'Marty Goldfarb, Esq.', MC.game.stars ? `Make the heat go away — ${money(lawyerFee())}` : 'Call when the cops are on you'],
        ['ma', '👵', 'Ma', 'Call your mother'],
        ['pizza', '🍕', 'Buddy\'s Pizza', 'Order delivery — $25 (full health)'],
        ['armor', '🛡️', 'Big Ced (armor)', 'Drops body armor — $500'],
      ];
      for (const c of cs) h += `<button class="phItem" data-call="${c[0]}"><span>${c[1]}</span><div><b>${c[2]}</b><small>${c[3]}</small></div></button>`;
      h += '</div>';
    } else if (app === 'ride') {
      h += bar('Ride313') + `<div class="phCard"><small>Fast travel anywhere. Fare is based on distance.${MC.game.stars ? '<br><b style="color:#ff6b6b">No driver will pick you up while you\'re wanted.</b>' : ''}</small></div><div class="phList">`;
      for (const p of placeList().filter((q) => q.travel)) { const fare = rideFare(p); h += `<button class="phItem" data-ride="${p.x},${p.z}" data-label="${esc(p.name)}" data-fare="${fare}"><span>${p.icon}</span><div><b>${esc(p.name)}</b><small>${money(fare)}</small></div></button>`; }
      h += '</div>';
    } else if (app === 'realty') {
      h += bar('Realty') + `<div class="phCard"><small>Businesses pay out every midnight. Homes let you sleep, save and change outfits.</small><b>Daily income: ${money(MC.life.income())}</b></div>`;
      for (const p of MC.life.PROPS) {
        const own = st.props[p.id];
        h += `<div class="phCard${own ? ' on' : ''}"><b>${esc(p.name)}</b><small>${p.income ? money(p.income) + '/day' : 'Home · safehouse'}${p.followers ? ' · +' + p.followers + ' followers' : ''}</small><div class="phRow"><small>${own ? 'OWNED' : money(p.price)}</small><button class="phBtn" data-prop="${p.id}">GPS</button></div></div>`;
      }
    } else if (app === 'exports') {
      h += bar('Exports') + '<div class="phCard"><small>Today\'s shipping manifest. Find these cars (steal one, buy one, whatever) and bring them to the docks on the river. Damage lowers the payout. New list every day.</small></div>';
      for (const q of MC.life.exportsList()) h += `<div class="phCard${q.done ? ' on' : ''}"><b>${esc(MC.CARS[q.type].name)}</b><small>${esc(MC.CARS[q.type].cls)}</small><div class="phRow"><small>${q.done ? 'SHIPPED' : money(q.price)}</small>${q.done ? '' : `<button class="phBtn" data-findcar="${q.type}">Find</button>`}</div></div>`;
      h += `<button class="phBtn wide" data-gps="${MC.life.dock.x},${MC.life.dock.z}" data-label="Export dock">GPS to docks</button>`;
    } else if (app === 'radio') {
      const R = MC.radio, np = R.nowPlaying();
      h += bar('Radio') + `<div class="phCard on"><b>${np ? esc(np.station.name) : 'Radio off'}</b><small>${np ? `"${esc(np.title)}" — ${esc(np.artist)}` : 'Plays in vehicles. , and . switch stations.'}</small></div><div class="phList">`;
      R.STATIONS.forEach((s, k) => { h += `<button class="phItem${R.on && R.station === k ? ' sel' : ''}" data-st="${k}"><span>📻</span><div><b>${esc(s.name)}</b><small>${esc(s.genre)} · ${s.bpm} bpm · host: ${esc(s.dj)}</small></div></button>`; });
      h += `<button class="phItem${!R.on ? ' sel' : ''}" data-st="-1"><span>🔇</span><div><b>Off</b></div></button></div>`;
    } else if (app === 'news') {
      h += bar('Detroit News');
      for (const n of st.news || []) h += `<div class="phCard"><b>${esc(n)}</b></div>`;
    } else if (app === 'stats') {
      h += bar('Stats');
      const s = st.stats, row = (k, n) => `<div class="phStat"><span>${n}</span><div><i style="width:${Math.min(100, s[k])}%"></i></div><b>${Math.floor(s[k])}</b></div>`;
      h += `<div class="phCard">${row('strength', '💪 Strength')}${row('stamina', '🫁 Stamina')}${row('driving', '🚗 Driving')}${row('shooting', '🎯 Shooting')}<small>Train at Iron Gym, drive clean, and practice at the range.</small></div>`;
      const j = st.jobs;
      h += `<div class="phCard"><small>Lifetime earnings: <b>${money(st.earned)}</b><br>Taxi fares: ${j.taxi} · Deliveries: ${j.delivery} · Bounties: ${j.bounties}<br>Exports: ${j.exports} · Races won: ${j.races} · Fish caught: ${j.fish}<br>Stunt jumps: ${st.jumps.length}/${MC.life.ramps.length} · Spray cans: ${st.tags.length}/${MC.life.tags.length}<br>Properties: ${Object.keys(st.props).length}/${MC.life.PROPS.length} · Followers: ${st.followers.toLocaleString()}</small></div>`;
      if (MC.story && MC.story.progress) h += `<div class="phCard"><small>Story: ${esc(MC.story.progress())}</small></div>`;
    } else if (app === 'settings') {
      const gs = MC.game.settings;
      h += bar('Settings') + `<div class="phList">
        <button class="phItem" data-set="music"><span>🎵</span><div><b>Radio volume</b><small>${Math.round((gs.music !== undefined ? gs.music : 1) * 100)}% (tap to change)</small></div></button>
        <button class="phItem" data-set="pause"><span>⏸️</span><div><b>Game settings</b><small>Quality, sensitivity, gore, brightness</small></div></button>
        <button class="phItem" data-set="tags"><span>🎨</span><div><b>Show collectibles on map</b><small>${gs.showTags ? 'On' : 'Off'} — spray cans & stunt jumps</small></div></button>
        <button class="phItem" data-set="resetlife"><span>🗑️</span><div><b>Reset side progress</b><small>Clears stats, properties, followers</small></div></button></div>`;
    }
    scr.innerHTML = h;
    scr.scrollTop = app === PH._lastApp ? scr.scrollTop : 0;
    PH._lastApp = app;
  }
  function ago(t) { const s = (Date.now() - t) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; }
  function placeList() {
    const pl = MC.player, out = [];
    const add = (name, x, z, icon, travel) => out.push({ name, x, z, icon, travel });
    add('Receiving Hospital', M.HOSPITAL_SPAWN.x, M.HOSPITAL_SPAWN.z, '🏥', true);
    for (const it of MC.city.interactions) {
      const k = it.kind, pick = { clothes: '👕', barber: '💈', gym: '🏋️', ammo: '🔫', property: '🏠', fish: '🎣', hoops: '🏀' }[k];
      if (!pick) continue;
      if (k === 'property' && !S().props[it.prop.id]) continue;
      add(k === 'property' ? it.prop.name : it.label || it.name || k, it.x, it.z, pick, k === 'property' || k === 'fish' || k === 'gym');
    }
    for (const b of MC.city.autoBays || []) add(b.name || 'Auto shop', (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, '🔧', true);
    add('Export dock', MC.life.dock.x, MC.life.dock.z, '🚢', true);
    for (const k of Object.keys(M.DISTRICTS)) { const c = districtCenter(k); if (c) add(M.DISTRICTS[k].name, c.x, c.z, '📍', true); }
    if (MC.shelby && MC.shelby.home) add('Shelby Township', MC.shelby.home.x, MC.shelby.home.z, '🌲', true);
    // dedupe by name, sort by distance
    const seen = new Set();
    return out.filter((p) => { const key = p.name + p.icon; if (seen.has(key)) return false; seen.add(key); return true; }).sort((a, b) => Math.hypot(a.x - pl.x, a.z - pl.z) - Math.hypot(b.x - pl.x, b.z - pl.z)).slice(0, 40);
  }
  const dcCache = {};
  function districtCenter(k) {
    if (dcCache[k] !== undefined) return dcCache[k];
    let sx = 0, sz = 0, n = 0;
    for (let i = 0; i < M.NX; i++) for (let j = 0; j < M.NZ; j++) if (M.district(i, j) === k) { sx += i; sz += j; n++; }
    if (!n) return (dcCache[k] = null);
    const i = Math.round(sx / n), j = Math.round(sz / n);
    return (dcCache[k] = { x: M.X(i), z: M.Z(j) + M.P / 2 });
  }
  const rideFare = (p) => Math.max(40, Math.round(Math.hypot(p.x - MC.player.x, p.z - MC.player.z) * 0.18 / 5) * 5);
  const lawyerFee = () => 750 * Math.max(1, MC.game.stars);

  // ------------------------------------------------------------------ actions
  function onClick(e) {
    const b = e.target.closest('button, [data-app]');
    if (!b || !el.contains(b)) return;
    e.stopPropagation();
    const d = b.dataset;
    MC.audio && MC.audio.click();
    if (d.a === 'home') return go('home');
    if (d.app) return go(d.app);
    if (d.job) {
      if (d.job === 'end') { MC.life.endJob('Quit'); return render(); }
      if (MC.life.job && MC.life.job.type === d.job) return;
      const ok = MC.life.startJob(d.job);
      if (ok && d.job !== 'exports') PH.toggle(false); else render();
      return;
    }
    if (d.race) { const r = MC.life.RACES.find((q) => q.id === d.race); MC.life.setMarker(r.x, r.z, r.name, { icon: '🏁', color: '#ffd400' }); MC.hud.toast('Race start marked. Drive into it in any car.', 1800); PH.toggle(false); return; }
    if (d.gps) {
      if (d.gps === 'clear') { MC.life.clearMarker(); MC.hud.toast('Route cleared', 900); }
      else { const [x, z] = d.gps.split(',').map(Number); MC.life.setMarker(x, z, d.label || 'Waypoint', { icon: '📍', color: '#c77dff', arrive: true }); MC.hud.toast('Route set: ' + (d.label || 'waypoint'), 1200); }
      PH.toggle(false); return;
    }
    if (d.prop) { const it = MC.city.interactions.find((q) => q.kind === 'property' && q.prop.id === d.prop); if (it) { MC.life.setMarker(it.x, it.z, it.prop.name, { icon: '🏠', color: '#38b000', arrive: true }); PH.toggle(false); } return; }
    if (d.findcar) {
      const pl = MC.player; let best = null, bd = 1e9;
      for (const c of MC.veh.cars) if (c.type === d.findcar && !c.wrecked && !c.isPlayerCar) { const dd = Math.hypot(c.x - pl.x, c.z - pl.z); if (dd < bd) { bd = dd; best = c; } }
      if (best) { MC.life.setMarker(best.x, best.z, MC.CARS[d.findcar].name, { icon: '🚗', color: '#ffb703', follow: best }); MC.hud.toast(`Spotted a ${MC.CARS[d.findcar].name} ${Math.round(bd)}m away`, 1600); PH.toggle(false); }
      else MC.hud.toast('None spotted nearby right now — keep driving around', 1600);
      return;
    }
    if (d.like !== undefined) { const p = S().posts[+d.like]; if (p && !p.liked) { p.liked = 1; p.likes++; render(); } return; }
    if (d.call) return call(d.call);
    if (d.ride) return ride(d);
    if (d.st !== undefined) { MC.radio.set(+d.st); setTimeout(render, 50); return; }
    if (d.set) {
      const gs = MC.game.settings;
      if (d.set === 'music') { const v = gs.music !== undefined ? gs.music : 1; gs.music = v >= 1 ? 0 : Math.round((v + 0.25) * 100) / 100; saveSettings(); MC.radio.set(MC.radio.on ? MC.radio.station : -1); render(); }
      if (d.set === 'pause') { PH.toggle(false); MC.hud.pause(true); }
      if (d.set === 'tags') { gs.showTags = !gs.showTags; saveSettings(); render(); }
      if (d.set === 'resetlife') { if (confirm('Reset all side-activity progress? (Story is kept.)')) { MC.life.reset(); location.reload(); } }
    }
  }
  function saveSettings() { try { localStorage.setItem('motorcity.settings', JSON.stringify(MC.game.settings)); } catch (e) { /* ignore */ } }

  // nearest road point a few meters from the player, with a heading along the road
  function roadNear(x, z, ahead) {
    if (z < -45) return { x: 700 + 3, z: z + 6, h: Math.PI };
    const cx = U.clamp(x, 0, M.W), cz = U.clamp(z, 0, M.H);
    const gi = Math.round(cx / M.P), gj = Math.round(cz / M.P);
    const dv = Math.abs(cx - gi * M.P), dh = Math.abs(cz - gj * M.P);
    if (dv < dh) { const zz = U.clamp(cz + (ahead || 0), 15, M.H - 15); return { x: gi * M.P + M.LANE, z: zz, h: 0 }; }
    const xx = U.clamp(cx + (ahead || 0), 15, M.W - 15);
    return { x: xx, z: gj * M.P - M.LANE, h: Math.PI / 2 };
  }
  function clearSpot(p) { for (const o of MC.veh.cars.slice()) if (!o.isPlayerCar && !o.owned && !o.storyCar && Math.hypot(o.x - p.x, o.z - p.z) < 7) { if (o.driver) o.driver.despawn(); o.remove(); } }
  function call(who) {
    const pl = MC.player, st = S();
    const ring = (name, fn, delay) => { PH.toggle(false); MC.hud.toast(`📞 Calling ${name}…`, 1200); setTimeout(fn, delay || 1300); };
    if (who === 'tay') {
      if (pl.inCar) return MC.hud.toast('Get out of the car first', 1000);
      if (!MC.life.pay(250)) return;
      return ring('Tay', () => {
        const p = roadNear(pl.x, pl.z, 10); clearSpot(p);
        const type = U.pick(['stallion', 'voltaire', 'spectre', 'monarch', 'kaze', 'brute', 'ronin'].filter((k) => MC.CARS[k]));
        const c = new MC.veh.Car(type, {}); c.place(p.x, p.z, p.h); c.storyCar = false;
        MC.dialog.subtitle('Tay', U.pick(['Left you a ' + c.T.name + ' out front. Don\'t scratch it.', 'Keys in the ignition. You owe me.', 'That\'s a ' + c.T.name + '. Bring it back in one piece. Or don\'t.']), 3.5);
        MC.life.setMarker(p.x, p.z, c.T.name, { icon: '🚗', color: '#38b000', small: true, follow: c, temp: 40 });
      });
    }
    if (who === 'reggie') {
      if (!st.garage) return MC.hud.toast('Register a car at an auto shop first', 1600);
      if (pl.inCar && pl.inCar.owned) return MC.hud.toast('You\'re already in your car', 1200);
      if (!MC.life.pay(150)) return;
      return ring('Reggie', () => {
        const p = roadNear(pl.x, pl.z, 12); clearSpot(p);
        let c = MC.veh.cars.find((o) => o.owned && !o.wrecked && !o.isPlayerCar && o.type === st.garage.type);
        if (!c) { c = new MC.veh.Car(st.garage.type, { color: st.garage.color, mods: st.garage.mods || {} }); c.owned = true; if (st.garage.nitro) c.nitro = 1; }
        c.place(p.x, p.z, p.h); c.vx = c.vz = 0; c.mode = 'parked';
        if (c.driver) { c.driver.despawn(); c.driver = null; }
        MC.dialog.subtitle('Reggie', 'Your ' + c.T.name + '\'s out front. Tuned up and topped off.', 3.5);
        c.hp = c.maxHp;
      });
    }
    if (who === 'marty') {
      if (!MC.game.stars) return MC.hud.toast('Marty: "Call me when you\'re actually in trouble."', 1600);
      const fee = lawyerFee();
      if (!MC.life.pay(fee)) return;
      return ring('Marty Goldfarb', () => { MC.game.clearWanted(); MC.dialog.subtitle('Marty Goldfarb', U.pick(['Done. A judge owed me a favor.', 'The paperwork got... lost. You\'re welcome.', 'Consider it handled. Don\'t make me regret this.']), 3.5); MC.hud.big('WANTED LEVEL CLEARED', `-${money(fee)}`, 1800); }, 2200);
    }
    if (who === 'ma') return ring('Ma', () => MC.dialog.subtitle('Ma', U.pick(['Baby, are you eating? You sound skinny.', 'I saw on the news there was a shootout downtown. That wasn\'t you, right?', 'Your cousin got a job at the plant. Why can\'t you get a real job?', 'Come by Sunday. I\'m making greens.', 'I love you. Wear a coat, it\'s Detroit.']), 4.5));
    if (who === 'pizza') { if (!MC.life.pay(25)) return; return ring('Buddy\'s Pizza', () => { pl.hp = 100; MC.hud.toast('🍕 Detroit-style square pie delivered. Full health.', 1800); }, 4000); }
    if (who === 'armor') { if (!MC.life.pay(500)) return; return ring('Big Ced', () => { pl.armor = 100; MC.hud.toast('🛡️ Body armor dropped off. Armor full.', 1800); }, 3000); }
  }
  function ride(d) {
    const pl = MC.player;
    if (MC.game.stars) return MC.hud.toast('No driver will pick you up while you\'re wanted', 1600);
    if (MC.life.busy()) return MC.hud.toast('Finish what you\'re doing first', 1200);
    const fare = +d.fare; if (!MC.life.pay(fare)) return;
    const [x, z] = d.ride.split(',').map(Number);
    PH.toggle(false);
    document.body.classList.add('fadeout');
    setTimeout(() => {
      const p = roadNear(x, z, 0);
      if (pl.inCar) { const c = pl.inCar; clearSpot(p); c.place(p.x, p.z, p.h); c.vx = c.vz = 0; pl.x = p.x; pl.z = p.z; }
      else { const sx = p.h === 0 ? p.x + M.RW / 2 + 1.5 : p.x, sz = p.h === 0 ? p.z : p.z + M.RW / 2 + 1.5; pl.x = sx; pl.z = sz; pl.y = 0.15; pl.vy = 0; }
      MC.game.time += 0;
      MC.hud.toast(`🚕 Ride313 — arrived at ${d.label}  (-${money(fare)})`, 2200);
      MC.city.cull(pl.x, pl.z, MC.game.far);
      setTimeout(() => document.body.classList.remove('fadeout'), 250);
    }, 700);
  }

  // ------------------------------------------------------------------ camera / photo mode
  function photo(on) {
    PH.photo = on;
    MC.player.photo = on;
    if (!on) MC.player.selfie = false;
    document.body.classList.toggle('photo', on);
    if (on) { MC.hud.toast('Photo mode — frame your shot. 🤳 for selfie.', 1600); if (!MC.input.touch) { const c = $('game'); c.requestPointerLock && c.requestPointerLock(); } }
  }
  PH.photoExit = () => photo(false);
  PH.snapNow = () => snap();
  function scoreShot() {
    const pl = MC.player, cam = MC.game.camera, st = S();
    cam.updateMatrixWorld();
    const fr = new THREE.Frustum(), pm = new THREE.Matrix4();
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
    const v = new THREE.Vector3();
    let peds = 0, cops = 0, dead = 0, cars = 0, fancy = 0, tags = [];
    for (const p of MC.peds.list) { v.set(p.x, 1.2, p.z); const d = v.distanceTo(cam.position); if (d < 30 && fr.containsPoint(v)) { if (p.dead) dead++; else if (p.cop) cops++; else peds++; } }
    for (const c of MC.veh.cars) { v.set(c.x, 0.8, c.z); const d = v.distanceTo(cam.position); if (d < 35 && fr.containsPoint(v)) { cars++; if (c.T.value > 60000) fancy++; if (c.wrecked) tags.push('wreck'); } }
    const night = MC.game.isNight ? MC.game.isNight() : false;
    let likes = 8 + Math.sqrt(st.followers) * 1.6 + peds * 4 + cars * 3 + fancy * 22 + cops * 15 + dead * 30;
    if (pl.selfie) likes *= 1.5;
    if (pl.inCar && pl.inCar.owned) likes += 20;
    if (MC.game.stars) likes += 40 * MC.game.stars;
    if (night) likes *= 1.15;
    if (L_outfitBling()) likes *= 1.2;
    likes *= U.rand(0.7, 1.4);
    const where = M.districtAt(pl.x, pl.z);
    const caps = [];
    if (pl.selfie) caps.push(U.pick([`Me in ${where} 😎`, `${where} state of mind`, 'Outfit check 🔥', 'Main character energy', 'Not a care in the world']));
    if (dead) caps.push(U.pick(['rough night in the D 💀', 'it\'s not what it looks like', 'Detroit be Detroit']));
    if (cops) caps.push(U.pick(['say hi to the police 👮', 'they can\'t catch me', '12 is everywhere today']));
    if (fancy) caps.push(U.pick(['dream car spotted 🏎️', 'would steal. would.', 'slab life']));
    if (!caps.length) caps.push(U.pick([`${where} 📍`, 'Motor City views', 'Pure Michigan 🌆', 'the D never sleeps', 'golden hour in the city', 'vibes']));
    return { likes: Math.round(likes), caption: U.pick(caps) + (night ? ' 🌙' : '') };
  }
  function L_outfitBling() { const o = MC.life.outfit(); return o && (o.chain || o.topStyle === 'suit'); }
  function snap() {
    const g = MC.game, canvas = g.renderer.domElement;
    MC.audio && MC.audio.shutter && MC.audio.shutter();
    document.body.classList.add('snapflash');
    setTimeout(() => document.body.classList.remove('snapflash'), 180);
    // render now and read back in the same task (no preserveDrawingBuffer needed)
    g.renderer.render(MC.scene, g.camera);
    const W = 360, H = Math.round(W * canvas.height / canvas.width);
    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
    const cx = c2.getContext('2d');
    try { cx.drawImage(canvas, 0, 0, W, H); } catch (e) { /* ignore */ }
    // light "filter" + watermark
    cx.fillStyle = 'rgba(255,170,80,0.06)'; cx.fillRect(0, 0, W, H);
    cx.font = 'bold 12px sans-serif'; cx.fillStyle = 'rgba(255,255,255,0.8)'; cx.fillText('@you · ' + M.districtAt(MC.player.x, MC.player.z), 8, H - 8);
    let img = null; try { img = c2.toDataURL('image/jpeg', 0.72); } catch (e) { /* tainted */ }
    const sc = scoreShot();
    const st = S();
    // only keep images for the 6 newest posts (localStorage space)
    const p = { who: 'you', text: sc.caption, likes: 0, img, t: Date.now(), me: true, keepImg: true, target: sc.likes, gain: 0 };
    st.posts.push(p);
    let keep = 0; for (let k = st.posts.length - 1; k >= 0; k--) if (st.posts[k].img) { keep++; if (keep > 6) { st.posts[k].img = null; st.posts[k].keepImg = false; } }
    if (st.posts.length > 40) st.posts.shift();
    MC.hud.toast(`📸 Posted to Motorgram: "${sc.caption}"`, 2000);
    MC.life.bump && st.stats && 0;
    pending.push(p);
    MC.life.save();
  }
  const pending = []; // posts whose likes are still rolling in
  PH.update = function (dt) {
    // likes roll in over ~40 s
    for (let k = pending.length - 1; k >= 0; k--) {
      const p = pending[k];
      const add = Math.max(1, Math.round(p.target * dt / 40 * U.rand(0.5, 1.5)));
      p.likes = Math.min(p.target, p.likes + add);
      if (p.likes >= p.target) {
        pending.splice(k, 1);
        const gain = Math.round(p.target * U.rand(0.2, 0.45));
        p.gain = gain; S().followers += gain;
        PH.notify('Motorgram', `"${p.text.slice(0, 28)}" got ${p.likes.toLocaleString()} likes · +${gain} followers`);
        MC.life.save();
      }
    }
    // photo mode controls
    if (PH.photo) {
      const I = MC.input;
      if (I.consume('KeyF') || I.consume('Enter') || I.consume('KeyX')) snap();
      if (I.consume('KeyV')) MC.player.selfie = !MC.player.selfie;
      if (MC.player.dead || MC.player.inCar && MC.player.selfie) MC.player.selfie = false;
      if (MC.player.dead) photo(false);
    }
    // ambient feed + news
    feedT -= dt;
    if (feedT <= 0) {
      feedT = U.rand(45, 90);
      const n = U.pick(NPCS);
      PH.post(n[0], n[1], Math.round(U.rand(20, 4000)));
      if (Math.random() < 0.25) { const st = S(); st.news = st.news || []; st.news.unshift(U.pick(HEADLINES)); st.news.length = Math.min(st.news.length, 15); }
      if (MC.game.stars >= 3 && Math.random() < 0.6) PH.post(U.pick(NPCS)[0], U.pick(['Police chase going on RIGHT NOW in ' + M.districtAt(MC.player.x, MC.player.z) + ' 🚨', 'Helicopters everywhere what is happening', 'Somebody is having a really bad day lol']), Math.round(U.rand(200, 3000)));
    }
    if (open && app === 'home') { const c = $('phoneClock'); if (c) c.textContent = MC.game.clockStr ? MC.game.clockStr() : ''; }
    // remember the most recent registered car for Reggie
    const pl = MC.player;
    if (pl.inCar && pl.inCar.owned && !pl.inCar.T.police) {
      const c = pl.inCar, st = S(), g = st.garage;
      if (!g || g.type !== c.type || g.color !== c.color || JSON.stringify(g.mods) !== JSON.stringify(c.mods) || !!g.nitro !== !!c.nitro) { st.garage = { type: c.type, color: c.color, mods: c.mods, nitro: c.nitro ? 1 : 0 }; MC.life.save(); }
    }
  };
})();
