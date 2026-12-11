export type FilterId = 'original' | 'enhance' | 'gray' | 'document';
export interface FilterInfo { id: FilterId; label: string; hint: string }
export const FILTERS: ReadonlyArray<FilterInfo>;
export function applyFilter<T extends Uint8ClampedArray | Uint8Array>(id: FilterId, data: T, width: number, height: number): T;
export function previewFilterCss(id: FilterId): string;
