import * as THREE from 'three'
import { ball, box, capsule, cyl, foliage, glow, group, mesh, painted, toon, vines } from './kit'
import { FairyLights, Motes, Steam } from './fx'
import { buildGirl } from './girl'
import { buildBuddy } from './buddy'
import { HALF, books, planks, shell, stripes, tablePhone, warmth, type Place3D } from './room'
import { Director } from './director'

/**
 * The study nook: a kotatsu (low quilted table) under a big window. The
 * girl sits on a floor cushion writing in her notebook, a mushroom lamp
 * glowing beside her, tea steaming, a bowl of mandarins. Bookshelf, a
 * little bed with a knitted blanket, plants everywhere, fairy lights.
 */

export function buildStudy(): Place3D {
  const root = group()
  const win = { z0: -1.55, z1: 0.55, y0: 0.95, y1: 2.45 }
  const { view, sill } = shell(root, {
    floor: planks('#b9774a', '#8a5234'),
    floorSide: '#7a4a30',
    wall: stripes('#e9cba6', '#e2c09a'),
    trim: '#f3e2c6',
    window: win,
    frame: '#f3e2c6',
  })

  // --- Curtains, rod, fairy lights over the window ------------------------------
  cyl(0.025, 0.025, 2.9, '#c08a3a', [-HALF + 0.14, win.y1 + 0.22, (win.z0 + win.z1) / 2], root, [Math.PI / 2, 0, 0], 8)
  for (const [z, dir] of [
    [win.z0 - 0.28, 1],
    [win.z1 + 0.28, -1],
  ] as const) {
    const c = group(root, [-HALF + 0.17, 0, z])
    for (let i = 0; i < 4; i++) {
      const fold = capsule(0.06, 1.9, i % 2 ? '#d9a441' : '#c99333', [0, 1.55, (i - 1.5) * 0.08 * dir], c)
      fold.scale.set(0.6, 1, 1)
    }
    // Tie-back.
    mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 14), toon('#b85a5d'), [0, 1.25, 0], [0, Math.PI / 2, 0], c)
  }
  const fairy1 = new FairyLights(new THREE.Vector3(-HALF + 0.16, win.y1 + 0.18, win.z0 - 0.4), new THREE.Vector3(-HALF + 0.16, win.y1 + 0.18, win.z1 + 0.4), 0.18, 14)
  const fairy2 = new FairyLights(new THREE.Vector3(-HALF + 0.3, 2.85, -HALF + 0.08), new THREE.Vector3(HALF - 0.3, 2.85, -HALF + 0.08), 0.35, 20)
  root.add(fairy1.group, fairy2.group)

  // Little cactus and a jar on the sill (the bird has the rest).
  cyl(0.06, 0.05, 0.1, '#c4683e', [-HALF + 0.12, win.y0 + 0.07, win.z1 - 0.08], root)
  capsule(0.035, 0.08, '#7f9459', [-HALF + 0.12, win.y0 + 0.2, win.z1 - 0.08], root)

  // --- Rug and kotatsu --------------------------------------------------------------
  const rugTex = painted(256, 256, (c, w) => {
    const cols = ['#d98a6a', '#f2dcc0', '#c96f55', '#f2dcc0', '#e3a07a']
    for (let i = 0; i < cols.length; i++) {
      c.fillStyle = cols[i]
      c.beginPath()
      c.arc(w / 2, w / 2, (w / 2) * (1 - i / cols.length), 0, Math.PI * 2)
      c.fill()
    }
  })
  const rug = mesh(new THREE.CircleGeometry(1.45, 40), new THREE.MeshToonMaterial({ map: rugTex, transparent: true }), [-0.8, 0.01, -0.4], [-Math.PI / 2, 0, 0], root)
  rug.castShadow = false

  const kx = -0.75
  const kz = -0.4
  const quiltTex = painted(256, 256, (c, w, h) => {
    const cols = ['#c75d47', '#e6a85c', '#f3e2c6', '#9a4a3a']
    const n = 4
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        c.fillStyle = cols[(i + j * 2) % cols.length]
        c.fillRect((i * w) / n, (j * h) / n, w / n, h / n)
      }
    c.strokeStyle = 'rgba(255,240,220,0.6)'
    c.setLineDash([6, 6])
    c.lineWidth = 3
    for (let i = 1; i < n; i++) {
      c.beginPath()
      c.moveTo((i * w) / n, 0)
      c.lineTo((i * w) / n, h)
      c.moveTo(0, (i * h) / n)
      c.lineTo(w, (i * h) / n)
      c.stroke()
    }
  })
  const quilt = mesh(new THREE.BoxGeometry(1.5, 0.36, 1.5, 4, 2, 4), toon('#ffffff', { map: quiltTex }), [kx, 0.18, kz], [0, 0, 0], root)
  // Puff the quilt out a little at the bottom.
  const qp = quilt.geometry.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < qp.count; i++) {
    const y = qp.getY(i)
    const k = 1 + (0.18 - y) * 0.25
    qp.setX(i, qp.getX(i) * k)
    qp.setZ(i, qp.getZ(i) * k)
  }
  quilt.geometry.computeVertexNormals()
  box(1.3, 0.06, 1.3, '#d9a86c', [kx, 0.42, kz], root, 0.03)

  // On the table: notebook, pencil cup, tea, mandarins, mushroom lamp.
  const page = toon('#ffffff', {
    map: painted(128, 128, (c, w, h) => {
      c.fillStyle = '#f7efdc'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#c9b9a0'
      for (let y = 14; y < h; y += 12) c.fillRect(8, y, w - 16, 2)
      c.fillStyle = '#6a5a6a'
      for (let y = 14; y < h * 0.6; y += 12) c.fillRect(10, y - 4, 40 + ((y * 7) % 50), 3)
    }),
  })
  const nb = group(root, [kx - 0.25, 0.455, kz + 0.05], [0, 0.25, 0])
  box(0.5, 0.02, 0.36, '#8a5a7a', [0, 0, 0], nb, 0.01)
  mesh(new THREE.BoxGeometry(0.22, 0.012, 0.32), page, [-0.115, 0.014, 0], [0, 0, 0.04], nb)
  mesh(new THREE.BoxGeometry(0.22, 0.012, 0.32), page, [0.115, 0.014, 0], [0, 0, -0.04], nb)

  const mugPos = new THREE.Vector3(kx + 0.05, 0.45, kz - 0.45)
  cyl(0.07, 0.065, 0.15, '#e9b86a', [mugPos.x, mugPos.y + 0.075, mugPos.z], root)
  cyl(0.06, 0.06, 0.01, '#7a4a30', [mugPos.x, mugPos.y + 0.145, mugPos.z], root)
  mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 10), toon('#e9b86a'), [mugPos.x + 0.075, mugPos.y + 0.08, mugPos.z], [0, 0, 0], root)
  const steam = new Steam(new THREE.Vector3(mugPos.x, mugPos.y + 0.17, mugPos.z), 0.45, 6, 0.1, 0.32)
  root.add(steam.group)

  cyl(0.15, 0.1, 0.08, '#f3e2c6', [kx + 0.35, 0.49, kz + 0.25], root)
  for (const [dx, dz, dy] of [
    [0, 0, 0.06],
    [0.07, 0.03, 0.05],
    [-0.06, 0.04, 0.05],
    [0.02, -0.07, 0.05],
    [0, 0.01, 0.11],
  ])
    ball(0.045, '#f08a2a', [kx + 0.35 + dx, 0.5 + dy, kz + 0.25 + dz], root, [1, 0.9, 1], 10)

  // Mushroom lamp: the warm heart of the scene.
  const lampPos = new THREE.Vector3(kx + 0.42, 0.45, kz - 0.5)
  cyl(0.035, 0.05, 0.22, '#f3e2c6', [lampPos.x, lampPos.y + 0.11, lampPos.z], root)
  const shade = mesh(new THREE.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), glow('#ffb36b', 1.2), [lampPos.x, lampPos.y + 0.2, lampPos.z], [0, 0, 0], root)
  shade.castShadow = false
  const lamp = new THREE.PointLight('#ffad5c', 3, 5, 1.6)
  lamp.position.set(lampPos.x, lampPos.y + 0.3, lampPos.z)
  lamp.castShadow = true
  lamp.shadow.mapSize.setScalar(512)
  lamp.shadow.bias = -0.004
  lamp.shadow.radius = 6
  root.add(lamp)

  // The girl on her cushion, three-quarters to us.
  cyl(0.36, 0.34, 0.12, '#e48c88', [kx - 0.8, 0.06, kz], root, [0, 0, 0], 20)
  const girl = buildGirl('write')
  girl.root.position.set(kx - 0.82, 0.1, kz)
  girl.root.rotation.y = Math.PI / 2 - 0.3
  girl.root.scale.setScalar(1.2)
  root.add(girl.root)

  // --- Back wall: bookshelf, frames, clock, floating shelf ------------------------
  const sx = 0.15
  const shelf = group(root, [sx, 0, -HALF + 0.22])
  // Open bookshelf: back, sides, top and shelves (so the books show).
  box(1.2, 1.7, 0.04, '#6e3e26', [0, 0.85, -0.18], shelf, 0.01)
  for (const x of [-0.58, 0.58]) box(0.05, 1.72, 0.4, '#a5643a', [x, 0.86, 0], shelf, 0.015)
  box(1.22, 0.05, 0.42, '#a5643a', [0, 1.71, 0], shelf, 0.015)
  for (let i = 0; i < 4; i++) {
    const y = 0.06 + i * 0.42
    box(1.12, 0.04, 0.38, '#a5643a', [0, y, 0], shelf, 0.01)
    if (i < 3) books(shelf, -0.54, i === 1 ? 0.15 : 0.52, y + 0.02, 0.0, i * 7 + 2)
  }
  cyl(0.08, 0.07, 0.12, '#f3e2c6', [0.33, 0.56, 0.0], shelf)
  foliage(shelf, [0.33, 0.66, 0.0], 0.16, ['#7f9459', '#5f7a3f'], 4, 4)
  // Radio on top.
  const radio = group(shelf, [-0.25, 1.72, 0.02])
  box(0.38, 0.22, 0.16, '#d9785c', [0, 0.11, 0], radio, 0.04)
  box(0.14, 0.12, 0.02, '#f3e6c4', [-0.08, 0.11, 0.08], radio, 0.01)
  const dial = mesh(new THREE.BoxGeometry(0.12, 0.06, 0.02), glow('#8a6a4a', 1), [0.09, 0.12, 0.085], [0, 0, 0], radio)
  cyl(0.004, 0.004, 0.25, '#3a2a24', [0.12, 0.33, 0], radio, [0, 0, -0.3], 4)
  // Vines spilling from a pot on top of the shelf.
  cyl(0.09, 0.07, 0.14, '#c4683e', [0.35, 1.77, 0.02], shelf)
  vines(shelf, [0.35, 1.82, 0.08], 0.9, 6, 9)

  // Frames on the wall.
  const art = (x: number, y: number, w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    box(w + 0.06, h + 0.06, 0.04, '#f3e2c6', [x, y, -HALF + 0.03], root, 0.01)
    mesh(new THREE.PlaneGeometry(w, h), toon('#ffffff', { map: painted(128, Math.round((128 * h) / w), draw) }), [x, y, -HALF + 0.055], [0, 0, 0], root).castShadow = false
  }
  art(-1.55, 1.85, 0.5, 0.62, (c, w, h) => {
    c.fillStyle = '#f2e4c4'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#ec8a6a'
    c.beginPath()
    c.arc(w * 0.62, h * 0.35, w * 0.16, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#8aa070'
    c.beginPath()
    c.moveTo(0, h)
    c.lineTo(w * 0.4, h * 0.5)
    c.lineTo(w * 0.8, h)
    c.fill()
    c.fillStyle = '#6a8058'
    c.beginPath()
    c.moveTo(w * 0.35, h)
    c.lineTo(w * 0.72, h * 0.6)
    c.lineTo(w, h * 0.85)
    c.lineTo(w, h)
    c.fill()
  })
  art(-0.9, 2.05, 0.36, 0.36, (c, w, h) => {
    c.fillStyle = '#6d7f9c'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#f3e6c4'
    c.beginPath()
    c.arc(w / 2, h / 2, w * 0.3, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#6d7f9c'
    c.beginPath()
    c.arc(w * 0.6, h * 0.42, w * 0.25, 0, Math.PI * 2)
    c.fill()
  })
  // Clock (shows the real time).
  const clock = group(root, [-0.9, 1.55, -HALF + 0.04])
  cyl(0.15, 0.15, 0.04, '#f3e2c6', [0, 0, 0], clock, [Math.PI / 2, 0, 0], 24)
  cyl(0.13, 0.13, 0.01, '#fbf6ea', [0, 0, 0.025], clock, [Math.PI / 2, 0, 0], 24)
  const hourHand = group(clock, [0, 0, 0.035])
  box(0.015, 0.07, 0.006, '#3a2224', [0, 0.035, 0], hourHand, 0)
  const minHand = group(clock, [0, 0, 0.04])
  box(0.01, 0.1, 0.006, '#b85a5d', [0, 0.05, 0], minHand, 0)

  // --- Bed in the back-right corner --------------------------------------------------
  const bed = group(root, [1.65, 0, -1.55])
  box(1.5, 0.3, 1.9, '#a5643a', [0, 0.15, 0], bed, 0.04)
  box(1.44, 0.18, 1.84, '#f6efe2', [0, 0.38, 0], bed, 0.07)
  box(1.5, 0.75, 0.1, '#a5643a', [0, 0.45, -0.95], bed, 0.04)
  const blanket = box(1.5, 0.1, 1.15, '#7f9cb4', [0, 0.5, 0.35], bed, 0.05)
  blanket.rotation.x = 0.02
  box(1.5, 0.02, 0.06, '#f3e6c4', [0, 0.555, -0.2], bed, 0.01)
  box(0.55, 0.14, 0.34, '#fbf6ea', [-0.33, 0.55, -0.62], bed, 0.07)
  box(0.55, 0.14, 0.34, '#f2c6b8', [0.33, 0.55, -0.62], bed, 0.07)
  ball(0.13, '#d9a441', [0.45, 0.62, -0.35], bed, [1, 0.8, 0.6])

  // --- Plants and a floor lamp ----------------------------------------------------------
  const bigPlant = group(root, [-2.05, 0, 1.95])
  cyl(0.24, 0.19, 0.42, '#c4683e', [0, 0.21, 0], bigPlant)
  cyl(0.25, 0.25, 0.04, '#a8553a', [0, 0.42, 0], bigPlant)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    const leaf = mesh(new THREE.SphereGeometry(0.22, 8, 6), toon(i % 2 ? '#6f8f4e' : '#5b7a3f'), [Math.cos(a) * 0.25, 0.85 + (i % 3) * 0.15, Math.sin(a) * 0.25], [0.4, a, 0.5], bigPlant)
    leaf.scale.set(1.2, 0.35, 0.7)
  }
  capsule(0.02, 0.5, '#5b7a3f', [0, 0.65, 0], bigPlant)

  const flamp = group(root, [-2.1, 0, -2.1])
  cyl(0.18, 0.2, 0.04, '#3a2e28', [0, 0.02, 0], flamp)
  cyl(0.02, 0.02, 1.7, '#3a2e28', [0, 0.87, 0], flamp, [0, 0, 0], 6)
  const flShade = cyl(0.14, 0.24, 0.26, glow('#ffd9a0', 1.3), [0, 1.78, 0], flamp)
  flShade.castShadow = false
  const floorLight = new THREE.PointLight('#ffbf7a', 1.6, 4, 1.6)
  floorLight.position.set(-2.0, 1.65, -2.0)
  root.add(floorLight)
  foliage(root, [-1.95, 0.08, -1.45], 0.35, ['#86a65c', '#6f8f4e', '#5b7a3f'], 6, 11)
  cyl(0.16, 0.13, 0.22, '#e6d3a4', [-1.95, 0.11, -1.45], root)

  // A pile of books and a crate of records on the floor.
  books(root, 0.95, 1.25, 0.0, 0.3, 21, 'z')
  box(0.42, 0.3, 0.4, '#c8955a', [0.95, 0.15, -1.9], root, 0.02)
  for (let i = 0; i < 5; i++) box(0.36, 0.34, 0.015, ['#2a2a3a', '#b85a5d', '#e6c88a', '#5f7a9a', '#3a3a4a'][i], [0.95, 0.24, -2.04 + i * 0.06], root, 0.004)

  // Mochi, the little helper robot, keeping her company.
  const buddy = buildBuddy()
  buddy.root.position.set(kx + 0.95, 0.0, kz + 0.8)
  buddy.root.rotation.y = 0.5
  buddy.root.scale.setScalar(1.25)
  root.add(buddy.root)

  // Now and then she gets up to chat with Mochi, or checks her phone.
  const phone = tablePhone(root, [kx - 0.5, 0.458, kz + 0.42], 0.4)
  const director = new Director({
    girl,
    buddy,
    seat: girl.root.position.clone(),
    seatYaw: girl.root.rotation.y,
    floorY: 0.01,
    path: [new THREE.Vector3(-1.8, 0, 0.6), new THREE.Vector3(-0.5, 0, 0.85)],
    tablePhone: phone,
    buddyYaw: buddy.root.rotation.y,
  })

  const motes = new Motes(new THREE.Vector3(-0.9, 1.1, -0.4), new THREE.Vector3(2.2, 1.8, 2.2), 70)
  root.add(motes.points)

  const window = new THREE.PointLight('#a8c4ff', 0.8, 4.5, 1.5)
  window.position.set(-2.1, 1.7, -0.5)
  root.add(window)

  return {
    group: root,
    ledge: sill,
    target: new THREE.Vector3(-0.1, 1.0, -0.2),
    focus: new THREE.Vector3(-1.1, 1.0, -0.4),
    cast: director,
    update(s) {
      const T = s.animated ? s.t : 4
      const w = warmth(s.weather)
      lamp.intensity = 0.8 + w * 2.2
      floorLight.intensity = 0.4 + w * 1.6
      ;(shade.material as THREE.MeshBasicMaterial).color.set('#ffb36b').multiplyScalar(0.9 + w * 0.5)
      const night = s.weather.tod === 'night'
      window.color.set(s.weather.view === 'storm' ? '#8a9cc8' : night ? '#7d8fd8' : s.weather.tod === 'dusk' ? '#ffb48a' : '#fff2dc')
      window.intensity = (night ? 0.7 : 1.1) + s.weather.flash * 6
      director.update(T, s)
      steam.update(T)
      fairy1.update(T, s.animated)
      fairy2.update(T, s.animated)
      motes.update(T)
      ;(dial.material as THREE.MeshBasicMaterial).color.set(s.music ? '#ffd27a' : '#8a6a4a').multiplyScalar(s.music ? 2.4 : 1)
      const now = new Date()
      hourHand.rotation.z = -(((now.getHours() % 12) + now.getMinutes() / 60) / 12) * Math.PI * 2
      minHand.rotation.z = -(now.getMinutes() / 60) * Math.PI * 2
      view.update(s.t, s.weather, !s.animated)
    },
  }
}
