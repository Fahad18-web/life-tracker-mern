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

const AVATAR_ART = {
  alex: { background: '#dceaf7', skin: '#c9855b', hair: '#352b2a', shirt: '#426b8e', style: 'short' },
  sabina: { background: '#f3e4db', skin: '#efc6a3', hair: '#4b3028', shirt: '#a65f64', style: 'long' },
  omar: { background: '#dcebe5', skin: '#8c573d', hair: '#242323', shirt: '#3c7769', style: 'curly' },
  layla: { background: '#eee3f4', skin: '#c98764', hair: '#27212a', shirt: '#77558a', style: 'wave' },
  noah: { background: '#e6edf5', skin: '#edc7a4', hair: '#674533', shirt: '#597694', style: 'short' },
  amina: { background: '#f1e5dc', skin: '#754a37', hair: '#231f20', shirt: '#a35f48', style: 'curly' },
  yusuf: { background: '#e3ead8', skin: '#bd8059', hair: '#312a24', shirt: '#647d4e', style: 'wave' },
  sara: { background: '#f5e3e5', skin: '#f0c7aa', hair: '#80543c', shirt: '#b66e79', style: 'long' },
  hassan: { background: '#dce5ee', skin: '#704734', hair: '#292321', shirt: '#4b627b', style: 'short' },
  zara: { background: '#eee7d8', skin: '#d69a72', hair: '#39251f', shirt: '#8a7844', style: 'wave' },
  ibrahim: { background: '#e1e9e4', skin: '#a96949', hair: '#30251f', shirt: '#507466', style: 'curly' },
  fatima: { background: '#f0e2e8', skin: '#8a563d', hair: '#241f20', shirt: '#8c536f', style: 'long' },
  adam: { background: '#e5e9f4', skin: '#e7b996', hair: '#604332', shirt: '#606a9a', style: 'short' },
  maryam: { background: '#e5eddf', skin: '#c78963', hair: '#37231f', shirt: '#657d59', style: 'wave' },
  khalid: { background: '#e8e1d9', skin: '#6f4634', hair: '#211e1d', shirt: '#82664f', style: 'curly' },
  noor: { background: '#f2e7d8', skin: '#d49a73', hair: '#392821', shirt: '#a27a4e', style: 'long' }
};

const HAIR_BACK = {
  short: '',
  long: '<path d="M39 49c0-21 11-33 25-33s25 12 25 33v48H39z" fill="{hair}"/>',
  curly: '<g fill="{hair}"><circle cx="45" cy="34" r="12"/><circle cx="58" cy="24" r="13"/><circle cx="73" cy="24" r="13"/><circle cx="85" cy="35" r="12"/><circle cx="39" cy="49" r="10"/><circle cx="89" cy="49" r="10"/></g>',
  wave: '<path d="M38 49c0-21 12-33 26-33s26 12 26 33v49H38z" fill="{hair}"/>'
};

const HAIR_FRONT = {
  short: '<path d="M42 49c1-20 12-31 23-31 14 0 22 11 22 29-8-3-14-10-17-17-7 9-17 15-28 19z" fill="{hair}"/>',
  long: '<path d="M42 48c5-18 15-26 25-26 12 0 20 9 21 26-9-3-15-9-19-17-7 9-16 14-27 17z" fill="{hair}"/>',
  curly: '<path d="M42 48c0-15 9-25 22-25 15 0 23 11 22 27-6-3-11-7-14-13-8 8-17 11-30 11z" fill="{hair}"/>',
  wave: '<path d="M41 48c2-18 12-28 25-28 13 0 22 10 22 29-8-2-15-8-19-15-7 9-16 13-28 14z" fill="{hair}"/>'
};

function renderAvatarSvg(palette) {
  const hairBack = HAIR_BACK[palette.style].replace(/\{hair\}/g, palette.hair);
  const hairFront = HAIR_FRONT[palette.style].replace(/\{hair\}/g, palette.hair);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" fill="${palette.background}"/><path d="M14 128c3-25 21-40 50-40s47 15 50 40" fill="${palette.shirt}"/><path d="M51 74h26v25H51z" fill="${palette.skin}"/>${hairBack}<path d="M40 54c-5-3-7 1-5 7 1 4 4 7 8 7m45-14c5-3 7 1 5 7-1 4-4 7-8 7" fill="${palette.skin}"/><ellipse cx="64" cy="54" rx="23" ry="29" fill="${palette.skin}"/><path d="M52 55h4m16 0h4" stroke="#342923" stroke-width="3" stroke-linecap="round"/><path d="M63 57c-1 5-2 8-1 9 1 1 3 1 4 0" fill="none" stroke="#9a5f48" stroke-width="2" stroke-linecap="round"/><path d="M57 72c4 4 10 4 14 0" fill="none" stroke="#754339" stroke-width="2.5" stroke-linecap="round"/>${hairFront}</svg>`;
}

export function getAvatarUrl(id) {
  const preset = AVATAR_PRESETS.find((item) => item.id === id);
  if (!preset) return null;

  return `data:image/svg+xml,${encodeURIComponent(
    renderAvatarSvg(AVATAR_ART[preset.id])
  )}`;
}

export function isValidAvatarId(id) {
  if (id == null || id === '') return true;
  return AVATAR_PRESETS.some((p) => p.id === id);
}