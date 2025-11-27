const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const fs = require('fs').promises;
const path = require('path');

const PRODUCTS_FILE = path.join(__dirname, '..', 'data', 'products.json');
const ADMINS_FILE = path.join(__dirname, '..', 'data', 'admins.json');

// Middleware: JWT doğrulama
const authenticateToken = require('../middleware/auth');

// Helper: Read products
async function readProducts() {
    try {
        const data = await fs.readFile(PRODUCTS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
}

// Helper: Write products
async function writeProducts(products) {
    try {
        await fs.writeFile(PRODUCTS_FILE, JSON.stringify(products, null, 2), 'utf8');
        return true;
    } catch (error) {
        return false;
    }
}

// Helper: Read admins
async function readAdmins() {
    try {
        const data = await fs.readFile(ADMINS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
}

// POST /api/admin/login - Admin girişi
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        if (!username || !password) {
            return res.status(400).json({
                success: false,
                error: 'Kullanıcı adı ve şifre gerekli'
            });
        }
        
        // Admin bilgileri (env'den veya default)
        const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
        const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
        const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';
        
        // Basit doğrulama
        if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
            // JWT token oluştur
            const token = jwt.sign(
                { username, role: 'admin' },
                JWT_SECRET,
                { expiresIn: '24h' }
            );
            
            res.json({
                success: true,
                message: 'Giriş başarılı',
                token,
                user: {
                    username,
                    role: 'admin'
                }
            });
        } else {
            res.status(401).json({
                success: false,
                error: 'Kullanıcı adı veya şifre hatalı'
            });
        }
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            error: 'Giriş yapılırken hata oluştu'
        });
    }
});

// POST /api/admin/products - Yeni ürün ekle (Protected)
router.post('/products', authenticateToken, async (req, res) => {
    try {
        const products = await readProducts();
        
        // Yeni ID oluştur
        const newId = products.length > 0 
            ? Math.max(...products.map(p => p.id)) + 1 
            : 1;
        
        const priceValue = parseFloat(req.body.price);
        console.log('[DEBUG] Price input:', req.body.price, 'Type:', typeof req.body.price);
        console.log('[DEBUG] Parsed price:', priceValue, 'Type:', typeof priceValue);

        const newProduct = {
            id: newId,
            name: req.body.name,
            brand: req.body.brand,
            category: req.body.category,
            price: priceValue,
            image: req.body.image || 'images/default.webp',
            inStock: req.body.inStock === true || req.body.inStock === 'true',
            description: req.body.description || '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        console.log('[DEBUG] Product price in object:', newProduct.price, 'Type:', typeof newProduct.price);
        
        products.push(newProduct);
        await writeProducts(products);
        
        res.status(201).json({
            success: true,
            message: 'Ürün başarıyla eklendi',
            data: newProduct
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Ürün eklenirken hata oluştu'
        });
    }
});

// PUT /api/admin/products/:id - Ürün güncelle (Protected)
router.put('/products/:id', authenticateToken, async (req, res) => {
    try {
        const products = await readProducts();
        const index = products.findIndex(p => p.id === parseInt(req.params.id));
        
        if (index === -1) {
            return res.status(404).json({
                success: false,
                error: 'Ürün bulunamadı'
            });
        }
        
        // Ürünü güncelle
        products[index] = {
            ...products[index],
            name: req.body.name || products[index].name,
            brand: req.body.brand || products[index].brand,
            category: req.body.category || products[index].category,
            price: req.body.price !== undefined ? parseFloat(req.body.price) : products[index].price,
            image: req.body.image || products[index].image,
            inStock: req.body.inStock !== undefined
                ? (req.body.inStock === true || req.body.inStock === 'true')
                : products[index].inStock,
            description: req.body.description !== undefined ? req.body.description : products[index].description,
            updatedAt: new Date().toISOString()
        };
        
        await writeProducts(products);
        
        res.json({
            success: true,
            message: 'Ürün başarıyla güncellendi',
            data: products[index]
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Ürün güncellenirken hata oluştu'
        });
    }
});

// DELETE /api/admin/products/:id - Ürün sil (Protected)
router.delete('/products/:id', authenticateToken, async (req, res) => {
    try {
        const products = await readProducts();
        const index = products.findIndex(p => p.id === parseInt(req.params.id));
        
        if (index === -1) {
            return res.status(404).json({
                success: false,
                error: 'Ürün bulunamadı'
            });
        }
        
        const deletedProduct = products[index];
        products.splice(index, 1);
        await writeProducts(products);
        
        res.json({
            success: true,
            message: 'Ürün başarıyla silindi',
            data: deletedProduct
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: 'Ürün silinirken hata oluştu'
        });
    }
});

// GET /api/admin/verify - Token doğrulama (Protected)
router.get('/verify', authenticateToken, (req, res) => {
    res.json({
        success: true,
        message: 'Token geçerli',
        user: req.user
    });
});

// ===== KATEGORİ YÖNETİMİ =====
// GET /api/admin/categories - Tüm kategorileri getir
router.get('/categories', authenticateToken, async (req, res) => {
    try {
        const products = await readProducts();
        
        // Count products by category
        const categoryCounts = {};
        products.forEach(product => {
            if (!categoryCounts[product.category]) {
                categoryCounts[product.category] = 0;
            }
            categoryCounts[product.category]++;
        });
        
        // Convert to array
        const categories = Object.keys(categoryCounts).map(code => ({
            code,
            count: categoryCounts[code]
        }));
        
        res.json({
            success: true,
            data: categories
        });
    } catch (error) {
        console.error('Error getting categories:', error);
        res.status(500).json({
            success: false,
            error: 'Kategoriler alınırken hata oluştu'
        });
    }
});

// Update category (rename category code in all products)
router.put('/categories/:code', authenticateToken, async (req, res) => {
    try {
        const { code } = req.params;
        const { newCode } = req.body;
        
        if (!newCode) {
            return res.status(400).json({
                success: false,
                error: 'Yeni kategori kodu gerekli'
            });
        }
        
        const products = await readProducts();
        
        // Update all products with this category
        let updated = 0;
        products.forEach(product => {
            if (product.category === code) {
                product.category = newCode;
                updated++;
            }
        });
        
        await writeProducts(products);
        
        res.json({
            success: true,
            message: `${updated} ürün güncellendi`,
            data: { updated }
        });
    } catch (error) {
        console.error('Error updating category:', error);
        res.status(500).json({
            success: false,
            error: 'Kategori güncellenirken hata oluştu'
        });
    }
});

// Delete category (only if no products use it)
router.delete('/categories/:code', authenticateToken, async (req, res) => {
    try {
        const { code } = req.params;
        const products = await readProducts();
        
        // Check if any products use this category
        const productsWithCategory = products.filter(p => p.category === code);
        
        if (productsWithCategory.length > 0) {
            return res.status(400).json({
                success: false,
                error: `Bu kategoride ${productsWithCategory.length} ürün var`
            });
        }
        
        res.json({
            success: true,
            message: 'Kategori silindi'
        });
    } catch (error) {
        console.error('Error deleting category:', error);
        res.status(500).json({
            success: false,
            error: 'Kategori silinirken hata oluştu'
        });
    }
});

// Get all brands with product counts
router.get('/brands', authenticateToken, async (req, res) => {
    try {
        const products = await readProducts();
        
        // Count products by brand
        const brandCounts = {};
        products.forEach(product => {
            if (!brandCounts[product.brand]) {
                brandCounts[product.brand] = 0;
            }
            brandCounts[product.brand]++;
        });
        
        // Convert to array
        const brands = Object.keys(brandCounts).map(name => ({
            name,
            count: brandCounts[name]
        }));
        
        res.json({
            success: true,
            data: brands
        });
    } catch (error) {
        console.error('Error getting brands:', error);
        res.status(500).json({
            success: false,
            error: 'Markalar alınırken hata oluştu'
        });
    }
});

// Update brand (rename brand in all products)
router.put('/brands/:name', authenticateToken, async (req, res) => {
    try {
        const { name } = req.params;
        const { newName } = req.body;
        
        if (!newName) {
            return res.status(400).json({
                success: false,
                error: 'Yeni marka adı gerekli'
            });
        }
        
        const products = await readProducts();
        
        // Update all products with this brand
        let updated = 0;
        products.forEach(product => {
            if (product.brand === name) {
                product.brand = newName;
                updated++;
            }
        });
        
        await writeProducts(products);
        
        res.json({
            success: true,
            message: `${updated} ürün güncellendi`,
            data: { updated }
        });
    } catch (error) {
        console.error('Error updating brand:', error);
        res.status(500).json({
            success: false,
            error: 'Marka güncellenirken hata oluştu'
        });
    }
});

// Delete brand (only if no products use it)
router.delete('/brands/:name', authenticateToken, async (req, res) => {
    try {
        const { name } = req.params;
        const products = await readProducts();
        
        // Check if any products use this brand
        const productsWithBrand = products.filter(p => p.brand === name);
        
        if (productsWithBrand.length > 0) {
            return res.status(400).json({
                success: false,
                error: `Bu markada ${productsWithBrand.length} ürün var`
            });
        }
        
        res.json({
            success: true,
            message: 'Marka silindi'
        });
    } catch (error) {
        console.error('Error deleting brand:', error);
        res.status(500).json({
            success: false,
            error: 'Marka silinirken hata oluştu'
        });
    }
});

module.exports = router;
