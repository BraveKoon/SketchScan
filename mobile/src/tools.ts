import type { FilterId } from './shared/filters';
import type { ExportFormat } from './types';

export type ToolId = 'scan' | 'photos' | 'hwp' | 'pages' | 'document' | 'gray' | 'enhance' | 'original' | 'pdf' | 'hwpx' | 'hwpout';

export interface Tool {
  id: ToolId; icon: string; title: string; desc: string;
  /** Works on an existing document; started without one, it asks which document first. */
  needsDoc?: boolean;
  /** Filter tools apply this to every page. */
  filter?: FilterId;
  /** Save tools open the save sheet with this format chosen. */
  format?: ExportFormat;
}

export const TOOLS: Tool[] = [
  { id: 'scan', icon: '📷', title: '문서 스캔', desc: '카메라로 여러 장을 연속 촬영합니다' },
  { id: 'photos', icon: '🖼️', title: '사진 가져오기', desc: '앨범의 사진을 문서 페이지로 만듭니다' },
  { id: 'hwp', icon: '📘', title: '한글 열기', desc: 'HWP·HWPX의 각 쪽을 페이지로 가져옵니다' },
  { id: 'pages', icon: '📑', title: '페이지 편집', desc: '순서를 바꾸고 회전하거나 삭제합니다', needsDoc: true },
  { id: 'document', icon: '✨', title: '문서 필터', desc: '그림자를 걷어내고 글자만 또렷하게', needsDoc: true, filter: 'document' },
  { id: 'gray', icon: '🌗', title: '흑백 필터', desc: '모든 페이지를 흑백으로 바꿉니다', needsDoc: true, filter: 'gray' },
  { id: 'enhance', icon: '🔆', title: '선명하게', desc: '모든 페이지의 대비를 높입니다', needsDoc: true, filter: 'enhance' },
  { id: 'original', icon: '↩️', title: '원본으로', desc: '모든 페이지의 필터를 없앱니다', needsDoc: true, filter: 'original' },
  { id: 'pdf', icon: '📄', title: 'PDF로 저장', desc: '용지·여백·화질을 골라 PDF로 만듭니다', needsDoc: true, format: 'pdf' },
  { id: 'hwpx', icon: '📝', title: 'HWPX로 저장', desc: '한글 문서(HWPX)에 그림으로 넣습니다', needsDoc: true, format: 'hwpx' },
  { id: 'hwpout', icon: '📃', title: 'HWP로 저장', desc: '이전 한글 형식(HWP)으로 저장합니다', needsDoc: true, format: 'hwp' },
];

export const GROUPS: { label: string; ids: ToolId[] }[] = [
  { label: '가져오기', ids: ['scan', 'photos', 'hwp'] },
  { label: '다듬기', ids: ['pages', 'document', 'gray', 'enhance', 'original'] },
  { label: '저장', ids: ['pdf', 'hwpx', 'hwpout'] },
];
