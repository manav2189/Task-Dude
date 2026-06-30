const fs = require('fs');
let content = fs.readFileSync('src/components/Login.tsx', 'utf8');
content = content.replace(/bg-\[#1A1E24\]/g, 'bg-[var(--border-subtle)]');
fs.writeFileSync('src/components/Login.tsx', content, 'utf8');
