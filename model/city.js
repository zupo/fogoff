import { intake } from "./fog.js"
import * as T from "three"
import { OrbitControls } from "./OrbitControls.js"

const $ = (id) => document.getElementById(id)
const data = await fetch("./map.json").then((r) => r.json())
const canvas = document.createElement("canvas")
canvas.addEventListener("webglcontextcreationerror", () => {
  $("loading").textContent = "Enable WebGL 2 to view the 3D city."
})
const renderer = new T.WebGLRenderer({ antialias: true, canvas })
renderer.setPixelRatio(Math.min(2, devicePixelRatio))
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
$("viewer").append(renderer.domElement)
const scene = new T.Scene()
scene.background = new T.Color(0xe9e9e3)
scene.fog = new T.Fog(0xe9e9e3, 2550, 4800)
const camera = new T.PerspectiveCamera(39, 1, 3, 10000)
const orbit = new OrbitControls(camera, renderer.domElement)
orbit.maxPolarAngle = Math.PI * 0.482
orbit.minDistance = 85
orbit.maxDistance = 5100
orbit.screenSpacePanning = false
scene.add(new T.HemisphereLight(0xfffcf5, 0xc0cfeb, 1.84))
const sun = new T.DirectionalLight(0xfff0d7, 2.1)
sun.position.set(-1100, 1500, -650)
sun.castShadow = true
Object.assign(sun.shadow.camera, {
  left: -1550,
  right: 1550,
  top: 1550,
  bottom: -1550,
  near: 1,
  far: 4200,
})
sun.shadow.mapSize.set(4096, 4096)
sun.shadow.normalBias = 0.65
sun.shadow.bias = -0.00009
scene.add(sun)
let seed = 62
function random() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
function altitude(x, z) {
  const a = T.MathUtils.clamp((x + 1500) / 20, 0, 149.99),
    b = T.MathUtils.clamp((z + 1500) / 20, 0, 149.99)
  const i = Math.floor(a) + Math.floor(b) * 151,
    g = data.grid
  const row = (j) => T.MathUtils.lerp(g[j], g[j + 1], a % 1)
  return T.MathUtils.lerp(row(i), row(i + 151), b % 1)
}
function texture(size) {
  const c = document.createElement("canvas")
  c.width = c.height = size
  return c.getContext("2d")
}
function mapTexture(c) {
  const map = new T.CanvasTexture(c.canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
const ground = texture(4096)
ground.scale(4096 / 3000, 4096 / 3000)
ground.translate(1500, 1500)
ground.fillStyle = "#ded9cc"
ground.beginPath()
ground.arc(0, 0, 1500, 0, Math.PI * 2)
ground.fill()
ground.clip()
function line(p) {
  ground.beginPath()
  for (let i = 0; i < p.length; i += 2) ground.lineTo(p[i], p[i + 1])
}
function stroke(p, width, color) {
  line(p)
  ground.strokeStyle = color
  ground.lineWidth = width
  ground.stroke()
}
ground.fillStyle = "#a9bc91"
for (const p of data.green) {
  line(p)
  ground.fill()
}
ground.lineJoin = ground.lineCap = "round"
for (const [size, bridge, p] of data.roads) stroke(p, size, "#faf7ed")
for (const p of data.water) {
  stroke(p, 37, "#a4aaa0")
  stroke(p, 31, "#4e9eaa")
  stroke(p, 24, "#5da9b0")
}
for (const [size, bridge, p] of data.roads)
  if (bridge) {
    stroke(p, size + 2, "#ac9c87")
    stroke(p, size, "#fff8e9")
  }
const land = new T.PlaneGeometry(3000, 3000, 150, 150)
land.rotateX(-Math.PI / 2)
const pos = land.attributes.position
data.grid.forEach((v, i) => pos.setY(i, v))
land.computeVertexNormals()
const terrain = new T.Mesh(land, new T.MeshLambertMaterial({ map: mapTexture(ground), alphaTest: 0.5 }))
terrain.receiveShadow = true
scene.add(terrain)
const base = new T.Mesh(
  new T.CylinderGeometry(1500, 1500, 28, 256),
  new T.MeshLambertMaterial({ color: 0xcac6b9 }),
)
base.position.y = -14.4
scene.add(base)

class Batch {
  points = []
  colors = []
  triangle(a, b, c, color) {
    this.points.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) this.colors.push(color.r, color.g, color.b)
  }
  mesh() {
    const g = new T.BufferGeometry()
    g.setAttribute("position", new T.Float32BufferAttribute(this.points, 3))
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3))
    g.computeVertexNormals()
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    this.points = this.colors = null
    return m
  }
}
const city = new Batch(),
  replaced = new Batch()
const palette = ["#b66b4c", "#ca805d", "#c57c56", "#a95841", "#ad6b50", "#af9080", "#cf8c69", "#aeaba1"]
for (const [h, site, ...paths] of data.buildings) {
  const batch = site < 0 ? city : replaced
  const rings = paths.map((p) => {
    const ring = []
    for (let i = 0; i < p.length; i += 2) ring.push(new T.Vector2(p[i], p[i + 1]))
    return ring
  })
  const castle = rings[0][0].length() < 73
  const roof = new T.Color(
    castle ? "#806254" : h > 26 ? "#a29f95" : palette[Math.floor(random() * palette.length)],
  )
  const wall = new T.Color(castle ? "#f7e1b5" : "#f6eddc").multiplyScalar(0.78 + random() * 0.22)
  const faces = T.ShapeUtils.triangulateShape(rings[0], rings.slice(1))
  const points = rings.flat()
  const y = (castle ? 76 : Math.max(...points.map((p) => altitude(p.x, p.y)))) + h
  const top = points.map((p) => [p.x, y, p.y])
  for (const [a, b, c] of faces) batch.triangle(top[a], top[c], top[b], roof)
  for (const ring of rings) {
    for (let j = 0; j < ring.length; j++) {
      const a = ring[j],
        b = ring[(j + 1) % ring.length]
      const u = [a.x, y, a.y],
        v = [b.x, y, b.y],
        l = [a.x, -0.4, a.y],
        r = [b.x, -0.4, b.y]
      batch.triangle(l, u, v, wall)
      batch.triangle(l, v, r, wall)
    }
  }
}
city.mesh()
const originals = replaced.mesh()

const trees = new T.InstancedMesh(
  new T.IcosahedronGeometry(1, 0),
  new T.MeshLambertMaterial(),
  data.trees.length / 2,
)
const dummy = new T.Object3D()
for (let i = 0; i < data.trees.length; i += 2) {
  const [x, z] = data.trees.slice(i, i + 2),
    s = 3 + random() * 5
  dummy.position.set(x, altitude(x, z) + s * 0.8, z)
  dummy.scale.set(s * 0.8, s * 1.3, s * 0.8)
  dummy.rotation.y = random() * 6
  dummy.updateMatrix()
  trees.setMatrixAt(i / 2, dummy.matrix)
  trees.setColorAt(
    i / 2,
    new T.Color().setHSL(0.21 + random() * 0.06, 0.19 + random() * 0.14, 0.12 + random() * 0.12),
  )
}
trees.castShadow = trees.receiveShadow = true
scene.add(trees)

const block = new T.BoxGeometry()
function part(parent, x, y, z, w, h, d, material) {
  const mesh = new T.Mesh(block, material)
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  mesh.receiveShadow = mesh.castShadow = true
  parent.add(mesh)
  return mesh
}
const cream = new T.MeshStandardMaterial({ color: 0xfff6df })
const garden = new T.MeshStandardMaterial({ color: 0x718c54 })
const highlight = new T.MeshStandardMaterial({ color: 0xfc652c })
const facade = texture(1024)
for (let j = 0; j < 16; j++) {
  for (let i = 0; i < 12; i++) {
    const x = (i * 1024) / 12,
      y = j * 64
    facade.fillStyle = ["#294a54", "#4b717c", "#698990", "#355a6a", "#e2c298"][Math.floor(random() * 5)]
    facade.fillRect(x, y, 86, 64)
    facade.fillStyle = "#182e36"
    facade.fillRect(x, y, 4, 64)
    facade.fillStyle = "#b4c8c0aa"
    facade.fillRect(x, y + 34, 86, 18)
    facade.fillStyle = "#faf1df"
    facade.fillRect(x, y + 52, 86, 12)
  }
}
const glazing = mapTexture(facade)
glazing.wrapT = T.RepeatWrapping
const glass = new T.MeshStandardMaterial({ map: glazing })
const balcony = new T.MeshStandardMaterial({ color: 0xe9dfca })
const towers = data.sites.map(([x, z], i) => {
  const tower = new T.Group()
  tower.position.set(x, altitude(x, z), z)
  tower.rotation.y = (i % 3) * 0.19 - 0.24
  scene.add(tower)
  const width = 30 + (i % 3) * 3
  const slabs = new T.InstancedMesh(block, balcony, 32)
  for (let n = 0; n < 32; n++) {
    const w = width - Math.floor(n / 8) * 1.6
    dummy.position.set(0, Math.floor(n / 8) * 90 + ((n % 8) + 1) * 10, 0)
    dummy.rotation.y = 0
    dummy.scale.set(w + 2, 0.85, w * 0.84 + 3)
    dummy.updateMatrix()
    slabs.setMatrixAt(n, dummy.matrix)
  }
  tower.add(slabs)
  for (let j = 0; j < 4; j++) {
    const y = j * 90,
      w = width - j * 1.6
    part(tower, 0, y + 44, 0, w, 88, w * 0.84, glass)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) part(tower, s * w * 0.49, y + 44, t * w * 0.41, 1.8, 88, 1.8, cream)
    part(tower, 0, y + 88, 0, w + 3, 2, w * 0.84 + 3, cream)
    part(tower, 0, y + 89.5, 0, w + 1, 1, w * 0.84 + 1, garden)
  }
  part(tower, 0, 363, 0, width - 6, 7, width - 8, glass)
  part(tower, 0, 368, 0, width + 4, 3, width, cream)
  part(tower, 0, 370, 0, width, 1, width - 3, garden)
  tower.userData.index = i
  return tower
})
const mistLayer = texture(1024)
const mistPlane = new T.PlaneGeometry(3000, 3000)
mistPlane.rotateX(-Math.PI / 2)
const mistMap = mapTexture(mistLayer)
const fog = new T.Group()
for (let i = 0; i < 8; i++) {
  const layer = new T.Mesh(
    mistPlane,
    new T.MeshBasicMaterial({
      map: mistMap,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  fog.add(layer)
}
fog.visible = true
scene.add(fog)
function fogMask() {
  const depth = +$("depth").value
  const inversion = +$("inversion").value
  const humidity = +$("humidity").value
  const h = +$("height").value
  const estimate = intake(h, depth, inversion, humidity)
  $("temperature").textContent = estimate.outlet.toFixed(1) + " °C"
  $("humidityReadout").textContent =
    Math.round(estimate.rh) + "% → " + Math.round(estimate.delivered) + "%"
  fog.children.forEach((layer, i) => {
    layer.position.y = (depth * (i + 0.5)) / fog.children.length
    layer.material.opacity = 1 - Math.exp(-depth / 700)
  })
  const c = mistLayer
  c.clearRect(0, 0, 1024, 1024)
  const fade = c.createRadialGradient(512, 512, 0, 512, 512, 512)
  fade.addColorStop(0, "#f8fcff")
  fade.addColorStop(0.85, "#f8fcff")
  fade.addColorStop(1, "#f8fcff00")
  c.fillStyle = fade
  c.fillRect(0, 0, 1024, 1024)
  if (!originals.visible) {
    // The remaining fog fractions multiply where plumes overlap.
    c.globalCompositeOperation = "destination-out"
    for (const { position } of towers) {
      const { opacity, radius } = intake(h + position.y, depth, inversion, humidity)
      const scale = 1024 / 3000
      const x = 512 + position.x * scale,
        z = 512 + position.z * scale,
        r = radius * scale
      const gap = c.createRadialGradient(x, z, 0, x, z, r)
      gap.addColorStop(0, "black")
      gap.addColorStop(0.35, "#000d")
      gap.addColorStop(0.7, "#0004")
      gap.addColorStop(1, "#0000")
      c.globalAlpha = opacity
      c.fillStyle = gap
      c.fillRect(x - r, z - r, 2 * r, 2 * r)
    }
    c.globalAlpha = 1
    c.globalCompositeOperation = "source-over"
  }
  mistMap.needsUpdate = true
}
const pin = new T.Vector3()
function render() {
  scene.fog.near = orbit.getDistance() + 360
  scene.fog.far = orbit.getDistance() + 2350
  renderer.render(scene, camera)
  pin.set(550, 5, -609).project(camera)
  $("park").style.transform =
    `translate(${((pin.x + 1) * innerWidth) / 2}px,${((1 - pin.y) * innerHeight) / 2 - 25}px) translate(-50%,-100%)`
  $("park").hidden = pin.z > 1 || pin.z < -1 || orbit.getDistance() < 280
  $("north").firstElementChild.style.transform = `rotate(${orbit.getAzimuthalAngle()}rad)`
}
let selected = -1
function update() {
  const proposed = !originals.visible,
    h = +$("height").value
  $("now").setAttribute("aria-pressed", !proposed)
  $("future").setAttribute("aria-pressed", proposed)
  $("mist").setAttribute("aria-checked", fog.visible)
  $("height").hidden = $("height").labels[0].hidden = !proposed
  $("weather").hidden = !fog.visible
  $("reading").hidden = !proposed
  for (const input of document.querySelectorAll("input[type=range]")) {
    input.style.setProperty("--p", ((input.value - input.min) / (input.max - input.min)) * 100 + "%")
    const unit = { height: " m", depth: " m", inversion: " °C", humidity: "%" }[input.id]
    input.labels[0].querySelector("output").textContent = input.value + unit
  }
  $("headline").textContent = proposed ? "Residential towers" : "Existing city"
  $("details").textContent = proposed ? `${towers.length} sites around Park Tabor` : "1.5 km around Ljubljana Castle"
  $("clear").hidden = selected < 0
  if (selected >= 0) {
    const [x, z, address, id, old] = data.sites[selected]
    $("headline").textContent = "Tower " + String(selected + 1).padStart(2, "0")
    $("details").innerHTML =
      `<a href="https://www.openstreetmap.org/way/${id}" target="_blank" rel="noopener">${address.trim() || "Building " + id}</a><br>Existing model ${old} m · Proposed ${h} m`
  }
  glazing.repeat.y = Math.max(1, Math.round(h / 215))
  if (towers[0].visible !== proposed || towers[0].scale.y !== h / 370)
    renderer.shadowMap.needsUpdate = true
  towers.forEach((tower, i) => {
    tower.visible = proposed
    tower.scale.y = h / 370
    for (const m of tower.children)
      if (m.material === cream || m.material === highlight)
        m.material = i === selected ? highlight : cream
  })
  if (fog.visible) fogMask()
  render()
}
function reset() {
  orbit.target.set(530, 80, -565)
  camera.position.set(1015, 930, 272).multiplyScalar(Math.max(1, 0.94 / camera.aspect))
  if (camera.aspect < 0.8)
    camera.position.set(1320, 1510, 354).multiplyScalar(Math.max(1, 0.55 / camera.aspect))
  camera.position.add(orbit.target)
  orbit.update()
  render()
}
function frameView() {
  const expanded = fog.visible && $("weather").querySelector("details").open
  camera.setViewOffset(
    innerWidth,
    innerHeight,
    0,
    camera.aspect < 0.8 ? innerHeight * (expanded ? 0.2 : 0.11) : 0,
    innerWidth,
    innerHeight,
  )
}
function resize() {
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  frameView()
  reset()
}
orbit.addEventListener("change", render)
window.addEventListener("resize", resize)
$("home").onclick = reset
$("north").onclick = () => {
  const v = camera.position.clone().sub(orbit.target)
  camera.position.copy(orbit.target).add(new T.Vector3(0, v.y, Math.hypot(v.x, v.z)))
  orbit.update()
}
function zoom(f) {
  camera.position.sub(orbit.target).multiplyScalar(f).add(orbit.target)
  orbit.update()
}
$("plus").onclick = () => zoom(0.75)
$("minus").onclick = () => zoom(1 / 0.75)
$("now").onclick = () => {
  originals.visible = true
  selected = -1
  update()
}
$("future").onclick = () => {
  originals.visible = false
  update()
}
$("clear").onclick = () => {
  selected = -1
  update()
}
$("panel").oninput = update
$("weather").querySelector("details").ontoggle = () => {
  frameView()
  render()
}
$("mist").onclick = () => {
  fog.visible = !fog.visible
  frameView()
  update()
}
$("about").onclick = () => $("info").showModal()
$("close").onclick = () => $("info").close()
let start
renderer.domElement.addEventListener("pointerdown", (e) => (start = [e.clientX, e.clientY]))
renderer.domElement.addEventListener("click", (e) => {
  if (originals.visible || !start || Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 5) return
  const ray = new T.Raycaster()
  ray.setFromCamera(
    new T.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
    camera,
  )
  selected = ray.intersectObjects(towers)[0]?.object.parent.userData.index ?? -1
  update()
})
originals.visible = false
resize()
update()
$("loading").remove()
$("info").showModal()
