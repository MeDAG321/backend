const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Middleware: JWT doğrulama
const authenticateToken = require('../middleware/auth');

// Multer storage configuration
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadDir = path.join(__dirname, '..', 'uploads');
        
        // Klasör yoksa oluştur
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        
        cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
        // Benzersiz dosya adı oluştur
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        cb(null, 'product-' + uniqueSuffix + ext);
    }
});

// File filter
const fileFilter = (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Sadece resim dosyaları yüklenebilir (JPEG, PNG, WEBP)'), false);
    }
};

// Multer upload configuration
const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 // 5MB default
    }
});

// POST /api/upload - Resim yükle (Protected)
router.post('/', authenticateToken, upload.single('image'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                error: 'Resim dosyası bulunamadı'
            });
        }

        // Dosya yolu
        const imagePath = `uploads/${req.file.filename}`;

        res.json({
            success: true,
            message: 'Resim başarıyla yüklendi',
            data: {
                filename: req.file.filename,
                path: imagePath,
                url: `${req.protocol}://${req.get('host')}/${imagePath}`,
                size: req.file.size,
                mimetype: req.file.mimetype
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Resim yüklenirken hata oluştu'
        });
    }
});

// POST /api/upload/multiple - Çoklu resim yükle (Protected)
router.post('/multiple', authenticateToken, upload.array('images', 10), (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Resim dosyası bulunamadı'
            });
        }

        const uploadedFiles = req.files.map(file => ({
            filename: file.filename,
            path: `uploads/${file.filename}`,
            url: `${req.protocol}://${req.get('host')}/uploads/${file.filename}`,
            size: file.size,
            mimetype: file.mimetype
        }));

        res.json({
            success: true,
            message: `${req.files.length} resim başarıyla yüklendi`,
            data: uploadedFiles
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Resimler yüklenirken hata oluştu'
        });
    }
});

// DELETE /api/upload/:filename - Resim sil (Protected)
router.delete('/:filename', authenticateToken, (req, res) => {
    try {
        const filename = req.params.filename;
        const filePath = path.join(__dirname, '..', 'uploads', filename);
        
        // Dosya var mı kontrol et
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                error: 'Dosya bulunamadı'
            });
        }
        
        // Dosyayı sil
        fs.unlinkSync(filePath);
        
        res.json({
            success: true,
            message: 'Resim başarıyla silindi',
            data: { filename }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Resim silinirken hata oluştu'
        });
    }
});

// Error handler for multer
router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'Dosya boyutu çok büyük (max 5MB)'
            });
        }
        return res.status(400).json({
            success: false,
            error: error.message
        });
    }
    
    if (error) {
        return res.status(400).json({
            success: false,
            error: error.message
        });
    }
    
    next();
});

module.exports = router;
