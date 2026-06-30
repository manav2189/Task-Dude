const fs = require('fs');
const path = require('path');

const walk = (dir) => {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach((file) => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else {
      if (file.endsWith('.tsx') || file.endsWith('.ts')) {
        results.push(file);
      }
    }
  });
  return results;
};

const files = walk('./src');

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;

  content = content.replace(/bg-white text-black/g, 'bg-[var(--text-main)] text-[var(--bg-base)]');
  content = content.replace(/hover:bg-gray-200/g, 'hover:opacity-80');
  content = content.replace(/shadow-white\/10/g, 'shadow-blue-500/10'); // better shadow
  
  // in Assistant.tsx, we have some bg-white, text-black hardcoded. Let's make it match theme.
  if (file.includes('Assistant.tsx')) {
    content = content.replace(/bg-white/g, 'bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)]');
    content = content.replace(/text-black/g, 'text-[var(--text-main)]');
    content = content.replace(/border-white/g, 'border-[var(--border-subtle)]');
    content = content.replace(/border-gray-100/g, 'border-[var(--border-subtle)]');
    content = content.replace(/border-gray-200/g, 'border-[var(--border-subtle)]');
    content = content.replace(/focus:border-gray-400/g, 'focus:border-blue-500');
    content = content.replace(/bg-gray-200/g, 'bg-[var(--border-subtle)]');
    content = content.replace(/bg-blue-600/g, 'bg-[var(--accent)]');
    content = content.replace(/bg-gray-100/g, 'bg-[var(--bg-panel)]');
  }

  if (original !== content) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated buttons', file);
  }
});
