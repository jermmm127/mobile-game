# Motor City

Open-world third-person crime sandbox for the browser (phone + PC), set in a Detroit-inspired city. No install, no build step.

- **Play locally:** `python3 -m http.server 8000` in this folder, then open `http://localhost:8000`
- **PC:** WASD move · mouse look · LMB shoot · RMB aim · Shift sprint · Space jump / handbrake · F steal / enter / exit car · E use / buy · R reload · hold Q weapon wheel · 1-9 weapons · Tab inventory · H medkit · M map · G siren · Esc pause
- **Phone:** landscape; left thumb moves, right thumb looks; on-screen buttons for everything else.

## What's in it
- 1.4 km × 1.4 km grid city with real Detroit street names (Woodward, Jefferson, Gratiot, Michigan, 8 Mile…) and districts (Downtown, Midtown, New Center, Corktown, Mexicantown, Greektown, Eastern Market, Rivertown, East/West Side, 8 Mile), the Detroit River with a far shore skyline and a suspension bridge.
- Landmarks inspired by the real city: a five-tower glass riverfront complex, a gold-roofed art-deco tower, an abandoned grand train station, a stadium you can walk onto, a park with a fountain, a riverfront plaza with a giant fist monument, the art museum.
- ~870 enterable interiors: party stores, coney island diners, bars, gun shops, office lobbies, houses, warehouses, police HQ, hospital, casino, museum, train station hall. Shopkeepers inside; buy food, ammo, armor, healing; gamble.
- Pedestrians on a sidewalk graph who wait for crossing lights, flee, cower, or fight back (some are armed).
- Lane-based traffic with synced signals, "don't block the box" rule, car following, overtaking of parked/crashed cars, stuck detection (ghosting + respawn) so traffic doesn't gridlock.
- Carjacking, parked cars, arcade driving with handbrake drifts, car damage, fires and explosions.
- Weapons: fists, machete, pistol, SMG, pump shotgun, assault rifle, sniper rifle (scope), grenades, rocket launcher. Weapon wheel (slow-mo) + inventory.
- Gore: blood particles, pooling blood, wall splatter, bullet holes, per-limb dismemberment, head pops, full gibbing from explosions and high-speed impacts. Gore level in the pause menu.
- Wanted stars, police on foot and in cruisers that chase you; lose them by breaking line of sight.
- Day/night cycle with lit windows, neon and street lights.

The map is a stylised layout, not traced from Google Maps (their data can't be used this way); street names and district placement follow the real city.
