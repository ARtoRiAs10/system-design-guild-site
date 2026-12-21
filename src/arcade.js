/* Systems Defender — an upgraded mini Space-Invaders for System Design Guild.
   Systems-themed enemies, multi-wave + boss, powerups, particles, starfield,
   screen shake and WebAudio SFX. No external assets. */
export function createSystemsDefender(canvas, { onGameOver } = {}) {
  const ctx = canvas.getContext('2d')
  const W = (canvas.width = 960), H = (canvas.height = 540)
  const ENEMIES = [
    { name: 'SPOF', color: '#fb7185', hp: 1 },
    { name: 'Hot Key', color: '#fbbf24', hp: 1 },
    { name: 'Retry Storm', color: '#c084fc', hp: 1 },
    { name: 'Split Brain', color: '#38bdf8', hp: 2 },
    { name: 'Thundering Herd', color: '#34d399', hp: 2 },
  ]
  let raf = null, running = false, paused = false, destroyed = false
  let keys = { left: false, right: false, fire: false }
  let player, bullets, enemyBullets, enemies, powerups, particles, stars, boss
  let score, lives, wave, combo, lastShot, banner, bannerUntil, shake, waveTimer, lastTime
  let audioCtx = null
  function beep(freq, dur = 0.08, type = 'square', gain = 0.05) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)()
      const o = audioCtx.createOscillator(), g = audioCtx.createGain()
      o.type = type; o.frequency.value = freq; g.gain.value = gain
      o.connect(g); g.connect(audioCtx.destination); o.start()
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur)
      o.stop(audioCtx.currentTime + dur)
    } catch (e) { /* audio optional */ }
  }
  function reset() {
    player = { x: W / 2 - 22, y: H - 58, w: 44, h: 36, speed: 6, invuln: 0, rapid: 0, shield: 0 }
    bullets = []; enemyBullets = []; enemies = []; powerups = []; particles = []; boss = null
    stars = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * 0.8 + 0.2 }))
    score = 0; lives = 3; wave = 0; combo = 1; lastShot = 0; shake = 0; waveTimer = 0
    banner = null; bannerUntil = 0
    spawnWave()
  }
  function spawnWave() {
    wave += 1
    enemies = []; enemyBullets = []
    const isBoss = wave % 3 === 0
    const rows = Math.min(5, 2 + Math.floor(wave / 2)), cols = Math.min(9, 5 + Math.floor(wave / 3))
    const hpBonus = Math.floor((wave - 1) / 3)
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if ((r + c + wave) % 5 === 4) continue
      const type = ENEMIES[(r + c + wave) % ENEMIES.length]
      enemies.push({ x: 70 + c * 88 + (r % 2) * 22, y: 60 + r * 58, w: 58, h: 34, hp: type.hp + hpBonus, maxHp: type.hp + hpBonus, type, vx: 0.5 + wave * 0.12, phase: Math.random() * 6 })
    }
    if (isBoss) {
      boss = { x: W / 2 - 85, y: 28, w: 170, h: 74, hp: 26 + wave * 9, maxHp: 26 + wave * 9, vx: 1.1 + wave * 0.08, shootAt: 0 }
    }
    banner = isBoss ? `WAVE ${wave} · Cascading Failure` : `WAVE ${wave} · ${['Traffic Spike', 'Cache Miss', 'Split Brain', 'Region Outage', 'Thundering Herd'][(wave - 1) % 5]}`
    bannerUntil = performance.now() + 1800
  }
  function shoot() {
    const now = performance.now()
    const cd = player.rapid > now ? 110 : 230
    if (now - lastShot < cd) return
    lastShot = now
    bullets.push({ x: player.x + player.w / 2, y: player.y, vy: -8.5, color: player.rapid > now ? '#fbbf24' : '#38e8ff' })
    beep(880, 0.05, 'square', 0.035)
  }
  function burst(x, y, color, n = 14) {
    for (let i = 0; i < n; i++) particles.push({ x, y, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, life: 1, color, r: Math.random() * 2.5 + 0.8 })
  }
  function hitPlayer() {
    const now = performance.now()
    if (now < player.invuln) return
    if (player.shield > now) { player.shield = 0; player.invuln = now + 600; burst(player.x + 22, player.y + 18, '#38bdf8', 18); beep(320, 0.2, 'triangle'); return }
    lives -= 1; combo = 1; player.invuln = now + 1400; shake = 12; burst(player.x + 22, player.y + 18, '#fb7185', 22); beep(120, 0.3, 'sawtooth', 0.07)
    if (lives <= 0) endGame()
  }
  function endGame() {
    running = false
    if (raf) cancelAnimationFrame(raf)
    onGameOver && onGameOver({ score, wave })
  }
  function update(dt, now) {
    // stars
    stars.forEach((s) => { s.y += (0.4 + s.z * 0.7) * dt * 60; if (s.y > H) { s.y = -2; s.x = Math.random() * W } })
    // input
    if (keys.left) player.x -= player.speed * dt * 60
    if (keys.right) player.x += player.speed * dt * 60
    player.x = Math.max(8, Math.min(W - player.w - 8, player.x))
    if (keys.fire) shoot()
    // bullets
    bullets.forEach((b) => (b.y += b.vy * dt * 60))
    bullets = bullets.filter((b) => b.y > -10)
    enemyBullets.forEach((b) => { b.y += b.vy * dt * 60; b.x += (b.vx || 0) * dt * 60 })
    enemyBullets = enemyBullets.filter((b) => b.y < H + 10)
    // enemies move
    let minX = 999, maxX = -999
    enemies.forEach((e) => { e.x += e.vx * dt * 60; e.y += Math.sin(now / 500 + e.phase) * 0.12; minX = Math.min(minX, e.x); maxX = Math.max(maxX, e.x + e.w) })
    if (minX < 20 || maxX > W - 20) enemies.forEach((e) => { e.vx *= -1; e.y += 18 })
    if (boss) {
      boss.x += boss.vx * dt * 60
      if (boss.x < 30 || boss.x + boss.w > W - 30) boss.vx *= -1
      if (now - boss.shootAt > 900) {
        boss.shootAt = now
        for (const dx of [-2, 0, 2]) enemyBullets.push({ x: boss.x + boss.w / 2, y: boss.y + boss.h, vx: dx, vy: 3.6, r: 5, color: '#fbbf24' })
      }
    }
    // enemy shooting
    if (enemies.length && Math.random() < 0.018 * (1 + wave * 0.08)) {
      const e = enemies[Math.floor(Math.random() * enemies.length)]
      enemyBullets.push({ x: e.x + e.w / 2, y: e.y + e.h, vx: 0, vy: 3.2 + wave * 0.1, r: 4, color: e.type.color })
    }
    // collisions bullets -> enemies
    for (let bi = bullets.length - 1; bi >= 0; bi--) {
      const b = bullets[bi]; let hit = false
      for (let ei = enemies.length - 1; ei >= 0; ei--) {
        const e = enemies[ei]
        if (b.x > e.x && b.x < e.x + e.w && b.y > e.y && b.y < e.y + e.h) {
          hit = true; e.hp -= 1; burst(b.x, b.y, e.type.color, 4)
          if (e.hp <= 0) { burst(e.x + e.w / 2, e.y + e.h / 2, e.type.color, 16); enemies.splice(ei, 1); score += 100 * combo; combo = Math.min(8, combo + 1); if (Math.random() < 0.13) dropPowerup(e.x, e.y); beep(520 + Math.random() * 200, 0.08, 'square', 0.04) }
          break
        }
      }
      if (!hit && boss && b.x > boss.x && b.x < boss.x + boss.w && b.y > boss.y && b.y < boss.y + boss.h) {
        hit = true; boss.hp -= 1; burst(b.x, b.y, '#fbbf24', 4); score += 25
        if (boss.hp <= 0) { burst(boss.x + boss.w / 2, boss.y + boss.h / 2, '#fbbf24', 40); score += 1500; boss = null; shake = 10; beep(180, 0.4, 'sawtooth', 0.06) }
      }
      if (hit) bullets.splice(bi, 1)
    }
    // enemy bullets / enemies hit player
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const b = enemyBullets[i]
      if (Math.abs(b.x - (player.x + player.w / 2)) < player.w / 2 && Math.abs(b.y - (player.y + player.h / 2)) < player.h / 2) { enemyBullets.splice(i, 1); hitPlayer() }
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i]
      if (e.x < player.x + player.w && e.x + e.w > player.x && e.y + e.h > player.y && e.y < player.y + player.h) { enemies.splice(i, 1); hitPlayer() }
      else if (e.y + e.h > player.y + 10) { endGame(); return }
    }
    if (boss && boss.y + boss.h > player.y) { endGame(); return }
    if (boss && Math.abs(boss.x + boss.w / 2 - (player.x + player.w / 2)) < 80 && boss.y + boss.h > player.y) hitPlayer()
    // powerups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i]; p.y += p.vy * dt * 60; p.phase += dt * 4
      if (p.y > H) { powerups.splice(i, 1); continue }
      if (Math.abs(p.x - (player.x + player.w / 2)) < 30 && Math.abs(p.y - (player.y + player.h / 2)) < 30) {
        if (p.kind === 'cache') player.rapid = now + 6000
        if (p.kind === 'replica') player.shield = now + 8000
        if (p.kind === 'scale') { lives = Math.min(5, lives + 1); score += 150 }
        burst(p.x, p.y, '#5ccaa9', 18); powerups.splice(i, 1); beep(1040, 0.14, 'triangle', 0.05)
      }
    }
    // particles
    particles.forEach((p) => { p.x += p.vx; p.y += p.vy; p.life -= dt * 1.6 })
    particles = particles.filter((p) => p.life > 0)
    // wave clear
    if (!enemies.length && !boss) {
      waveTimer += dt
      if (waveTimer > 1.1) { waveTimer = 0; spawnWave() }
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 40)
  }
  function dropPowerup(x, y) {
    const kinds = ['cache', 'replica', 'scale']
    powerups.push({ x, y, vy: 2, kind: kinds[Math.floor(Math.random() * kinds.length)], phase: 0 })
  }
  function draw(now) {
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0, sy = shake > 0 ? (Math.random() - 0.5) * shake : 0
    ctx.save(); ctx.translate(sx, sy)
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#040816'); g.addColorStop(0.6, '#0a1230'); g.addColorStop(1, '#131a44')
    ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20)
    stars.forEach((s) => { ctx.globalAlpha = 0.35 + 0.5 * s.z; ctx.fillStyle = '#cfe8ff'; ctx.fillRect(s.x, s.y, 1.6 + s.z, 1.6 + s.z) })
    ctx.globalAlpha = 1
    // grid horizon
    ctx.strokeStyle = 'rgba(92,202,169,.15)'; ctx.lineWidth = 1
    for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(W / 2 + (x - W / 2) * 0.25, H * 0.78); ctx.lineTo(x, H); ctx.stroke() }
    // enemies
    enemies.forEach((e) => {
      ctx.save(); ctx.shadowColor = e.type.color; ctx.shadowBlur = 12
      ctx.fillStyle = e.type.color
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2
      ctx.beginPath(); ctx.moveTo(cx, e.y); ctx.lineTo(e.x + e.w, e.y + e.h * 0.7); ctx.lineTo(e.x + e.w * 0.8, e.y + e.h); ctx.lineTo(e.x + e.w * 0.2, e.y + e.h); ctx.lineTo(e.x, e.y + e.h * 0.7); ctx.closePath(); ctx.fill()
      ctx.restore()
      if (e.hp < e.maxHp) { ctx.fillStyle = 'rgba(2,6,23,.7)'; ctx.fillRect(e.x, e.y - 6, e.w, 3); ctx.fillStyle = '#34d399'; ctx.fillRect(e.x, e.y - 6, e.w * (e.hp / e.maxHp), 3) }
    })
    if (boss) {
      ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 24; ctx.fillStyle = '#fbbf24'
      ctx.beginPath(); ctx.roundRect(boss.x, boss.y, boss.w, boss.h, 14); ctx.fill()
      ctx.fillStyle = '#1a1204'; ctx.beginPath(); ctx.arc(boss.x + boss.w / 2, boss.y + boss.h / 2, 20, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
      ctx.fillStyle = 'rgba(2,6,23,.8)'; ctx.fillRect(160, 10, W - 320, 7); ctx.fillStyle = '#fb7185'; ctx.fillRect(160, 10, (W - 320) * (boss.hp / boss.maxHp), 7)
    }
    // bullets
    bullets.forEach((b) => { ctx.save(); ctx.shadowColor = b.color; ctx.shadowBlur = 12; ctx.fillStyle = b.color; ctx.fillRect(b.x - 2, b.y - 10, 4, 14); ctx.restore() })
    enemyBullets.forEach((b) => { ctx.save(); ctx.shadowColor = b.color; ctx.shadowBlur = 10; ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, b.r || 4, 0, Math.PI * 2); ctx.fill(); ctx.restore() })
    // powerups
    powerups.forEach((p) => {
      const pulse = 1 + 0.12 * Math.sin(p.phase)
      ctx.save(); ctx.shadowColor = '#5ccaa9'; ctx.shadowBlur = 18; ctx.strokeStyle = '#5ccaa9'; ctx.lineWidth = 2.5; ctx.fillStyle = 'rgba(4,16,14,.85)'
      ctx.beginPath(); ctx.arc(p.x, p.y, 15 * pulse, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0
      ctx.fillStyle = '#e6fff7'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.fillText(p.kind === 'cache' ? '⚡' : p.kind === 'replica' ? '🛡' : '❤', p.x, p.y + 1); ctx.restore()
    })
    // player ship
    const invulnFlash = now < player.invuln && Math.floor(now / 90) % 2 === 0
    if (!invulnFlash) {
      ctx.save(); ctx.translate(player.x + player.w / 2, player.y + player.h / 2)
      ctx.shadowColor = '#38e8ff'; ctx.shadowBlur = 16; ctx.fillStyle = '#7dd3fc'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(12, -4); ctx.lineTo(22, 12); ctx.lineTo(7, 8); ctx.lineTo(0, 16); ctx.lineTo(-7, 8); ctx.lineTo(-22, 12); ctx.lineTo(-12, -4); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.shadowBlur = 0; ctx.fillStyle = '#081023'; ctx.beginPath(); ctx.ellipse(0, -5, 4.5, 7.5, 0, 0, Math.PI * 2); ctx.fill()
      if (now < player.shield) { ctx.strokeStyle = 'rgba(125,211,252,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 30 + 3 * Math.sin(now / 180), 0, Math.PI * 2); ctx.stroke() }
      ctx.restore()
    }
    particles.forEach((p) => { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill() })
    ctx.globalAlpha = 1
    // HUD text
    ctx.fillStyle = '#e0f2fe'; ctx.font = '600 13px ui-monospace, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'
    ctx.fillText(`SCORE ${score}`, 16, 14)
    ctx.textAlign = 'right'; ctx.fillText(`WAVE ${wave}`, W - 16, 14)
    ctx.textAlign = 'center'; ctx.fillStyle = Math.random() < 0.5 ? '#38e8ff' : '#c084fc'; ctx.fillText('SYSTEMS DEFENDER', W / 2, 14)
    if (banner && now < bannerUntil) {
      ctx.fillStyle = 'rgba(4,10,26,.78)'; ctx.fillRect(0, H / 2 - 46, W, 92)
      ctx.fillStyle = '#fff'; ctx.font = '700 30px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(banner, W / 2, H / 2)
    }
    ctx.restore()
  }
  function loop(t) {
    if (!running || destroyed) return
    if (!paused) {
      const dt = Math.min(0.05, (t - (lastTime || t)) / 1000)
      lastTime = t
      update(dt, t)
      if (running) draw(t)
    }
    raf = requestAnimationFrame(loop)
  }
  const onKey = (down) => (e) => {
    if (['ArrowLeft', 'a', 'A'].includes(e.key)) { keys.left = down; e.preventDefault() }
    if (['ArrowRight', 'd', 'D'].includes(e.key)) { keys.right = down; e.preventDefault() }
    if (e.key === ' ') { keys.fire = down; e.preventDefault() }
    if (down && (e.key === 'p' || e.key === 'P')) paused = !paused
  }
  const kd = onKey(true), ku = onKey(false)
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku)
  reset(); draw(performance.now())
  return {
    start() { if (destroyed) return; if (running) return; reset(); running = true; paused = false; lastTime = 0; raf = requestAnimationFrame(loop) },
    pause() { paused = !paused },
    setKey(name, v) { if (name in keys) keys[name] = v },
    fire(v) { keys.fire = v },
    stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = null },
    destroy() { destroyed = true; running = false; if (raf) cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku) },
    snapshot() { return { score, wave, lives } },
  }
}
