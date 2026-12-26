import { GameLevel, PlayerSave } from '../types';

const DB_NAME = 'ReactdashersDB';
const DB_VERSION = 1;

export const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('levels')) {
        db.createObjectStore('levels', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('profile')) {
        db.createObjectStore('profile', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const saveLevelToDB = async (level: GameLevel): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('levels', 'readwrite');
    tx.objectStore('levels').put(level);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
};

export const getAllLevelsFromDB = async (): Promise<GameLevel[]> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('levels', 'readonly');
    const req = tx.objectStore('levels').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
};

export const deleteLevelFromDB = async (id: string): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('levels', 'readwrite');
    tx.objectStore('levels').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
};

export const getPlayerProfile = async (): Promise<PlayerSave> => {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction('profile', 'readonly');
    const req = tx.objectStore('profile').get('main_player');
    req.onsuccess = () => {
      resolve(
        req.result || {
          id: 'main_player',
          stars: 0,
          diamonds: 50,
          iconColor: '#00ffcc',
          secondaryColor: '#ff0077',
          levelProgress: {},
        }
      );
    };
  });
};

export const savePlayerProfile = async (profile: PlayerSave): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction('profile', 'readwrite');
    tx.objectStore('profile').put(profile);
    tx.oncomplete = () => resolve();
  });
};
