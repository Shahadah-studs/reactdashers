import React, { useEffect, useState } from 'react';
import { Play, Hammer, User, Sparkles, Trash2, Edit3, Trophy } from 'lucide-react';
import { GameLevel, PlayerSave } from './types';
import {
  deleteLevelFromDB,
  getAllLevelsFromDB,
  getPlayerProfile,
  saveLevelToDB,
  savePlayerProfile,
} from './db/indexedDb';
import { OFFICIAL_LEVELS } from './data/officialLevels';
import { GameCanvas } from './components/GameCanvas';
import { LevelEditor } from './components/LevelEditor';

type Screen = 'loading' | 'menu' | 'levels' | 'editor' | 'garage' | 'play';

export default function App() {
  const [screen, setScreen] = useState<Screen>('loading');
  const [loadPct, setLoadPct] = useState(0);
  const [levels, setLevels] = useState<GameLevel[]>([]);
  const [profile, setProfile] = useState<PlayerSave | null>(null);
  const [activeLevel, setActiveLevel] = useState<GameLevel | null>(null);
  const [editingLevel, setEditingLevel] = useState<GameLevel | undefined>(undefined);

  const loadDatabase = async () => {
    setLoadPct(35);
    let storedLevels = await getAllLevelsFromDB();
    if (storedLevels.length === 0) {
      for (const lvl of OFFICIAL_LEVELS) {
        await saveLevelToDB(lvl);
      }
      storedLevels = await getAllLevelsFromDB();
    }
    setLoadPct(80);
    const prof = await getPlayerProfile();
    setLevels(storedLevels);
    setProfile(prof);
    setLoadPct(100);
    setTimeout(() => setScreen('menu'), 300);
  };

  useEffect(() => {
    loadDatabase();
  }, []);

  if (screen === 'loading' || !profile) {
    return (
      <div className="h-screen w-screen bg-[radial-gradient(ellipse_at_top,_#1e1b4b,_#020617)] flex flex-col items-center justify-center gap-6">
        <h1 className="text-6xl font-black tracking-widest bg-gradient-to-b from-cyan-300 via-emerald-300 to-cyan-500 bg-clip-text text-transparent drop-shadow-[0_0_25px_rgba(34,211,238,0.5)]">
          REACTDASHERS
        </h1>
        <p className="text-cyan-200/80 font-semibold tracking-wide">Loading 2.2 Neon Engine...</p>
        <div className="w-80 h-5 bg-slate-950 rounded-full overflow-hidden border-2 border-cyan-500/40 p-1">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full transition-all duration-300"
            style={{ width: `${loadPct}%` }}
          />
        </div>
      </div>
    );
  }

  if (screen === 'play' && activeLevel) {
    return (
      <GameCanvas
        level={activeLevel}
        profile={profile}
        onExit={() => setScreen('levels')}
        onUpdateProgress={async (pct, completed) => {
          const prev = profile.levelProgress[activeLevel.id] || {
            normal: 0,
            practice: 0,
            completed: false,
          };
          const updated: PlayerSave = {
            ...profile,
            stars: completed && !prev.completed ? profile.stars + 5 : profile.stars,
            levelProgress: {
              ...profile.levelProgress,
              [activeLevel.id]: {
                ...prev,
                normal: Math.max(prev.normal, pct),
                completed: prev.completed || completed,
              },
            },
          };
          setProfile(updated);
          await savePlayerProfile(updated);
        }}
      />
    );
  }

  if (screen === 'editor') {
    return (
      <LevelEditor
        initialLevel={editingLevel}
        onBack={() => setScreen('levels')}
        onPlayTest={(lvl) => {
          setActiveLevel(lvl);
          setScreen('play');
        }}
        onSave={async (lvl) => {
          await saveLevelToDB(lvl);
          setLevels(await getAllLevelsFromDB());
          setScreen('levels');
        }}
      />
    );
  }

  return (
    <div className="h-screen w-screen bg-[radial-gradient(ellipse_at_top,_#1e1b4b,_#090d16_65%,_#020617)] flex flex-col items-center justify-between p-8 relative overflow-hidden">
      <div className="absolute bottom-0 inset-x-0 h-24 bg-gradient-to-t from-cyan-950/50 to-transparent border-t-2 border-cyan-400/40 pointer-events-none" />

      <div className="w-full max-w-4xl flex justify-between items-center z-10">
        <div className="flex items-center gap-2.5 bg-slate-900/90 px-4 py-2 rounded-2xl border-2 border-amber-400/40 shadow-lg">
          <Sparkles className="text-yellow-400 w-5 h-5" />
          <span className="font-black text-amber-300">{profile.stars}</span>
        </div>

        <h1 className="text-4xl md:text-5xl font-black tracking-widest bg-gradient-to-b from-lime-300 via-emerald-400 to-cyan-400 bg-clip-text text-transparent drop-shadow-[0_4px_18px_rgba(52,211,153,0.45)]">
          REACTDASHERS
        </h1>

        <button
          onClick={() => setScreen('menu')}
          className="bg-slate-900/90 px-4 py-2 rounded-2xl border-2 border-slate-700 font-bold text-sm hover:border-cyan-400 transition"
        >
          Menu
        </button>
      </div>

      {screen === 'menu' && (
        <div className="flex items-center gap-8 md:gap-12 z-10">
          <button
            onClick={() => setScreen('garage')}
            className="w-28 h-28 rounded-3xl bg-gradient-to-b from-fuchsia-500 to-purple-700 border-2 border-fuchsia-300 flex flex-col items-center justify-center gap-1.5 shadow-[0_8px_0_#581c87,0_0_25px_rgba(192,132,252,0.4)] hover:scale-105 active:translate-y-1 transition-all"
          >
            <User className="w-10 h-10" />
            <span className="font-black text-xs tracking-wider uppercase">Icon Kit</span>
          </button>

          <button
            onClick={() => setScreen('levels')}
            className="w-44 h-44 rounded-full bg-gradient-to-b from-lime-300 via-emerald-400 to-emerald-600 border-4 border-white text-slate-950 flex flex-col items-center justify-center gap-1 shadow-[0_10px_0_#065f46,0_0_45px_rgba(52,211,153,0.6)] hover:scale-105 active:translate-y-1 transition-all"
          >
            <Play className="w-20 h-20 fill-current ml-2" />
            <span className="font-black text-xl tracking-widest">PLAY</span>
          </button>

          <button
            onClick={() => {
              setEditingLevel(undefined);
              setScreen('editor');
            }}
            className="w-28 h-28 rounded-3xl bg-gradient-to-b from-amber-400 to-orange-600 border-2 border-amber-200 text-slate-950 flex flex-col items-center justify-center gap-1.5 shadow-[0_8px_0_#9a3412,0_0_25px_rgba(251,146,60,0.4)] hover:scale-105 active:translate-y-1 transition-all"
          >
            <Hammer className="w-10 h-10" />
            <span className="font-black text-xs tracking-wider uppercase">Create</span>
          </button>
        </div>
      )}

      {screen === 'levels' && (
        <div className="w-full max-w-3xl flex-1 my-6 overflow-y-auto space-y-3 pr-2 z-10">
          {levels.map((lvl) => {
            const prog = profile.levelProgress[lvl.id]?.normal || 0;
            const done = profile.levelProgress[lvl.id]?.completed;
            return (
              <div
                key={lvl.id}
                className="bg-slate-900/90 backdrop-blur border-2 border-slate-700 hover:border-cyan-400/60 p-5 rounded-3xl flex items-center justify-between shadow-xl transition"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-3">
                    <h3 className="text-2xl font-black text-white">{lvl.name}</h3>
                    <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-300">
                      {lvl.difficulty}
                    </span>
                    {done && <Trophy className="w-5 h-5 text-yellow-400" />}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-40 h-2.5 bg-slate-950 rounded-full overflow-hidden border border-slate-700">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                        style={{ width: `${prog}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-300">{prog}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {!lvl.isOfficial && (
                    <>
                      <button
                        onClick={() => {
                          setEditingLevel(lvl);
                          setScreen('editor');
                        }}
                        className="p-3 bg-slate-800 rounded-2xl border border-slate-600 hover:bg-slate-700"
                      >
                        <Edit3 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={async () => {
                          await deleteLevelFromDB(lvl.id);
                          setLevels(await getAllLevelsFromDB());
                        }}
                        className="p-3 bg-rose-950 text-rose-400 rounded-2xl border border-rose-800 hover:bg-rose-900"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => {
                      setActiveLevel(lvl);
                      setScreen('play');
                    }}
                    className="bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 font-black px-6 py-3 rounded-2xl flex items-center gap-2 shadow-[0_4px_0_#065f46] active:translate-y-1"
                  >
                    <Play className="w-5 h-5 fill-current" /> PLAY
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {screen === 'garage' && (
        <div className="bg-slate-900/95 border-2 border-slate-700 p-8 rounded-3xl flex flex-col items-center gap-6 z-10 shadow-2xl">
          <h2 className="text-2xl font-black tracking-wide text-cyan-400">ICON GARAGE</h2>
          <div
            className="w-28 h-28 rounded-2xl border-4 border-white relative shadow-[0_0_30px_rgba(255,255,255,0.25)]"
            style={{ backgroundColor: profile.iconColor }}
          >
            <div
              className="w-5 h-5 absolute top-5 left-5"
              style={{ backgroundColor: profile.secondaryColor }}
            />
            <div
              className="w-5 h-5 absolute top-5 right-5"
              style={{ backgroundColor: profile.secondaryColor }}
            />
            <div
              className="w-14 h-4 absolute bottom-5 left-1/2 -translate-x-1/2"
              style={{ backgroundColor: profile.secondaryColor }}
            />
          </div>

          <div className="space-y-3 text-center">
            <p className="text-xs uppercase font-bold text-slate-400">Primary Neon Color</p>
            <div className="flex gap-3">
              {['#00ffcc', '#38bdf8', '#facc15', '#c084fc', '#fb7185', '#4ade80'].map((c) => (
                <button
                  key={c}
                  onClick={async () => {
                    const updated = { ...profile, iconColor: c };
                    setProfile(updated);
                    await savePlayerProfile(updated);
                  }}
                  className="w-10 h-10 rounded-xl border-2 border-white shadow-md hover:scale-110 transition"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-3 text-center">
            <p className="text-xs uppercase font-bold text-slate-400">Secondary Face Color</p>
            <div className="flex gap-3">
              {['#ff0077', '#0f172a', '#ffffff', '#f97316', '#3b82f6', '#eab308'].map((c) => (
                <button
                  key={c}
                  onClick={async () => {
                    const updated = { ...profile, secondaryColor: c };
                    setProfile(updated);
                    await savePlayerProfile(updated);
                  }}
                  className="w-10 h-10 rounded-xl border-2 border-white shadow-md hover:scale-110 transition"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="text-xs text-slate-400 font-semibold z-10">
        Reactdashers 2.2 • Web Audio Synth + IndexedDB Storage
      </div>
    </div>
  );
}
