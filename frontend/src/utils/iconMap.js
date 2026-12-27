/**
 * Maps DB icon field names (stored as strings) to Lucide component references.
 * Also provides consistent per-category color theming.
 */
import {
  Droplets, Zap, Wind, Sparkles, Home, Hammer, Cpu,
  Brush, Wrench, Settings,
} from 'lucide-react';

export const ICON_MAP = {
  Droplets,
  Zap,
  Wind,
  Sparkles,
  Home,
  Hammer,
  Cpu,
  Brush,
  Wrench,
  Settings,
};

/** Returns the Lucide component for a DB icon name string, or Wrench as fallback. */
export const getIconComponent = (iconName) => ICON_MAP[iconName] || Wrench;

/** Per-category slug → { bg, color } theme */
export const CATEGORY_THEME = {
  'plumbing':        { bg: '#f4f4f5', color: '#18181b' },
  'electrical':      { bg: '#fffbeb', color: '#d97706' },
  'ac-repair':       { bg: '#ecfdf5', color: '#059669' },
  'cleaning':        { bg: '#f4f4f5', color: '#27272a' },
  'maid':            { bg: '#fef3c7', color: '#b45309' },
  'carpentry':       { bg: '#f4f4f5', color: '#3f3f46' },
  'appliance-repair':{ bg: '#ecfdf5', color: '#047857' },
  'painting':        { bg: '#fff1f2', color: '#e11d48' },
};

export const getCategoryTheme = (slug) =>
  CATEGORY_THEME[slug] || { bg: '#f1f5f9', color: '#475569' };
