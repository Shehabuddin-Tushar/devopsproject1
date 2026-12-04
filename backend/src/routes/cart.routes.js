import { Router } from 'express';
import pool from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
const router = Router();
router.use(requireAuth);

async function getCart(userId) {
  const [cartRows] = await pool.execute('SELECT id FROM carts WHERE user_id = ?', [userId]);
  let cartId = cartRows[0]?.id;
  if (!cartId) {
    const [result] = await pool.execute('INSERT INTO carts (user_id) VALUES (?)', [userId]);
    cartId = result.insertId;
  }
  const [items] = await pool.execute(
    `SELECT ci.product_id, ci.quantity, p.name, p.price, p.image_url, p.stock,
            (ci.quantity * p.price) AS line_total
     FROM cart_items ci JOIN products p ON p.id = ci.product_id
     WHERE ci.cart_id = ? ORDER BY ci.id DESC`, [cartId]
  );
  return { cartId, items, total: items.reduce((sum, item) => sum + item.line_total, 0) };
}

router.get('/', async (req, res, next) => {
  try { res.json(await getCart(req.user.id)); } catch (err) { next(err); }
});

router.post('/items', async (req, res, next) => {
  try {
    const productId = Number(req.body.productId);
    const quantity = Number(req.body.quantity || 1);
    if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ message: 'A valid product and quantity are required.' });
    }
    const [products] = await pool.execute('SELECT id, stock FROM products WHERE id = ?', [productId]);
    if (!products.length) return res.status(404).json({ message: 'Product not found.' });
    if (products[0].stock < quantity) return res.status(400).json({ message: 'Not enough stock available.' });
    const { cartId } = await getCart(req.user.id);
    await pool.execute(
      `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)`,
      [cartId, productId, quantity]
    );
    res.status(201).json(await getCart(req.user.id));
  } catch (err) { next(err); }
});

router.patch('/items/:productId', async (req, res, next) => {
  try {
    const quantity = Number(req.body.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) return res.status(400).json({ message: 'Quantity must be at least 1.' });
    const [cartRows] = await pool.execute('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
    if (!cartRows.length) return res.status(404).json({ message: 'Cart not found.' });
    const [product] = await pool.execute('SELECT stock FROM products WHERE id = ?', [req.params.productId]);
    if (!product.length || product[0].stock < quantity) return res.status(400).json({ message: 'Requested quantity is unavailable.' });
    await pool.execute('UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?',
      [quantity, cartRows[0].id, req.params.productId]);
    res.json(await getCart(req.user.id));
  } catch (err) { next(err); }
});

router.delete('/items/:productId', async (req, res, next) => {
  try {
    const [cartRows] = await pool.execute('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
    if (cartRows.length) await pool.execute('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?',
      [cartRows[0].id, req.params.productId]);
    res.json(await getCart(req.user.id));
  } catch (err) { next(err); }
});

export default router;
