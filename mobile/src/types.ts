import type { FilterId } from './shared/filters';

export type Rotation = 0 | 90 | 180 | 270;

export interface ScanPage {
  id: string;
  uri: string;
  width: number;
  height: number;
  rotation: Rotation;
  filter: FilterId;
}

export type PaperSize = 'a4' | 'letter' | 'fit';
export type Quality = 'small' | 'normal' | 'high';

export type ExportFormat = 'pdf' | 'hwpx' | 'hwp';

export interface ExportSettings {
  format: ExportFormat;
  name: string;
  size: PaperSize;
  margin: boolean;
  quality: Quality;
}
