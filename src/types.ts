export type GameMode = 'cube' | 'ship' | 'ball' | 'ufo' | 'wave' | 'robot' | 'spider' | 'swing';
export type ObjectType =
  | 'block'
  | 'spike'
  | 'pad_yellow'
  | 'orb_yellow'
  | 'portal_ship'
  | 'portal_cube'
  | 'portal_ball'
  | 'portal_wave'
  | 'portal_swing'
  | 'trigger_reverse'
  | 'trigger_gravity';

export interface LevelObject {
  id: string;
  type: ObjectType;
  x: number; // Grid X (1 unit = 40px)
  y: number; // Grid Y (0 = ground)
  color?: string;
}

export interface GameLevel {
  id: string;
  name: string;
  author: string;
  difficulty: 'Easy' | 'Normal' | 'Hard' | 'Insane' | 'Demon';
  bpm: number;
  bgColor: string;
  groundColor: string;
  objects: LevelObject[];
  isOfficial?: boolean;
}

export interface PlayerSave {
  id: string;
  stars: number;
  diamonds: number;
  iconColor: string;
  secondaryColor: string;
  levelProgress: Record<string, { normal: number; practice: number; completed: boolean }>;
}
