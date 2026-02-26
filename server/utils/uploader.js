import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// public folder root
const rootPublicDir = path.join(__dirname, '..', '..', 'public');

// disk paths for uploads
const storageRootDisk = path.join(rootPublicDir, 'storage');
const coverDiskDir = path.join(storageRootDisk, 'TourCoverPages');
const albumDiskDir = path.join(storageRootDisk, 'AlbumPics');

// create folders if missing
[storageRootDisk, coverDiskDir, albumDiskDir].forEach((p) => {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
});

// paths used by the frontend
export const coverDirWeb = '/storage/TourCoverPages';
export const albumDirWeb = '/storage/AlbumPics';

// cleans unusual characters from filenames
function safeName(original) {
  const base = path.basename(original);
  return base.replace(/[^a-zA-Z0-9.\-_]/g, '_');
}

// selects where to store each file and how to name it
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'cover') return cb(null, coverDiskDir);
    // 'album' (multi) and 'image' (single replace)
    return cb(null, albumDiskDir);
  },
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${safeName(file.originalname)}`),
});

// upload limits and allowed mime types
const MAX_MB = Number(process.env.UPLOAD_MAX_MB || 10);
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

// multer instance to use in routes
export const upload = multer({
  storage,
  limits: { fileSize: MAX_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED.has(file.mimetype)) {
      return cb(new Error('Only image files are allowed (jpg, png, webp, gif)'));
    }
    cb(null, true);
  },
});
