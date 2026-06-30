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

  // text colors
  content = content.replace(/text-white/g, 'text-[var(--text-main)]');
  content = content.replace(/text-gray-200/g, 'text-[var(--text-main)]');
  content = content.replace(/text-gray-300/g, 'text-[var(--text-main)]');
  content = content.replace(/text-gray-400/g, 'text-[var(--text-muted)]');
  content = content.replace(/text-gray-500/g, 'text-[var(--text-muted)]');
  
  // bg colors
  content = content.replace(/bg-white\/5/g, 'bg-[var(--border-subtle)]');
  content = content.replace(/bg-white\/10/g, 'bg-[var(--border-subtle)]');
  
  if (original !== content) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated', file);
  }
});
