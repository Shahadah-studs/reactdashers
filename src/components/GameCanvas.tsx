import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, RotateCcw, Flag, Trash2 } from 'lucide-react';
import { GameLevel, GameMode, PlayerSave } from '../types';

interface Props {
  level: GameLevel;
  profile: PlayerSave;
  onExit: () => void;
  onUpdateProgress: (percent: number, completed: boolean) => void;
}

const TILE = 40;
const GRAVITY = 0.85;
const JUMP_FORCE = -13.5;

export const GameCanvas: React.FC<Props> = ({ level, profile, onExit, onUpdateProgress }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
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
  };

  const placeCheckpoint = () => {
    const s = stateRef.current;
    s.checkpoints.push({
      x: s.x,
      y: s.y,
      vy: s.vy,
      mode: s.mode,
      direction: s.direction,
      gravityDir: s.gravityDir,
    });
  };

  useEffect(() => {
    const handleDown = (e: KeyboardEvent | MouseEvent | TouchEvent) => {
      if (e instanceof KeyboardEvent && e.code !== 'Space' && e.code !== 'ArrowUp') return;
      const s = stateRef.current;
      if (!s.holding) {
        s.holding = true;
        if (s.mode === 'swing') s.gravityDir *= -1;
        if (s.mode === 'ball' && s.grounded) {
          s.gravityDir *= -1;
          s.grounded = false;
        }
        if (s.mode === 'ufo') {
          s.vy = JUMP_FORCE * 0.75 * s.gravityDir;
        }
        for (const obj of level.objects) {
          if (obj.type === 'orb_yellow') {
            const ox = obj.x * TILE;
            const oy = obj.y * TILE;
            if (Math.abs(s.x - ox) < TILE * 1.2 && Math.abs(s.y - oy) < TILE * 1.2) {
              s.vy = JUMP_FORCE * 1.05 * s.gravityDir;
              s.grounded = false;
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
  }, [level]);
  useEffect(() => {
    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    const loop = () => {
      if (!paused) {
        const s = stateRef.current;
        if (!s.dead && !s.completed) {
          const speed = 7.5 * s.direction;
          s.x += speed;

          if (s.mode === 'cube') {
            if (s.holding && s.grounded) {
              s.vy = JUMP_FORCE * s.gravityDir;
              s.grounded = false;
            }
            s.vy += GRAVITY * s.gravityDir;
          } else if (s.mode === 'ship') {
            s.vy += (s.holding ? -0.65 : 0.55) * s.gravityDir;
            s.vy = Math.max(-9, Math.min(9, s.vy));
          } else if (s.mode === 'wave') {
            s.vy = (s.holding ? -7.5 : 7.5) * s.gravityDir;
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
            s.rotation += 6 * s.direction;
          } else {
            s.rotation = Math.round(s.rotation / 90) * 90;
          }

          for (const obj of level.objects) {
            const ox = obj.x * TILE;
            const oy = obj.y * TILE;
            const hitX = s.x + TILE * 0.75 > ox && s.x + TILE * 0.25 < ox + TILE;
            const hitY = s.y + TILE * 0.75 > oy && s.y + TILE * 0.25 < oy + TILE;

            if (hitX && hitY) {
              if (obj.type === 'spike') {
                s.dead = true;
                setTimeout(() => resetPlayer(true), 450);
              } else if (obj.type === 'block') {
                if (s.vy >= 0 && s.y >= oy + TILE * 0.5) {
                  s.y = oy + TILE;
                  s.vy = 0;
                  s.grounded = true;
                } else {
                  s.dead = true;
                  setTimeout(() => resetPlayer(true), 450);
                }
              } else if (obj.type === 'pad_yellow') {
                s.vy = JUMP_FORCE * 1.35 * s.gravityDir;
                s.grounded = false;
              } else if (obj.type === 'portal_ship') s.mode = 'ship';
              else if (obj.type === 'portal_cube') s.mode = 'cube';
              else if (obj.type === 'portal_ball') s.mode = 'ball';
              else if (obj.type === 'portal_wave') s.mode = 'wave';
              else if (obj.type === 'portal_swing') s.mode = 'swing';
              else if (obj.type === 'trigger_reverse' && !s.triggeredIds.has(obj.id)) {
                s.triggeredIds.add(obj.id);
                s.direction *= -1;
              }
            }
          }

          const pct = Math.min(100, Math.max(0, Math.floor((s.x / (maxGridX * TILE)) * 100)));
          setProgress(pct);
          if (pct >= 100) {
            s.completed = true;
            onUpdateProgress(100, true);
          } else if (s.dead) {
            onUpdateProgress(pct, false);
          }
        }
      }

      const s = stateRef.current;
      const w = (canvas.width = window.innerWidth);
      const h = (canvas.height = window.innerHeight);
      const groundY = h - 110;
      const camX = s.x - w * 0.28;

      ctx.fillStyle = level.bgColor;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = level.groundColor;
      ctx.fillRect(0, groundY, w, 110);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(w, groundY);
      ctx.stroke();

      for (const obj of level.objects) {
        const screenX = obj.x * TILE - camX;
        const screenY = groundY - (obj.y + 1) * TILE;
        if (screenX < -TILE || screenX > w + TILE) continue;

        if (obj.type === 'block') {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(screenX, screenY, TILE, TILE);
          ctx.strokeStyle = '#e0f2fe';
          ctx.strokeRect(screenX, screenY, TILE, TILE);
        } else if (obj.type === 'spike') {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.moveTo(screenX, screenY + TILE);
          ctx.lineTo(screenX + TILE / 2, screenY);
          ctx.lineTo(screenX + TILE, screenY + TILE);
          ctx.closePath();
          ctx.fill();
        } else if (obj.type === 'pad_yellow') {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(screenX + 4, screenY + TILE - 10, TILE - 8, 10);
        } else if (obj.type === 'orb_yellow') {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(screenX + TILE / 2, screenY + TILE / 2, 14, 0, Math.PI * 2);
          ctx.fill();
        } else if (obj.type.startsWith('portal_')) {
          ctx.fillStyle = '#a855f7';
          ctx.fillRect(screenX + 8, screenY - TILE, 24, TILE * 2);
        } else if (obj.type === 'trigger_reverse') {
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(screenX + TILE / 2, screenY + TILE / 2, 16, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (const cp of s.checkpoints) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(cp.x - camX + 12, groundY - cp.y - TILE, 14, TILE);
      }

      if (!s.dead) {
        ctx.save();
        const px = s.x - camX + TILE / 2;
        const py = groundY - s.y - TILE / 2;
        ctx.translate(px, py);
        ctx.rotate((s.rotation * Math.PI) / 180);
        ctx.fillStyle = profile.iconColor;
        ctx.fillRect(-TILE / 2, -TILE / 2, TILE, TILE);
        ctx.fillStyle = profile.secondaryColor;
        ctx.fillRect(-TILE / 4, -TILE / 4, TILE / 2, TILE / 2);
        ctx.restore();
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [paused, level, profile, maxGridX]);
  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Top HUD */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between gap-4">
        <div className="bg-slate-900/85 border border-slate-700 px-4 py-2 rounded-xl">
          <div className="font-black text-cyan-400">{level.name}</div>
          <div className="text-xs text-slate-300">
            Attempt {attempts} • Mode:{' '}
            <span className="uppercase font-bold">{stateRef.current.mode}</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="flex-1 max-w-md bg-slate-900/85 border border-slate-700 h-5 rounded-full p-1 flex items-center relative">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full transition-all"
            style={{ width: `${progress}%` }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold">
            {progress}%
          </span>
        </div>

        <button
          onClick={() => setPaused(true)}
          className="pointer-events-auto bg-slate-900/85 p-3 rounded-xl border border-slate-700 hover:bg-slate-800"
        >
          <Pause className="w-5 h-5" />
        </button>
      </div>

      {/* Practice Mode Controls */}
      {practiceMode && !paused && (
        <div className="absolute bottom-6 left-6 flex items-center gap-3">
          <button
            onClick={placeCheckpoint}
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 py-2 rounded-xl font-bold flex items-center gap-2 shadow-lg"
          >
            <Flag className="w-4 h-4" /> Checkpoint
          </button>
          <button
            onClick={() => stateRef.current.checkpoints.pop()}
            className="bg-rose-600 hover:bg-rose-500 px-4 py-2 rounded-xl font-bold flex items-center gap-2 shadow-lg"
          >
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>
      )}

      {/* Pause / Complete Modal */}
      {(paused || stateRef.current.completed) && (
        <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-slate-900 border border-slate-700 p-8 rounded-3xl flex flex-col items-center gap-5 shadow-2xl">
            <h2 className="text-3xl font-black tracking-wide text-cyan-400">
              {stateRef.current.completed ? 'LEVEL COMPLETE!' : 'PAUSED'}
            </h2>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => {
                  setPaused(false);
                  if (stateRef.current.completed) resetPlayer(false);
                }}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-6 py-3 rounded-xl flex items-center gap-2"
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
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-6 py-3 rounded-xl"
              >
                {practiceMode ? 'Exit Practice' : 'Practice Mode'}
              </button>

              <button
                onClick={() => {
                  resetPlayer(false);
                  setPaused(false);
                }}
                className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-6 py-3 rounded-xl flex items-center gap-2"
              >
                <RotateCcw className="w-5 h-5" /> Restart
              </button>

              <button
                onClick={onExit}
                className="bg-slate-800 hover:bg-slate-700 font-bold px-6 py-3 rounded-xl flex items-center gap-2"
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
