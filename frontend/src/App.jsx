import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { ShoppingBag, Search, UserRound, LogOut, Plus, Minus, Trash2, ArrowRight, PackageCheck } from 'lucide-react';
import api from './api';

const AuthContext = createContext(null);
const CartContext = createContext(null);
const money = (n) => `৳${Number(n || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 })}`;

function useAuth() { return useContext(AuthContext); }
function useCart() { return useContext(CartContext); }

function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  });
  const [cart, setCart] = useState({ items: [], total: 0 });
  const [loadingCart, setLoadingCart] = useState(false);

  const refreshCart = async () => {
    if (!localStorage.getItem('token')) { setCart({ items: [], total: 0 }); return; }
    setLoadingCart(true);
    try { const { data } = await api.get('/cart'); setCart(data); }
    catch { setCart({ items: [], total: 0 }); }
    finally { setLoadingCart(false); }
  };

  useEffect(() => { refreshCart(); }, [user]);

  const authValue = useMemo(() => ({
    user,
    login: (data) => {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
    },
    logout: () => {
      localStorage.removeItem('token'); localStorage.removeItem('user');
      setUser(null); setCart({ items: [], total: 0 });
    }
  }), [user]);

  const cartValue = { cart, loadingCart, refreshCart };
  return <AuthContext.Provider value={authValue}><CartContext.Provider value={cartValue}>
    <Header />
    <main className="container">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/products/:id" element={<ProductDetails />} />
        <Route path="/signin" element={<AuthPage mode="signin" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/payment/:id" element={<PaymentPage />} />
        <Route path="/success/:id" element={<SuccessPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </main>
    <Footer />
  </CartContext.Provider></AuthContext.Provider>;
}

function Header() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  return <header className="header"><div className="header-inner">
    <Link to="/" className="brand"><span className="brand-mark"><ShoppingBag size={20}/></span> DevShop</Link>
    <nav><NavLink to="/">Home</NavLink><a href="/#products">Products</a></nav>
    <div className="header-actions">
      <Link className="icon-link cart-link" to="/cart"><ShoppingBag size={19}/><span>Cart</span>{count > 0 && <b>{count}</b>}</Link>
      {user ? <><span className="welcome">Hi, {user.name.split(' ')[0]}</span><button className="icon-button" onClick={logout} title="Sign out"><LogOut size={18}/></button></> :
        <Link className="signin-link" to="/signin"><UserRound size={18}/> Sign in</Link>}
    </div>
  </div></header>;
}

function Home() {
  const [products, setProducts] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api.get('/products').then(({ data }) => setProducts(data)).catch(() => setError('Could not load products. Check that the backend and database are running.')); }, []);
  const filtered = products.filter(p => p.name.toLowerCase().includes(query.toLowerCase()));
  return <>
    <section className="hero">
      <div className="hero-copy"><span className="eyebrow">EVERYDAY FINDS, MADE SIMPLE</span>
        <h1>Good products.<br/><em>Better everyday.</em></h1>
        <p>Discover thoughtful picks for your life, work and home — all in one place.</p>
        <a href="#products" className="primary-btn">Explore products <ArrowRight size={17}/></a>
      </div>
      <div className="hero-art"><div className="hero-circle"></div><img src="https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=1000" alt="Featured sneakers"/></div>
      <div className="hero-note">CURATED FOR YOU <span>✳</span></div>
    </section>
    <section id="products" className="section">
      <div className="section-heading"><div><span className="eyebrow">THE COLLECTION</span><h2>Explore our products</h2><p>Useful things, selected with care.</p></div>
        <label className="search-box"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search products"/></label>
      </div>
      {error && <div className="alert error">{error}</div>}
      {!products.length && !error ? <p className="muted">Loading products…</p> :
        <div className="product-grid">{filtered.map(p => <ProductCard key={p.id} product={p}/>)}</div>}
      {products.length > 0 && !filtered.length && <p className="empty">No products match your search.</p>}
    </section>
  </>;
}

function ProductCard({ product }) {
  const navigate = useNavigate();
  return <article className="product-card">
    <Link to={`/products/${product.id}`} className="product-image"><img src={product.image_url || 'https://placehold.co/600x500?text=Product'} alt={product.name}/><span>View item <ArrowRight size={14}/></span></Link>
    <div className="product-info"><small>{product.category || 'COLLECTION'}</small><Link to={`/products/${product.id}`}><h3>{product.name}</h3></Link>
      <div className="product-bottom"><strong>{money(product.price)}</strong><button className="round-add" onClick={() => navigate(`/products/${product.id}`)} aria-label="View product"><Plus size={17}/></button></div></div>
  </article>;
}

function ProductDetails() {
  const { id } = useParams(); const { refreshCart } = useCart(); const { user } = useAuth();
  const [product, setProduct] = useState(null); const [quantity, setQuantity] = useState(1); const [message, setMessage] = useState('');
  const navigate = useNavigate();
  useEffect(() => { api.get(`/products/${id}`).then(({ data }) => setProduct(data)).catch(() => setMessage('Product not found.')); }, [id]);
  const add = async () => {
    if (!user) return navigate('/signin');
    try { await api.post('/cart/items', { productId: product.id, quantity }); await refreshCart(); setMessage('Added to your cart.'); }
    catch (e) { setMessage(e.response?.data?.message || 'Could not add this item.'); }
  };
  if (!product) return <p className="muted">{message || 'Loading product…'}</p>;
  return <div className="detail-layout">
    <div className="detail-image"><img src={product.image_url} alt={product.name}/></div>
    <div className="detail-copy"><span className="eyebrow">{product.category || 'DEVSHOP COLLECTION'}</span><h1>{product.name}</h1><div className="detail-price">{money(product.price)}</div>
      <p>{product.description}</p><p className="stock">{product.stock > 0 ? `${product.stock} items available` : 'Out of stock'}</p>
      <div className="quantity"><button onClick={() => setQuantity(q => Math.max(1, q - 1))}><Minus size={16}/></button><b>{quantity}</b><button onClick={() => setQuantity(q => Math.min(product.stock || 1, q + 1))}><Plus size={16}/></button></div>
      <button className="primary-btn wide" disabled={!product.stock} onClick={add}>Add to cart <ShoppingBag size={17}/></button>
      {message && <p className="inline-message">{message}</p>}
    </div>
  </div>;
}

function AuthPage({ mode }) {
  const isSignup = mode === 'signup'; const { login } = useAuth(); const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const change = e => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = async e => {
    e.preventDefault(); setError('');
    if (isSignup && form.password !== form.confirmPassword) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const { data } = await api.post(isSignup ? '/auth/register' : '/auth/login',
        isSignup ? { name: form.name, email: form.email, password: form.password } : { email: form.email, password: form.password });
      login(data); navigate('/');
    } catch (e) { setError(e.response?.data?.message || 'Something went wrong.'); }
    finally { setBusy(false); }
  };
  return <div className="auth-wrap"><form className="auth-card" onSubmit={submit}>
    <span className="eyebrow">{isSignup ? 'JOIN THE COMMUNITY' : 'WELCOME BACK'}</span><h1>{isSignup ? 'Create account' : 'Sign in'}</h1>
    <p className="muted">{isSignup ? 'Create an account to start shopping.' : 'Sign in to continue to your account.'}</p>
    {isSignup && <label>Full name<input name="name" value={form.name} onChange={change} required minLength="2" placeholder="Your name"/></label>}
    <label>Email address<input type="email" name="email" value={form.email} onChange={change} required placeholder="you@example.com"/></label>
    <label>Password<input type="password" name="password" value={form.password} onChange={change} required minLength="8" placeholder="At least 8 characters"/></label>
    {isSignup && <label>Confirm password<input type="password" name="confirmPassword" value={form.confirmPassword} onChange={change} required placeholder="Repeat your password"/></label>}
    {error && <div className="alert error">{error}</div>}
    <button className="primary-btn wide" disabled={busy}>{busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'} <ArrowRight size={17}/></button>
    <p className="auth-switch">{isSignup ? 'Already have an account?' : "Don't have an account?"} <Link to={isSignup ? '/signin' : '/signup'}>{isSignup ? 'Sign in' : 'Sign up'}</Link></p>
  </form></div>;
}

function CartPage() {
  const { cart, refreshCart, loadingCart } = useCart(); const { user } = useAuth();
  const [error, setError] = useState('');
  const update = async (id, quantity) => {
    try { await api.patch(`/cart/items/${id}`, { quantity }); await refreshCart(); }
    catch (e) { setError(e.response?.data?.message || 'Could not update cart.'); }
  };
  const remove = async id => { await api.delete(`/cart/items/${id}`); await refreshCart(); };
  if (!user) return <EmptyState title="Your cart is waiting" text="Sign in to see and manage your shopping cart." link="/signin" label="Sign in"/>;
  if (loadingCart) return <p className="muted">Loading cart…</p>;
  return <section className="section page-section"><span className="eyebrow">YOUR SELECTION</span><h1 className="page-title">Shopping cart</h1>
    {error && <div className="alert error">{error}</div>}
    {!cart.items.length ? <EmptyState title="Your cart is empty" text="Find something you love and add it here." link="/" label="Explore products"/> :
      <div className="cart-layout"><div className="cart-list">{cart.items.map(item => <div className="cart-row" key={item.product_id}>
        <img src={item.image_url} alt={item.name}/><div className="cart-product"><Link to={`/products/${item.product_id}`}><b>{item.name}</b></Link><span>{money(item.price)} each</span>
          <div className="quantity compact"><button onClick={() => update(item.product_id, item.quantity - 1)} disabled={item.quantity <= 1}><Minus size={14}/></button><b>{item.quantity}</b><button onClick={() => update(item.product_id, item.quantity + 1)}><Plus size={14}/></button></div></div>
        <strong>{money(item.line_total)}</strong><button className="remove-btn" onClick={() => remove(item.product_id)} aria-label="Remove"><Trash2 size={17}/></button>
      </div>)}</div><aside className="summary-card"><h3>Order summary</h3><div><span>Subtotal</span><b>{money(cart.total)}</b></div><div><span>Shipping</span><span>Calculated at checkout</span></div><div className="summary-total"><span>Total</span><strong>{money(cart.total)}</strong></div><Link className="primary-btn wide" to="/checkout">Continue to checkout <ArrowRight size={17}/></Link><Link className="back-link" to="/">← Continue shopping</Link></aside></div>}
  </section>;
}

function CheckoutPage() {
  const { user } = useAuth(); const { cart } = useCart(); const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: user?.name || '', phone: '', addressLine: '', city: '', postalCode: '' });
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  if (!user) return <EmptyState title="Sign in to checkout" text="Your account is needed to place an order." link="/signin" label="Sign in"/>;
  if (!cart.items.length) return <EmptyState title="Nothing to checkout" text="Add a product to your cart first." link="/" label="Explore products"/>;
  const change = e => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('');
    try { const { data } = await api.post('/orders', form); navigate(`/payment/${data.orderId}`, { state: { total: data.total } }); }
    catch (e) { setError(e.response?.data?.message || 'Could not create order.'); }
    finally { setBusy(false); }
  };
  return <section className="section page-section"><span className="eyebrow">ALMOST THERE</span><h1 className="page-title">Checkout</h1>
    <div className="checkout-layout"><form className="checkout-form" onSubmit={submit}><h2>Shipping information</h2>
      <div className="form-grid"><label>Full name<input name="fullName" value={form.fullName} onChange={change} required/></label><label>Phone number<input name="phone" value={form.phone} onChange={change} required/></label>
        <label className="full-field">Street address<input name="addressLine" value={form.addressLine} onChange={change} required placeholder="House, road, area"/></label>
        <label>City<input name="city" value={form.city} onChange={change} required/></label><label>Postal code<input name="postalCode" value={form.postalCode} onChange={change}/></label></div>
      {error && <div className="alert error">{error}</div>}<button className="primary-btn" disabled={busy}>{busy ? 'Placing order…' : 'Place order'} <ArrowRight size={17}/></button>
    </form><aside className="summary-card"><h3>Your order</h3>{cart.items.map(i => <div key={i.product_id}><span>{i.name} × {i.quantity}</span><b>{money(i.line_total)}</b></div>)}<div className="summary-total"><span>Total</span><strong>{money(cart.total)}</strong></div></aside></div>
  </section>;
}

function PaymentPage() {
  const { id } = useParams(); const navigate = useNavigate(); const [method, setMethod] = useState('demo_card');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [total, setTotal] = useState(null);
  useEffect(() => { api.get('/orders/mine').then(({ data }) => { const order = data.find(o => String(o.id) === id); if (order) setTotal(order.total); }).catch(() => {}); }, [id]);
  const pay = async () => {
    setBusy(true); setError('');
    try { await api.post(`/orders/${id}/pay`, { method }); navigate(`/success/${id}`); }
    catch (e) { setError(e.response?.data?.message || 'Payment could not be completed.'); }
    finally { setBusy(false); }
  };
  return <section className="section page-section narrow"><span className="eyebrow">PAYMENT</span><h1 className="page-title">Complete your order</h1>
    <div className="payment-card"><div className="payment-total"><span>Order #{id}</span><strong>{total === null ? '—' : money(total)}</strong></div>
      <p className="muted">Choose a demo payment method. No real payment will be taken.</p>
      <label className="payment-option"><input type="radio" checked={method === 'demo_card'} onChange={() => setMethod('demo_card')}/> <span><b>Demo card payment</b><small>Simulates a successful payment</small></span></label>
      <label className="payment-option"><input type="radio" checked={method === 'cash_on_delivery'} onChange={() => setMethod('cash_on_delivery')}/> <span><b>Cash on delivery</b><small>Payment remains pending until collected</small></span></label>
      {error && <div className="alert error">{error}</div>}<button className="primary-btn wide" onClick={pay} disabled={busy}>{busy ? 'Processing…' : 'Confirm payment'} <ArrowRight size={17}/></button>
    </div>
  </section>;
}

function SuccessPage() {
  const { id } = useParams();
  return <div className="success-wrap"><div className="success-icon"><PackageCheck size={38}/></div><span className="eyebrow">ORDER RECEIVED</span><h1>Thank you for your order!</h1><p>Your order number is <b>#{id}</b>. You can continue browsing DevShop.</p><Link to="/" className="primary-btn">Back to home <ArrowRight size={17}/></Link></div>;
}
function EmptyState({ title, text, link, label }) { return <div className="empty-state"><ShoppingBag size={35}/><h2>{title}</h2><p>{text}</p><Link className="primary-btn" to={link}>{label} <ArrowRight size={16}/></Link></div>; }
function NotFound() { return <EmptyState title="Page not found" text="The page you are looking for does not exist." link="/" label="Go home"/>; }
function Footer() { return <footer className="footer"><div className="container footer-inner"><Link to="/" className="brand">✳ DevShop</Link><span>Thoughtful finds for everyday life.</span><small>© {new Date().getFullYear()} DevShop. Learning project.</small></div></footer>; }

export default App;
