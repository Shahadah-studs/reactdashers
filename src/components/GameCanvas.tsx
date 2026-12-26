import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, RotateCcw, Flag, Trash2, Volume2, VolumeX } from 'lucide-react';
import { GameLevel, GameMode, PlayerSave } from '../types';
import { synth } from '../audio/synthEngine';

interface Props {
  level: GameLevel;
  profile: PlayerSave;
  onExit: () => void;
  onUpdateProgress: (percent: number, completed: boolean) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
}

const TILE = 42;
const GRAVITY = 0.85;
const JUMP_FORCE = -13.8;

export const GameCanvas: React.FC<Props> = ({ level, profile, onExit, onUpdateProgress }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [practiceMode, setPracticeMode] = useState(false);
  const [progress, setProgress] = useState(0);
  const [attempts, setAttempts] = useState(1);

  const maxGridX = Math.max(...level.objects.map((o) => o.x), 40) + 12;

  const stateRef = useRef({
    x: 2 * TILE,
    y: 0,
    vy: 0,
    rotation: 0,
    mode: 'cube' as GameMode,
    gravityDir: 1,
    direction: 1,
    grounded: true,
    holding: false,
    dead: false,
    completed: false,
    shake: 0,
    pulse: 0,
    particles: [] as Particle[],
    checkpoints: [] as {
      x: number;
      y: number;
      vy: number;
      mode: GameMode;
      direction: number;
      gravityDir: number;
    }[],
    triggeredIds: new Set<string>(),
  });

  const spawnExplosion = (x: number, y: number, color: string) => {
    const s = stateRef.current;
    for (let i = 0; i < 28; i++) {
      const angle = (Math.PI * 2 * i) / 28 + Math.random() * 0.3;
      const spd = 2 + Math.random() * 8;
      s.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 4 + Math.random() * 6,
        alpha: 1,
        color,
      });
    }
  };

  const resetPlayer = (useCheckpoint = false) => {
    const s = stateRef.current;
    if (useCheckpoint && practiceMode && s.checkpoints.length > 0) {
      const cp = s.checkpoints[s.checkpoints.length - 1];
      s.x = cp.x;
      s.y = cp.y;
      s.vy = cp.vy;
      s.mode = cp.mode;
      s.direction = cp.direction;
      s.gravityDir = cp.gravityDir;
    } else {
      s.x = 2 * TILE;
      s.y = 0;
      s.vy = 0;
      s.rotation = 0;
      s.mode = 'cube';
      s.direction = 1;
      s.gravityDir = 1;
      s.triggeredIds.clear();
    }
    s.dead = false;
    s.completed = false;
    setAttempts((a) => a + 1);
    if (!muted) synth.startMusic(level.bpm);
  };

  useEffect(() => {
    if (!muted && !paused) synth.startMusic(level.bpm);
    else synth.stopMusic();
    return () => synth.stopMusic();
  }, [muted, paused, level.bpm]);

  useEffect(() => {
    const handleDown = (e: KeyboardEvent | MouseEvent | TouchEvent) => {
      if (e instanceof KeyboardEvent && e.code !== 'Space' && e.code !== 'ArrowUp') return;
      const s = stateRef.current;
      if (!s.holding && !s.dead && !paused) {
        s.holding = true;
        if (s.mode === 'swing') {
          s.gravityDir *= -1;
          if (!muted) synth.playJump();
        }
        if (s.mode === 'ball' && s.grounded) {
          s.gravityDir *= -1;
          s.grounded = false;
          if (!muted) synth.playJump();
        }
        if (s.mode === 'ufo') {
          s.vy = JUMP_FORCE * 0.75 * s.gravityDir;
          if (!muted) synth.playJump();
        }
        for (const obj of level.objects) {
          if (obj.type === 'orb_yellow') {
            const ox = obj.x * TILE;
            const oy = obj.y * TILE;
            if (Math.abs(s.x - ox) < TILE * 1.3 && Math.abs(s.y - oy) < TILE * 1.3) {
              s.vy = JUMP_FORCE * 1.08 * s.gravityDir;
              s.grounded = false;
              s.pulse = 12;
              if (!muted) synth.playOrb();
            }
          }
        }
      }
    };

    const handleUp = () => {
      stateRef.current.holding = false;
    };

    window.addEventListener('keydown', handleDown);
    window.addEventListener('keyup', handleUp);
    window.addEventListener('mousedown', handleDown);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchstart', handleDown);
    window.addEventListener('touchend', handleUp);
    return () => {
      window.removeEventListener('keydown', handleDown);
      window.removeEventListener('keyup', handleUp);
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchstart', handleDown);
      window.removeEventListener('touchend', handleUp);
    };
  }, [level, muted, paused]);

  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let frame = 0;

    const loop = () => {
      frame++;
      const s = stateRef.current;
      if (s.shake > 0) s.shake *= 0.85;
      if (s.pulse > 0) s.pulse *= 0.9;

      if (!paused) {
        if (!s.dead && !s.completed) {
          const speed = 7.8 * s.direction;
          s.x += speed;

          if (frame % 2 === 0) {
            s.particles.push({
              x: s.x + TILE / 2,
              y: s.y + TILE / 2,
              vx: -speed * 0.25,
              vy: (Math.random() - 0.5) * 1.5,
              size: s.mode === 'wave' ? 6 : 8,
              alpha: 0.75,
              color: profile.iconColor,
            });
          }

          if (s.mode === 'cube') {
            if (s.holding && s.grounded) {
              s.vy = JUMP_FORCE * s.gravityDir;
              s.grounded = false;
              if (!muted) synth.playJump();
            }
            s.vy += GRAVITY * s.gravityDir;
          } else if (s.mode === 'ship') {
            s.vy += (s.holding ? -0.68 : 0.55) * s.gravityDir;
            s.vy = Math.max(-9, Math.min(9, s.vy));
          } else if (s.mode === 'wave') {
            s.vy = (s.holding ? -7.8 : 7.8) * s.gravityDir;
          } else if (s.mode === 'swing' || s.mode === 'ball') {
            s.vy += GRAVITY * 0.85 * s.gravityDir;
          }

          s.y -= s.vy;

          if (s.y <= 0) {
            s.y = 0;
            s.vy = 0;
            if (s.gravityDir === 1) s.grounded = true;
          } else if (s.y >= TILE * 9) {
            s.y = TILE * 9;
            s.vy = 0;
            if (s.gravityDir === -1) s.grounded = true;
          } else {
            s.grounded = false;
          }

          if (!s.grounded && (s.mode === 'cube' || s.mode === 'ball')) {
            s.rotation += 6.5 * s.direction;
          } else if (s.mode === 'ship' || s.mode === 'wave') {
            s.rotation = s.vy * 3.5;
          } else {
            s.rotation = Math.round(s.rotation / 90) * 90;
          }

          const die = () => {
            s.dead = true;
            s.shake = 16;
            synth.stopMusic();
            if (!muted) synth.playCrash();
            spawnExplosion(s.x + TILE / 2, s.y + TILE / 2, profile.iconColor);
            setTimeout(() => resetPlayer(true), 550);
          };

          for (const obj of level.objects) {
            const ox = obj.x * TILE;
            const oy = obj.y * TILE;
            const hitX = s.x + TILE * 0.72 > ox && s.x + TILE * 0.28 < ox + TILE;
            const hitY = s.y + TILE * 0.72 > oy && s.y + TILE * 0.28 < oy + TILE;

            if (hitX && hitY) {
              if (obj.type === 'spike') die();
              else if (obj.type === 'block') {
                if (s.vy >= 0 && s.y >= oy + TILE * 0.5) {
                  s.y = oy + TILE;
                  s.vy = 0;
                  s.grounded = true;
                } else die();
              } else if (obj.type === 'pad_yellow') {
                s.vy = JUMP_FORCE * 1.38 * s.gravityDir;
                s.grounded = false;
                s.pulse = 10;
                if (!muted) synth.playOrb();
              } else if (obj.type === 'portal_ship') s.mode = 'ship';
              else if (obj.type === 'portal_cube') s.mode = 'cube';
              else if (obj.type === 'portal_ball') s.mode = 'ball';
              else if (obj.type === 'portal_wave') s.mode = 'wave';
              else if (obj.type === 'portal_swing') s.mode = 'swing';
              else if (obj.type === 'trigger_reverse' && !s.triggeredIds.has(obj.id)) {
                s.triggeredIds.add(obj.id);
                s.direction *= -1;
                s.shake = 10;
              }
            }
          }

          const pct = Math.min(100, Math.max(0, Math.floor((s.x / (maxGridX * TILE)) * 100)));
          setProgress(pct);
          if (pct >= 100) {
            s.completed = true;
            synth.stopMusic();
            onUpdateProgress(100, true);
          } else if (s.dead) {
            onUpdateProgress(pct, false);
          }
        }

        s.particles.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.alpha -= 0.03;
          p.size *= 0.96;
        });
        s.particles = s.particles.filter((p) => p.alpha > 0);
      }

      const w = (canvas.width = window.innerWidth);
      const h = (canvas.height = window.innerHeight);
      const groundY = h - 120;
      const camX = s.x - w * 0.28 + (Math.random() - 0.5) * s.shake;
      const camY = (Math.random() - 0.5) * s.shake;

      ctx.save();
      ctx.translate(0, camY);

      const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, '#050816');
      skyGrad.addColorStop(0.5, level.bgColor);
      skyGrad.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
      for (let i = 0; i < 18; i++) {
        const bx = (((i * 220 - camX * 0.25) % (w + 300)) + (w + 300)) % (w + 300) - 150;
        const bh = 120 + ((i * 73) % 220);
        ctx.fillRect(bx, groundY - bh, 110, bh);
      }

      ctx.fillStyle = level.groundColor;
      ctx.fillRect(0, groundY, w, 120);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.lineWidth = 1;
      const gridOffset = -(camX % TILE);
      for (let gx = gridOffset; gx < w; gx += TILE) {
        ctx.beginPath();
        ctx.moveTo(gx, groundY);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }

      ctx.shadowBlur = 18;
      ctx.shadowColor = '#38bdf8';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(w, groundY);
      ctx.stroke();
      ctx.shadowBlur = 0;

      for (const obj of level.objects) {
        const screenX = obj.x * TILE - camX;
        const screenY = groundY - (obj.y + 1) * TILE;
        if (screenX < -TILE * 2 || screenX > w + TILE * 2) continue;

        if (obj.type === 'block') {
          const grad = ctx.createLinearGradient(screenX, screenY, screenX, screenY + TILE);
          grad.addColorStop(0, '#0ea5e9');
          grad.addColorStop(1, '#0369a1');
          ctx.fillStyle = grad;
          ctx.fillRect(screenX, screenY, TILE, TILE);
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = 2;
          ctx.strokeRect(screenX + 1, screenY + 1, TILE - 2, TILE - 2);
        } else if (obj.type === 'spike') {
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#f43f5e';
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(screenX + 2, screenY + TILE);
          ctx.lineTo(screenX + TILE / 2, screenY + 3);
          ctx.lineTo(screenX + TILE - 2, screenY + TILE);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.shadowBlur = 0;
        } else if (obj.type === 'pad_yellow') {
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#facc15';
          ctx.fillStyle = '#fde047';
          ctx.fillRect(screenX + 4, screenY + TILE - 10, TILE - 8, 10);
          ctx.shadowBlur = 0;
        } else if (obj.type === 'orb_yellow') {
          const pulseR = 14 + Math.sin(frame * 0.15) * 3;
          ctx.shadowBlur = 18;
          ctx.shadowColor = '#facc15';
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(screenX + TILE / 2, screenY + TILE / 2, pulseR, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(screenX + TILE / 2, screenY + TILE / 2, pulseR + 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.shadowBlur = 0;
        } else if (obj.type.startsWith('portal_')) {
          ctx.shadowBlur = 22;
          ctx.shadowColor = '#c084fc';
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 5;
          ctx.strokeRect(screenX + 8, screenY - TILE, 26, TILE * 2);
          ctx.shadowBlur = 0;
        } else if (obj.type === 'trigger_reverse') {
          ctx.shadowBlur = 15;
          ctx.shadowColor = '#fb923c';
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(screenX + TILE / 2, screenY + TILE / 2, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      for (const p of s.particles) {
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - camX - p.size / 2, groundY - p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      for (const cp of s.checkpoints) {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.moveTo(cp.x - camX + TILE / 2, groundY - cp.y - TILE);
        ctx.lineTo(cp.x - camX + TILE, groundY - cp.y - TILE / 2);
        ctx.lineTo(cp.x - camX + TILE / 2, groundY - cp.y);
        ctx.lineTo(cp.x - camX, groundY - cp.y - TILE / 2);
        ctx.closePath();
        ctx.fill();
      }

      if (!s.dead) {
        ctx.save();
        const px = s.x - camX + TILE / 2;
        const py = groundY - s.y - TILE / 2;
        ctx.translate(px, py);
        ctx.rotate((s.rotation * Math.PI) / 180);

        ctx.shadowBlur = 16;
        ctx.shadowColor = profile.iconColor;
        ctx.fillStyle = profile.iconColor;

        if (s.mode === 'wave') {
          ctx.beginPath();
          ctx.moveTo(-TILE / 2, -TILE / 3);
          ctx.lineTo(TILE / 2, 0);
          ctx.lineTo(-TILE / 2, TILE / 3);
          ctx.closePath();
          ctx.fill();
        } else if (s.mode === 'ball' || s.mode === 'swing') {
          ctx.beginPath();
          ctx.arc(0, 0, TILE / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-TILE / 2, -TILE / 2, TILE, TILE);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(-TILE / 2 + 1, -TILE / 2 + 1, TILE - 2, TILE - 2);
          ctx.fillStyle = profile.secondaryColor;
          ctx.fillRect(-11, -10, 8, 8);
          ctx.fillRect(3, -10, 8, 8);
          ctx.fillRect(-11, 4, 22, 6);
        }
        ctx.restore();
      }

      ctx.restore();
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [paused, level, profile, maxGridX, muted]);

  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      <canvas ref={canvasRef} className="block h-full w-full" />

      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between gap-4">
        <div className="bg-slate-900/85 border border-slate-700 px-4 py-2 rounded-xl">
          <div className="font-black text-cyan-400">{level.name}</div>
          <div className="text-xs text-slate-300">
            Attempt {attempts} • Mode:{' '}
            <span className="uppercase font-bold text-emerald-300">{stateRef.current.mode}</span>
          </div>
        </div>

        <div className="flex-1 max-w-md bg-slate-900/85 border border-slate-700 h-5 rounded-full p-1 flex items-center relative">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-lime-300 rounded-full transition-all shadow-[0_0_12px_#34d399]"
            style={{ width: `${progress}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold">
            {progress}%
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => setMuted(!muted)}
            className="bg-slate-900/85 p-3 rounded-2xl border border-slate-700 hover:bg-slate-800"
          >
            {muted ? <VolumeX className="w-5 h-5 text-rose-400" /> : <Volume2 className="w-5 h-5 text-cyan-400" />}
          </button>
          <button
            onClick={() => setPaused(true)}
            className="bg-slate-900/85 p-3 rounded-2xl border border-slate-700 hover:bg-slate-800"
          >
            <Pause className="w-5 h-5" />
          </button>
        </div>
      </div>

      {practiceMode && !paused && (
        <div className="absolute bottom-6 left-6 flex items-center gap-3">
          <button
            onClick={() =>
              stateRef.current.checkpoints.push({
                x: stateRef.current.x,
                y: stateRef.current.y,
                vy: stateRef.current.vy,
                mode: stateRef.current.mode,
                direction: stateRef.current.direction,
                gravityDir: stateRef.current.gravityDir,
              })
            }
            className="bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 px-5 py-2.5 rounded-2xl font-black flex items-center gap-2 shadow-[0_4px_0_#065f46] active:translate-y-1"
          >
            <Flag className="w-4 h-4" /> Checkpoint
          </button>
          <button
            onClick={() => stateRef.current.checkpoints.pop()}
            className="bg-gradient-to-b from-rose-500 to-rose-700 px-5 py-2.5 rounded-2xl font-black flex items-center gap-2 shadow-[0_4px_0_#881337] active:translate-y-1"
          >
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>
      )}

      {(paused || stateRef.current.completed) && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-slate-900 border-2 border-slate-700 p-8 rounded-3xl flex flex-col items-center gap-6 shadow-2xl">
            <h2 className="text-3xl font-black tracking-wider text-cyan-400">
              {stateRef.current.completed ? 'LEVEL COMPLETE!' : 'PAUSED'}
            </h2>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => {
                  setPaused(false);
                  if (stateRef.current.completed) resetPlayer(false);
                }}
                className="bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 font-black px-6 py-3 rounded-2xl flex items-center gap-2 shadow-[0_4px_0_#065f46]"
              >
                <Play className="w-5 h-5 fill-current" /> Resume
              </button>

              <button
                onClick={() => {
                  setPracticeMode(!practiceMode);
                  stateRef.current.checkpoints = [];
                  resetPlayer(false);
                  setPaused(false);
                }}
                className="bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 font-black px-6 py-3 rounded-2xl shadow-[0_4px_0_#92400e]"
              >
                {practiceMode ? 'Exit Practice' : 'Practice Mode'}
              </button>

              <button
                onClick={() => {
                  resetPlayer(false);
                  setPaused(false);
                }}
                className="bg-gradient-to-b from-cyan-400 to-cyan-600 text-slate-950 font-black px-6 py-3 rounded-2xl flex items-center gap-2 shadow-[0_4px_0_#155e75]"
              >
                <RotateCcw className="w-5 h-5" /> Restart
              </button>

              <button
                onClick={onExit}
                className="bg-slate-800 hover:bg-slate-700 font-black px-6 py-3 rounded-2xl flex items-center gap-2"
              >
                <ArrowLeft className="w-5 h-5" /> Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
