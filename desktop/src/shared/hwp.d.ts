export interface HwpPageImage { bytes: Uint8Array; width: number; height: number }
export interface HwpBuildOptions { format?: 'hwpx' | 'hwp'; size?: 'a4' | 'letter' | 'fit'; margin?: boolean }
export function installTextMeasure(scope?: unknown): void;
export function isHwpName(name: string): boolean;
export function renderHwpPages(
  HwpDocument: unknown, bytes: Uint8Array,
  onPage: (page: { canvas: any; index: number; total: number }) => Promise<void> | void,
  options?: { longestPx?: number },
): Promise<number>;
export function buildHwp(HwpDocument: unknown, pages: HwpPageImage[], options?: HwpBuildOptions): Uint8Array;
