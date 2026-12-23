export interface PageImage { bytes: Uint8Array; width: number; height: number; type?: 'jpg' | 'png' }
export interface BuildOptions { size?: 'a4' | 'letter' | 'fit'; margin?: boolean; title?: string }
export const PAGE_SIZES: Record<'a4' | 'letter', [number, number]>;
export function buildPdf(pages: PageImage[], options?: BuildOptions): Promise<Uint8Array>;
export function defaultName(date?: Date): string;
export function safeFileName(name: string, ext?: 'pdf' | 'hwpx' | 'hwp'): string;
