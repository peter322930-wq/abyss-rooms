// node tests/moon_skill_test.js — 直接跑正式繪圖程式，不開瀏覽器、不讀玩家存檔。
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { chars } = require('../data')
const read = file => fs.readFileSync(path.join(__dirname, '..', file))
const source = read('moon-skins.js').toString()
const ids = ['foxfire', 'stardust', 'lily']

// 只讀取本機 PNG 的尺寸。保留非同步解碼，讓測試能區分載入前後。
class Image {
  async decode () {
    const png = read(this.src.split('?')[0])
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    this.width = this.naturalWidth = png.readUInt32BE(16)
    this.height = this.naturalHeight = png.readUInt32BE(20)
  }
}

let trace, depth = 0
function canvas (screen = false) {
  const stack = []
  const ctx = {
    globalAlpha: 1, globalCompositeOperation: 'source-over', imageSmoothingEnabled: true,
    save () {
      stack.push([this.globalAlpha, this.globalCompositeOperation, this.imageSmoothingEnabled])
      depth++
    },
    restore () {
      assert.ok(stack.length, 'restore 沒有對應的 save')
      ;[this.globalAlpha, this.globalCompositeOperation, this.imageSmoothingEnabled] = stack.pop()
      depth--
    },
    createRadialGradient () { return { addColorStop () {} } }
  }
  for (const op of ['beginPath', 'closePath', 'moveTo', 'lineTo', 'rect', 'arc', 'ellipse',
    'clip', 'scale', 'translate', 'rotate', 'setTransform', 'clearRect', 'fillRect', 'fill', 'stroke', 'drawImage']) {
    ctx[op] = function (...args) {
      for (const n of args) if (typeof n === 'number') assert.ok(Number.isFinite(n), op)
      assert.ok(this.globalAlpha >= 0 && this.globalAlpha <= 1, '透明度越界')
      if (!trace) return
      if (op === 'drawImage') {
        const [img, ...coords] = args
        if (screen) trace.images.push({ img, coords, alpha: this.globalAlpha })
        if (this.globalCompositeOperation === 'lighter') trace.glow++
      }
      if (op === 'fillRect' || op === 'stroke' || op === 'fill') {
        trace.colors.add(op === 'stroke' ? this.strokeStyle : this.fillStyle)
      }
      trace.calls++
    }
  }
  ctx.canvas = { getContext: () => ctx }
  return ctx.canvas
}

const screen = canvas(true).getContext('2d')
function capture (paint) {
  trace = { calls: 0, glow: 0, images: [], colors: new Set() }
  paint()
  assert.equal(depth, 0)
  assert.equal(screen.globalAlpha, 1)
  assert.equal(screen.imageSmoothingEnabled, true)
  return trace
}

async function main () {
  const window = {}
  const document = { createElement (tag) { assert.equal(tag, 'canvas'); return canvas() } }
  const media = { matches: false }
  assert.doesNotMatch(source + read('index.html'), /BTrial|TRIAL_CONFIG|trialDoor|trial\.js|tryDock/)
  vm.runInNewContext(source, { window, document, Image, matchMedia: () => media }, { filename: 'moon-skins.js' })
  const moon = window.MoonSkins
  assert.deepEqual(Object.keys(window), ['MoonSkins'])
  assert.equal(moon.ready, false)
  assert.equal(typeof moon.loaded.then, 'function')
  await moon.loaded
  assert.equal(moon.ready, true)

  const run = Object.freeze({ t: 1 })
  const player = (skin, patch = {}) => Object.freeze({
    skin, x: 411.4, y: 214.2, face: 1, mx: 0, my: 0, rx: 1, ry: 0, rollT: 0,
    skillT: 5, skillCd: 15, down: false, aim: 0.8, recoil: 2, ...patch
  })
  const spell = (p, char, light = 1, weak = false, tier = 2, dim = false) =>
    capture(() => moon.spells.draw(screen, p, char, light, weak, tier, dim))
  const timed = Object.freeze({ ...chars.firex })
  const instant = Object.freeze({ ...chars.priest })
  assert.equal(timed.dur, 6)
  assert.equal(instant.dur, 0)
  for (const id of ['explorer', 'ranger', 'unknown']) {
    assert.equal(moon.has(id), false)
    const p = player(id)
    assert.equal(spell(p, timed).calls, 0)
    assert.equal(capture(() => assert.equal(moon.draw(screen, p, run, 1, false), false)).calls, 0)
  }

  const crops = new Set(), frames = new Set(), palettes = new Set()
  for (const id of ids) {
    assert.equal(moon.has(id), true)
    const portrait = capture(() => moon.portrait(screen, id, 8, 12, 128, 160))
    assert.equal(portrait.images.length, 1)
    crops.add(portrait.images[0].coords.slice(0, 4).join())
    const stand = capture(() => assert.equal(moon.draw(screen, player(id), run, 1, false), true))
    assert.equal(stand.images.length, 1)
    frames.add(stand.images[0].img)
    const walk = player(id, { face: -1, mx: -1 })
    assert.equal(capture(() => moon.draw(screen, walk, run, 0, true)).images.length, 1)
    const roll = player(id, { rollT: 0.12 })
    assert.ok(capture(() => moon.draw(screen, roll, run, 0, true)).colors.size > 1)

    // 持續技能看剩餘效果時間，瞬發技能看已經過的冷卻秒數。故意不讓兩者同步。
    for (const char of [timed, instant]) {
      const at = t => char.dur
        ? player(id, { skillT: char.dur - t, skillCd: 0 })
        : player(id, { skillT: 0, skillCd: char.cd - t })
      for (const t of [-1, 0, 0.05, 1, 3, 5.9, 6, 6.1, char.cd]) {
        const visible = t > 0 && t < 6
        const result = spell(at(t), char)
        assert.equal(result.images.length, Number(visible), id + ' ' + char.skill + ' t=' + t)
        if (visible) assert.ok(result.colors.size > 1)
      }
      assert.equal(spell(Object.freeze({ ...at(1), down: true }), char).calls, 0)
    }
    const p = player(id)
    const high = spell(p, timed)
    assert.ok(high.glow > 0)
    palettes.add([...high.colors].sort().join())
    const weak = spell(p, timed, 1, true, 0)
    assert.equal(weak.images.length, 1)
    assert.ok(weak.calls < high.calls)
    assert.equal(weak.glow, 0)
    assert.equal(spell(p, timed, 0).glow, 0)
    const dim = spell(p, timed, 1, false, 2, true)
    assert.ok(dim.images[0].alpha < high.images[0].alpha)
    media.matches = true
    assert.equal(spell(p, timed).images[0].alpha, dim.images[0].alpha)
    media.matches = false
    assert.equal(spell(p, timed).calls, high.calls)
  }
  assert.equal(crops.size, 3, '三款立繪應取自不同區域')
  assert.equal(frames.size, 3, '三款角色應有獨立畫格')
  assert.equal(palettes.size, 3, '三款技能應有不同配色')
  console.log('PASS 三款造型、技能起迄與冷卻、低效能、泛光、減少動態及玩家狀態保護')
}
main().catch(err => { console.error(err); process.exitCode = 1 })
