import {
  Sunrise,
  Dumbbell,
  BookOpen,
  Hand,
  Code2,
  Moon,
  Salad,
  Droplets,
  Smartphone,
  Clock3,
  Pizza,
  Target,
  PenLine,
  Gamepad2,
  Coffee,
  Ban,
  Sparkles,
  AlertTriangle,
  Flame
} from 'lucide-react';

const KEY_ICONS = {
  morning: Sunrise,
  exercise: Dumbbell,
  reading: BookOpen,
  prayer: Hand,
  coding: Code2,
  sleep: Moon,
  diet: Salad,
  hydration: Droplets,
  social: Smartphone,
  procrastination: Clock3,
  junk: Pizza,
  late: Moon,
  fajr: Sunrise,
  overall: Flame
};

const EMOJI_ICONS = {
  '🌅': Sunrise,
  '🏃': Dumbbell,
  '💪': Dumbbell,
  '📖': BookOpen,
  '📚': BookOpen,
  '🤲': Hand,
  '🕌': Sunrise,
  '💻': Code2,
  '😴': Moon,
  '🥗': Salad,
  '💧': Droplets,
  '🎯': Target,
  '📝': PenLine,
  '📱': Smartphone,
  '⏰': Clock3,
  '🍔': Pizza,
  '🌙': Moon,
  '🎮': Gamepad2,
  '☕': Coffee,
  '🚫': Ban
};

/**
 * Resolves a Lucide icon component for any built-in or custom habit without
 * rendering emojis in the UI.
 */
export function resolveHabitIcon({ key, emoji, kind } = {}) {
  if (key && KEY_ICONS[key]) return KEY_ICONS[key];
  if (emoji && EMOJI_ICONS[emoji]) return EMOJI_ICONS[emoji];
  return kind === 'bad' ? AlertTriangle : Sparkles;
}
