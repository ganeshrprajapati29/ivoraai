// Files (profile photos, Ivora's voice clips, speech recordings) live on the VPS disk.
// Docker mounts a persistent volume at UPLOAD_DIR; they're served publicly under /media.
const fs = require('fs');
const path = require('path');

const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
for (const d of ['avatars', 'tts', 'speech', 'downloads']) fs.mkdirSync(path.join(UPLOAD_DIR, d), { recursive: true });

function filePath(...parts) {
  return path.join(UPLOAD_DIR, ...parts);
}

function publicUrl(...parts) {
  return '/media/' + parts.map(encodeURIComponent).join('/');
}

module.exports = { UPLOAD_DIR, filePath, publicUrl };
