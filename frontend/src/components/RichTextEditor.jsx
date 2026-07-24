import { Editor } from '@tinymce/tinymce-react'
import { marked } from 'marked'

/**
 * Editor TinyMCE — giao diện gần Microsoft Word (menu + thanh công cụ),
 * hỗ trợ dán từ Word, phù hợp giáo viên.
 */
export default function RichTextEditor({ value, onChange, minHeight = 720 }) {
  return (
    <div className="word-editor-wrap rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white">
      <Editor
        licenseKey="gpl"
        tinymceScriptSrc="/tinymce/tinymce.min.js"
        value={value || ''}
        onEditorChange={(html) => onChange?.(html)}
        init={{
          height: typeof minHeight === 'number' ? minHeight : 720,
          min_height: 640,
          resize: true,
          menubar: 'file edit view insert format tools table help',
          language: 'vi',
          language_url: '/tinymce/langs/vi.js',
          branding: false,
          promotion: false,
          statusbar: true,
          elementpath: true,
          plugins: [
            'advlist',
            'autolink',
            'lists',
            'link',
            'image',
            'charmap',
            'preview',
            'anchor',
            'searchreplace',
            'visualblocks',
            'code',
            'fullscreen',
            'insertdatetime',
            'media',
            'table',
            'help',
            'wordcount',
            'pagebreak',
            'nonbreaking',
            'directionality',
            'visualchars',
            'quickbars',
          ],
          toolbar_mode: 'wrap',
          toolbar: [
            'undo redo | styles fontfamily fontsize | bold italic underline strikethrough | forecolor backcolor',
            'alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | blockquote hr pagebreak',
            'table tabledelete | link image media charmap | searchreplace preview fullscreen | removeformat help',
          ].join(' | '),
          font_family_formats:
            'Times New Roman=Times New Roman, Times, serif;' +
            'Arial=Arial, Helvetica, sans-serif;' +
            'Be Vietnam Pro=Be Vietnam Pro, sans-serif;' +
            'Georgia=Georgia, serif;' +
            'Tahoma=Tahoma, Geneva, sans-serif;' +
            'Verdana=Verdana, Geneva, sans-serif;' +
            'Courier New=Courier New, Courier, monospace',
          font_size_formats: '8pt 9pt 10pt 11pt 12pt 14pt 16pt 18pt 20pt 24pt 28pt 32pt 36pt 48pt',
          style_formats: [
            { title: 'Tiêu đề 1', format: 'h1' },
            { title: 'Tiêu đề 2', format: 'h2' },
            { title: 'Tiêu đề 3', format: 'h3' },
            { title: 'Đoạn văn', format: 'p' },
            { title: 'Trích dẫn', format: 'blockquote' },
          ],
          line_height_formats: '1 1.15 1.5 1.75 2 2.5 3',
          content_style: `
            @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap');
            body {
              font-family: 'Times New Roman', Times, serif;
              font-size: 13pt;
              line-height: 1.5;
              color: #111;
              max-width: 210mm;
              margin: 16px auto;
              padding: 20mm 18mm;
              background: #fff;
              box-shadow: 0 0 0 1px #e2e8f0;
              min-height: 297mm;
            }
            h1, h2, h3 { color: #1e3a8a; font-family: 'Times New Roman', Times, serif; }
            table { border-collapse: collapse; width: 100%; }
            table td, table th { border: 1px solid #333; padding: 6px 8px; }
            table th { background: #eef4ff; }
          `,
          paste_data_images: true,
          paste_merge_formats: true,
          paste_webkit_styles: 'all',
          entity_encoding: 'raw',
          encoding: 'xml',
          browser_spellcheck: true,
          contextmenu: 'link table lists',
          quickbars_selection_toolbar: 'bold italic underline | forecolor backcolor | quicklink blockquote',
          quickbars_insert_toolbar: false,
          table_toolbar:
            'tableprops tabledelete | tableinsertrowbefore tableinsertrowafter tabledeleterow | tableinsertcolbefore tableinsertcolafter tabledeletecol',
          image_title: true,
          automatic_uploads: false,
          file_picker_types: 'image',
          file_picker_callback: (cb) => {
            const input = document.createElement('input')
            input.type = 'file'
            input.accept = 'image/*'
            input.onchange = () => {
              const file = input.files?.[0]
              if (!file) return
              const reader = new FileReader()
              reader.onload = () => cb(String(reader.result), { title: file.name })
              reader.readAsDataURL(file)
            }
            input.click()
          },
          setup: (editor) => {
            editor.on('init', () => {
              editor.getBody().style.overflowY = 'auto'
            })
          },
        }}
      />
    </div>
  )
}

export function isHtmlContent(text = '') {
  return /<\/?(p|h[1-6]|ul|ol|li|table|div|br|strong|em|span)\b/i.test(text)
}

export async function markdownToHtml(markdown) {
  return marked.parse(markdown || '', { async: false })
}
