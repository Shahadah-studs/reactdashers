import React, { useState } from 'react';
import { Save, Play, ArrowLeft, Trash2, Plus } from 'lucide-react';
import { GameLevel, LevelObject, ObjectType } from '../types';

interface Props {
  initialLevel?: GameLevel;
  onSave: (level: GameLevel) => void;
  onPlayTest: (level: GameLevel) => void;
  onBack: () => void;
}

const TOOLS: { type: ObjectType; label: string; color: string }[] = [
  { type: 'block', label: 'Block', color: 'bg-sky-500' },
  { type: 'spike', label: 'Spike', color: 'bg-rose-500' },
  { type: 'pad_yellow', label: 'Jump Pad', color: 'bg-yellow-400' },
  { type: 'orb_yellow', label: 'Jump Orb', color: 'bg-amber-300' },
  { type: 'portal_ship', label: 'Ship Portal', color: 'bg-purple-500' },
  { type: 'portal_cube', label: 'Cube Portal', color: 'bg-emerald-500' },
  { type: 'portal_swing', label: 'Swing Portal', color: 'bg-pink-500' },
  { type: 'portal_wave', label: 'Wave Portal', color: 'bg-indigo-500' },
  { type: 'trigger_reverse', label: '2.2 Reverse', color: 'bg-orange-500' },
];

export const LevelEditor: React.FC<Props> = ({ initialLevel, onSave, onPlayTest, onBack }) => {
  const [name, setName] = useState(initialLevel?.name || 'My Custom Level');
  const [difficulty, setDifficulty] = useState<GameLevel['difficulty']>(
    initialLevel?.difficulty || 'Normal'
  );
  const [objects, setObjects] = useState<LevelObject[]>(initialLevel?.objects || []);
  const [selectedTool, setSelectedTool] = useState<ObjectType | 'erase'>('block');
  const [scrollX, setScrollX] = useState(0);

  const cols = 28;
  const rows = 9;

  const handleCellClick = (x: number, y: number) => {
    const gridX = x + scrollX;
    if (selectedTool === 'erase') {
      setObjects((prev) => prev.filter((o) => !(o.x === gridX && o.y === y)));
      return;
    }
    setObjects((prev) => {
      const filtered = prev.filter((o) => !(o.x === gridX && o.y === y));
      return [...filtered, { id: `${gridX}_${y}_${Date.now()}`, type: selectedTool, x: gridX, y }];
    });
  };

  const buildLevelObject = (): GameLevel => ({
    id: initialLevel?.id || `custom_${Date.now()}`,
    name,
    author: 'You',
    difficulty,
    bpm: 130,
    bgColor: '#0f172a',
    groundColor: '#1e293b',
    objects,
  });

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 p-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between bg-slate-900 p-3 rounded-xl border border-slate-800 mb-3">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 bg-slate-800 rounded-lg hover:bg-slate-700">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="bg-slate-800 px-3 py-1.5 rounded-lg font-bold border border-slate-700"
          />
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as GameLevel['difficulty'])}
            className="bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700"
          >
            <option>Easy</option>
            <option>Normal</option>
            <option>Hard</option>
            <option>Insane</option>
            <option>Demon</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setScrollX(Math.max(0, scrollX - 10))}
            className="px-3 py-1.5 bg-slate-800 rounded-lg"
          >
            ◀ Scroll Left
          </button>
          <span className="text-sm text-slate-400">Offset: {scrollX}</span>
          <button
            onClick={() => setScrollX(scrollX + 10)}
            className="px-3 py-1.5 bg-slate-800 rounded-lg"
          >
            Scroll Right ▶
          </button>
          <button
            onClick={() => onPlayTest(buildLevelObject())}
            className="bg-emerald-500 text-slate-950 font-bold px-4 py-1.5 rounded-lg flex items-center gap-1"
          >
            <Play className="w-4 h-4" /> Test
          </button>
          <button
            onClick={() => onSave(buildLevelObject())}
            className="bg-cyan-500 text-slate-950 font-bold px-4 py-1.5 rounded-lg flex items-center gap-1"
          >
            <Save className="w-4 h-4" /> Save to IndexedDB
          </button>
        </div>
      </div>

      {/* Editor Grid */}
      <div className="flex-1 bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex flex-col justify-end p-4">
        <div
          className="grid gap-0.5"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: rows }).map((_, rowIdx) => {
            const y = rows - 1 - rowIdx;
            return Array.from({ length: cols }).map((__, colIdx) => {
              const gridX = colIdx + scrollX;
              const placed = objects.find((o) => o.x === gridX && o.y === y);
              const toolMeta = TOOLS.find((t) => t.type === placed?.type);

              return (
                <div
                  key={`${gridX}_${y}`}
                  onClick={() => handleCellClick(colIdx, y)}
                  className={`aspect-square border border-slate-800/70 flex items-center justify-center text-[10px] cursor-pointer hover:bg-slate-800 ${
                    toolMeta ? toolMeta.color : ''
                  }`}
                >
                  {placed ? placed.type.slice(0, 3).toUpperCase() : ''}
                </div>
              );
            });
          })}
        </div>
      </div>

      {/* Bottom Object Palette */}
      <div className="mt-3 bg-slate-900 p-3 rounded-xl border border-slate-800 flex flex-wrap gap-2">
        {TOOLS.map((t) => (
          <button
            key={t.type}
            onClick={() => setSelectedTool(t.type)}
            className={`px-3 py-2 rounded-lg font-semibold flex items-center gap-2 border ${
              selectedTool === t.type ? 'border-white scale-105' : 'border-transparent opacity-80'
            } ${t.color} text-slate-950`}
          >
            <Plus className="w-4 h-4" /> {t.label}
          </button>
        ))}
        <button
          onClick={() => setSelectedTool('erase')}
          className={`px-3 py-2 rounded-lg font-semibold flex items-center gap-2 bg-slate-800 text-rose-400 border ${
            selectedTool === 'erase' ? 'border-rose-400' : 'border-transparent'
          }`}
        >
          <Trash2 className="w-4 h-4" /> Eraser
        </button>
      </div>
    </div>
  );
};
