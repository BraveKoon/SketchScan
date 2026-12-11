// Same naming format as shared/pdf.js defaultName (kept separate so the renderer never bundles pdf-lib).
const pad2 = (n) => String(n).padStart(2, '0');
export function defaultName(date = new Date()) {
  return `스캔_${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}_${pad2(date.getHours())}${pad2(date.getMinutes())}`;
}
