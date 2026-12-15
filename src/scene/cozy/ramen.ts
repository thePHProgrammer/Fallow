import * as THREE from 'three'
import { ball, box, capsule, cyl, glow, group, mesh, painted, toon } from './kit'
import { FairyLights, Motes, Steam } from './fx'
import { buildGirl } from './girl'
import { buildBuddy } from './buddy'
import { HALF, shell, warmth, type Place3D, tablePhone } from './room'
import { Director } from './director'

/**
 * The ramen shop: a little wooden counter bar. The chef stirs a big
 * steaming pot, red paper lanterns glow overhead, a lucky cat waves from
 * the shelf, and the girl in her hoodie lifts noodles from her bowl. The
 * window wears a noren and looks out on the street (or the sea).
 */

const SKIN = '#f6cdb5'

function wallPlanks(): THREE.CanvasTexture {
  return painted(
    512,
    256,
    (c, w, h) => {
      c.fillStyle = '#8a5434'
      c.fillRect(0, 0, w, h)
      for (let x = 0; x < w; x += 32) {
        c.fillStyle = `rgba(0,0,0,${0.05 + ((x * 7) % 5) * 0.02})`
        c.fillRect(x, 0, 32, h)
        c.fillStyle = '#6a3c24'
        c.fillRect(x, 0, 3, h)
      }
    },
    [3, 1],
  )
}

function tiles(): THREE.CanvasTexture {
  return painted(
    256,
    256,
    (c, w) => {
      const n = 8
      const s = w / n
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          c.fillStyle = (i + j) % 2 ? '#c9a882' : '#b48e68'
          c.fillRect(i * s, j * s, s, s)
          c.strokeStyle = '#8a6a4a'
          c.lineWidth = 2
          c.strokeRect(i * s, j * s, s, s)
        }
    },
    [2.5, 2.5],
  )
}

function lantern(parent: THREE.Object3D, x: number, y: number, z: number, big = 1): THREE.Group {
  const g = group(parent, [x, y, z])
  cyl(0.004, 0.004, 0.5, '#2a1a14', [0, 0.3, 0], g, [0, 0, 0], 4)
  cyl(0.09 * big, 0.09 * big, 0.06, '#2a1a14', [0, 0.04 + 0.24 * big, 0], g)
  const paper = ball(0.26 * big, glow('#e8502e', 1.15), [0, 0, 0], g, [1, 1.2, 1], 20)
  paper.castShadow = false
  for (const dy of [-0.18, -0.06, 0.06, 0.18]) {
    const r = Math.sqrt(1 - (dy / 0.31) ** 2) * 0.262 * big
    const rib = mesh(new THREE.TorusGeometry(r, 0.006, 4, 24), new THREE.MeshBasicMaterial({ color: '#7a2a1a' }), [0, dy * big, 0], [Math.PI / 2, 0, 0], g)
    rib.castShadow = false
  }
  cyl(0.09 * big, 0.09 * big, 0.06, '#2a1a14', [0, -0.04 - 0.24 * big, 0], g)
  cyl(0.01, 0.03, 0.14, '#f2c14e', [0, -0.42 * big, 0], g, [0, 0, 0], 6)
  return g
}

function buildChef() {
  const root = group()
  const body = capsule(0.23, 0.4, '#f6f1e6', [0, 0.55, 0], root)
  body.scale.z = 0.85
  box(0.36, 0.5, 0.05, '#2e3f6e', [0, 0.45, 0.19], root, 0.02)
  for (const s of [-1, 1]) capsule(0.09, 0.3, '#2a2a3a', [s * 0.1, 0.12, 0], root)
  const head = group(root, [0, 0.98, 0])
  ball(0.21, SKIN, [0, 0.12, 0], head, [1, 0.95, 0.95], 22)
  // Short dark hair at the sides, a white tenugui cap over the top and a red headband.
  mesh(new THREE.SphereGeometry(0.218, 22, 12, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.25), toon('#4a2e26'), [0, 0.13, -0.01], [0, 0, 0], head)
  ball(0.226, '#fbf6ea', [0, 0.17, -0.01], head, [1, 0.72, 1], 22)
  mesh(new THREE.TorusGeometry(0.212, 0.03, 8, 24), toon('#c0452f'), [0, 0.18, 0], [Math.PI / 2 + 0.12, 0, 0], head)
  ball(0.045, '#c0452f', [0.12, 0.22, -0.16], head, [1, 0.7, 0.7], 8)
  const eyeMat = toon('#3a2224')
  for (const s of [-1, 1]) {
    mesh(new THREE.TorusGeometry(0.028, 0.009, 6, 12, Math.PI), eyeMat, [s * 0.075, 0.11, 0.195], [0, s * 0.35, 0], head).castShadow = false
    ball(0.032, '#f29b8e', [s * 0.12, 0.05, 0.17], head, [1, 0.55, 0.4], 8).castShadow = false
  }
  // A friendly moustache.
  for (const s of [-1, 1]) ball(0.04, '#2a1a1c', [s * 0.035, 0.02, 0.2], head, [1.3, 0.5, 0.6], 8).rotation.z = s * 0.3
  // Left arm resting; right arm stirring (animated).
  capsule(0.08, 0.28, '#f6f1e6', [-0.27, 0.6, 0.08], root, [0.5, 0, 0.3])
  ball(0.06, SKIN, [-0.3, 0.45, 0.24], root)
  const arm = group(root, [0.25, 0.78, 0])
  capsule(0.08, 0.3, '#f6f1e6', [0, -0.12, 0.12], arm, [1.0, 0, 0])
  ball(0.06, SKIN, [0, -0.22, 0.3], arm)
  const ladle = group(arm, [0, -0.22, 0.3])
  cyl(0.012, 0.012, 0.5, '#9aa2aa', [0, -0.15, 0.05], ladle, [0.3, 0, 0], 6)
  ball(0.05, '#9aa2aa', [0, -0.38, 0.12], ladle, [1, 0.5, 1], 10)
  return { root, arm, head }
}

function buildCat() {
  const root = group()
  ball(0.13, '#fbf4e4', [0, 0.12, 0], root, [1, 1.05, 0.9], 16)
  const head = group(root, [0, 0.3, 0.01])
  ball(0.12, '#fbf4e4', [0, 0, 0], head, [1.1, 0.95, 0.95], 16)
  for (const s of [-1, 1]) {
    mesh(new THREE.ConeGeometry(0.045, 0.08, 6), toon('#fbf4e4'), [s * 0.07, 0.11, 0], [0, 0, -s * 0.3], head)
    mesh(new THREE.ConeGeometry(0.025, 0.05, 6), toon('#f2a49a'), [s * 0.07, 0.11, 0.02], [0, 0, -s * 0.3], head)
    mesh(new THREE.TorusGeometry(0.018, 0.006, 4, 8, Math.PI), toon('#3a2224'), [s * 0.045, 0.0, 0.11], [0, 0, Math.PI], head).castShadow = false
  }
  mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 16), toon('#c0452f'), [0, 0.22, 0.01], [Math.PI / 2, 0, 0], root)
  ball(0.025, '#f2c14e', [0, 0.2, 0.1], root, [1, 1, 1], 8)
  ball(0.04, '#fbf4e4', [-0.07, 0.1, 0.11], root, [1, 1, 1], 8)
  const paw = group(root, [0.1, 0.25, 0.04])
  capsule(0.035, 0.1, '#fbf4e4', [0, 0.07, 0], paw)
  ball(0.012, '#f2a49a', [0, 0.13, 0.03], paw, [1, 1, 1], 6)
  return { root, paw }
}

export function buildRamen(): Place3D {
  const root = group()
  const win = { z0: -1.1, z1: 0.9, y0: 0.95, y1: 2.5 }
  const { view, sill } = shell(root, {
    floor: tiles(),
    floorSide: '#5a3424',
    wall: wallPlanks(),
    trim: '#3e2418',
    window: win,
    frame: '#5a3424',
  })
  void sill

  // Noren: three indigo panels across the top of the window, swaying.
  const noren: THREE.Mesh[] = []
  const norenTex = painted(128, 128, (c, w, h) => {
    c.fillStyle = '#2e3f6e'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#f2ead8'
    c.beginPath()
    c.arc(w / 2, h * 0.45, w * 0.28, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#2e3f6e'
    c.beginPath()
    c.arc(w / 2, h * 0.45, w * 0.17, 0, Math.PI * 2)
    c.fill()
  })
  cyl(0.02, 0.02, win.z1 - win.z0 + 0.4, '#a8703f', [-HALF + 0.12, win.y1 + 0.05, (win.z0 + win.z1) / 2], root, [Math.PI / 2, 0, 0], 6)
  const pw = (win.z1 - win.z0 + 0.2) / 3
  for (let i = 0; i < 3; i++) {
    const p = mesh(new THREE.PlaneGeometry(pw - 0.03, 0.42, 1, 4), new THREE.MeshToonMaterial({ map: norenTex, side: THREE.DoubleSide }), [-HALF + 0.13, win.y1 - 0.2, win.z0 - 0.1 + pw * (i + 0.5)], [0, Math.PI / 2, 0], root)
    p.geometry.translate(0, -0.0, 0)
    noren.push(p)
  }

  // --- Back wall: kitchen counter, shelves, menu boards ---------------------------
  box(4.0, 0.92, 0.55, '#5a3424', [-0.45, 0.46, -HALF + 0.28], root, 0.02)
  box(4.04, 0.05, 0.6, '#a9b0b8', [-0.45, 0.945, -HALF + 0.3], root, 0.01)
  const pots: THREE.Vector3[] = [new THREE.Vector3(-1.6, 0.97, -HALF + 0.3), new THREE.Vector3(-2.1, 0.97, -HALF + 0.3)]
  for (const p of pots) {
    cyl(0.16, 0.14, 0.26, '#8c939c', [p.x, p.y + 0.13, p.z], root, [0, 0, 0], 18)
    cyl(0.165, 0.165, 0.02, '#b8bec6', [p.x, p.y + 0.26, p.z], root, [0, 0, 0], 18)
  }
  const potSteam = pots.map((p) => new Steam(new THREE.Vector3(p.x, p.y + 0.3, p.z), 0.9, 8, 0.22, 0.28))
  for (const s of potSteam) root.add(s.group)

  for (const y of [1.55, 2.05]) box(2.0, 0.05, 0.3, '#a8703f', [-0.9, y, -HALF + 0.16], root, 0.01)
  // Bowls stacked on the shelf.
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++) {
      cyl(0.11, 0.07, 0.07, j ? '#f2ead8' : '#c0452f', [-1.7 + i * 0.26, 1.615 + j * 0.075, -HALF + 0.16], root, [0, 0, 0], 14)
    }
  // Sake bottles.
  for (let i = 0; i < 4; i++) {
    const x = -0.55 + i * 0.16
    const col = ['#3d5a3a', '#e6d3a4', '#4a2a22', '#6d7f9c'][i]
    cyl(0.055, 0.06, 0.24, col, [x, 2.2, -HALF + 0.16], root, [0, 0, 0], 10)
    cyl(0.02, 0.035, 0.1, col, [x, 2.37, -HALF + 0.16], root, [0, 0, 0], 8)
  }
  const cat = buildCat()
  cat.root.position.set(-1.35, 2.075, -HALF + 0.16)
  root.add(cat.root)
  // Radio on the lower shelf.
  const radio = group(root, [-0.25, 1.575, -HALF + 0.16])
  box(0.34, 0.2, 0.14, '#d9785c', [0, 0.1, 0], radio, 0.04)
  box(0.12, 0.1, 0.02, '#f3e6c4', [-0.08, 0.1, 0.07], radio, 0.01)
  const dial = mesh(new THREE.BoxGeometry(0.1, 0.05, 0.02), glow('#8a6a4a', 1), [0.08, 0.11, 0.075], [0, 0, 0], radio)

  // Menu boards: wooden tablets with brush strokes.
  const menuTex = (seed: number) =>
    painted(64, 256, (c, w, h) => {
      c.fillStyle = seed % 2 ? '#e8cf98' : '#dcbf86'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#3a2a2a'
      let s = seed
      const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
      for (let y = 24; y < h - 50; y += 34) {
        c.fillRect(18 + r() * 8, y, 20 + r() * 8, 6)
        c.fillRect(28, y - 8 + r() * 6, 6, 20)
      }
      c.fillStyle = '#c0452f'
      c.fillRect(22, h - 40, 20, 20)
    })
  for (let i = 0; i < 6; i++) {
    const m = mesh(new THREE.BoxGeometry(0.16, 0.6, 0.02), toon('#ffffff', { map: menuTex(i + 3) }), [0.7 + i * 0.2, 2.1, -HALF + 0.02], [0, 0, 0], root)
    m.castShadow = false
  }

  // A string of little lanterns along the top of the walls.
  const mini = new FairyLights(new THREE.Vector3(-HALF + 0.2, 2.85, -HALF + 0.06), new THREE.Vector3(HALF - 0.2, 2.85, -HALF + 0.06), 0.25, 16)
  root.add(mini.group)

  // --- The bar ----------------------------------------------------------------------------
  const barZ = -0.78
  box(3.9, 0.94, 0.5, '#6a3c24', [-0.4, 0.47, barZ], root, 0.02)
  for (let i = 0; i < 16; i++) box(0.02, 0.86, 0.02, '#4e2a18', [-2.3 + i * 0.25, 0.45, barZ + 0.255], root, 0)
  box(4.0, 0.06, 0.62, '#e2b272', [-0.4, 0.97, barZ - 0.02], root, 0.02)
  // Inside: the big stock pot the chef stirs.
  const bigPot = new THREE.Vector3(-0.5, 1.0, barZ - 0.46)
  cyl(0.24, 0.22, 0.34, '#8c939c', [bigPot.x, 0.85, bigPot.z], root, [0, 0, 0], 20)
  cyl(0.22, 0.22, 0.01, '#d8b070', [bigPot.x, 1.0, bigPot.z], root, [0, 0, 0], 20)
  const bigSteam = new Steam(new THREE.Vector3(bigPot.x, 1.05, bigPot.z), 1.1, 10, 0.26, 0.3)
  root.add(bigSteam.group)

  const chef = buildChef()
  chef.root.position.set(-0.45, 0, -1.75)
  root.add(chef.root)

  // Stools.
  for (const x of [-1.8, -1.05, 0.3, 1.05]) {
    cyl(0.2, 0.18, 0.08, '#c0452f', [x, 0.6, -0.15], root, [0, 0, 0], 18)
    cyl(0.03, 0.03, 0.56, '#3a2e28', [x, 0.29, -0.15], root, [0, 0, 0], 6)
    cyl(0.16, 0.18, 0.03, '#3a2e28', [x, 0.015, -0.15], root, [0, 0, 0], 14)
  }

  // The girl on her stool, angled toward her bowl.
  const girl = buildGirl('eat')
  const gAng = Math.PI - 0.8
  girl.root.position.set(0.25, 0.64, -0.1)
  girl.root.rotation.y = gAng
  root.add(girl.root)
  const fwd = new THREE.Vector3(Math.sin(gAng), 0, Math.cos(gAng))
  const bowlPos = girl.root.position.clone().addScaledVector(fwd, 0.55)
  bowlPos.y = 1.0
  bowlPos.z = Math.min(bowlPos.z, barZ + 0.18)
  const bowl = group(root, [bowlPos.x, bowlPos.y, bowlPos.z])
  mesh(new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon('#c0452f'), [0, 0.15, 0], [0, 0, 0], bowl).material = toon('#c0452f')
  cyl(0.15, 0.15, 0.01, '#e8b860', [0, 0.13, 0], bowl, [0, 0, 0], 20)
  ball(0.04, '#fbf4e4', [0.05, 0.14, 0.03], bowl, [1, 0.5, 1], 10)
  ball(0.022, '#f2b84a', [0.05, 0.155, 0.03], bowl, [1, 0.5, 1], 8)
  box(0.08, 0.1, 0.01, '#2a3a2a', [-0.06, 0.17, -0.06], bowl, 0.002, [0.4, 0.3, 0])
  cyl(0.05, 0.05, 0.01, '#f2ead8', [-0.04, 0.142, 0.07], bowl, [0, 0, 0], 12)
  for (let i = 0; i < 4; i++) ball(0.012, '#7f9459', [Math.cos(i) * 0.08, 0.142, Math.sin(i * 2) * 0.08], bowl, [1, 0.5, 1], 6)
  const bowlSteam = new Steam(new THREE.Vector3(bowlPos.x, 1.2, bowlPos.z), 0.5, 6, 0.1, 0.3)
  root.add(bowlSteam.group)

  // Condiments and a cup of tea along the bar.
  box(0.18, 0.12, 0.12, '#c08a5a', [-1.4, 1.06, barZ + 0.05], root, 0.02)
  cyl(0.035, 0.04, 0.2, '#4a2a22', [-1.15, 1.1, barZ + 0.02], root, [0, 0, 0], 10)
  cyl(0.02, 0.02, 0.04, '#c0452f', [-1.15, 1.22, barZ + 0.02], root, [0, 0, 0], 8)
  cyl(0.05, 0.045, 0.16, '#3a4a6a', [0.85, 1.08, barZ + 0.05], root, [0, 0, 0], 10)
  for (let i = 0; i < 5; i++) cyl(0.005, 0.005, 0.24, '#d8b070', [0.85 + (i - 2) * 0.012, 1.2, barZ + 0.05], root, [0, 0, (i - 2) * 0.06], 4)
  cyl(0.05, 0.04, 0.09, '#9ab08a', [1.35, 1.045, barZ + 0.05], root, [0, 0, 0], 12)

  // --- Red paper lanterns hanging over the kitchen, clear of the faces ----------------------
  const lanterns = [
    [-1.85, 2.45, -1.25, 1],
    [1.15, 2.45, -1.25, 1.1],
  ].map(([x, y, z, b]) => lantern(root, x, y, z, b))
  const lanternLights = [-1.85, 1.15].map((x) => {
    const l = new THREE.PointLight('#ff7a40', 2, 5, 1.5)
    l.position.set(x, 2.3, -1.1)
    root.add(l)
    return l
  })
  const keyLight = new THREE.PointLight('#ffb070', 2.2, 5, 1.4)
  keyLight.position.set(-0.1, 2.0, 0.1)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.setScalar(512)
  keyLight.shadow.bias = -0.004
  keyLight.shadow.radius = 6
  root.add(keyLight)

  // A potted bamboo by the door corner and a stack of crates.
  cyl(0.2, 0.17, 0.4, '#3e2418', [2.05, 0.2, 1.9], root)
  for (let i = 0; i < 5; i++) {
    const h = 1.2 + (i % 3) * 0.3
    cyl(0.025, 0.025, h, '#9ab06a', [2.05 + Math.cos(i * 1.3) * 0.08, 0.4 + h / 2, 1.9 + Math.sin(i * 1.3) * 0.08], root, [0, 0, 0], 6)
    for (let k = 0; k < 3; k++) {
      const leaf = ball(0.12, '#6f8f4e', [2.05 + Math.cos(i * 1.3 + k) * 0.18, 0.6 + h * (0.5 + k * 0.2), 1.9 + Math.sin(i * 1.3 + k) * 0.18], root, [1.2, 0.2, 0.4], 6)
      leaf.rotation.y = i + k
    }
  }
  box(0.5, 0.35, 0.4, '#c8955a', [-2.0, 0.175, 1.6], root, 0.02)
  box(0.45, 0.3, 0.38, '#b07a4a', [-2.0, 0.5, 1.6], root, 0.02, [0, 0.2, 0])

  // Mochi, the little helper robot, keeping her company.
  const buddy = buildBuddy()
  buddy.root.position.set(1.15, 1.0, barZ + 0.02)
  buddy.root.rotation.y = 0.5
  buddy.root.scale.setScalar(1.25)
  root.add(buddy.root)

  // She checks her phone now and then, and chats with Mochi from her stool.
  const phone = tablePhone(root, [bowlPos.x - 0.34, 1.008, bowlPos.z + 0.05], -0.5)
  const director = new Director({
    girl,
    buddy,
    seat: girl.root.position.clone(),
    seatYaw: girl.root.rotation.y,
    tablePhone: phone,
    buddyYaw: buddy.root.rotation.y,
  })

  const motes = new Motes(new THREE.Vector3(-0.3, 1.6, -0.6), new THREE.Vector3(3.4, 1.8, 2.0), 50)
  root.add(motes.points)
  const window = new THREE.PointLight('#a8c4ff', 0.6, 4, 1.5)
  window.position.set(-2.1, 1.7, 0)
  root.add(window)

  return {
    group: root,
    ledge: {
      a: new THREE.Vector3(-2.0, 1.0, barZ + 0.12),
      b: new THREE.Vector3(-1.55, 1.0, barZ + 0.12),
    },
    target: new THREE.Vector3(-0.15, 1.0, -0.35),
    focus: new THREE.Vector3(-0.2, 1.2, -0.6),
    cast: director,
    update(s) {
      const T = s.animated ? s.t : 4
      const w = warmth(s.weather)
      for (const l of lanternLights) l.intensity = 0.8 + w * 2.2
      keyLight.intensity = 1.2 + w * 2.2
      lanterns.forEach((l, i) => {
        l.rotation.z = Math.sin(T * 0.8 + i * 1.7) * 0.04
        l.rotation.x = Math.sin(T * 0.6 + i) * 0.03
      })
      noren.forEach((p, i) => {
        p.rotation.z = Math.sin(T * 1.1 + i * 0.9) * 0.05
      })
      // Stirring: the arm circles over the pot.
      chef.arm.rotation.y = Math.sin(T * 2.2) * 0.35
      chef.arm.rotation.x = Math.cos(T * 2.2) * 0.15
      chef.head.rotation.z = Math.sin(T * 0.7) * 0.06
      chef.head.rotation.x = 0.15 + (s.music ? Math.max(0, Math.sin(T * Math.PI * 2 * (78 / 60))) ** 3 * 0.05 : 0)
      cat.paw.rotation.x = -0.4 + Math.sin(T * 3) * 0.5
      director.update(T, s)
      for (const st of potSteam) st.update(T)
      bigSteam.update(T + 0.5)
      bowlSteam.update(T)
      mini.update(T, s.animated)
      motes.update(T)
      ;(dial.material as THREE.MeshBasicMaterial).color.set(s.music ? '#ffd27a' : '#8a6a4a').multiplyScalar(s.music ? 2.4 : 1)
      const night = s.weather.tod === 'night'
      window.color.set(s.weather.view === 'storm' ? '#8a9cc8' : night ? '#7d8fd8' : '#fff2dc')
      window.intensity = (night ? 0.5 : 0.9) + s.weather.flash * 6
      view.update(s.t, s.weather, !s.animated)
    },
  }
}
