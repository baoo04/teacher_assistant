const fs = require('fs')
const path = require('path')

const src = path.join(__dirname, '..', 'node_modules', 'tinymce')
const dest = path.join(__dirname, '..', 'public', 'tinymce')
const langSrc = path.join(dest, 'langs')

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true })
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, entry.name)
    const d = path.join(to, entry.name)
    if (entry.isDirectory()) copyDir(s, d)
    else fs.copyFileSync(s, d)
  }
}

if (!fs.existsSync(src)) {
  console.warn('tinymce not installed, skip copy')
  process.exit(0)
}

// Preserve existing vi.js if present
let vi = null
const viPath = path.join(langSrc, 'vi.js')
const viFallback = path.join(__dirname, '..', 'public', 'i18n', 'tinymce-vi.js')
if (fs.existsSync(viPath)) vi = fs.readFileSync(viPath)
else if (fs.existsSync(viFallback)) vi = fs.readFileSync(viFallback)

fs.rmSync(dest, { recursive: true, force: true })
copyDir(src, dest)
fs.mkdirSync(path.join(dest, 'langs'), { recursive: true })
if (vi) fs.writeFileSync(path.join(dest, 'langs', 'vi.js'), vi)

console.log('Copied TinyMCE to public/tinymce')
