import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { intake } from "./model/fog.js"

const { sites, buildings } = JSON.parse(readFileSync("model/map.json"))
assert.equal(sites.length, 8)
assert.deepEqual(
  buildings
    .map((b) => b[1])
    .filter((i) => i >= 0)
    .sort(),
  [...sites.keys()],
)

const winter = (h) => intake(h, 180, 4, 85)
for (let h = 70; h <= 420; h += 10) {
  const before = winter(h - 10),
    after = winter(h)
  assert(after.delivered < before.delivered)
  assert(after.radius > before.radius)
  assert(after.opacity > before.opacity && after.opacity - before.opacity < 0.15)
}
const { radius } = winter(250)
assert(intake(250, 300, 4, 85).radius < radius)
assert(intake(250, 180, 1, 85).radius < radius)
assert(intake(250, 180, 4, 95).radius < radius)
const distance = ([x, z], [a, b]) => Math.hypot(x - a, z - b)
assert(sites.filter((site) => distance(site, [550, -609]) < radius * 0.7).length >= 2)
for (const site of sites) assert(sites.some((other) => other !== site && distance(site, other) < radius))
