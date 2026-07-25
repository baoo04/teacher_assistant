/**
 * Điểm vào xuất file Word.
 *
 * Việc dựng tài liệu đã tách thành các module trong ./docx:
 *   - document-builder.js : quy nội dung về HTML rồi dựng Document (font, khổ giấy A4)
 *   - block-nodes.js      : DOM → Paragraph/Table
 *   - inline-runs.js      : DOM inline → TextRun (đậm/nghiêng/chỉ số trên-dưới)
 *   - math-text.js        : LaTeX/H_2/x^2 → Unicode + chỉ số
 *   - image-paragraph.js  : ảnh base64 → ImageRun
 *
 * Bản trước tự viết parser bằng regex và giải mã HTML entity TRƯỚC khi phân tích,
 * nên `0 &lt; x &lt; 10` bị coi là thẻ HTML và xóa mất. Giờ entity chỉ được giải
 * mã ở text node sau khi cây DOM đã dựng xong.
 */

const { exportDocx, markdownToHtml, looksLikeHtml } = require('./docx/document-builder');

module.exports = { exportDocx, markdownToHtml, looksLikeHtml };
