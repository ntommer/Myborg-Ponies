const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

// --- Configuration ---
const DATA_DIR = path.join(__dirname, 'data');
const IMAGES_DIR = path.join(__dirname, 'images');
const DEFAULT_PASSWORD = 'myborg-admin-2026';

// Active sessions (in-memory, token -> expiry)
const sessions = new Map();
const SESSION_DURATION = 24 * 60 * 60 * 1000; // 24 hours

// --- Middleware ---
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(__dirname));

// --- Auth Helpers ---
function generateToken() {
    return crypto.randomBytes(32).toString('hex');
}

function getAdminPassword() {
    // Check env var first, then config file, then default
    if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
    const configPath = path.join(DATA_DIR, 'admin-config.json');
    if (fs.existsSync(configPath)) {
        try {
            const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
            if (config.password) return config.password;
        } catch (e) { /* use default */ }
    }
    return DEFAULT_PASSWORD;
}

function requireAuth(req, res, next) {
    const token = req.headers['x-admin-token'];
    if (!token || !sessions.has(token)) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    const expiry = sessions.get(token);
    if (Date.now() > expiry) {
        sessions.delete(token);
        return res.status(401).json({ error: 'Session expired' });
    }
    next();
}

// --- Data Helpers ---
function readJSON(filename) {
    const filepath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filepath)) return null;
    return JSON.parse(fs.readFileSync(filepath, 'utf8'));
}

function writeJSON(filename, data) {
    const filepath = path.join(DATA_DIR, filename);
    fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf8');
}

// --- File Upload Config ---
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadType = req.params.type || 'general';
        let uploadDir;
        switch (uploadType) {
            case 'characters': uploadDir = path.join(IMAGES_DIR, 'characters'); break;
            case 'gallery': uploadDir = path.join(IMAGES_DIR, 'gallery'); break;
            case 'merch': uploadDir = path.join(IMAGES_DIR, 'merch'); break;
            case 'hero': uploadDir = IMAGES_DIR; break;
            default: uploadDir = IMAGES_DIR;
        }
        fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        const ext = path.extname(file.originalname);
        const safeName = file.originalname
            .replace(ext, '')
            .replace(/[^a-zA-Z0-9-_]/g, '-')
            .toLowerCase();
        cb(null, safeName + '-' + Date.now() + ext);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: function (req, file, cb) {
        const allowedTypes = /jpeg|jpg|png|gif|webp|svg/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        if (extname && mimetype) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// =============================================
// PUBLIC API ROUTES (for the main site)
// =============================================

app.get('/api/characters', (req, res) => {
    res.json(readJSON('characters.json') || []);
});

app.get('/api/stories', (req, res) => {
    res.json(readJSON('stories.json') || []);
});

app.get('/api/gallery', (req, res) => {
    res.json(readJSON('gallery.json') || []);
});

app.get('/api/merch', (req, res) => {
    res.json(readJSON('merch.json') || []);
});

app.get('/api/site-config', (req, res) => {
    res.json(readJSON('site-config.json') || {});
});

// =============================================
// ADMIN AUTH ROUTES
// =============================================

app.post('/api/admin/login', (req, res) => {
    const { password } = req.body;
    if (password === getAdminPassword()) {
        const token = generateToken();
        sessions.set(token, Date.now() + SESSION_DURATION);
        res.json({ token });
    } else {
        res.status(401).json({ error: 'Invalid password' });
    }
});

app.post('/api/admin/logout', requireAuth, (req, res) => {
    const token = req.headers['x-admin-token'];
    sessions.delete(token);
    res.json({ success: true });
});

app.post('/api/admin/change-password', requireAuth, (req, res) => {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    writeJSON('admin-config.json', { password: newPassword });
    res.json({ success: true });
});

// =============================================
// ADMIN API ROUTES (protected)
// =============================================

// --- Image Upload ---
app.post('/api/admin/upload/:type', requireAuth, upload.single('image'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }
    const relativePath = path.relative(__dirname, req.file.path).replace(/\\/g, '/');
    res.json({
        success: true,
        path: relativePath,
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size
    });
});

// --- Characters CRUD ---
app.get('/api/admin/characters', requireAuth, (req, res) => {
    res.json(readJSON('characters.json') || []);
});

app.put('/api/admin/characters', requireAuth, (req, res) => {
    writeJSON('characters.json', req.body);
    res.json({ success: true });
});

app.post('/api/admin/characters', requireAuth, (req, res) => {
    const characters = readJSON('characters.json') || [];
    const newChar = req.body;
    newChar.id = newChar.id || newChar.name.toLowerCase().replace(/\s+/g, '-');
    characters.push(newChar);
    writeJSON('characters.json', characters);
    res.json({ success: true, character: newChar });
});

app.put('/api/admin/characters/:id', requireAuth, (req, res) => {
    const characters = readJSON('characters.json') || [];
    const idx = characters.findIndex(c => c.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Character not found' });
    characters[idx] = { ...characters[idx], ...req.body };
    writeJSON('characters.json', characters);
    res.json({ success: true, character: characters[idx] });
});

app.delete('/api/admin/characters/:id', requireAuth, (req, res) => {
    let characters = readJSON('characters.json') || [];
    characters = characters.filter(c => c.id !== req.params.id);
    writeJSON('characters.json', characters);
    res.json({ success: true });
});

// --- Stories CRUD ---
app.get('/api/admin/stories', requireAuth, (req, res) => {
    res.json(readJSON('stories.json') || []);
});

app.post('/api/admin/stories', requireAuth, (req, res) => {
    const stories = readJSON('stories.json') || [];
    const newStory = req.body;
    newStory.id = newStory.id || newStory.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    stories.push(newStory);
    writeJSON('stories.json', stories);
    res.json({ success: true, story: newStory });
});

app.put('/api/admin/stories/:id', requireAuth, (req, res) => {
    const stories = readJSON('stories.json') || [];
    const idx = stories.findIndex(s => s.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Story not found' });
    stories[idx] = { ...stories[idx], ...req.body };
    writeJSON('stories.json', stories);
    res.json({ success: true, story: stories[idx] });
});

app.delete('/api/admin/stories/:id', requireAuth, (req, res) => {
    let stories = readJSON('stories.json') || [];
    stories = stories.filter(s => s.id !== req.params.id);
    writeJSON('stories.json', stories);
    res.json({ success: true });
});

// --- Gallery CRUD ---
app.get('/api/admin/gallery', requireAuth, (req, res) => {
    res.json(readJSON('gallery.json') || []);
});

app.post('/api/admin/gallery', requireAuth, (req, res) => {
    const gallery = readJSON('gallery.json') || [];
    const newItem = req.body;
    newItem.id = String(Date.now());
    gallery.push(newItem);
    writeJSON('gallery.json', gallery);
    res.json({ success: true, item: newItem });
});

app.put('/api/admin/gallery/:id', requireAuth, (req, res) => {
    const gallery = readJSON('gallery.json') || [];
    const idx = gallery.findIndex(g => g.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Gallery item not found' });
    gallery[idx] = { ...gallery[idx], ...req.body };
    writeJSON('gallery.json', gallery);
    res.json({ success: true, item: gallery[idx] });
});

app.delete('/api/admin/gallery/:id', requireAuth, (req, res) => {
    let gallery = readJSON('gallery.json') || [];
    gallery = gallery.filter(g => g.id !== req.params.id);
    writeJSON('gallery.json', gallery);
    res.json({ success: true });
});

// --- Merch CRUD ---
app.get('/api/admin/merch', requireAuth, (req, res) => {
    res.json(readJSON('merch.json') || []);
});

app.post('/api/admin/merch', requireAuth, (req, res) => {
    const merch = readJSON('merch.json') || [];
    const newItem = req.body;
    newItem.id = String(Date.now());
    merch.push(newItem);
    writeJSON('merch.json', merch);
    res.json({ success: true, item: newItem });
});

app.put('/api/admin/merch/:id', requireAuth, (req, res) => {
    const merch = readJSON('merch.json') || [];
    const idx = merch.findIndex(m => m.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Merch item not found' });
    merch[idx] = { ...merch[idx], ...req.body };
    writeJSON('merch.json', merch);
    res.json({ success: true, item: merch[idx] });
});

app.delete('/api/admin/merch/:id', requireAuth, (req, res) => {
    let merch = readJSON('merch.json') || [];
    merch = merch.filter(m => m.id !== req.params.id);
    writeJSON('merch.json', merch);
    res.json({ success: true });
});

// --- Site Config ---
app.get('/api/admin/site-config', requireAuth, (req, res) => {
    res.json(readJSON('site-config.json') || {});
});

app.put('/api/admin/site-config', requireAuth, (req, res) => {
    writeJSON('site-config.json', req.body);
    res.json({ success: true });
});

app.patch('/api/admin/site-config/:section', requireAuth, (req, res) => {
    const config = readJSON('site-config.json') || {};
    config[req.params.section] = req.body;
    writeJSON('site-config.json', config);
    res.json({ success: true });
});

// --- Start Server ---
app.listen(PORT, () => {
    console.log(`\n  MYBORG PONIES Server`);
    console.log(`  ====================`);
    console.log(`  Main site:    http://localhost:${PORT}`);
    console.log(`  Admin panel:  http://localhost:${PORT}/admin.html`);
    console.log(`  Default pass: ${DEFAULT_PASSWORD}`);
    console.log(`  (Change via ADMIN_PASSWORD env var or admin panel)\n`);
});
