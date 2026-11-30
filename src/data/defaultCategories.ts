import type { Category } from '../types/shopping';

export interface CategoryTemplate {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export const DEFAULT_CATEGORY_TEMPLATES: CategoryTemplate[] = [
  { id: 'produce', name: 'Obst & Gemüse', icon: '🥬', color: '#16a34a' },
  { id: 'bakery', name: 'Backwaren', icon: '🥖', color: '#d97706' },
  { id: 'dairy', name: 'Milch & Kühlregal', icon: '🧀', color: '#0284c7' },
  { id: 'meat', name: 'Wurst & Fleisch', icon: '🥩', color: '#dc2626' },
  { id: 'fish', name: 'Fisch & Meer', icon: '🐟', color: '#0891b2' },
  { id: 'pantry', name: 'Vorrat & Nudeln', icon: '🍝', color: '#ca8a04' },
  { id: 'baking', name: 'Backen & Gewürze', icon: '🧂', color: '#9333ea' },
  { id: 'frozen', name: 'Tiefkühl', icon: '🧊', color: '#2563eb' },
  { id: 'snacks', name: 'Snacks & Süßes', icon: '🍫', color: '#db2777' },
  { id: 'drinks', name: 'Getränke', icon: '🥤', color: '#0d9488' },
  { id: 'household', name: 'Haushalt & Drogerie', icon: '🧻', color: '#4f46e5' },
  { id: 'other', name: 'Sonstiges', icon: '📦', color: '#64748b' },
];

export const CATEGORY_COLORS = [
  '#16a34a',
  '#d97706',
  '#0284c7',
  '#dc2626',
  '#0891b2',
  '#ca8a04',
  '#9333ea',
  '#2563eb',
  '#db2777',
  '#0d9488',
  '#4f46e5',
  '#64748b',
];

export function createDefaultCategories(now = Date.now()): Category[] {
  return DEFAULT_CATEGORY_TEMPLATES.map((tpl, index) => ({
    id: tpl.id,
    name: tpl.name,
    icon: tpl.icon,
    color: tpl.color,
    order: index,
    updatedAt: now,
  }));
}
