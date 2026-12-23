// Alle Werte der Figuren und Rituale. Namen und Texte stehen in js/lang/. mv = Reichweite auf dem Brett, fly = zieht über andere hinweg.
const U = (side, val, mv, hp, spd, o) => ({ side, val, mv, hp, spd, fly: false, r: 0.7, ...o });
// a = Angriff, s = Spezial. kind: shot | melee | cone | lob ; dash | nova | shot | mine | pull | ink
export const UNITS = {
  waerterin: U('L', 4, 2, 94, 5.0, {
    a: { kind: 'shot', dmg: 11, v: 16, range: 13, cd: 0.7, fx: 'light', snd: 'shotLight' }, s: { kind: 'nova', dmg: 9, rad: 5, stun: 1.1, cd: 8, fx: 'light', snd: 'zap' } }),
  funken: U('L', 1, 3, 58, 6.5, { r: 0.55,
    a: { kind: 'shot', dmg: 7, v: 14, range: 7.5, cd: 0.42, fx: 'spark', snd: 'shotSpark' }, s: { kind: 'dash', dmg: 15, len: 5.5, cd: 5, fx: 'spark', snd: 'dash' } }),
  harpunier: U('L', 2, 3, 78, 4.4, {
    a: { kind: 'shot', dmg: 19, v: 20, range: 15, cd: 1.25, fx: 'harpoon', snd: 'shotHarpoon' }, s: { kind: 'shot', dmg: 24, v: 24, range: 16, cd: 7, drag: true, fx: 'harpoonBig', snd: 'shotHarpoon' } }),
  taucher: U('L', 3, 2, 170, 4.8, { r: 0.95,
    a: { kind: 'melee', dmg: 22, range: 3.8, arc: 1.3, cd: 0.95, snd: 'swing' }, s: { kind: 'nova', dmg: 24, rad: 4.6, knock: 9, cd: 6.5, fx: 'ground', snd: 'slam' } }),
  moewe: U('L', 2, 4, 60, 6.2, { fly: true,
    a: { kind: 'shot', dmg: 4.8, n3: 3, spread: 0.2, v: 14, range: 8.5, cd: 0.75, fx: 'feather', snd: 'shotFeather' }, s: { kind: 'dash', dmg: 19, len: 7.5, cd: 5.5, fx: 'wind', snd: 'dash' } }),
  krebs: U('L', 3, 2, 128, 5, { r: 0.95,
    a: { kind: 'cone', dmg: 9, range: 5.4, arc: 0.5, cd: 0.5, snd: 'flame' }, s: { kind: 'mine', dmg: 27, rad: 2.6, cd: 5, snd: 'mine' } }),
  anglerin: U('T', 4, 2, 90, 5.0, {
    a: { kind: 'shot', dmg: 11, v: 9, range: 14, cd: 0.85, home: 1.7, fx: 'orb', snd: 'shotOrb' }, s: { kind: 'pull', dmg: 13, rad: 9, cd: 8, fx: 'orb', snd: 'rite' } }),
  graetling: U('T', 1, 3, 78, 7.5, { r: 0.55,
    a: { kind: 'melee', dmg: 13, range: 3, arc: 0.6, cd: 0.42, snd: 'jab' }, s: { kind: 'dash', dmg: 16, len: 5.5, cd: 4.5, fx: 'water', snd: 'dash' } }),
  qualle: U('T', 2, 3, 60, 5.0, { fly: true,
    a: { kind: 'shot', dmg: 6, n3: 3, spread: 0.3, v: 8.5, range: 10, cd: 0.95, fx: 'pearl', snd: 'pulse' }, s: { kind: 'nova', dmg: 18, rad: 4.8, slow: 2.2, cd: 7, fx: 'zap', snd: 'zap' } }),
  muraene: U('T', 3, 3, 90, 5.2, { r: 0.9,
    a: { kind: 'shot', dmg: 7, poison: 6, v: 13, range: 9.5, cd: 0.85, fx: 'venom', snd: 'spit' }, s: { kind: 'dash', dmg: 24, len: 6, cd: 6, fx: 'water', snd: 'jab' } }),
  koloss: U('T', 3, 2, 122, 3.7, { r: 1.0,
    a: { kind: 'lob', dmg: 17, v: 12, range: 11, rad: 1.7, cd: 1.35, fx: 'rock', snd: 'rock' }, s: { kind: 'nova', dmg: 23, rad: 4.8, knock: 8, cd: 7, fx: 'ground', snd: 'slam' } }),
  tinte: U('T', 2, 3, 112, 6.8, {
    a: { kind: 'melee', dmg: 15, range: 2.9, arc: 1.0, cd: 0.55, snd: 'slash' }, s: { kind: 'ink', dmg: 6, rad: 3.4, hide: 3, cd: 8, snd: 'ink' } }),
};
// target: 'sector' | 'hex' | 'own' | 'enemy2' (erst Gegner, dann Ziel)
export const RITES = {
  L: [
    { id: 'linse', cost: 4, target: 'hex' },
    { id: 'kugel', cost: 3, target: 'hex' },
    { id: 'glas', cost: 3, target: 'own' },
    { id: 'oel', cost: 5, target: 'hex' },
  ],
  T: [
    { id: 'nebel', cost: 3, target: 'hex' },
    { id: 'strom', cost: 4, target: 'enemy2' },
    { id: 'strudel', cost: 3, target: 'hex' },
    { id: 'laich', cost: 7, target: 'hex' },
  ],
};
