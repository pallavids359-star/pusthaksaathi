// Organ models built from BodyParts3D (CC BY 4.0) by tools/build_organs.py.
import lungs from './organs/lungs.json'
import digestive from './organs/digestive.json'
import kidneys from './organs/kidneys.json'
import brain from './organs/brain.json'
import eye from './organs/eye.json'
import skeleton from './organs/skeleton.json'

export type OrganPart = { id: string; name: string; info: string; color: string; opacity: number; xray: number }
export type OrganMeta = { id: string; title: string; chapter: string; intro: string; tour: string[]; parts: OrganPart[]; credit: string }

export const ORGANS: Record<string, OrganMeta> = { lungs, digestive, kidneys, brain, eye, skeleton } as Record<string, OrganMeta>

/** Topics shown in the 3D explorer (heart has its own special viewer). */
export const TOPICS: { id: string; label: string; icon: string; camera: number; slice?: 'z' | 'x'; sliceThrough?: string }[] = [
  { id: 'heart', label: 'Heart', icon: '🫀', camera: 1 },
  { id: 'lungs', label: 'Lungs', icon: '🫁', camera: 0.72 },
  { id: 'digestive', label: 'Digestive', icon: '🍽️', camera: 0.72 },
  { id: 'kidneys', label: 'Kidneys', icon: '💧', camera: 0.72 },
  { id: 'brain', label: 'Brain', icon: '🧠', camera: 0.66 },
  { id: 'eye', label: 'Eye', icon: '👁️', camera: 0.6, slice: 'x', sliceThrough: 'lens' },
  { id: 'skeleton', label: 'Skeleton', icon: '🦴', camera: 1.05 },
  { id: 'molecules', label: 'Molecules', icon: '⚗️', camera: 1 },
  { id: 'excretory', label: 'Nephron & kidney', icon: '🫘', camera: 1 },
  { id: 'atom', label: 'Structure of atom', icon: '⚛️', camera: 1 },
  { id: 'carbonyl', label: 'Aldehydes, ketones & acids', icon: '🧪', camera: 1 },
  { id: 'rotation', label: 'Rotational motion', icon: '🌀', camera: 1 },
  { id: 'magnetism', label: 'Magnetism and matter', icon: '🧲', camera: 1 },
  { id: 'maths', label: 'Mathematics', icon: '📐', camera: 1 },
  { id: 'physics', label: 'Current Electricity', icon: '⚡', camera: 1 },
]
