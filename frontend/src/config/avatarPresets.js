/** Must match backend/config/avatarPresets.js ids */
export const AVATAR_PRESETS = [
  { id: 'alex', seed: 'Alex', label: 'Alex' },
  { id: 'sabina', seed: 'Sabina', label: 'Sabina' },
  { id: 'omar', seed: 'Omar', label: 'Omar' },
  { id: 'layla', seed: 'Layla', label: 'Layla' },
  { id: 'noah', seed: 'Noah', label: 'Noah' },
  { id: 'amina', seed: 'Amina', label: 'Amina' },
  { id: 'yusuf', seed: 'Yusuf', label: 'Yusuf' },
  { id: 'sara', seed: 'Sara', label: 'Sara' },
  { id: 'hassan', seed: 'Hassan', label: 'Hassan' },
  { id: 'zara', seed: 'Zara', label: 'Zara' },
  { id: 'ibrahim', seed: 'Ibrahim', label: 'Ibrahim' },
  { id: 'fatima', seed: 'Fatima', label: 'Fatima' },
  { id: 'adam', seed: 'Adam', label: 'Adam' },
  { id: 'maryam', seed: 'Maryam', label: 'Maryam' },
  { id: 'khalid', seed: 'Khalid', label: 'Khalid' },
  { id: 'noor', seed: 'Noor', label: 'Noor' }
];

export function isValidAvatarId(id) {
  if (id == null || id === '') return true;
  return AVATAR_PRESETS.some((p) => p.id === id);
}