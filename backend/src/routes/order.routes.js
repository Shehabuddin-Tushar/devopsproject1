import { Router } from 'express';
import crypto from 'node:crypto';
import pool from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
const router = Router();
router.use(requireAuth);

router.post('/', async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const { fullName, phone, addressLine, city, postalCode } = req.body;
    if (!fullName || !phone || !addressLine || !city) {
      return res.status(400).json({ message: 'Name, phone, address and city are required.' });
    }
    await connection.beginTransaction();
    const [cartRows] = await connection.execute('SELECT id FROM carts WHERE user_id = ?', [req.user.id]);
    if (!cartRows.length) {
      await connection.rollback();
      return res.status(400).json({ message: 'Your cart is empty.' });
    }
    const [items] = await connection.execute(
      `SELECT ci.product_id, ci.quantity, p.name, p.price, p.stock
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = ? FOR UPDATE`, [cartRows[0].id]
    );
    if (!items.length) {
      await connection.rollback();
      return res.status(400).json({ message: 'Your cart is empty.' });
    }
    for (const item of items) {
      if (item.quantity > item.stock) {
        await connection.rollback();
        return res.status(400).json({ message: `${item.name} does not have enough stock.` });
      }
    }
    const total = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
    const [address] = await connection.execute(
      'INSERT INTO addresses (user_id, full_name, phone, address_line, city, postal_code) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, fullName, phone, addressLine, city, postalCode || null]
    );
    const [order] = await connection.execute(
      'INSERT INTO orders (user_id, address_id, total) VALUES (?, ?, ?)', [req.user.id, address.insertId, total]
    );
    for (const item of items) {
      await connection.execute(
        'INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)',
        [order.insertId, item.product_id, item.name, item.price, item.quantity]
      );
      await connection.execute('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.product_id]);
    }
    await connection.execute('DELETE FROM cart_items WHERE cart_id = ?', [cartRows[0].id]);
    await connection.commit();
    res.status(201).json({ orderId: order.insertId, total, status: 'pending' });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally { connection.release(); }
});

router.get('/mine', async (req, res, next) => {
  try {
    const [orders] = await pool.execute(
      'SELECT id, total, status, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]
    );
    res.json(orders);
  } catch (err) { next(err); }
});

router.post('/:id/pay', async (req, res, next) => {
  try {
    const method = ['demo_card', 'cash_on_delivery'].includes(req.body.method) ? req.body.method : null;
    if (!method) return res.status(400).json({ message: 'Choose a supported demo payment method.' });
    const [orders] = await pool.execute('SELECT id, total, status FROM orders WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]);
    if (!orders.length) return res.status(404).json({ message: 'Order not found.' });
    if (orders[0].status === 'paid') return res.json({ message: 'Order is already paid.' });
    const ref = `DEMO-${crypto.randomUUID()}`;
    const status = method === 'cash_on_delivery' ? 'pending' : 'success';
    await pool.execute(
      'INSERT INTO payments (order_id, method, transaction_ref, amount, status) VALUES (?, ?, ?, ?, ?)',
      [orders[0].id, method, ref, orders[0].total, status]
    );
    if (status === 'success') await pool.execute('UPDATE orders SET status = ? WHERE id = ?', ['paid', orders[0].id]);
    res.json({ message: method === 'demo_card' ? 'Demo payment successful.' : 'Cash on delivery selected.',
      transactionRef: ref, paymentStatus: status });
  } catch (err) { next(err); }
});

export default router;
