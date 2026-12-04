/**
 * Bộ làm sạch HTML an toàn cho mô tả phim từ API bên thứ 3 (chống XSS không cần thư viện ngoài)
 * Chỉ cho phép các thẻ văn bản cơ bản, loại bỏ triệt để <script>, <iframe>, <svg>, on* và javascript:
 * Refs: REQ-SEC-003
 */

const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'UL',
  'OL',
  'LI',
  'SPAN',
]);

const DROP_SUBTREE_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'SVG',
  'MATH',
  'LINK',
  'META',
  'FORM',
  'INPUT',
  'BUTTON',
  'TEXTAREA',
]);

export const sanitizeMovieHtml = (rawHtml = '') => {
  if (!rawHtml || typeof rawHtml !== 'string') return '';

  // Môi trường trình duyệt chuẩn có DOMParser
  if (typeof window !== 'undefined' && typeof window.DOMParser === 'function') {
    try {
      const parser = new window.DOMParser();
      const doc = parser.parseFromString(rawHtml, 'text/html');

      const sanitizeNode = (node) => {
        const children = Array.from(node.childNodes);
        for (const child of children) {
          if (child.nodeType === 1) {
            const tag = child.tagName.toUpperCase();
            if (DROP_SUBTREE_TAGS.has(tag)) {
              child.remove();
              continue;
            }

            // Xóa toàn bộ attribute để chặn tuyệt đối onclick, onerror, style, href="javascript:...", v.v.
            const attrs = Array.from(child.attributes);
            for (const attr of attrs) {
              child.removeAttribute(attr.name);
            }

            sanitizeNode(child);

            // Nếu thẻ không nằm trong whitelist thì giữ lại phần chữ/thẻ con đã làm sạch bên trong
            if (!ALLOWED_TAGS.has(tag)) {
              child.replaceWith(...Array.from(child.childNodes));
            }
          } else if (child.nodeType !== 3) {
            // Bỏ comment hoặc node lạ
            child.remove();
          }
        }
      };

      sanitizeNode(doc.body);
      return doc.body.innerHTML;
    } catch {
      // Fallback bên dưới nếu DOMParser lỗi
    }
  }

  // Fallback thuần chuỗi an toàn (cho môi trường Node test không có DOMParser): loại bỏ hoàn toàn thẻ HTML
  return rawHtml
    .replace(/<(script|style|iframe|object|embed|svg|math)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br />');
};
