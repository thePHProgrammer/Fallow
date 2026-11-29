import { sprite, type Palette, type Sprite } from './sprite'

/**
 * The hand-placed pixel art. Characters face LEFT as drawn ('o' = ink).
 * Built lazily (needs a DOM canvas) and cached.
 */

export const C = {
  ink: '#3a1d22',
  hair: '#4b2724',
  hairHi: '#77402f',
  skin: '#f7cbb0',
  skinSh: '#e2a08a',
  blush: '#f29b8e',
  cream: '#f3e6c4',
  creamSh: '#d3bd92',
  pink: '#e5837b',
  pinkSh: '#b95c5d',
  hood: '#2f5b3d',
  hoodSh: '#1f3f2a',
  hoodHi: '#4d7d55',
  hoodIn: '#ea928a',
  hoodInSh: '#c46c6d',
  lamp: '#c0452f',
  lampSh: '#842c23',
  lampHi: '#ec7a5f',
  lampSpec: '#f8c0a4',
  bulb: '#fff3b8',
  leaf: '#7f9459',
  leafSh: '#566a3c',
  leafHi: '#a6b872',
  paper: '#f4ecd6',
  paperSh: '#cdbd98',
  wood: '#a5562f',
  woodSh: '#7a3a22',
  woodHi: '#c8763f',
  bird: '#9c5f3c',
  birdSh: '#6c3c27',
  birdBelly: '#f3dcb0',
  beak: '#f2a443',
  white: '#fbf6ea',
  steam: '#fff8ea',
} as const

const girlPal: Palette = {
  h: C.hair,
  H: C.hairHi,
  s: C.skin,
  S: C.skinSh,
  b: C.blush,
  c: C.cream,
  C: C.creamSh,
  p: C.pink,
  P: C.pinkSh,
  g: C.hood,
  G: C.hoodSh,
  L: C.hoodHi,
  k: C.hoodIn,
  K: C.hoodInSh,
}

// Head in profile, looking down: bun, bangs, cream-and-pink headphones.
const HEAD = [
  '.................hhhh.....',
  '................hHHhhh....',
  '................hHhhhh....',
  '...........hhhhpphhhh.....',
  '.........hhhhhcchhhhhh....',
  '.......hhhHHHhcchhhhhhh...',
  '......hhHHHhhhcchhhhhhhh..',
  '.....hhhhhhhhhcchhhhhhhhh.',
  '....hhhhhhhhhhcchhhhhhhhh.',
  '....hhhhhhhhhcccchhhhhhhhh',
  '...hhhhhhhhhcCppppchhhhhhh',
  '...hhhhshhhhcpPPPPpchhhhhh',
  '...hhsshhshhcpPccPpchhhhhh',
  '..sssssssshhcpPccPpchhhhhh',
  '.sssoooossshcpPPPPpchhhhhh',
  '..sssssssssscCppppchhhhhhh',
  '..ssssbbsssshccccchhhhhhh.',
  '...ssssssssssshhhhhhhhhhh.',
  '...ossssssssSSShhhhhhhhh..',
  '....sssssssSSSShhhhhhhh...',
  '.....ssssssSSS...hhhh.....',
]
// Same head, eyes shut (a blink: lid line one row lower, lashes down).
const HEAD_BLINK = HEAD.map((r, i) => (i === 14 ? '.sssssssssshcpPPPPpchhhhhh' : i === 15 ? '..sssooooo.scCppppchhhhhhh'.replace('.s', 'ss') : r))

// Hoodie torso, slumped forward over a desk; hood bunched at the nape,
// near forearm raised to the chin, a shoulder seam curving to the elbow.
const TORSO_STUDY = [
  '...........sss..kkkkkkkk........',
  '..........sssskkkKKKKKKkkk......',
  '.........ggggkkKKkkkkkkKKkkg....',
  '...gggggggggkkKkkkkkkkkkkKkgg...',
  '..LggggggggggkKkkkkkkkkkKkkggg..',
  '..LggggggGgggkkKKkkkkKKkkgggLgg.',
  '..LggggggGggggggkkkkkkkgggLLgggG',
  '..LggggggGggggggggggggggLLggggGG',
  '..LggggggGgggggggggggggLLgggggGG',
  '..LggggggGggggggggggggLLggggggGG',
  '..LggggggGgggggggggggLLggggggggG',
  '..LggggggGgggggggggggGgggggggggG',
  '..LggggggGggggggggggGggggggggggG',
  '..LggggggGgggggggggGgggggggggggG',
  '..LggggggGggggggggGggggggggggggG',
  '..LggggggGgggggggGgggggggggggggG',
  '..LggggggGggggggGggggggggggggggG',
  '..LggggggGgggggGgggggggggggggggG',
  '..LggggggGggggGggggggggggggggggG',
  '..LggggggGgggGgggggggggggggggggG',
  '..LggggggGggGggggggggggggggggggG',
  '..LggggggGgGgggggggggggggggggggG',
  '..LggggggGGggggggggggggggggggggG',
  '..LggggggGGggggggggggggggggggggG',
  '..LggggggGGggggggggggggggggggggG',
  '..LggggggGGggggggggggggggggggggG',
  '..LggggggGGggggggggggggggggggggG',
  '..LggggggGGggggggggggggggggggggG',
  '..LggggggGGggggggggggggggggggggG',
  '..LggggggGGggggggggggggggggggggG',
  '.LLggggggGGggggggggggggggggggggG',
  '.LLggggggGGggggggggggggggggggggG',
  '.LLggggggGGggggggggggggggggggggG',
  '.LLggggggGGggggggggggggggggggggG',
  '.LLggggggGGggggggggggggggggggggG',
  '.LLggggggGGggggggggggggggggggggG',
]

// A fist resting under the chin, knuckles toward us.
const CHIN_HAND = ['..sss..', '.sssss.', 'sSssss.', 'ssssSss', 'sSsssss', '.sssSs.', '..sss..']

// Writing hand, pencil tip lower-left.
const WRITE_HAND = ['....sss.', '..sssSss', '.ssssSs.', 'gssssss.', 'gg.sss..']

// Ramen pose: arm forward holding chopsticks (chopsticks drawn as lines).
const TORSO_RAMEN = [
  '...........sss..kkkkkkkk........',
  '..........sssskkkKKKKKKkkk......',
  '.........ggggkkKKkkkkkkKKkkg....',
  '........gggggkkKkkkkkkkkkkKkgg..',
  '.......ggggggkKkkkkkkkkkkKkkggg.',
  '......gggggggkkKKkkkkKKkkgggLgg.',
  '.....gggggggggggkkkkkkkgggLLgggG',
  '....ggggggggggggggggggggLLgggggG',
  '.LLLLLLLLgggggggggggggLLggggggGG',
  'LggggggggLLggggggggggLgggggggggG',
  'GGGGGGGGGGGLggggggggGggggggggggG',
  '...........GGgggggggGggggggggggG',
  '............GgggggggGggggggggggG',
  '...........LggggggggGggggggggggG',
  '...........LggggggggGggggggggggG',
  '...........LgggggggGgggggggggggG',
  '...........LgggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
  '...........ggggggggGgggggggggggG',
]

const CHOP_HAND = ['.sss..', 'ssSss.', 'sssss.', '.sss..']

// --- The bird: a round little sparrow, facing right as drawn -----------------
const birdPal: Palette = { b: C.bird, B: C.birdSh, w: C.birdBelly, k: C.beak, r: C.blush, e: C.ink }
const BIRD_BODY = [
  '...bbbbb..',
  '..Bbbbbbbb',
  '.BBbbwwwww',
  'BBBbwwwwww',
  '.BBwwwwww.',
  '..Bwwwww..',
]
const BIRD_HEAD = ['.bbbb..', 'bbbbbb.', 'bbbebkk', 'bbbbbb.', '.brbb..']
const BIRD_HEAD_BLINK = ['.bbbb..', 'bbbbbb.', 'bbbBbkk', 'bbbbbb.', '.brbb..']
const BIRD_WING = ['.BB.', 'BBbB', '.BBb']

// --- Little things ------------------------------------------------------------
const HEART = ['pp.pp', 'ppppp', 'ppppp', '.ppp.', '..p..']
const NOTE = ['..cc.', '..c.c', '..c..', '.cc..', 'ccc..', '.c...']
const MUG = ['.cccccc.', 'ccCcccccc.', 'ccCcccc.cc', 'ccCcccc..c', 'ccCcccc.cc', 'ccCccccc..', '.cccccc...']
const RADIO = [
  '.........o..',
  '........o...',
  'pppppppppppp',
  'pPPPPPPPPPPp',
  'pcCcCcpyyyyp',
  'pCcCcCpyooyp',
  'pcCcCcpyyyyp',
  'pPPPPPPPPPPp',
  '.P........P.',
]
const RADIO_LIT = RADIO.map((r) => r.replace(/y/g, 'Y'))

// Ramen shop.
const chefPal: Palette = {
  h: '#2a1a1c',
  s: C.skin,
  S: C.skinSh,
  w: '#f6f1e6',
  W: '#cfc6b4',
  i: '#2e3f6e',
  I: '#1f2b4e',
  r: '#c0452f',
  b: C.blush,
}
const CHEF = [
  '.....wwwwwww.....',
  '....wwwwwwwww....',
  '....rrrrrrrrr....',
  '....hhhhhhhhh....',
  '...hhssssssshh...',
  '...hsssssssssh...',
  '...sssoossoosss..',
  '...ssssssssssss..',
  '....sbssssssbs...',
  '....ssssoossss...',
  '.....sssssssss...',
  '......SSSSSS.....',
  '...wwwwSSSSwwww..',
  '..wwwwwwiiwwwwww.',
  '.wwwWwwiiiiwwwWww',
  '.wwwWwiiiiiiwwWww',
  'wwwWwwiiiiiiwwwWw',
  'wwwWwwiiiiiiiwwWw',
  'wwWwwiiiiiiiiwwWw',
  'wwWwwiiiiiiiiwwWw',
]
const CHEF_BLINK = CHEF.map((r, i) => (i === 6 ? '...ssssssssssss..' : i === 7 ? '...sssoossoosss..' : r))
const CHEF_ARM = ['wwww', 'wwww', 'wWww', '.sss', '.sss']

const catPal: Palette = { w: '#fbf4e4', W: '#d9ccb2', r: '#c0452f', y: '#f2c14e', p: C.pink, e: C.ink }
const CAT = [
  '.w.....w.',
  'wpw...wpw',
  'wwwwwwwww',
  'wwewwweww',
  'wwwwpwwww',
  'Wwwwwwwww',
  '.rrryrrr.',
  '.wwwwwwW.',
  'wwwwwwwwW',
  'wwwwwwwwW',
  'wwwwwwwwW',
  '.WWWWWWW.',
]
const CAT_PAW = ['ww', 'ww', 'ww']

const bowlPal: Palette = { r: '#c0452f', R: '#842c23', w: '#f6f1e6', y: '#f1d48a', Y: '#d8ad5a', g: '#7f9459', e: '#f2d5b0', n: '#3a2a2a', o: C.ink }
const BOWL = [
  '..yYyYyYyYyYyY..',
  '.yegyyYnYyygyyY.',
  'rrrrrrrrrrrrrrrr',
  '.RrrwrrrrwrrrrR.',
  '..RRrrrrrrrrRR..',
  '....RRRRRRRR....',
]
const POT = [
  '.WWWWWWWWWWWW.',
  'WMMMMMMMMMMMMW',
  'WmmmmmmmmmmmmW',
  'WmMmmmmmmmmmmW',
  'WmMmmmmmmmmmmW',
  'WmMmmmmmmmmmmW',
  'WmmmmmmmmmmmmW',
  '.WWWWWWWWWWWW.',
]
const potPal: Palette = { W: '#5f6670', M: '#b8bec6', m: '#8c939c' }

const BOAT = ['....c...', '...cC...', '..ccC...', '.cccC...', '....C...', 'wwwwwwww', '.wwwwww.']

export interface Art {
  head: Sprite
  headBlink: Sprite
  torsoStudy: Sprite
  torsoRamen: Sprite
  chinHand: Sprite
  writeHand: Sprite
  chopHand: Sprite
  birdBody: Sprite
  birdHead: Sprite
  birdHeadBlink: Sprite
  birdWing: Sprite
  heart: Sprite
  note: Sprite
  mug: Sprite
  radio: Sprite
  radioLit: Sprite
  chef: Sprite
  chefBlink: Sprite
  chefArm: Sprite
  cat: Sprite
  catPaw: Sprite
  bowl: Sprite
  pot: Sprite
  boat: Sprite
}

let art: Art | null = null

export function getArt(): Art {
  if (art) return art
  art = {
    head: sprite(HEAD, girlPal),
    headBlink: sprite(HEAD_BLINK, girlPal),
    torsoStudy: sprite(TORSO_STUDY, girlPal),
    torsoRamen: sprite(TORSO_RAMEN, girlPal),
    chinHand: sprite(CHIN_HAND, girlPal),
    writeHand: sprite(WRITE_HAND, girlPal),
    chopHand: sprite(CHOP_HAND, girlPal),
    birdBody: sprite(BIRD_BODY, birdPal),
    birdHead: sprite(BIRD_HEAD, birdPal),
    birdHeadBlink: sprite(BIRD_HEAD_BLINK, birdPal),
    birdWing: sprite(BIRD_WING, birdPal, null),
    heart: sprite(HEART, { p: '#ef6f7a' }),
    note: sprite(NOTE, { c: '#ffd9c0' }, '#5a2e3a'),
    mug: sprite(MUG, { c: '#e9b86a', C: '#c48a44' }),
    radio: sprite(RADIO, { p: '#d9785c', P: '#9c4a3a', c: C.cream, C: C.creamSh, y: '#8a6a4a' }),
    radioLit: sprite(RADIO_LIT, { p: '#d9785c', P: '#9c4a3a', c: C.cream, C: C.creamSh, Y: '#ffd27a' }),
    chef: sprite(CHEF, chefPal),
    chefBlink: sprite(CHEF_BLINK, chefPal),
    chefArm: sprite(CHEF_ARM, chefPal),
    cat: sprite(CAT, catPal),
    catPaw: sprite(CAT_PAW, catPal),
    bowl: sprite(BOWL, bowlPal),
    pot: sprite(POT, potPal),
    boat: sprite(BOAT, { c: C.cream, C: C.creamSh, w: '#8a4a32' }, '#2a1a22'),
  }
  return art
}
