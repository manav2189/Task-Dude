const fs = require('fs');
const files = ['src/components/Analysis.tsx', 'src/components/Settings.tsx', 'src/components/Friends.tsx'];

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  content = content.replace(/  const getCardClass = \(\) => {\n    if \(vibe === 'entrepreneur'\) return 'bg-zinc-900 border border-zinc-800';\n    if \(vibe === 'professional'\) return 'bg-white border border-slate-200 shadow-sm';\n    return 'bg-white shadow-sm rounded-2xl'; \/\/ student\n  };\n/g, '');
  fs.writeFileSync(file, content, 'utf8');
});
