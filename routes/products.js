const express = require('express');
const router = express.Router();
const fs = require('fs').promises;
const path = require('path');

const PRODUCTS_FILE = path.join(__dirname, '..', 'data', 'products.json');

// Helper: Read products from JSON
async function readProducts() {
    try {
        const data = await fs.readFile(PRODUCTS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error reading products:', error);
        return [];
    }
}

// Helper: Write products to JSON
async function writeProducts(products) {
    try {
        await fs.writeFile(PRODUCTS_FILE, JSON.stringify(products, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error('Error writing products:', error);
        return false;
    }
}

// GET /api/products/category/:category - Kategoriye göre ürünler (MUST be before /:id)
router.get('/category/:category', async (req, res) => {
    try {
        const products = await readProducts();
        const filtered = products.filter(p => p.category === req.params.category);

        res.json({
            success: true,
            count: filtered.length,
            data: filtered
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Ürünler yüklenirken hata oluştu'
        });
    }
});

// GET /api/products/brand/:brand - Markaya göre ürünler (MUST be before /:id)
router.get('/brand/:brand', async (req, res) => {
    try {
        const products = await readProducts();
        const filtered = products.filter(p =>
            p.brand.toLowerCase() === req.params.brand.toLowerCase()
        );

        res.json({
            success: true,
            count: filtered.length,
            data: filtered
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Ürünler yüklenirken hata oluştu'
        });
    }
});

// GET /api/products - Tüm ürünleri getir
router.get('/', async (req, res) => {
    try {
        const products = await readProducts();

        // Query parametreleri ile filtreleme
        let filtered = [...products];

        // Kategori filtresi
        if (req.query.category) {
            filtered = filtered.filter(p => p.category === req.query.category);
        }

        // Marka filtresi
        if (req.query.brand) {
            filtered = filtered.filter(p => p.brand.toLowerCase() === req.query.brand.toLowerCase());
        }

        // Fiyat aralığı filtresi
        if (req.query.minPrice) {
            filtered = filtered.filter(p => p.price >= parseInt(req.query.minPrice));
        }
        if (req.query.maxPrice) {
            filtered = filtered.filter(p => p.price <= parseInt(req.query.maxPrice));
        }

        // Stok durumu filtresi
        if (req.query.inStock !== undefined) {
            const inStock = req.query.inStock === 'true';
            filtered = filtered.filter(p => p.inStock === inStock);
        }

        // Arama
        if (req.query.search) {
            const searchTerm = req.query.search.toLowerCase();
            filtered = filtered.filter(p =>
                p.name.toLowerCase().includes(searchTerm) ||
                p.brand.toLowerCase().includes(searchTerm) ||
                p.description?.toLowerCase().includes(searchTerm)
            );
        }

        res.json({
            success: true,
            count: filtered.length,
            data: filtered
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Ürünler yüklenirken hata oluştu'
        });
    }
});

// GET /api/products/:id - Tek ürün detayı
router.get('/:id', async (req, res) => {
    try {
        const products = await readProducts();
        const product = products.find(p => p.id === parseInt(req.params.id));

        if (!product) {
            return res.status(404).json({
                success: false,
                error: 'Ürün bulunamadı'
            });
        }

        res.json({
            success: true,
            data: product
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Ürün yüklenirken hata oluştu'
        });
    }
});

module.exports = router;
