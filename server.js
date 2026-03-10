require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2');
const jwt = require('jsonwebtoken');
const midtransClient = require('midtrans-client');

// ==========================================
// 1. INISIALISASI EXPRESS & MIDDLEWARE
// ==========================================
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const SECRET_KEY = process.env.JWT_SECRET || 'Z_STORE_RAHASIA_NEGARA';

// ==========================================
// 2. KONEKSI DATABASE (Pindah ke Atas)
// ==========================================
const db = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME
});

db.connect(err => {
    if (err) {
        console.error('Koneksi Database Gagal: ' + err.stack);
        return;
    }
    console.log('✅ Terhubung ke MySQL (Z_store DB)');
});

// ==========================================
// 3. INISIALISASI MIDTRANS
// ==========================================
let snap = new midtransClient.Snap({
    isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
    serverKey: process.env.MIDTRANS_SERVER_KEY,
    clientKey: process.env.MIDTRANS_CLIENT_KEY
});

// ==========================================
// 4. MIDDLEWARE KEAMANAN (UNTUK ADMIN)
// ==========================================
const verifyToken = (req, res, next) => {
    const token = req.headers['authorization'];
    if (!token) return res.status(403).json({ success: false, message: "Akses ditolak! Token tidak ada." });
    
    jwt.verify(token, SECRET_KEY, (err, decoded) => {
        if (err) return res.status(401).json({ success: false, message: "Sesi habis atau token tidak valid, silakan login lagi" });
        req.adminId = decoded.id;
        next();
    });
};

// ==========================================
// 5. API UNTUK HALAMAN PEMBELI (FRONTEND)
// ==========================================

app.get('/api/products/:game', (req, res) => {
    const game = req.params.game;
    const formattedGame = game.replace('-', ' '); 

    db.query('SELECT * FROM products WHERE game_name LIKE ? AND status = "active"', [`%${formattedGame}%`], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.post('/api/checkout', (req, res) => {
    const { user_game_id, zone_id, product_name, amount, whatsapp } = req.body;
    const order_id = 'ORD-' + Math.floor(Math.random() * 1000000);

    const query = 'INSERT INTO orders (order_id, user_game_id, zone_id, product_name, amount, whatsapp) VALUES (?, ?, ?, ?, ?, ?)';
    db.query(query, [order_id, user_game_id, zone_id, product_name, amount, whatsapp], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, order_id, message: 'Pesanan berhasil dibuat.' });
    });
});

app.post('/midtrans-checkout', async (req, res) => {
    try {
        const { amount, customer_name, customer_email, item_name } = req.body;

        let parameter = {
            "transaction_details": {
                "order_id": "ZSTORE-" + Date.now(),
                "gross_amount": amount
            },
            "customer_details": {
                "first_name": customer_name,
                "email": customer_email || "pelanggan@zstore.com"
            },
            "enabled_payments": ["gopay", "shopeepay", "other_qris", "echannel", "bca_va", "bni_va", "bri_va"]
        };

        const transaction = await snap.createTransaction(parameter);
        res.json({ token: transaction.token });
        
    } catch (error) {
        console.error("Midtrans Error:", error.message);
        res.status(500).json({ message: error.message });
    }
});

// ==========================================
// 6. API UNTUK ADMIN (DASHBOARD)
// ==========================================

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;

    // Login menggunakan data dari file .env
    if (username === process.env.ADMIN_USER && password === process.env.ADMIN_PASS) {
        const token = jwt.sign({ role: 'admin' }, SECRET_KEY, { expiresIn: '1h' });
        res.json({ token });
    } else {
        res.status(401).json({ message: 'Username atau Password Salah!' });
    }
});

app.get('/api/admin/orders', verifyToken, (req, res) => {
    db.query('SELECT * FROM orders ORDER BY created_at DESC', (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.put('/api/admin/orders/:id/status', verifyToken, (req, res) => {
    const { status } = req.body;
    db.query('UPDATE orders SET status = ? WHERE id = ?', [status, req.params.id], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, message: 'Status pesanan diupdate!' });
    });
});

app.post('/api/admin/products', verifyToken, (req, res) => {
    const { game_name, item_name, category, price } = req.body;
    db.query('INSERT INTO products (game_name, item_name, category, price) VALUES (?, ?, ?, ?)', 
    [game_name, item_name, category, price], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, message: 'Produk berhasil ditambahkan!' });
    });
});

// ==========================================
// JALANKAN SERVER
// ==========================================
app.listen(PORT, () => {
    console.log(`🚀 Server Backend berjalan lancar di port ${PORT}`);
});