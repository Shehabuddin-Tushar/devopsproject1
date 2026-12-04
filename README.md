# ecommerce-devops1

A starter full-stack e-commerce application:
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: MySQL
- Authentication: bcrypt + JWT
- Payment: demo/simulated payment (no real money is charged)

## Requirements
Node.js 18+, npm, and MySQL 8+.

## 1. Create the database
Run `database/schema.sql` in MySQL. It creates the `ecommerce_devops1` database, tables, and sample products.

## 2. Configure and run the backend
```bash
cd backend
cp .env.example .env
# Edit .env with your MySQL username/password and a long JWT_SECRET
npm install
npm run dev
```
The API runs at http://localhost:5000. Health check: http://localhost:5000/api/health

## 3. Run the frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite (normally http://localhost:5173).

## Demo flow
1. Register an account.
2. Sign in.
3. Browse products and add them to cart.
4. Open Cart, continue to Checkout, and place an order.
5. The Payment page lets you simulate a successful payment.

## Notes
- This is a learning/starter project, not a production-ready store.
- Payment is simulated. Do not enter real card details.
- Before production, add rate limiting, email verification, password reset, CSRF strategy if using cookies, robust logging, tests, inventory reservation, shipping/tax rules, and a real payment provider's server-side integration.
- Never commit `.env` or real secrets.
