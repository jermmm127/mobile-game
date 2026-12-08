'use strict';
// Story mode: "Eight Mile to Shelby" — mission engine (cutscenes, objectives, timers, saves) + campaign content.
(function () {
  const U = MC.U, M = MC.map;
  const ST = (MC.story = { idx: 0, active: null, marker: null, cutscene: null });
  const SAVE_KEY = 'motorcity.story.v1';

  // ------------------------------------------------------------------ cast
  const CAST = {
    dre: { name: 'Dre' },
    tay: { name: 'Tay', o: { female: true, skin: 0x8d5524, top: 0xff5d8f, pants: 0x1b2631, hair: 0x0f0f10, hairStyle: 'braids', jacket: 0x1d1d22 } },
    ma: { name: 'Ma', o: { female: true, skin: 0x6b4226, top: 0x6ab0c8, pants: 0x6ab0c8, hair: 0x8a8a8a, hairStyle: 'bun', shoes: 0xffffff } },
    reggie: { name: 'Uncle Reggie', o: { female: false, skin: 0x4a2c17, top: 0x3d5a80, pants: 0x2b3a55, hair: 0x9a9a9a, hairStyle: 'bald', beard: true, scale: 1.05 } },
    biglo: { name: 'Big Lo', o: { female: false, skin: 0x3d2614, top: 0x9b30ff, jacket: 0x111111, hairStyle: 'cap', capCol: 0x9b30ff, beard: true, scale: 1.14, bandana: 0x9b30ff } },
    kowalski: { name: 'Det. Kowalski', o: { female: false, skin: 0xffdbac, top: 0xf2f2f2, jacket: 0x6b705c, pants: 0x3d4a56, hair: 0x8a5a2a, hairStyle: 'short' } },
    vince: { name: 'Vince Marchetti', o: { female: false, skin: 0xe0ac69, top: 0x111111, jacket: 0x2b2d42, pants: 0x2b2d42, hair: 0x2b1a10, hairStyle: 'short', shoes: 0x3a2a1a } },
    rosa: { name: 'Rosa', o: { female: true, skin: 0xc68642, top: 0xef233c, jacket: 0x111111, pants: 0x1b2631, hair: 0x2b1a10, hairStyle: 'long' } },
    gerald: { name: 'Gerald (Realtor)', o: { female: false, skin: 0xffdbac, top: 0x8ecae6, pants: 0xc9b38a, jacket: 0x1d3557, hair: 0xd9b26a, hairStyle: 'fade' } },
    boss: { name: 'Manager', o: { female: false, skin: 0xe0ac69, top: 0xf1f1f1, pants: 0x1b2631, hairStyle: 'short', hair: 0x111111 } },
  };

  // ------------------------------------------------------------------ places (resolved after the city is built)
  const PL = {};
  function resolvePlaces() {
    const C = MC.city, X = M.X, Z = M.Z, H = M.RW / 2 + M.SW / 2;
    const side = (i, j, f) => ({ x: X(i) + H + (f === undefined ? 0.5 : f) * (M.P - 2 * H), z: Z(j + 1) - H });
    const near = (list, x, z) => list.reduce((b, s) => (!b || Math.hypot(s.x - x, s.z - z) < Math.hypot(b.x - x, b.z - z) ? s : b), null);
    const siteDoor = (s) => ({ x: (s.x0 + s.x1) / 2, z: s.z1 + 3 });
    PL.home = side(10, 4, 0.5);
    const food = C.interactions.filter((i) => i.kind === 'food');
    // step out of a building onto the street side (the nearest wall can be the back wall, which used to
    // drop mission markers in alleys between buildings)
    const streetDist = (q) => Math.min(Math.abs(q.x - Math.round(q.x / M.P) * M.P), Math.abs(q.z - Math.round(q.z / M.P) * M.P));
    const outside = (p) => {
      const r = C.interiorAt(p.x, p.z);
      if (!r) return p;
      const cands = [[p.x - r.x0, -1, 0], [r.x1 - p.x, 1, 0], [p.z - r.z0, 0, -1], [r.z1 - p.z, 0, 1]].map((e) => ({ x: e[1] ? (e[1] < 0 ? r.x0 - 3.5 : r.x1 + 3.5) : p.x, z: e[2] ? (e[2] < 0 ? r.z0 - 3.5 : r.z1 + 3.5) : p.z, w: e[0] }));
      const ok = cands.filter((q) => !M.pointBlocked(q.x, 1, q.z) && streetDist(q) < M.RW / 2 + M.SW + 2).sort((a, b) => a.w - b.w);
      if (ok.length) {
        // centre it on the sidewalk so the player isn't left standing on the kerb edge
        const q = ok[0], gx = Math.round(q.x / M.P) * M.P, gz = Math.round(q.z / M.P) * M.P, sw = M.RW / 2 + M.SW * 0.5;
        if (Math.abs(q.x - gx) <= Math.abs(q.z - gz)) return { x: gx + Math.sign(q.x - gx || 1) * sw, z: q.z };
        return { x: q.x, z: gz + Math.sign(q.z - gz || 1) * sw };
      }
      const best = cands.sort((a, b) => streetDist(a) - streetDist(b))[0];
      // snap onto the sidewalk of the closest street
      const gx = Math.round(best.x / M.P) * M.P, gz = Math.round(best.z / M.P) * M.P, sw = M.RW / 2 + M.SW / 2;
      return Math.abs(best.x - gx) < Math.abs(best.z - gz) ? { x: gx + Math.sign(best.x - gx || 1) * sw, z: best.z } : { x: best.x, z: gz + Math.sign(best.z - gz || 1) * sw };
    };
    const d = near(food, 760, 1060); PL.diner = outside({ x: d.x, z: d.z });
    const bay = C.autoBays.find((b) => b.first && b.x0 < 500) || C.autoBays[0];
    PL.reggie = { x: (bay.x0 + bay.x1) / 2, z: bay.z1 + 4 }; PL.bay = { x: (bay.x0 + bay.x1) / 2, z: (bay.z0 + bay.z1) / 2 };
    const comp = (g) => C.robSites.find((s) => s.kind === 'compound' && s.gang === g);
    PL.kings = siteDoor(comp('kings')); PL.kingsIn = comp('kings');
    PL.vipers = siteDoor(comp('vipers')); PL.vipersIn = comp('vipers');
    PL.locos = siteDoor(comp('locos'));
    PL.police = { x: M.POLICE_SPAWN.x, z: M.POLICE_SPAWN.z };
    const ren = C.interiors.find((r) => r.name === 'Renaissance Tower Lobby');
    PL.rencen = { x: (ren.x0 + ren.x1) / 2, z: ren.z1 + 4 };
    const bank = near(C.robSites.filter((s) => s.kind === 'bank').map((s) => ({ s, x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2 })), 850, 1150);
    PL.bank = { x: bank.x, z: bank.s.z1 + 6 }; PL.bankSite = bank.s;
    const cas = C.interactions.find((i) => i.kind === 'gamble'); PL.casino = { x: cas.x, z: cas.z };
    PL.plaza = { x: X(7) + 50, z: Z(13) + 50 };
    PL.river = { x: 40, z: M.RIVER_Z - 8 };
    PL.newcenter = side(6, 2, 0.3);
    PL.midtown = side(8, 6, 0.5);
    PL.market = side(11, 8, 0.2);
    PL.corner = { x: X(10) + 8, z: Z(5) - 8 };
    const wh = near(C.robSites.filter((s) => s.kind === 'store').map((s) => ({ s, x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2 })), 1250, 1330);
    PL.rivertown = { x: wh.x, z: wh.s.z1 + 4 };
    PL.shelby = MC.shelby.dream; PL.shelbySign = MC.shelby.signAt;
    PL.jefferson = [];
    for (let k = 1; k <= 13; k += 2) PL.jefferson.push({ x: X(k), z: Z(14) - 3 });
    PL.loop = [{ x: X(7), z: Z(12) - 3 }, { x: X(7), z: Z(9) }, { x: X(10), z: Z(9) }, { x: X(10), z: Z(6) }, { x: X(13), z: Z(6) }, { x: X(13), z: Z(13) }, { x: X(9), z: Z(13) }, { x: X(9), z: Z(14) }];
  }
  const P = (k, dx, dz) => ({ x: PL[k].x + (dx || 0), z: PL[k].z + (dz || 0) });

  // ------------------------------------------------------------------ campaign
  // Each mission: id, ch (chapter), title, at (place), need (cash gate), intro (cutscene lines), steps, outro, reward
  const L = (who, text) => ({ who, text });
  const CH = ['1 · EAST SIDE', '2 · HUSTLE', '3 · HEAT', '4 · BIG FISH', '5 · WAR', '6 · OUT'];
  const MISSIONS = [
    // ---------------- Chapter 1
    { ch: 0, title: 'Third Shift', at: 'diner', cast: ['boss', 'tay'], intro: [
      L('boss', 'Dre. Third time late this week. I can\'t keep covering for you.'), L('dre', 'Bus broke down on Gratiot, man. I was walking.'),
      L('boss', 'Then walk home. Apron. Now.'), L('tay', 'Yo! Coney King! Heard you got promoted to unemployed.'),
      L('dre', 'Tay. Not today.'), L('tay', 'Get in. My car\'s parked out back. You drive, I\'m tired.') ],
      steps: [{ t: 'spawnCar', id: 'tayCar', type: 'meridian', near: 'diner', color: 0xff5d8f }, { t: 'enter', id: 'tayCar', label: 'Get in Tay\'s car' }, { t: 'deliver', at: 'home', label: 'Drive to Ma\'s house on the East Side', car: 'tayCar' }],
      outro: [L('tay', 'Look at you. Twenty-four, broke, and still living with your mama.'), L('dre', 'Least my mama got a house.'), L('tay', 'For now. Go in. I\'ll holla.')], reward: 150 },
    { ch: 0, title: 'Rent Due', at: 'home', cast: ['ma', 'tay'], intro: [
      L('ma', 'Andre. Sit down. The landlord came by. Twelve hundred by Friday or we out.'), L('dre', 'Friday? Ma, it\'s Wednesday.'),
      L('ma', 'I\'m pulling doubles at Receiving. It ain\'t enough. It\'s never enough.'), L('dre', 'I got you. I promise.'),
      L('tay', '(on the phone) Party store on the next block. Clerk falls asleep by nine. Just saying.') ],
      steps: [{ t: 'rob', kind: 'store', label: 'Rob any party store (aim at the clerk)' }, { t: 'lose', label: 'Lose the cops if you have any' }, { t: 'money', amount: 1200, pay: true, label: 'Have $1,200 for rent' }, { t: 'deliver', at: 'home', onFoot: true, label: 'Bring the rent home' }],
      outro: [L('ma', 'Where\'d you get this, Andre?'), L('dre', 'Picked up some shifts.'), L('ma', '...Mm-hm. Don\'t lie to your mother in her own kitchen.')], reward: 200 },
    { ch: 0, title: 'Uncle Reggie\'s', at: 'reggie', cast: ['reggie'], intro: [
      L('reggie', 'Little Andre! Last time I saw you, you was stealing hubcaps for fun.'), L('dre', 'Now I need to do it for money, Unc.'),
      L('reggie', 'Ha! Then here\'s a real order. Customer wants a Pivot. Compact, clean, no dents. Bring it to the bay.') ],
      steps: [{ t: 'steal', cls: 'Compact', label: 'Steal a Pivot Compact (look for small hatchbacks)' }, { t: 'deliver', at: 'bay', minHp: 0.55, label: 'Bring it to Reggie\'s bay without wrecking it' }],
      outro: [L('reggie', 'Barely a scratch. You got your daddy\'s hands. That\'s a compliment, I promise.')], reward: 1500 },
    { ch: 0, title: 'Pony Car', at: 'reggie', cast: ['reggie'], intro: [
      L('reggie', 'Big money order. A Stallion GT is parked up in Midtown. Owner put an alarm on it.'), L('dre', 'Alarm means cops.'), L('reggie', 'Alarm means drive fast. Lose them before you come here. I don\'t need heat.') ],
      steps: [{ t: 'spawnCar', id: 'pony', type: 'stallion', near: 'midtown', color: 0x0077b6, parked: true }, { t: 'enter', id: 'pony', label: 'Steal the Stallion GT in Midtown' }, { t: 'stars', n: 2 }, { t: 'lose', label: 'Lose the cops' }, { t: 'deliver', at: 'bay', car: 'pony', label: 'Deliver the Stallion to Reggie' }],
      outro: [L('reggie', 'Now THAT\'S a car. You want a job? You got a job.')], reward: 2500 },
    { ch: 0, title: 'Kings\' Tax', at: 'home', cast: ['ma'], intro: [
      L('ma', 'Some boys in purple came by. Said the block owes Big Lo now. A tax.'), L('dre', 'Big Lo don\'t own this street.'),
      L('ma', 'Andre, don\'t you do nothing stupid.'), L('dre', 'Too late for that, Ma.') ],
      steps: [{ t: 'kill', at: 'corner', n: 4, gang: 'kings', label: 'Run the Kings off Ma\'s corner' }, { t: 'call', lines: [L('biglo', 'You the Coleman boy? You just touched my people.'), L('biglo', 'You owe me now. Sleep light.')] }, { t: 'lose', label: 'Lose any heat' }],
      outro: [], reward: 1000 },
    { ch: 0, title: 'Bad Batch', at: 'home', cast: ['tay'], intro: [
      L('tay', 'You stepped on Big Lo\'s toes. You need cash and friends, fast.'), L('dre', 'You got an idea or you just here to judge?'),
      L('tay', 'Vipers got a stash house on the West Side. They\'re sloppy. In and out.') ],
      steps: [{ t: 'gotoSite', kind: 'stash', gang: 'vipers', label: 'Go to the Westside Vipers stash house' }, { t: 'holdSite', kind: 'stash', gang: 'vipers', label: 'Grab the stash (hold E inside)' }, { t: 'lose', label: 'Get away' }, { t: 'deliver', at: 'home', label: 'Lay low at Ma\'s' }],
      outro: [L('tay', 'That\'s product. You can flip that on the corner, or let it sit and get us both killed.'), L('dre', 'Guess I\'m a salesman now.')], reward: 1500 },
    // ---------------- Chapter 2
    { ch: 1, title: 'Corner Economics', at: 'market', need: 5000, cast: ['tay'], intro: [
      L('tay', 'Eastern Market on a Saturday. Everybody\'s buying something.'), L('dre', 'I ain\'t a dealer, Tay.'), L('tay', 'You are for the next ten bags. Watch for cops.') ],
      steps: [{ t: 'give', item: 'drugs', n: 10 }, { t: 'sell', n: 10, label: 'Sell 10 bags to street buyers (💲 markers)' }],
      outro: [L('tay', 'See? Small business owner.')], reward: 800 },
    { ch: 1, title: 'Detective Kowalski', at: 'police', need: 5000, cast: ['kowalski'], intro: [
      L('kowalski', 'Andre Coleman. Car thief, store robber, part-time dealer. Busy month.'), L('dre', 'I want a lawyer.'),
      L('kowalski', 'Relax, I\'m not here to cuff you. I\'m here to hire you.'), L('kowalski', 'There\'s an evidence van heading downtown. It can\'t get there. Stop it.') ],
      steps: [{ t: 'chase', type: 'cargo', near: 'police', label: 'Stop the evidence van (destroy it or kill the driver)' }, { t: 'lose', label: 'Lose the heat' }],
      outro: [L('kowalski', '(text) Nice work. You belong to me now, Coleman.')], reward: 3000 },
    { ch: 1, title: 'Paper Trail', at: 'police', need: 5000, cast: ['kowalski'], intro: [
      L('kowalski', 'A pawnbroker\'s been talking to Internal Affairs. Rob his shop. Make it look like a robbery.'), L('dre', 'It IS a robbery.'),
      L('kowalski', 'And wipe his cameras. If I see your face on tape, I\'m not helping you.') ],
      steps: [{ t: 'rob', kind: 'pawn', label: 'Rob a pawn shop' }, { t: 'wipe', label: 'Wipe the CCTV recorder in the back room' }, { t: 'lose', label: 'Get clear' }],
      outro: [], reward: 2500 },
    { ch: 1, title: 'Jefferson Drag', at: 'river', need: 5000, cast: ['tay'], intro: [
      L('tay', 'Street race down Jefferson. Winner takes the pot.'), L('dre', 'In what car?'), L('tay', 'In the fastest thing you can steal in the next minute.') ],
      steps: [{ t: 'steal', any: true, label: 'Grab a fast car' }, { t: 'race', route: 'jefferson', time: 70, label: 'Race down Jefferson Ave — hit every checkpoint' }],
      outro: [L('tay', 'You drove that like your rent was due. Oh wait.')], reward: 3500 },
    { ch: 1, title: 'Taco Tuesday', at: 'locos', need: 5000, cast: ['rosa'], intro: [
      L('rosa', 'You\'re the one who robbed the Vipers. Brave. Stupid, but brave.'), L('dre', 'Heard the Vipers ain\'t your friends either.'),
      L('rosa', 'They hit my cousin\'s taco truck every Tuesday. Today is Tuesday. Help me hold the block.') ],
      steps: [{ t: 'defend', at: 'locos', dur: 60, gang: 'vipers', label: 'Hold off the Vipers' }],
      outro: [L('rosa', 'Okay. Okay, East Side. You can eat here free. For life.')], reward: 3000 },
    { ch: 1, title: 'Under the Bridge', at: 'reggie', need: 5000, cast: ['reggie'], intro: [
      L('reggie', 'Buyer from across the river wants a car TONIGHT. Meet is at the riverwalk, west end.'), L('reggie', 'Ninety seconds or he leaves. Don\'t scratch it.') ],
      steps: [{ t: 'spawnCar', id: 'export', type: 'regent', near: 'reggie', color: 0x0b0b0b }, { t: 'enter', id: 'export', label: 'Get in the Regent XL' }, { t: 'deliver', at: 'river', car: 'export', time: 95, minHp: 0.5, label: 'Get to the riverwalk meet' }],
      outro: [], reward: 4000 },
    // ---------------- Chapter 3
    { ch: 2, title: 'Ride or Die', at: 'home', need: 20000, cast: [], intro: [
      L('biglo', '(phone) Your girl Tay is with me. Come get her. Bring that attitude.'), L('dre', 'You touch her, Lo, I swear to God.'), L('biglo', 'Kings compound. Clock\'s ticking.') ],
      steps: [{ t: 'goto', at: 'kings', label: 'Get to the Kings compound' }, { t: 'kill', at: 'kings', n: 8, gang: 'kings', label: 'Fight through the Kings' }, { t: 'hold', at: 'kings', dz: -12, dur: 4, label: 'Untie Tay (hold E)' }, { t: 'lose', label: 'Get out of there' }],
      outro: [L('tay', 'Took you long enough.'), L('dre', 'You\'re welcome.'), L('tay', '...Thank you. Now get me a burger, I\'ve been tied up for six hours.')], reward: 6000 },
    { ch: 2, title: 'The Shopping List', at: 'reggie', need: 20000, cast: ['reggie'], intro: [
      L('reggie', 'Three cars. A Sports, a Luxury SUV and a Muscle. One at a time, to my bay.'), L('dre', 'That\'s a lot of grand theft.'), L('reggie', 'That\'s a lot of money.') ],
      steps: [{ t: 'steal', cls: 'Sports', label: 'Steal a Sports car (Sting Z06 or Kaze GT-R)' }, { t: 'deliver', at: 'bay', label: 'Deliver it' }, { t: 'steal', cls: 'Luxury SUV', label: 'Steal a Luxury SUV (Regent XL)' }, { t: 'deliver', at: 'bay', label: 'Deliver it' }, { t: 'steal', cls: 'Muscle', label: 'Steal a Muscle car (Stallion or Brute)' }, { t: 'deliver', at: 'bay', label: 'Deliver it' }],
      outro: [L('reggie', 'Nephew, you just paid off my second mortgage.')], reward: 12000 },
    { ch: 2, title: 'Armored', at: 'police', need: 20000, cast: ['kowalski'], intro: [
      L('kowalski', 'Cash transport leaving downtown in five minutes. Light security. Heavy cash.'), L('kowalski', 'Take it. I get forty percent.'), L('dre', 'Thirty.'), L('kowalski', 'Forty, or I remember your name.') ],
      steps: [{ t: 'chase', type: 'cargo', near: 'bank', label: 'Stop the armored van' }, { t: 'collect', at: 'chaseWreck', n: 3, label: 'Grab the cash bags from the wreck' }, { t: 'lose', label: 'Lose the cops' }],
      outro: [], reward: 9000 },
    { ch: 2, title: 'Wiretap', at: 'police', need: 20000, cast: ['kowalski'], intro: [L('kowalski', 'Vince Marchetti. Rivertown money man. I want ears in his places. Three bugs.')],
      steps: [{ t: 'hold', at: 'rivertown', dur: 3, label: 'Plant bug #1 (hold E)' }, { t: 'hold', at: 'casino', dur: 3, label: 'Plant bug #2 in the casino (hold E)' }, { t: 'hold', at: 'rencen', dur: 3, label: 'Plant bug #3 at the tower lobby (hold E)' }],
      outro: [L('kowalski', 'Good boy. Now Marchetti knows your name too, by the way. Small city.')], reward: 5000 },
    { ch: 2, title: 'Greektown Lights', at: 'casino', need: 20000, cast: ['tay'], intro: [L('tay', 'Casino count room. They wheel the cash out at midnight.'), L('dre', 'And we wheel it out at 11:59.')],
      steps: [{ t: 'hold', at: 'casino', dur: 10, label: 'Crack the count room (hold E)' }, { t: 'stars', n: 3 }, { t: 'lose', label: 'Lose three stars of heat' }],
      outro: [L('tay', 'We are SO going to hell.'), L('dre', 'Long as it\'s in the suburbs.')], reward: 15000 },
    { ch: 2, title: 'Kowalski\'s Cut', at: 'police', need: 20000, cast: ['kowalski'], intro: [L('kowalski', 'Forty percent. Five grand, cash. And my informant on the East Side is getting chatty — handle it.')],
      steps: [{ t: 'money', amount: 5000, pay: true, label: 'Pay Kowalski $5,000' }, { t: 'chase', type: 'meridian', near: 'home', label: 'Stop the informant\'s car' }],
      outro: [L('dre', 'One day, Kowalski.'), L('kowalski', 'One day, sure. Not today.')], reward: 3000 },
    // ---------------- Chapter 4
    { ch: 3, title: 'Mr. Marchetti', at: 'rencen', need: 50000, cast: ['vince'], intro: [
      L('vince', 'Andre. Sit. The man who bugged my casino.'), L('dre', 'I don\'t know nothing about that.'),
      L('vince', 'Relax. I admire initiative. A Kaze GT-R is parked in New Center. Bring it to me and we\'re even.') ],
      steps: [{ t: 'spawnCar', id: 'gtr', type: 'kaze', near: 'newcenter', color: 0xadb5bd, parked: true }, { t: 'enter', id: 'gtr', label: 'Steal the Kaze GT-R in New Center' }, { t: 'deliver', at: 'rencen', car: 'gtr', minHp: 0.7, label: 'Bring it to Marchetti — no damage' }],
      outro: [L('vince', 'Beautiful. Come back when you\'re ready for real money. I\'m talking about a bank.')], reward: 8000 },
    { ch: 3, title: 'Casing First Motor', at: 'bank', need: 50000, cast: ['tay'], intro: [L('tay', 'Before we rob a bank, we look at the bank. Go in, shoot out at least two cameras, walk out.')],
      steps: [{ t: 'goto', at: 'bank', dz: -10, label: 'Walk into First Motor Bank' }, { t: 'cams', n: 2, label: 'Shoot out two security cameras' }, { t: 'lose', label: 'Leave and lose any heat' }],
      outro: [], reward: 2000 },
    { ch: 3, title: 'Getaway Wheels', at: 'reggie', need: 50000, cast: ['reggie'], intro: [L('reggie', 'You need a getaway car that ain\'t reported stolen. Grab a Brute and register it here, legit-ish.')],
      steps: [{ t: 'steal', type: 'brute', label: 'Steal a Brute SRT' }, { t: 'register', label: 'Register it at an auto shop (drive into the bay, press E)' }],
      outro: [L('reggie', 'Papers say you bought it from a "Mr. Smith." Don\'t ask.')], reward: 3000 },
    { ch: 3, title: 'The Crew', at: 'locos', need: 50000, cast: ['rosa'], intro: [L('rosa', 'A bank? You need a shooter. I\'m in, for a quarter.'), L('dre', 'Done. Now I need a driver.')],
      steps: [{ t: 'deliver', at: 'home', label: 'Pick up Tay on the East Side' }, { t: 'deliver', at: 'reggie', label: 'Meet at Reggie\'s to plan' }],
      outro: [L('reggie', 'Vault\'s in the back. Security office on the left. Kill the tape or you\'re all famous.'), L('tay', 'Let\'s go make some bad decisions.')], reward: 2000 },
    { ch: 3, title: 'The First Motor Job', at: 'reggie', need: 50000, cast: ['tay', 'rosa'], intro: [L('rosa', 'Guards first. Then vault. Then the tape.'), L('dre', 'Then Shelby Township.')],
      steps: [{ t: 'goto', at: 'bank', label: 'Hit First Motor Bank' }, { t: 'vault', label: 'Drill the vault (hold E in the vault)' }, { t: 'wipe', label: 'Wipe the footage in the security office' }, { t: 'lose', label: 'Escape the city heat' }],
      outro: [L('tay', 'We did it. We actually did it.'), L('dre', 'Somebody call Marchetti. Tell him we got his cut.')], reward: 25000 },
    { ch: 3, title: 'Double Cross', at: 'plaza', need: 50000, cast: ['vince'], intro: [L('vince', 'Hart Plaza. Bring my share.'), L('vince', '...Actually, keep it. I\'ll take it off your body.')],
      steps: [{ t: 'defend', at: 'plaza', dur: 75, gang: 'kings', label: 'Survive Marchetti\'s ambush' }, { t: 'lose', label: 'Get away' }],
      outro: [L('dre', 'Marchetti wants a war? He got one.')], reward: 8000 },
    // ---------------- Chapter 5
    { ch: 4, title: 'Kings Fall', at: 'kings', need: 100000, cast: ['rosa'], intro: [L('rosa', 'Big Lo works for Marchetti now. Cut off the arm, the head bleeds.'), L('dre', 'Let\'s end this.')],
      steps: [{ t: 'kill', at: 'kings', n: 12, gang: 'kings', boss: 'biglo', label: 'Take down Big Lo and his crew' }, { t: 'lose', label: 'Lose any heat' }],
      outro: [L('dre', 'East Side ain\'t yours no more, Lo.')], reward: 15000 },
    { ch: 4, title: 'Southwest Alliance', at: 'locos', need: 100000, cast: ['rosa'], intro: [L('rosa', 'My turn. The Vipers compound. You owe me.')],
      steps: [{ t: 'kill', at: 'vipers', n: 10, gang: 'vipers', label: 'Clear the Vipers compound' }, { t: 'holdSite', kind: 'compound', gang: 'vipers', label: 'Bag up their product (hold E)' }, { t: 'lose', label: 'Get out' }],
      outro: [L('rosa', 'West Side is ours. Sell that product — it\'s your cut.')], reward: 12000 },
    { ch: 4, title: 'Hot Product', at: 'market', need: 100000, cast: ['tay'], intro: [L('tay', 'You\'re sitting on a mountain. Move it before somebody takes it.')],
      steps: [{ t: 'give', item: 'drugs', n: 20 }, { t: 'sell', n: 20, label: 'Sell 20 bags to buyers' }],
      outro: [], reward: 6000 },
    { ch: 4, title: 'Kowalski\'s Last Favor', at: 'police', need: 100000, cast: ['kowalski'], intro: [L('kowalski', 'Marchetti paid me more than you. Nothing personal.'), L('kowalski', 'Every cop in Detroit has your picture now.')],
      steps: [{ t: 'stars', n: 3, lethal: true }, { t: 'lose', label: 'Survive and lose the cops' }, { t: 'chase', type: 'police', near: 'police', label: 'Run down Kowalski\'s cruiser' }],
      outro: [L('dre', 'Should\'ve taken thirty percent.')], reward: 10000 },
    { ch: 4, title: 'Marchetti\'s Money', at: 'rivertown', need: 100000, cast: ['tay'], intro: [L('tay', 'Marchetti keeps his cash in a Rivertown front. Take it all.')],
      steps: [{ t: 'kill', at: 'rivertown', n: 8, gang: 'kings', label: 'Clear Marchetti\'s guards' }, { t: 'hold', at: 'rivertown', dur: 8, label: 'Empty the safe (hold E)' }, { t: 'lose', label: 'Escape' }],
      outro: [L('vince', '(phone) You just made the worst mistake of your life.'), L('dre', 'Nah. That was coming back to Detroit after you.')], reward: 30000 },
    { ch: 4, title: 'Loop', at: 'diner', need: 100000, cast: ['tay'], intro: [L('tay', 'One more race. For old times. Downtown loop, beat my time.')],
      steps: [{ t: 'steal', any: true, label: 'Grab some wheels' }, { t: 'race', route: 'loop', time: 120, label: 'Race the downtown loop' }],
      outro: [L('tay', 'Fine. You win. Don\'t let it go to your head, suburb boy.')], reward: 8000 },
    // ---------------- Chapter 6
    { ch: 5, title: 'House Hunting', at: 'home', need: 150000, cast: ['ma'], intro: [L('ma', 'Andre, why are you showing me houses in Shelby Township?'), L('dre', 'Because one of them is yours, Ma.')],
      steps: [{ t: 'deliver', at: 'shelbySign', label: 'Drive north on Woodward past 8 Mile to Shelby Township' }, { t: 'goto', at: 'shelby', label: 'Meet the realtor at the house by the lake' }],
      outro: [L('gerald', 'Welcome! Four bed, three bath, lake view, top schools. Two-fifty down and it\'s yours.'), L('dre', 'Cash okay?'), L('gerald', '...We don\'t ask questions in Shelby Township.')], cast2: ['gerald'], reward: 0 },
    { ch: 5, title: 'Down Payment', at: 'shelby', need: 250000, cast: ['gerald'], intro: [L('gerald', 'Sign here, here, and... here. And the check?')],
      steps: [{ t: 'money', amount: 250000, pay: true, label: 'Pay the $250,000 down payment' }],
      outro: [L('gerald', 'Congratulations, homeowner!'), L('dre', 'Homeowner. Say that again.')], reward: 0 },
    { ch: 5, title: 'Moving Day', at: 'home', cast: ['ma', 'tay'], intro: [L('ma', 'Forty years on this block.'), L('tay', 'Don\'t cry, Ms. Coleman, you\'ll make ME cry.'), L('dre', 'Get in, Ma. Let\'s go home.')],
      steps: [{ t: 'spawnCar', id: 'family', type: 'regent', near: 'home', color: 0xf8f9fa }, { t: 'enter', id: 'family', label: 'Get in the car with Ma' }, { t: 'deliver', at: 'shelby', car: 'family', minHp: 0.6, label: 'Drive Ma to Shelby Township — carefully' }],
      outro: [L('ma', 'A lake, Andre. There\'s a lake.')], reward: 0 },
    { ch: 5, title: 'One Last Thing', at: 'shelby', cast: ['tay'], intro: [L('tay', 'Dre. Black SUVs coming up the road. Marchetti found the house.'), L('dre', 'Not here. Not today.')],
      steps: [{ t: 'defend', at: 'shelby', dur: 90, gang: 'kings', label: 'Protect the new house' }, { t: 'kill', at: 'shelby', n: 1, gang: 'kings', boss: 'vince', label: 'Finish Vince Marchetti' }],
      outro: [L('dre', 'It\'s over.'), L('tay', 'So... can I have the guest room?')], reward: 50000 },
    { ch: 5, title: 'Home', at: 'shelby', cast: ['ma', 'tay', 'reggie', 'rosa'], intro: [
      L('reggie', 'Barbecue in Shelby Township. Never thought I\'d see the day.'), L('rosa', 'Nice lawn. Very... quiet.'),
      L('ma', 'I\'m proud of you, Andre. I don\'t like how. But I\'m proud.'), L('dre', 'Eight Mile to Shelby, Ma. We made it out.'),
      L('tay', 'So what now?'), L('dre', 'Now? Now we live.') ],
      steps: [], outro: [], reward: 0, final: true },
  ];
  ST.MISSIONS = MISSIONS;

  // ------------------------------------------------------------------ save / load
  function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ idx: ST.idx, cash: MC.player.cash, drugs: MC.player.items.drugs || 0, jewelry: MC.player.items.jewelry || 0 })); } catch (e) { /* ignore */ } }
  function load() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; } }
  ST.hasSave = () => !!load();
  ST.newGame = function () { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } ST.idx = 0; };
  ST.save = save;

  // ------------------------------------------------------------------ world objects: beacons, enemy markers
  let beacon, ring, scene;
  function makeBeacon() { beacon = new U.Marker(scene, 0xffcc33); ring = null; }
  function showBeacon(x, z, r, big) { beacon.show(x, M.groundH(x, z), z, big ? r * 1.15 : r); }
  function hideBeacon() { if (beacon) beacon.hide(); }
  ST.updateBeacon = function (t, cam) { if (beacon) beacon.update(t, cam); };
  const tagMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
  const tagGeo = new THREE.ConeGeometry(0.18, 0.35, 6); tagGeo.rotateX(Math.PI);
  function tag(ped) { const m = new THREE.Mesh(tagGeo, tagMat); m.position.y = 2.35; m.userData.sharedGeo = true; ped.char.group.add(m); ped.storyTarget = true; }

  // ------------------------------------------------------------------ cutscenes
  const actors = [];
  function spawnActor(key, x, z, h) {
    if (key === 'dre') return null;
    const c = new MC.Char(Object.assign({}, CAST[key].o));
    c.group.position.set(x, M.groundH(x, z), z); c.group.rotation.y = h;
    MC.scene.add(c.group);
    const a = { key, c, x, z, y: c.group.position.y, removed: false };
    actors.push(a);
    return a;
  }
  function clearActors() { for (const a of actors) a.c.dispose(); actors.length = 0; }
  function speakerPos(key) {
    if (key === 'dre') return { x: MC.player.x, y: MC.player.y, z: MC.player.z };
    const a = actors.find((q) => q.key === key);
    return a ? { x: a.x, y: a.y, z: a.z } : null;
  }
  ST.playCutscene = function (lines, at, castKeys, done) {
    const G = MC.game, pl = MC.player;
    if (!lines || !lines.length) { done && done(); return; }
    if (pl.inCar && !at.keepCar) pl.exitCar(true);
    clearActors();
    // stage: Dre at the spot, cast in a semicircle facing him
    const base = at;
    pl.x = base.x; pl.z = base.z; pl.y = M.groundH(base.x, base.z);
    const keys = castKeys || [];
    keys.forEach((k, i) => {
      const a = (i - (keys.length - 1) / 2) * 0.9;
      const x = base.x + Math.sin(a) * 2.6, z = base.z - Math.cos(a) * 2.6;
      spawnActor(k, x, z, Math.atan2(base.x - x, base.z - z));
    });
    pl.h = keys.length ? Math.atan2(actors[0] ? actors[0].x - base.x : 0, actors[0] ? actors[0].z - base.z : -1) : pl.h;
    pl.char.group.position.set(pl.x, pl.y, pl.z); pl.char.group.rotation.y = pl.h; pl.char.group.visible = true;
    ST.cutscene = { lines, k: -1, t: 0, done, base, establish: 2.2 };
    document.body.classList.add('cine');
    nextLine();
    void G;
  };
  function nextLine() {
    const cs = ST.cutscene;
    cs.k++;
    if (cs.k >= cs.lines.length) return endCutscene();
    const ln = cs.lines[cs.k];
    const name = ln.who === 'dre' ? 'Dre' : CAST[ln.who] ? CAST[ln.who].name : ln.who;
    MC.dialog.subtitle(name, ln.text, 99);
    cs.t = Math.max(2.4, ln.text.length * 0.055 + 1.2);
    const sp = speakerPos(ln.who);
    if (sp && ln.who !== 'dre') { const a = actors.find((q) => q.key === ln.who); MC.dialog.say(a ? { x: a.x, y: a.y, z: a.z } : sp, '…', 0.01); }
    cs.who = ln.who;
  }
  function endCutscene() {
    const cs = ST.cutscene;
    ST.cutscene = null;
    document.body.classList.remove('cine');
    MC.dialog.subtitle('', '', 0.01);
    setTimeout(clearActors, 50);
    cs.done && cs.done();
  }
  ST.skip = function () { if (ST.cutscene) { ST.cutscene.lines = []; endCutscene(); } };
  ST.updateCutscene = function (dt, cam) {
    const cs = ST.cutscene;
    if (!cs) return;
    const I = MC.input;
    if (I.consume('Enter') || I.consume('Space') || I.consume('Fire') || I.consume('Escape') || I.consume('KeyE')) { cs.t = 0; }
    cs.t -= dt;
    if (cs.establish > 0) cs.establish -= dt;
    if (cs.t <= 0) { nextLine(); if (!ST.cutscene) return; }
    // camera: establishing orbit, then over-the-shoulder on the speaker
    const b = cs.base;
    let px, py, pz, lx, ly, lz;
    if (cs.establish > 0) {
      const a = performance.now() * 0.00015 + 0.7;
      px = b.x + Math.sin(a) * 14; py = 7 + cs.establish * 2; pz = b.z + Math.cos(a) * 14; lx = b.x; ly = 1.4; lz = b.z;
    } else {
      const sp = speakerPos(cs.who) || { x: b.x, y: 0, z: b.z };
      const other = cs.who === 'dre' ? (actors[0] || { x: b.x, z: b.z - 2 }) : { x: MC.player.x, z: MC.player.z };
      const dx = sp.x - other.x, dz = sp.z - other.z, d = Math.hypot(dx, dz) || 1;
      const nx = dx / d, nz = dz / d;
      px = other.x - nx * 1.6 + nz * 0.9; py = sp.y + 1.75; pz = other.z - nz * 1.6 - nx * 0.9;
      lx = sp.x; ly = sp.y + 1.55; lz = sp.z;
    }
    // keep the camera out of walls
    const ddx = px - lx, ddy = py - ly, ddz = pz - lz, dl = Math.hypot(ddx, ddy, ddz) || 1;
    for (let t = 0.3; t < dl; t += 0.25) { if (M.pointBlocked(lx + (ddx / dl) * t, ly + (ddy / dl) * t, lz + (ddz / dl) * t)) { const f = Math.max(0.25, t - 0.35) / dl; px = lx + ddx * f; py = ly + ddy * f; pz = lz + ddz * f; break; } }
    cam.position.x += (px - cam.position.x) * Math.min(1, dt * 3);
    cam.position.y += (py - cam.position.y) * Math.min(1, dt * 3);
    cam.position.z += (pz - cam.position.z) * Math.min(1, dt * 3);
    cam.lookAt(lx, ly, lz);
    if (Math.abs(cam.fov - 50) > 0.1) { cam.fov = 50; cam.updateProjectionMatrix(); }
    // actors idle / talk
    for (const a of actors) {
      a.c.animate(dt, 0, 0, 0);
      if (a.key === cs.who && a.c.parts.armR.parent === a.c.group) a.c.parts.armR.rotation.x = -0.5 + Math.sin(performance.now() * 0.006) * 0.3;
    }
    MC.player.char.animate(dt, 0, 0, 0);
  };

  // ------------------------------------------------------------------ mission runtime
  const R = { m: null, step: -1, s: null, timer: 0, objs: [] };
  ST.busy = () => !!R.m || !!ST.cutscene;
  ST.missionLabel = '';
  function current() { return MISSIONS[ST.idx]; }
  ST.init = function (sc) {
    scene = sc;
    resolvePlaces();
    makeBeacon();
    const sv = load();
    if (sv) { ST.idx = Math.min(sv.idx || 0, MISSIONS.length - 1); MC.player.cash = sv.cash; MC.player.items.drugs = sv.drugs || 0; MC.player.items.jewelry = sv.jewelry || 0; }
  };
  ST.begin = function () {
    if (ST.idx === 0) {
      const m = MISSIONS[0];
      MC.player.x = PL.diner.x; MC.player.z = PL.diner.z + 3;
      setTimeout(() => MC.hud.big('EIGHT MILE TO SHELBY', 'Chapter ' + CH[0], 3000), 200);
      void m;
    }
  };
  function startMission() {
    const m = current();
    R.m = m; R.step = -1; R.cars = {}; R.spawned = [];
    R.startCash = MC.player.cash;
    hideBeacon();
    MC.hud.big(m.title.toUpperCase(), 'Chapter ' + CH[m.ch], 2200);
    const at = P(m.at);
    ST.playCutscene(m.intro, at, m.cast, () => nextStep());
  }
  function nextStep() {
    R.step++;
    const m = R.m;
    if (!m) return;
    if (R.step >= m.steps.length) return passMission();
    R.s = Object.assign({}, m.steps[R.step]);
    R.timer = R.s.time || 0;
    setupStep(R.s);
  }
  function setupStep(s) {
    const pl = MC.player, G = MC.game;
    ST.missionLabel = s.label || '';
    ST.marker = null; hideBeacon();
    switch (s.t) {
      case 'spawnCar': {
        const base = P(s.near);
        let best = null, bd = 1e9;
        for (const L2 of M.lanes) { const mx = L2.sx + L2.dx * 20, mz = L2.sz + L2.dz * 20, d = Math.hypot(mx - base.x, mz - base.z); if (d < bd && d > 12) { bd = d; best = L2; } }
        const c = new MC.veh.Car(s.type, { mode: 'parked', color: s.color });
        c.place(best.sx + best.dx * 20 + best.rx * 2, best.sz + best.dz * 20 + best.rz * 2, best.heading);
        c.storyCar = true; c.owned = !s.parked; c.stolen = !!s.parked;
        R.cars[s.id] = c; R.spawned.push(c);
        return nextStep();
      }
      case 'stars': G.crime(s.n === 1 ? 1 : s.n === 2 ? 3.5 : 7, pl.x, pl.z, true); if (s.lethal) G.lethal = true; return nextStep();
      case 'give': pl.items[s.item] = Math.max(pl.items[s.item] || 0, s.n); MC.hud.toast(`+${s.n} bags of product`, 1500); return nextStep();
      case 'call': ST.playCall(s.lines, () => nextStep()); return;
      case 'goto': case 'deliver': case 'hold': { const p = P(s.at, 0, s.dz); s.x = p.x; s.z = p.z; ST.marker = { x: p.x, z: p.z, label: s.label }; break; }
      case 'kill': case 'defend': {
        const p = P(s.at); s.x = p.x; s.z = p.z; ST.marker = { x: p.x, z: p.z, label: s.label };
        s.left = s.t === 'kill' ? s.n : 0; s.spawned = false; s.waveT = 0;
        if (s.t === 'defend') { s.timeLeft = s.dur; }
        break;
      }
      case 'gotoSite': case 'holdSite': {
        const site = MC.city.robSites.filter((q) => q.kind === s.kind && (!s.gang || q.gang === s.gang)).sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - pl.x, (a.z0 + a.z1) / 2 - pl.z) - Math.hypot((b.x0 + b.x1) / 2 - pl.x, (b.z0 + b.z1) / 2 - pl.z))[0];
        s.site = site; site.safeUntil = 0;
        const x = s.t === 'gotoSite' ? (site.x0 + site.x1) / 2 : site.safe[0], z = s.t === 'gotoSite' ? site.z1 + 3 : site.safe[1];
        s.x = x; s.z = z; ST.marker = { x, z, label: s.label };
        break;
      }
      case 'race': {
        s.cps = PL[s.route].map((q) => ({ x: q.x, z: q.z })); s.k = 0; R.timer = s.time; s.x = s.cps[0].x; s.z = s.cps[0].z;
        ST.marker = { x: s.x, z: s.z, label: 'Checkpoint 1/' + s.cps.length };
        break;
      }
      case 'chase': {
        // spawn the target 60-110 m from the player, on a lane heading away
        let best = null, bd = 1e9;
        for (const L2 of M.lanes) {
          const d = Math.hypot(L2.sx - pl.x, L2.sz - pl.z);
          if (d < 60 || d > 110) continue;
          const away = ((L2.sx - pl.x) * L2.dx + (L2.sz - pl.z) * L2.dz) / d;
          const score = Math.abs(d - 80) - away * 20;
          if (score < bd) { bd = score; best = L2; }
        }
        if (!best) best = M.lanes[0];
        const c = MC.veh.spawnAICar(best, 10, s.type);
        c.flee = true; c.cruise = 17; c.storyCar = true; c.hp = c.maxHp = c.T.hp * 0.8;
        if (c.driver) c.driver.storyTarget = true;
        s.car = c; R.spawned.push(c);
        break;
      }
      case 'collect': {
        const at = R.lastWreck || { x: pl.x, z: pl.z };
        s.items = [];
        for (let k = 0; k < s.n; k++) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.35), new THREE.MeshBasicMaterial({ color: 0x3fbf3f }));
          const x = at.x + U.rand(-3, 3), z = at.z + U.rand(-3, 3);
          m.position.set(x, 0.5, z); MC.scene.add(m);
          s.items.push({ m, x, z });
        }
        break;
      }
      case 'cams': s.base = PL.bankSite.cams.filter((c) => !c.ok).length; break;
      default: break;
    }
  }
  function spawnEnemy(x, z, gang, armed, boss) {
    const opts = boss ? { role: 'gang', x, z, gang, armed: 'smg', charOpts: Object.assign({}, CAST[boss].o) } : { role: 'gang', x, z, gang, armed: armed || U.pick(['pistol', 'pistol', 'smg', 'shotgun']) };
    const p = new MC.peds.Ped(opts);
    if (!p.char.weaponMesh) p.char.setWeapon(MC.makeGunMesh(p.armed));
    p.state = 'fight'; p.angry = true; p.storyEnemy = true;
    if (boss) { p.char.hp = 400; p.bossName = CAST[boss].name; }
    tag(p);
    return p;
  }
  function failMission(why) {
    if (!R.m) return;
    MC.hud.big('MISSION FAILED', why || '', 2600);
    cleanup();
    R.m = null; ST.missionLabel = '';
  }
  function passMission() {
    const m = R.m;
    const finish = () => {
      MC.player.cash += m.reward || 0;
      MC.hud.big('MISSION PASSED', (m.reward ? '+$' + m.reward.toLocaleString() : '') + '  ·  ' + m.title, 3000);
      MC.audio && MC.audio.cash();
      cleanup(true);
      R.m = null; ST.missionLabel = '';
      ST.idx = Math.min(ST.idx + 1, MISSIONS.length - 1);
      if (m.final) { ST.done = true; setTimeout(() => credits(), 1500); }
      const nm = current();
      if (nm && nm.ch !== m.ch && !m.final) setTimeout(() => MC.hud.big('CHAPTER ' + CH[nm.ch], nm.need ? 'Save up $' + nm.need.toLocaleString() + ' to continue' : '', 3200), 3400);
      save();
    };
    if (m.outro && m.outro.length) ST.playCutscene(m.outro, { x: MC.player.x, z: MC.player.z, keepCar: false }, (m.cast2 || m.cast || []).filter((k) => k !== 'biglo' && k !== 'vince' && k !== 'kowalski' || m.outro.some((l) => l.who === k && !l.text.startsWith('('))), finish);
    else finish();
  }
  function cleanup(passed) {
    hideBeacon(); ST.marker = null;
    for (const c of R.spawned || []) if (!c.removed && !c.isPlayerCar && !(passed && c.owned)) { if (c.driver) c.driver.despawn(); c.remove(); }
    for (const p of MC.peds.list) if (p.storyEnemy && !p.dead) p.despawn();
    if (R.s && R.s.items) for (const it of R.s.items) MC.scene.remove(it.m);
    MC.hud.progress(-1);
  }
  ST.playCall = function (lines, done) {
    let k = 0;
    const next = () => {
      if (k >= lines.length) { done && done(); return; }
      const ln = lines[k++];
      MC.dialog.subtitle('📱 ' + (CAST[ln.who] ? CAST[ln.who].name : ln.who), ln.text, 3.5);
      setTimeout(next, Math.max(2600, ln.text.length * 55 + 1200));
    };
    next();
  };
  function credits() {
    MC.hud.big('THE END', 'Thanks for playing Eight Mile to Shelby · free roam continues', 6000);
  }

  // events from the rest of the game
  ST.event = function (kind, data) {
    const s = R.s;
    if (!R.m || !s) return;
    if (kind === 'carEnter') {
      if (s.t === 'steal' && (s.any || (s.cls && data.T.cls === s.cls) || (s.type && data.type === s.type))) { R.cars.last = data; data.storyCar = true; nextStep(); }
      if (s.t === 'enter' && data === R.cars[s.id]) nextStep();
    }
    if (kind === 'rob' && s.t === 'rob' && (s.kind === 'any' || data.kind === s.kind || (s.kind === 'store' && data.kind === 'gas'))) nextStep();
    if (kind === 'wipe' && s.t === 'wipe') nextStep();
    if (kind === 'vault' && s.t === 'vault') nextStep();
    if (kind === 'register' && s.t === 'register') nextStep();
    if (kind === 'sale' && s.t === 'sell') { s.sold = (s.sold || 0) + data; if (s.sold >= s.n) nextStep(); }
    if (kind === 'stashTaken' && s.t === 'holdSite' && data === s.site) nextStep();
  };

  ST._debug = { R, nextStep: () => nextStep(), start: () => startMission() };
  ST.update = function (dt) {
    const pl = MC.player, G = MC.game;
    if (ST.cutscene) return;
    // idle: show the next mission marker (or the cash goal)
    if (!R.m) {
      const m = current();
      if (ST.done || !m) { ST.marker = null; ST.missionLabel = ''; hideBeacon(); return; }
      if (m.need && pl.cash < m.need) { ST.marker = null; hideBeacon(); ST.missionLabel = `Earn $${m.need.toLocaleString()} to unlock "${m.title}" — rob, steal, deal ($${pl.cash.toLocaleString()} now)`; return; }
      const at = P(m.at);
      ST.marker = { x: at.x, z: at.z, label: m.title };
      ST.missionLabel = `★ ${m.title} — go to the yellow marker`;
      showBeacon(at.x, at.z, 1.8);
      const d = Math.hypot(at.x - pl.x, at.z - pl.z);
      ST.prompt = d < 3.5 && !pl.inCar && G.stars === 0 ? `Start mission: ${m.title}` : d < 3.5 && G.stars > 0 ? 'Lose the cops to start the mission' : '';
      if (ST.prompt.startsWith('Start') && MC.input.consume('KeyE')) startMission();
      return;
    }
    ST.prompt = '';
    if (pl.dead) return failMission('You died');
    const s = R.s;
    if (!s) return;
    if (R.timer > 0) { R.timer -= dt; if (R.timer <= 0) return failMission('Out of time'); }
    const near = (r) => Math.hypot(s.x - pl.x, s.z - pl.z) < (r || 4);
    switch (s.t) {
      case 'goto': showBeacon(s.x, s.z, 2); if (near(4)) nextStep(); break;
      case 'gotoSite': showBeacon(s.x, s.z, 2); if (near(5)) nextStep(); break;
      case 'deliver': {
        const car = s.car ? R.cars[s.car] : null;
        if (car && (car.removed || car.wrecked || car.burning)) return failMission('The car was destroyed');
        showBeacon(s.x, s.z, 3, true);
        const okVeh = s.onFoot ? !pl.inCar : car ? pl.inCar === car : !!pl.inCar || s.car === undefined;
        if (near(s.onFoot ? 3 : 5.5) && okVeh && (!pl.inCar || pl.inCar.speed < 6)) {
          if (s.minHp && pl.inCar && pl.inCar.hp / pl.inCar.maxHp < s.minHp) return failMission('The car is too damaged');
          nextStep();
        } else if (near(6) && car && pl.inCar !== car) ST.missionLabel = 'You need to be in the right car';
        else ST.missionLabel = s.label;
        break;
      }
      case 'enter': { const c = R.cars[s.id]; if (!c || c.removed || c.wrecked) return failMission('The car was destroyed'); ST.marker = { x: c.x, z: c.z, label: s.label }; if (pl.inCar === c) nextStep(); break; }
      case 'steal': if (pl.inCar && ((s.any && pl.inCar.T.maxV > 0) || (s.cls && pl.inCar.T.cls === s.cls) || (s.type && pl.inCar.type === s.type))) { R.cars.last = pl.inCar; nextStep(); } break;
      case 'lose': if (G.stars === 0) nextStep(); break;
      case 'money': {
        if (pl.cash >= s.amount) { if (s.pay) { pl.cash -= s.amount; MC.hud.toast('-$' + s.amount.toLocaleString(), 1500); } nextStep(); }
        else ST.missionLabel = `${s.label} — you have $${pl.cash.toLocaleString()}`;
        break;
      }
      case 'hold': case 'holdSite': {
        showBeacon(s.x, s.z, 1.4);
        if (near(2)) {
          ST.prompt = 'Hold E — ' + s.label.replace(/ \(hold E.*\)/, '');
          if (MC.input.down('KeyE')) { s.h = (s.h || 0) + dt; MC.hud.progress(s.h / (s.dur || 4), s.label); if (s.h >= (s.dur || 4)) { if (s.site) { s.site.safeUntil = G.time + 300; if (s.kind === 'stash' || s.kind === 'compound') { pl.items.drugs = (pl.items.drugs || 0) + 12; MC.rob.gangHot[s.gang] = 120; MC.game.dropCash(s.x, s.z, 1500); } } nextStep(); } }
        } else if (s.h) s.h = Math.max(0, s.h - dt);
        break;
      }
      case 'kill': {
        if (!s.spawned && Math.hypot(s.x - pl.x, s.z - pl.z) < 90) {
          s.spawned = true; s.list = [];
          for (let k = 0; k < s.n; k++) { const a = (k / s.n) * Math.PI * 2; s.list.push(spawnEnemy(s.x + Math.sin(a) * U.rand(4, 12), s.z + Math.cos(a) * U.rand(4, 12), s.gang, null, k === 0 ? s.boss : null)); }
        }
        if (s.spawned) { const alive = s.list.filter((p) => !p.dead && !p.removed).length; ST.missionLabel = `${s.label} — ${alive} left`; if (!alive) nextStep(); }
        break;
      }
      case 'defend': {
        if (Math.hypot(s.x - pl.x, s.z - pl.z) > 60) { ST.missionLabel = 'Get back to the fight!'; s.away = (s.away || 0) + dt; if (s.away > 20) return failMission('You abandoned the fight'); break; }
        s.away = 0;
        s.timeLeft -= dt; s.waveT -= dt;
        if (s.waveT <= 0) { s.waveT = 11; for (let k = 0; k < 3; k++) { const a = Math.random() * Math.PI * 2; spawnEnemy(s.x + Math.sin(a) * 30, s.z + Math.cos(a) * 30, s.gang); } }
        ST.missionLabel = `${s.label} — ${Math.ceil(s.timeLeft)}s`;
        if (s.timeLeft <= 0) nextStep();
        break;
      }
      case 'chase': {
        const c = s.car;
        ST.marker = { x: c.x, z: c.z, label: 'Target' };
        const dist = Math.hypot(c.x - pl.x, c.z - pl.z);
        s.far = dist > 230 ? (s.far || 0) + dt : 0;
        if (s.far > 8 && !c.wrecked) return failMission('The target got away');
        if (c.flee && dist < 40) c.cruise = 21;
        if (c.wrecked || c.burning || c.hp <= 0 || (c.driver && c.driver.dead) || (!c.driver && c.mode !== 'ai')) {
          if (c.driver && !c.driver.dead && c.mode !== 'ai') { c.driver.storyTarget = true; if (!c.driver.tagged) { tag(c.driver); c.driver.tagged = true; c.driver.state = 'flee'; } if (!c.driver.inCar && !c.driver.dead) { ST.missionLabel = 'Take out the driver'; break; } }
          R.lastWreck = { x: c.x, z: c.z };
          nextStep();
        }
        break;
      }
      case 'collect': {
        for (const it of s.items) { if (it.got) continue; it.m.rotation.y += dt * 3; if (Math.hypot(it.x - pl.x, it.z - pl.z) < 1.6) { it.got = true; MC.scene.remove(it.m); MC.audio && MC.audio.cash(); } }
        const left = s.items.filter((i) => !i.got).length;
        ST.missionLabel = `${s.label} — ${left} left`;
        if (left) { const it = s.items.find((i) => !i.got); ST.marker = { x: it.x, z: it.z, label: 'Cash bag' }; } else nextStep();
        break;
      }
      case 'race': {
        if (!pl.inCar) { ST.missionLabel = 'Get back in a car!'; }
        const cp = s.cps[s.k];
        showBeacon(cp.x, cp.z, 4, true);
        ST.marker = { x: cp.x, z: cp.z, label: `Checkpoint ${s.k + 1}/${s.cps.length}` };
        if (pl.inCar && Math.hypot(cp.x - pl.x, cp.z - pl.z) < 9) { s.k++; MC.audio && MC.audio.click(); if (s.k >= s.cps.length) { R.timer = 0; nextStep(); } }
        if (R.s === s) ST.missionLabel = `${s.label} — ${Math.ceil(R.timer)}s`;
        break;
      }
      case 'cams': { const n = PL.bankSite.cams.filter((c) => !c.ok).length - s.base; ST.missionLabel = `${s.label} — ${Math.max(0, s.n - n)} left`; ST.marker = { x: PL.bank.x, z: PL.bank.z - 10, label: 'Bank' }; if (n >= s.n) nextStep(); break; }
      default: break;
    }
  };
})();
