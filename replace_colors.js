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

  content = content.replace(/bg-\[#141414\]/g, 'bg-[var(--bg-card)] backdrop-blur-[var(--glass-intensity)]');
  content = content.replace(/border-white\/5/g, 'border-[var(--border-subtle)]');
  content = content.replace(/bg-\[#0F0F0F\]/g, 'bg-[var(--bg-panel)]');
  content = content.replace(/border-white\/10/g, 'border-[var(--border-subtle)]');
  content = content.replace(/border-white\/20/g, 'border-[var(--border-subtle)]');
  
  if (original !== content) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated', file);
  }
});
