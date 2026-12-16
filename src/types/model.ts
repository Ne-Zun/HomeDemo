export type ComponentCategory = 'structure' | 'wall' | 'roof' | 'interior';

export type ComponentType =
  | 'column_round'
  | 'column_square'
  | 'beam'
  | 'truss'
  | 'truss_half'
  | 'floor'
  | 'stairs'
  | 'wall_plank'
  | 'wall_solid'
  | 'wall_half'
  | 'door'
  | 'window'
  | 'roof_gable_tile'
  | 'roof_gable_ton'
  | 'roof_slope_ton'
  | 'roof_polo'
  | 'roof_flat'
  | 'bed'
  | 'table_set'
  | 'cabinet'
  | 'kitchen'
  | 'wc_box'
  | 'wc_toilet'
  | 'wc_sink';

export type MaterialId =
  | 'wood_lim'
  | 'wood_xoan'
  | 'wood_thong'
  | 'wood_huong'
  | 'steel'
  | 'steel_galv'
  | 'concrete'
  | 'floral'
  | 'brick'
  | 'ton_blue'
  | 'ton_red'
  | 'tile_red'
  | 'polo_gray';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CustomModelConfig {
  /** 'url' (https://prod.spline.design/.../scene.splinecode) or 'idb' (uploaded local file) */
  sourceType: 'url' | 'idb';
  format: 'splinecode' | 'glb';
  /** Remote URL or IndexedDB key */
  source: string;
  label: string;
  keepOriginalMaterial: boolean;
}

export type ComponentModelMap = Partial<Record<ComponentType, CustomModelConfig>>;

export interface HousePart {
  id: string;
  type: ComponentType;
  name: string;
  material: MaterialId;
  /** Center-bottom X, bottom Y, center-bottom Z in meters */
  position: Vec3;
  /** Size in meters: width (X), height (Y), depth (Z) */
  size: Vec3;
  /** Y-axis rotation in degrees (0, 90, 180, etc.) */
  rotationY: number;
  /** Optional custom label or note */
  isRoof?: boolean;
  locked?: boolean;
  /** Optional per-part Spline / GLB model override */
  customModel?: CustomModelConfig;
}

export interface CatalogItem {
  type: ComponentType;
  label: string;
  shortDesc: string;
  category: ComponentCategory;
  defaultSize: Vec3;
  defaultMaterial: MaterialId;
  isRoof?: boolean;
  iconName: string;
  snapHint: string;
}

export interface MaterialDef {
  id: MaterialId;
  label: string;
  group: 'Gỗ' | 'Kim loại' | 'Xây dựng' | 'Mái lợp';
  color: string;
  roughness: number;
  metalness: number;
  pattern: 'floral' | 'wood' | 'steel' | 'concrete' | 'brick' | 'corrugated' | 'tile' | 'polo';
}

export type CameraPreset =
  | 'iso'
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom';

export type ClipMode = 'none' | 'horizontal_top' | 'vertical_x' | 'vertical_z';

export interface SectionState {
  mode: ClipMode;
  /** Normalized 0..1 position of the slice plane, or meters */
  value: number;
  /** Flip direction */
  inverted: boolean;
}

export interface HouseTemplate {
  id: string;
  name: string;
  description: string;
  parts: Omit<HousePart, 'id'>[];
}
