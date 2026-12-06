/* eslint-disable no-unused-vars */
import { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaHeart, FaVolumeUp, FaVolumeMute, FaRedo, FaPause, FaPlay, FaTrophy, FaWrench } from 'react-icons/fa';

const HIGH_SCORE_KEY = 'haswin_fruit_basket_highscore';

const REGULAR_FRUITS = [
  { emoji: '🍎', name: 'Apple', points: 10, color: '#ef4444', radius: 24 },
  { emoji: '🍊', name: 'Orange', points: 15, color: '#f97316', radius: 24 },
  { emoji: '🍌', name: 'Banana', points: 15, color: '#eab308', radius: 24 },
  { emoji: '🍇', name: 'Grapes', points: 20, color: '#a855f7', radius: 25 },
  { emoji: '🍓', name: 'Strawberry', points: 25, color: '#fb7185', radius: 23 },
  { emoji: '🍉', name: 'Watermelon', points: 30, color: '#22c55e', radius: 28 },
  { emoji: '🥭', name: 'Mango', points: 35, color: '#f59e0b', radius: 25 },
];

const SPECIAL_ITEMS = [
  { type: 'frenzy', emoji: '🍍', label: '2X FRENZY!', points: 100, color: '#facc15', radius: 28, aura: 'rgba(250, 204, 21, 0.45)' },
  { type: 'slowmo', emoji: '🫐', label: 'SLOW-MO!', points: 40, color: '#38bdf8', radius: 24, aura: 'rgba(56, 189, 248, 0.45)' },
  { type: 'magnet', emoji: '🥝', label: 'MAGNET!', points: 40, color: '#34d399', radius: 25, aura: 'rgba(52, 211, 153, 0.45)' },
  { type: 'heart', emoji: '🍒', label: '+1 LIFE!', points: 50, color: '#f43f5e', radius: 24, aura: 'rgba(244, 63, 94, 0.45)' },
];

const BOMB_ITEM = {
  type: 'bomb',
  emoji: '💣',
  label: 'BOOM!',
  points: 0,
  color: '#ef4444',
  radius: 25,
  aura: 'rgba(239, 68, 68, 0.45)',
};

// Lightweight Web Audio synthesizer for crisp arcade feedback without external assets
const createSoundEffects = () => {
  let ctx = null;
  const getCtx = () => {
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const playTone = (freq, endFreq, duration, type = 'sine', volume = 0.12) => {
    try {
      const audioCtx = getCtx();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), audioCtx.currentTime + duration);
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors on restricted browsers
    }
  };

  return {
    catchFruit: (combo) => playTone(480 + Math.min(combo, 10) * 45, 760 + Math.min(combo, 10) * 45, 0.11, 'sine', 0.12),
    powerup: () => {
      playTone(523, 784, 0.12, 'triangle', 0.14);
      setTimeout(() => playTone(784, 1046, 0.16, 'triangle', 0.14), 70);
    },
    bomb: () => playTone(160, 45, 0.28, 'sawtooth', 0.16),
    miss: () => playTone(260, 140, 0.15, 'triangle', 0.08),
    gameOver: () => {
      playTone(340, 220, 0.18, 'triangle', 0.14);
      setTimeout(() => playTone(220, 110, 0.35, 'triangle', 0.14), 160);
    },
  };
};

const FruitBasketGame = ({ onBackToNotice }) => {
  const canvasRef = useRef(null);
  const soundRef = useRef(null);

  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      return saved ? parseInt(saved, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [fruitsCaught, setFruitsCaught] = useState(0);
  const [level, setLevel] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [activePowers, setActivePowers] = useState({ frenzy: 0, slowmo: 0, magnet: 0 });
  const [screenFlash, setScreenFlash] = useState(null);

  const stateRef = useRef({
    basketX: 0,
    targetX: 0,
    basketVx: 0,
    basketWidth: 112,
    basketHeight: 46,
    basketBounce: 0,
    items: [],
    particles: [],
    floatingTexts: [],
    spawnTimer: 0,
    score: 0,
    lives: 3,
    combo: 0,
    maxCombo: 0,
    fruitsCaught: 0,
    level: 1,
    frenzyTime: 0,
    slowmoTime: 0,
    magnetTime: 0,
    shakeTime: 0,
    keys: { left: false, right: false },
    paused: false,
    gameOver: false,
    muted: false,
    highScore: highScore,
  });

  useEffect(() => {
    soundRef.current = createSoundEffects();
  }, []);

  useEffect(() => {
    stateRef.current.paused = isPaused;
  }, [isPaused]);

  useEffect(() => {
    stateRef.current.muted = isMuted;
  }, [isMuted]);

  const resetGame = useCallback(() => {
    const canvas = canvasRef.current;
    const width = canvas ? canvas.clientWidth : window.innerWidth;
    const s = stateRef.current;
    s.basketX = width / 2;
    s.targetX = width / 2;
    s.basketVx = 0;
    s.basketBounce = 0;
    s.items = [];
    s.particles = [];
    s.floatingTexts = [];
    s.spawnTimer = 0.2;
    s.score = 0;
    s.lives = 3;
    s.combo = 0;
    s.maxCombo = 0;
    s.fruitsCaught = 0;
    s.level = 1;
    s.frenzyTime = 0;
    s.slowmoTime = 0;
    s.magnetTime = 0;
    s.shakeTime = 0;
    s.paused = false;
    s.gameOver = false;

    setScore(0);
    setLives(3);
    setCombo(0);
    setMaxCombo(0);
    setFruitsCaught(0);
    setLevel(1);
    setIsPaused(false);
    setGameOver(false);
    setIsNewBest(false);
    setActivePowers({ frenzy: 0, slowmo: 0, magnet: 0 });
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        stateRef.current.keys.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        stateRef.current.keys.right = true;
      } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (!stateRef.current.gameOver) {
          setIsPaused((prev) => !prev);
        }
      }
    };

    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        stateRef.current.keys.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        stateRef.current.keys.right = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main 60fps canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const updateCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const s = stateRef.current;
      s.basketWidth = w < 640 ? 92 : 118;
      if (s.basketX === 0) {
        s.basketX = w / 2;
        s.targetX = w / 2;
      } else {
        s.basketX = Math.max(s.basketWidth / 2, Math.min(w - s.basketWidth / 2, s.basketX));
        s.targetX = Math.max(s.basketWidth / 2, Math.min(w - s.basketWidth / 2, s.targetX));
      }
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);

    const spawnParticles = (x, y, color, count = 14) => {
      const s = stateRef.current;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 90 + Math.random() * 190;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          radius: 3 + Math.random() * 4,
          color,
          life: 1,
          decay: 1.5 + Math.random() * 1.1,
        });
      }
    };

    const addFloatingText = (x, y, text, color = '#ffffff', size = 18) => {
      stateRef.current.floatingTexts.push({
        x,
        y,
        text,
        color,
        size,
        life: 1,
        vy: -75,
      });
    };

    const spawnItem = (width) => {
      const s = stateRef.current;
      const margin = 42;
      const x = margin + Math.random() * Math.max(width - margin * 2, 40);
      const roll = Math.random();
      const bombChance = Math.min(0.11 + (s.level - 1) * 0.02, 0.23);
      const specialChance = 0.13;

      let template;
      if (roll < bombChance) {
        template = BOMB_ITEM;
      } else if (roll < bombChance + specialChance) {
        template = SPECIAL_ITEMS[Math.floor(Math.random() * SPECIAL_ITEMS.length)];
      } else {
        const fruit = REGULAR_FRUITS[Math.floor(Math.random() * REGULAR_FRUITS.length)];
        template = { ...fruit, type: 'fruit' };
      }

      const baseSpeed = 165 + (s.level - 1) * 28 + Math.random() * 85;
      s.items.push({
        ...template,
        x,
        baseX: x,
        y: -36,
        vy: template.type === 'frenzy' ? baseSpeed * 1.15 : baseSpeed,
        swayAmp: s.level >= 2 ? (Math.random() * 26 + 8) : 0,
        swayFreq: 1.5 + Math.random() * 2,
        age: Math.random() * Math.PI * 2,
        rotation: (Math.random() - 0.5) * 0.4,
        rotSpeed: (Math.random() - 0.5) * 1.6,
      });
    };

    const drawBasket = (x, y, width, height, tilt, bounce, s) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      const scaleX = 1 + bounce * 0.14;
      const scaleY = 1 - bounce * 0.12;
      ctx.scale(scaleX, scaleY);

      // Glow aura based on active powerups
      let glowColor = 'rgba(6, 182, 212, 0.45)';
      if (s.frenzyTime > 0) glowColor = 'rgba(250, 204, 21, 0.7)';
      else if (s.magnetTime > 0) glowColor = 'rgba(52, 211, 153, 0.7)';
      else if (s.slowmoTime > 0) glowColor = 'rgba(56, 189, 248, 0.65)';

      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 22;

      // Magnet ring visual
      if (s.magnetTime > 0) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.arc(0, -6, width * 0.72, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Basket body (trapezoid with rounded bottom)
      const topHalf = width / 2;
      const botHalf = width * 0.36;
      const halfH = height / 2;

      const grad = ctx.createLinearGradient(0, -halfH, 0, halfH);
      grad.addColorStop(0, '#d97706');
      grad.addColorStop(0.5, '#b45309');
      grad.addColorStop(1, '#78350f');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-topHalf, -halfH + 6);
      ctx.lineTo(topHalf, -halfH + 6);
      ctx.lineTo(botHalf, halfH - 4);
      ctx.quadraticCurveTo(0, halfH + 8, -botHalf, halfH - 4);
      ctx.closePath();
      ctx.fill();

      // Woven texture stripes
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.22)';
      ctx.lineWidth = 2;
      for (let i = -topHalf; i <= topHalf; i += 14) {
        ctx.beginPath();
        ctx.moveTo(i, -halfH);
        ctx.lineTo(i * 0.72, halfH + 6);
        ctx.stroke();
      }
      for (let row = -halfH + 14; row < halfH; row += 11) {
        ctx.beginPath();
        ctx.moveTo(-topHalf, row);
        ctx.lineTo(topHalf, row);
        ctx.stroke();
      }
      ctx.restore();

      // Glowing rim
      const rimGrad = ctx.createLinearGradient(-topHalf, 0, topHalf, 0);
      if (s.frenzyTime > 0) {
        rimGrad.addColorStop(0, '#fde047');
        rimGrad.addColorStop(0.5, '#f59e0b');
        rimGrad.addColorStop(1, '#fde047');
      } else {
        rimGrad.addColorStop(0, '#22d3ee');
        rimGrad.addColorStop(0.5, '#f59e0b');
        rimGrad.addColorStop(1, '#14b8a6');
      }

      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.roundRect(-topHalf - 5, -halfH, width + 10, 12, 6);
      ctx.fill();

      ctx.restore();
    };

    let lastTime = performance.now();
    let hudSyncAcc = 0;
    let animId;

    const loop = (now) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const width = window.innerWidth;
      const height = window.innerHeight;
      const s = stateRef.current;

      // Clear transparently so the blurred portfolio website remains visible behind!
      ctx.clearRect(0, 0, width, height);

      if (!s.paused && !s.gameOver) {
        // Keyboard movement
        const keySpeed = 680;
        if (s.keys.left) s.targetX -= keySpeed * dt;
        if (s.keys.right) s.targetX += keySpeed * dt;
        s.targetX = Math.max(s.basketWidth / 2 + 10, Math.min(width - s.basketWidth / 2 - 10, s.targetX));

        const prevX = s.basketX;
        s.basketX += (s.targetX - s.basketX) * Math.min(1, dt * 18);
        s.basketVx = (s.basketX - prevX) / Math.max(dt, 0.001);
        s.basketBounce = Math.max(0, s.basketBounce - dt * 5);

        // Powerup timers
        s.frenzyTime = Math.max(0, s.frenzyTime - dt);
        s.slowmoTime = Math.max(0, s.slowmoTime - dt);
        s.magnetTime = Math.max(0, s.magnetTime - dt);
        s.shakeTime = Math.max(0, s.shakeTime - dt);

        // Spawn logic
        s.spawnTimer -= dt * (s.slowmoTime > 0 ? 0.65 : 1);
        if (s.spawnTimer <= 0) {
          spawnItem(width);
          const minInterval = Math.max(0.32, 0.88 - (s.level - 1) * 0.065);
          s.spawnTimer = minInterval + Math.random() * 0.35;
        }

        const basketY = height - (width < 640 ? 64 : 74);
        const speedFactor = s.slowmoTime > 0 ? 0.48 : 1;

        // Update items
        for (let i = s.items.length - 1; i >= 0; i--) {
          const item = s.items[i];
          item.age += dt;
          item.y += item.vy * speedFactor * dt;
          item.rotation += item.rotSpeed * dt;

          if (item.swayAmp > 0) {
            item.x = item.baseX + Math.sin(item.age * item.swayFreq) * item.swayAmp;
          }

          // Magnet attraction for non-bomb items
          if (s.magnetTime > 0 && item.type !== 'bomb') {
            const dx = s.basketX - item.x;
            const dy = basketY - item.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 280 && dist > 1) {
              const pull = (1 - dist / 280) * 520 * dt;
              item.x += (dx / dist) * pull;
              item.baseX += (dx / dist) * pull;
              item.y += (dy / dist) * pull * 0.6;
            }
          }

          // Clamp horizontally
          item.x = Math.max(24, Math.min(width - 24, item.x));

          // Check basket collision
          const catchTop = basketY - s.basketHeight / 2 - 12;
          const catchBot = basketY + s.basketHeight / 2;
          const halfCatchW = s.basketWidth / 2 + item.radius * 0.45;

          if (
            item.y + item.radius * 0.55 >= catchTop &&
            item.y - item.radius * 0.5 <= catchBot &&
            Math.abs(item.x - s.basketX) <= halfCatchW
          ) {
            s.items.splice(i, 1);
            s.basketBounce = 1;

            if (item.type === 'bomb') {
              s.lives = Math.max(0, s.lives - 1);
              s.combo = 0;
              s.shakeTime = 0.35;
              setScreenFlash('bomb');
              setTimeout(() => setScreenFlash(null), 260);
              spawnParticles(item.x, catchTop, '#ef4444', 22);
              addFloatingText(item.x, catchTop - 16, '💥 -1 LIFE!', '#f87171', 20);
              if (!s.muted) soundRef.current?.bomb();
              setLives(s.lives);
              setCombo(0);

              if (s.lives <= 0) {
                s.gameOver = true;
                if (!s.muted) soundRef.current?.gameOver();
                setGameOver(true);
              }
            } else {
              s.combo += 1;
              s.fruitsCaught += 1;
              if (s.combo > s.maxCombo) s.maxCombo = s.combo;

              const comboMult = Math.min(1 + Math.floor(s.combo / 4), 5);
              const frenzyMult = s.frenzyTime > 0 ? 2 : 1;
              const gained = item.points * comboMult * frenzyMult;
              s.score += gained;

              const newLevel = 1 + Math.floor(s.score / 250);
              if (newLevel > s.level) {
                s.level = newLevel;
                setLevel(newLevel);
                addFloatingText(width / 2, height * 0.35, `🚀 LEVEL ${newLevel}!`, '#22d3ee', 26);
                if (!s.muted) soundRef.current?.powerup();
              }

              if (item.type === 'frenzy') {
                s.frenzyTime = 6.5;
                addFloatingText(item.x, catchTop - 22, `⚡ 2X FRENZY! +${gained}`, '#facc15', 20);
                if (!s.muted) soundRef.current?.powerup();
              } else if (item.type === 'slowmo') {
                s.slowmoTime = 5.5;
                addFloatingText(item.x, catchTop - 22, `❄️ SLOW-MO! +${gained}`, '#38bdf8', 20);
                if (!s.muted) soundRef.current?.powerup();
              } else if (item.type === 'magnet') {
                s.magnetTime = 6.5;
                addFloatingText(item.x, catchTop - 22, `🧲 MAGNET! +${gained}`, '#34d399', 20);
                if (!s.muted) soundRef.current?.powerup();
              } else if (item.type === 'heart') {
                if (s.lives < 5) {
                  s.lives += 1;
                  setLives(s.lives);
                  addFloatingText(item.x, catchTop - 22, `❤️ +1 LIFE!`, '#fb7185', 20);
                } else {
                  addFloatingText(item.x, catchTop - 22, `❤️ MAX! +${gained}`, '#fb7185', 19);
                }
                if (!s.muted) soundRef.current?.powerup();
              } else {
                const comboTag = comboMult > 1 ? ` x${comboMult}` : '';
                addFloatingText(item.x, catchTop - 16, `+${gained}${comboTag}`, item.color, 18);
                if (!s.muted) soundRef.current?.catchFruit(s.combo);
              }

              spawnParticles(item.x, catchTop, item.color, item.type === 'fruit' ? 14 : 22);

              if (s.score > s.highScore) {
                s.highScore = s.score;
                setHighScore(s.score);
                setIsNewBest(true);
                try {
                  localStorage.setItem(HIGH_SCORE_KEY, String(s.score));
                } catch {
                  // Ignore storage errors
                }
              }

              setScore(s.score);
              setCombo(s.combo);
              setMaxCombo(s.maxCombo);
              setFruitsCaught(s.fruitsCaught);
            }
            continue;
          }

          // Missed off the bottom
          if (item.y - item.radius > height + 10) {
            s.items.splice(i, 1);
            if (item.type === 'fruit') {
              s.combo = 0;
              s.lives = Math.max(0, s.lives - 1);
              setCombo(0);
              setLives(s.lives);
              addFloatingText(item.x, height - 30, 'Missed!', '#94a3b8', 14);
              if (!s.muted) soundRef.current?.miss();
              if (s.lives <= 0) {
                s.gameOver = true;
                if (!s.muted) soundRef.current?.gameOver();
                setGameOver(true);
              }
            }
          }
        }

        // Update particles
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const p = s.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 320 * dt;
          p.life -= p.decay * dt;
          if (p.life <= 0) s.particles.splice(i, 1);
        }

        // Update floating texts
        for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
          const ft = s.floatingTexts[i];
          ft.y += ft.vy * dt;
          ft.life -= dt * 1.15;
          if (ft.life <= 0) s.floatingTexts.splice(i, 1);
        }

        // Sync active powerups HUD every ~100ms
        hudSyncAcc += dt;
        if (hudSyncAcc >= 0.1) {
          hudSyncAcc = 0;
          setActivePowers({
            frenzy: Math.ceil(s.frenzyTime),
            slowmo: Math.ceil(s.slowmoTime),
            magnet: Math.ceil(s.magnetTime),
          });
        }
      }

      // Apply slight camera shake on bomb hit
      ctx.save();
      if (s.shakeTime > 0) {
        const mag = s.shakeTime * 18;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Draw falling items
      for (const item of s.items) {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(item.rotation);

        if (item.aura) {
          ctx.beginPath();
          ctx.fillStyle = item.aura;
          ctx.arc(0, 0, item.radius + 7 + Math.sin(item.age * 6) * 3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.shadowColor = item.color;
          ctx.shadowBlur = 12;
        }

        ctx.font = `${item.radius * 1.85}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.emoji, 0, 2);
        ctx.restore();
      }

      // Draw particles
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw basket
      const basketY = height - (width < 640 ? 64 : 74);
      const tilt = Math.max(-0.22, Math.min(0.22, s.basketVx * 0.00035));
      drawBasket(s.basketX, basketY, s.basketWidth, s.basketHeight, tilt, s.basketBounce, s);

      // Draw floating score popups
      for (const ft of s.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = `700 ${ft.size}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = ft.color;
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 6;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', updateCanvasSize);
    };
  }, []);

  const handlePointerMove = (e) => {
    if (stateRef.current.paused || stateRef.current.gameOver) return;
    stateRef.current.targetX = e.clientX;
  };

  const handleTouchMove = (e) => {
    if (stateRef.current.paused || stateRef.current.gameOver) return;
    if (e.touches && e.touches[0]) {
      stateRef.current.targetX = e.touches[0].clientX;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 select-none touch-none overflow-hidden"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerMove}
      onTouchMove={handleTouchMove}
      onTouchStart={handleTouchMove}
    >
      {/* Red flash overlay when catching a bomb */}
      <AnimatePresence>
        {screenFlash === 'bomb' && (
          <motion.div
            initial={{ opacity: 0.55 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 bg-red-600/35 pointer-events-none z-10"
          />
        )}
      </AnimatePresence>

      {/* Transparent Game Canvas over the blurred site background */}
      <canvas ref={canvasRef} className="block w-full h-full cursor-none" />

      {/* Floating Glassmorphic Top HUD */}
      <div className="fixed top-3 left-3 right-3 sm:top-5 sm:left-6 sm:right-6 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left: Maintenance Notice pill & controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            onClick={onBackToNotice}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gray-950/75 backdrop-blur-md border border-cyan-500/30 text-xs sm:text-sm text-cyan-300 hover:border-cyan-400 hover:bg-gray-900/90 transition-all shadow-lg"
            title="Maintenance Info"
          >
            <FaWrench className="text-amber-400 animate-pulse" />
            <span className="hidden sm:inline font-medium">Maintenance Mode</span>
          </button>

          <button
            onClick={() => !gameOver && setIsPaused((p) => !p)}
            className="p-2.5 rounded-xl bg-gray-950/75 backdrop-blur-md border border-white/15 text-gray-200 hover:text-cyan-300 hover:border-cyan-400/50 transition-all shadow-lg"
            title={isPaused ? 'Resume' : 'Pause'}
          >
            {isPaused ? <FaPlay className="w-3.5 h-3.5" /> : <FaPause className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={() => setIsMuted((m) => !m)}
            className="p-2.5 rounded-xl bg-gray-950/75 backdrop-blur-md border border-white/15 text-gray-200 hover:text-cyan-300 hover:border-cyan-400/50 transition-all shadow-lg"
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {isMuted ? <FaVolumeMute className="w-3.5 h-3.5 text-red-400" /> : <FaVolumeUp className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Center: Score, Combo, Level, Best */}
        <div className="flex items-center gap-3 sm:gap-5 px-4 py-2 rounded-2xl bg-gray-950/75 backdrop-blur-md border border-cyan-500/30 shadow-[0_0_25px_rgba(6,182,212,0.18)]">
          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider text-gray-400">Score</div>
            <div className="text-lg sm:text-xl font-bold text-white font-mono leading-tight">{score}</div>
          </div>

          <div className="w-px h-7 bg-white/10" />

          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider text-gray-400">Combo</div>
            <div className={`text-sm sm:text-base font-bold font-mono leading-tight ${combo >= 4 ? 'text-amber-400' : 'text-cyan-300'}`}>
              x{Math.min(1 + Math.floor(combo / 4), 5)} <span className="text-xs text-gray-400">({combo})</span>
            </div>
          </div>

          <div className="w-px h-7 bg-white/10 hidden sm:block" />

          <div className="text-center hidden sm:block">
            <div className="text-[10px] uppercase tracking-wider text-gray-400">Level</div>
            <div className="text-base font-bold text-teal-400 font-mono leading-tight">{level}</div>
          </div>

          <div className="w-px h-7 bg-white/10" />

          <div className="text-center">
            <div className="text-[10px] uppercase tracking-wider text-gray-400 flex items-center gap-1 justify-center">
              <FaTrophy className="text-amber-400 text-[9px]" /> Best
            </div>
            <div className="text-sm sm:text-base font-bold text-amber-300 font-mono leading-tight">{highScore}</div>
          </div>
        </div>

        {/* Right: Lives */}
        <div className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gray-950/75 backdrop-blur-md border border-white/15 shadow-lg">
          {Array.from({ length: Math.max(3, lives) }).map((_, idx) => (
            <FaHeart
              key={idx}
              className={`w-4 h-4 transition-all duration-300 ${
                idx < lives
                  ? 'text-rose-500 drop-shadow-[0_0_8px_rgba(244,63,94,0.8)] scale-100'
                  : 'text-gray-700 scale-90'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Active Power-Up Badges */}
      <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 pointer-events-none">
        {activePowers.frenzy > 0 && (
          <div className="px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold backdrop-blur-md animate-pulse">
            ⚡ 2X FRENZY {activePowers.frenzy}s
          </div>
        )}
        {activePowers.slowmo > 0 && (
          <div className="px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs font-bold backdrop-blur-md">
            ❄️ SLOW-MO {activePowers.slowmo}s
          </div>
        )}
        {activePowers.magnet > 0 && (
          <div className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold backdrop-blur-md">
            🧲 MAGNET {activePowers.magnet}s
          </div>
        )}
      </div>

      {/* Subtle Bottom Control Hint */}
      {!gameOver && !isPaused && (
        <div className="fixed bottom-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none text-[11px] sm:text-xs text-gray-300/75 bg-black/40 px-3 py-1 rounded-full backdrop-blur-sm border border-white/10 whitespace-nowrap">
          Move mouse / drag or use ← → keys to catch fruits • Avoid 💣
        </div>
      )}

      {/* Pause Overlay */}
      <AnimatePresence>
        {isPaused && !gameOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl bg-gray-950/90 border border-cyan-500/40 p-7 text-center shadow-[0_0_50px_rgba(6,182,212,0.25)]"
            >
              <h3 className="text-2xl font-bold text-white mb-2">Game Paused</h3>
              <p className="text-gray-400 text-sm mb-6">
                The site is still under maintenance. Take a breather and jump right back in!
              </p>
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => setIsPaused(false)}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-white font-semibold hover:from-cyan-400 hover:to-teal-400 transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25"
                >
                  <FaPlay className="text-xs" /> Resume Game
                </button>
                <button
                  onClick={resetGame}
                  className="w-full py-3 rounded-xl bg-white/5 border border-white/15 text-gray-200 font-medium hover:bg-white/10 transition-all flex items-center justify-center gap-2"
                >
                  <FaRedo className="text-xs" /> Restart
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Game Over Modal */}
      <AnimatePresence>
        {gameOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.85, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md rounded-3xl bg-gray-950/90 border border-cyan-500/40 p-7 text-center shadow-[0_0_60px_rgba(6,182,212,0.28)]"
            >
              {isNewBest && (
                <span className="inline-block px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-bold mb-3">
                  🏆 NEW HIGH SCORE!
                </span>
              )}
              <h3 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-teal-400 bg-clip-text text-transparent mb-1">
                Basket Full!
              </h3>
              <p className="text-gray-400 text-sm mb-6">
                Site maintenance is still underway — want another round?
              </p>

              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="text-xs text-gray-400">Final Score</div>
                  <div className="text-2xl font-bold text-white font-mono">{score}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="text-xs text-gray-400">Best Score</div>
                  <div className="text-2xl font-bold text-amber-300 font-mono">{highScore}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="text-xs text-gray-400">Fruits Caught</div>
                  <div className="text-xl font-bold text-cyan-300 font-mono">{fruitsCaught}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="text-xs text-gray-400">Max Combo</div>
                  <div className="text-xl font-bold text-teal-300 font-mono">{maxCombo}</div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={resetGame}
                  className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-white font-semibold hover:from-cyan-400 hover:to-teal-400 transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25"
                >
                  <FaRedo /> Play Again
                </button>
                <button
                  onClick={onBackToNotice}
                  className="py-3.5 px-5 rounded-xl bg-white/5 border border-white/15 text-gray-200 font-medium hover:bg-white/10 transition-all"
                >
                  Notice
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FruitBasketGame;
