import React, { useEffect, useState } from 'react';
import { Play, Hammer, User, Sparkles, Trash2, Edit3 } from 'lucide-react';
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
    setLoadPct(25);
    let storedLevels = await getAllLevelsFromDB();
    if (storedLevels.length === 0) {
      for (const lvl of OFFICIAL_LEVELS) {
        await saveLevelToDB(lvl);
      }
      storedLevels = await getAllLevelsFromDB();
    }
    setLoadPct(70);
    const prof = await getPlayerProfile();
    setLevels(storedLevels);
    setProfile(prof);
    setLoadPct(100);
    setTimeout(() => setScreen('menu'), 400);
  };

  useEffect(() => {
    loadDatabase();
  }, []);

  if (screen === 'loading' || !profile) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex flex-col items-center justify-center gap-6">
        <h1 className="text-6xl font-black tracking-wider bg-gradient-to-r from-cyan-400 via-emerald-400 to-purple-500 bg-clip-text text-transparent">
          REACTDASHERS
        </h1>
        <p className="text-slate-400">Initializing IndexedDB Engine & 2.2 Assets...</p>
        <div className="w-80 h-4 bg-slate-900 rounded-full overflow-hidden border border-slate-700 p-0.5">
          <div
            className="h-full bg-cyan-400 rounded-full transition-all duration-300"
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
    <div className="h-screen w-screen bg-gradient-to-b from-slate-900 to-slate-950 flex flex-col items-center justify-between p-8">
      {/* Header Stats */}
      <div className="w-full max-w-4xl flex justify-between items-center">
        <div className="flex items-center gap-3 bg-slate-900/90 px-4 py-2 rounded-xl border border-slate-800">
          <Sparkles className="text-yellow-400 w-5 h-5" />
          <span className="font-bold">{profile.stars} Stars</span>
        </div>
        <h1 className="text-4xl font-black tracking-wider text-cyan-400">REACTDASHERS</h1>
        <button
          onClick={() => setScreen('menu')}
          className="bg-slate-900/90 px-4 py-2 rounded-xl border border-slate-800 text-sm hover:bg-slate-800"
        >
          Home
        </button>
      </div>

      {/* Main Menu */}
      {screen === 'menu' && (
        <div className="flex items-center gap-8">
          <button
            onClick={() => setScreen('garage')}
            className="w-28 h-28 rounded-3xl bg-purple-600 hover:bg-purple-500 flex flex-col items-center justify-center gap-2 shadow-xl transition-transform hover:scale-105"
          >
            <User className="w-10 h-10" />
            <span className="font-bold text-sm">Icon Kit</span>
          </button>

          <button
            onClick={() => setScreen('levels')}
            className="w-40 h-40 rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-400 text-slate-950 flex flex-col items-center justify-center gap-2 shadow-2xl transition-transform hover:scale-110"
          >
            <Play className="w-16 h-16 fill-current" />
            <span className="font-black text-lg">PLAY</span>
          </button>

          <button
            onClick={() => {
              setEditingLevel(undefined);
              setScreen('editor');
            }}
            className="w-28 h-28 rounded-3xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex flex-col items-center justify-center gap-2 shadow-xl transition-transform hover:scale-105"
          >
            <Hammer className="w-10 h-10" />
            <span className="font-bold text-sm">Create</span>
          </button>
        </div>
      )}

      {/* Level Browser */}
      {screen === 'levels' && (
        <div className="w-full max-w-3xl flex-1 my-6 overflow-y-auto space-y-3 pr-2">
          {levels.map((lvl) => {
            const prog = profile.levelProgress[lvl.id]?.normal || 0;
            return (
              <div
                key={lvl.id}
                className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-bold">{lvl.name}</h3>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-cyan-400">
                      {lvl.difficulty}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400">
                    By {lvl.author} • Progress: {prog}%
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!lvl.isOfficial && (
                    <>
                      <button
                        onClick={() => {
                          setEditingLevel(lvl);
                          setScreen('editor');
                        }}
                        className="p-2.5 bg-slate-800 rounded-xl hover:bg-slate-700"
                      >
                        <Edit3 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={async () => {
                          await deleteLevelFromDB(lvl.id);
                          setLevels(await getAllLevelsFromDB());
                        }}
                        className="p-2.5 bg-rose-950 text-rose-400 rounded-xl hover:bg-rose-900"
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
                    className="bg-emerald-500 text-slate-950 font-bold px-5 py-2.5 rounded-xl flex items-center gap-2"
                  >
                    <Play className="w-5 h-5 fill-current" /> Play
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Icon Kit Garage */}
      {screen === 'garage' && (
        <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl flex flex-col items-center gap-6">
          <h2 className="text-2xl font-bold">Customize Cube</h2>
          <div
            className="w-24 h-24 rounded-xl flex items-center justify-center shadow-lg"
            style={{ backgroundColor: profile.iconColor }}
          >
            <div
              className="w-12 h-12 rounded-md"
              style={{ backgroundColor: profile.secondaryColor }}
            />
          </div>
          <div className="flex gap-4">
            {['#00ffcc', '#38bdf8', '#facc15', '#a855f7', '#fb7185'].map((c) => (
              <button
                key={c}
                onClick={async () => {
                  const updated = { ...profile, iconColor: c };
                  setProfile(updated);
                  await savePlayerProfile(updated);
                }}
                className="w-10 h-10 rounded-full border-2 border-white"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      )}

      <div className="text-xs text-slate-500">
        100% Stored in IndexedDB
      </div>
    </div>
  );
}
