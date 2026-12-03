import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowDownUp, ArrowLeft, ArrowRight, Check, ChevronDown, Clock3, Globe2, Heart, Leaf, MapPin, Menu as MenuIcon, Minus, Moon, Plus, Search, ShoppingBag, Star, Sun, Trash2, Truck, X } from 'lucide-react'
import { categories, money, products } from './data'
import { api, apiEnabled, apiError } from './api'
import { useTranslation } from 'react-i18next'
import i18n from './i18n.js'
import { motion } from 'framer-motion'

const StoreContext = createContext(null)
const readStored = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
}

function StoreProvider({ children }) {
  const [cart, setCart] = useState(() => readStored('sakura-cart', []))
  const [favorites, setFavorites] = useState(() => readStored('sakura-favorites', []))
  const [user, setUser] = useState(() => readStored('sakura-user', null))
  const [catalog, setCatalog] = useState(() => readStored('sakura-catalog', products))
  const [categoryList, setCategoryList] = useState(() => readStored('sakura-categories', categories))
  const [theme, setTheme] = useState(() => readStored('sakura-theme', 'light'))
  useEffect(() => localStorage.setItem('sakura-cart', JSON.stringify(cart)), [cart])
  useEffect(() => localStorage.setItem('sakura-favorites', JSON.stringify(favorites)), [favorites])
  useEffect(() => localStorage.setItem('sakura-user', JSON.stringify(user)), [user])
  useEffect(() => localStorage.setItem('sakura-catalog', JSON.stringify(catalog)), [catalog])
  useEffect(() => localStorage.setItem('sakura-categories', JSON.stringify(categoryList)), [categoryList])
  useEffect(() => {
    localStorage.setItem('sakura-theme', JSON.stringify(theme))
    document.documentElement.dataset.theme = theme
  }, [theme])
  const add = (product, quantity = 1) => setCart((items) => {
    const foundIndex = items.findIndex((item) => item.id === product.id && (item.price ?? product.price) === product.price && JSON.stringify(item.customization) === JSON.stringify(product.customization))
    if (foundIndex >= 0) return items.map((item, index) => index === foundIndex ? { ...item, quantity: item.quantity + quantity } : item)
    return [...items, { id: product.id, quantity, price: product.price, customization: product.customization }]
  })
  const change = (id, amount) => setCart((items) => items.map((item) => item.id === id ? { ...item, quantity: item.quantity + amount } : item).filter((item) => item.quantity > 0))
  const remove = (id) => setCart((items) => items.filter((item) => item.id !== id))
  const clearCart = () => setCart([])
  const toggleFavorite = (id) => setFavorites((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id])
  const toggleTheme = () => setTheme((value) => value === 'dark' ? 'light' : 'dark')
  const value = { cart, add, change, remove, clearCart, favorites, toggleFavorite, user, setUser, catalog, setCatalog, categoryList, setCategoryList, theme, toggleTheme }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

const useStore = () => useContext(StoreContext)
const cartCount = (cart) => cart.reduce((total, item) => total + item.quantity, 0)
const cartProducts = (cart, catalog) => cart.map((line) => {
  const catalogProduct = catalog.find((item) => item.id === line.id)
  if (!catalogProduct) return null
  const product = line.price ? { ...catalogProduct, price: line.price } : catalogProduct
  return { ...line, product }
}).filter(Boolean)
const subtotalFor = (cart, catalog) => cartProducts(cart, catalog).reduce((total, line) => total + line.product.price * line.quantity, 0)

function Brand({ light = false }) {
  return <Link to="/" className={`brand ${light ? 'brand-light' : ''}`} aria-label="Sakura Food home"><span className="brand-mark">桜</span><span>Sakura<span className="brand-accent"> Food</span><small>TASTE JAPAN, BEAUTIFULLY</small></span></Link>
}

function Header({ onAuth }) {
  const { cart, user, theme, toggleTheme } = useStore()
  const { t } = useTranslation()
  const toggleLanguage = () => {
    const next = i18n.language === 'ja' ? 'en' : 'ja'
    i18n.changeLanguage(next)
    localStorage.setItem('sakura-language', next)
  }
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const submitSearch = (event) => {
    event.preventDefault()
    navigate(`/menu${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`)
    setOpen(false)
  }
  return <>
    <div className="announcement"><span>✦</span> A little taste of Japan, delivered to your door <span className="announcement-separator">·</span> Free delivery on orders over ₹999</div>
    <header className="site-header">
      <div className="header-inner">
        <button className="mobile-menu icon-button" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X size={21} /> : <MenuIcon size={21} />}</button>
        <Brand />
        <nav className={`main-nav ${open ? 'nav-open' : ''}`}>
          <Link to="/" onClick={() => setOpen(false)}>{t('home')}</Link>
          <Link to="/menu" onClick={() => setOpen(false)}>{t('menu')}</Link>
          <a href="/#our-story" onClick={() => setOpen(false)}>Our story</a>
          <a href="/#contact" onClick={() => setOpen(false)}>Contact</a>
        </nav>
        <div className="header-actions">
          <form className="header-search" onSubmit={submitSearch}><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('search')} aria-label="Search menu" /></form>
          <button className="header-tool" onClick={toggleTheme} aria-label={t('theme')}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button>
          <button className="header-tool language-tool" onClick={toggleLanguage} aria-label="Switch language"><Globe2 size={15} /><span>{i18n.language === 'ja' ? 'EN' : '日本語'}</span></button>
          {user ? <Link to="/account" className="profile-link" aria-label="Your profile">{user.name?.[0]?.toUpperCase() || 'U'}</Link> : <button className="login-link" onClick={onAuth}>{t('signIn')}</button>}
          <Link to="/cart" className="bag-button" aria-label={`Shopping bag, ${cartCount(cart)} items`}><ShoppingBag size={19} /><span>{t('cart')}</span>{cartCount(cart) > 0 && <b>{cartCount(cart)}</b>}</Link>
        </div>
      </div>
    </header>
  </>
}

function ProductCard({ product, compact = false }) {
  const { add, favorites, toggleFavorite } = useStore()
  const isFavorite = favorites.includes(product.id)
  return <article className={`product-card ${compact ? 'product-compact' : ''}`}>
    <div className="product-image-wrap">
      <Link to={`/menu/${product.id}`} className="product-image-link" aria-label={`View ${product.name}`}><img src={product.image} alt={product.name} loading="lazy" /></Link>
      {product.popular && <span className="popular-label">BESTSELLER</span>}
      <button className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`} onClick={() => toggleFavorite(product.id)} aria-label={isFavorite ? `Remove ${product.name} from favourites` : `Add ${product.name} to favourites`}><Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} /></button>
      {product.vegetarian && <span className="veg-indicator" title="Vegetarian"><Leaf size={13} /></span>}
    </div>
    <div className="product-info">
      <div className="product-topline"><span className="product-category">{product.category}</span><span className="rating"><Star size={13} fill="currentColor" /> {product.rating}</span></div>
      <Link to={`/menu/${product.id}`} className="product-name">{product.name}</Link>
      {!compact && <p className="product-description">{product.description}</p>}
      <div className="product-bottom"><strong>{money(product.price)}</strong><button className="add-button" onClick={() => add(product)} aria-label={`Add ${product.name} to cart`}><Plus size={16} /><span>Add</span></button></div>
    </div>
  </article>
}

function SectionHeading({ eyebrow, title, action, to = '/menu' }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>{action && <Link className="text-link" to={to}>{action}<ArrowRight size={16} /></Link>}</div>
}

function HomePage() {
  const navigate = useNavigate()
  const { catalog, categoryList } = useStore()
  const featured = catalog.filter((item) => item.popular).slice(0, 4)
  return <main>
    <section className="hero">
      <div className="hero-content">
        <div className="hero-kicker"><span className="kicker-line" /> TASTE THE AUTHENTIC FLAVOURS OF JAPAN <span className="kicker-line" /></div>
        <h1>Discover the<br /><em>Taste of Japan.</em></h1>
        <p>Fresh, authentic and delicious Japanese cuisine.<br className="desktop-break" /> Made with heart, delivered with care.</p>
        <div className="hero-buttons"><button className="button button-primary" onClick={() => navigate('/menu')}>Explore our menu <ArrowRight size={17} /></button><a href="#our-story" className="button button-quiet">Our story <span>↗</span></a></div>
        <div className="hero-meta"><div className="avatar-stack"><span>あ</span><span>美</span><span>食</span></div><div><strong>Loved by 2,000+ foodies</strong><small>★★★★★ <i>4.9 out of 5</i></small></div></div>
        <span className="hero-japanese">おいしい</span>
      </div>
      <div className="hero-visual">
        <div className="hero-image"><img src="https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=1200&q=90" alt="Beautifully arranged sushi and Japanese dishes" /></div>
        <div className="hero-image-caption"><span className="caption-stamp">季節</span><div><b>Made fresh, every day</b><small>Inspired by the seasons of Japan</small></div><span className="caption-arrow">↗</span></div>
        <div className="hero-delivery"><Truck size={18} /><span>At your door in< b> 30–40 min</b></span></div>
      </div>
      <span className="hero-decoration decoration-one">✿</span><span className="hero-decoration decoration-two">✳</span>
    </section>

    <section className="category-section page-width">
      <SectionHeading eyebrow="FIND YOUR FAVOURITE" title="A little something for everyone" />
      <div className="category-list">{categoryList.map((category) => <button key={category.name} className="category-tile" onClick={() => navigate(`/menu?category=${encodeURIComponent(category.name)}`)}><span className="category-icon" style={{ backgroundColor: category.color }}>{category.icon}</span><span>{category.name}</span><ArrowRight size={14} /></button>)}</div>
    </section>

    <section className="popular-section page-width">
      <SectionHeading eyebrow="LOVED BY YOU" title="The crowd favourites" action="View full menu" />
      <div className="product-grid">{featured.map((product) => <ProductCard key={product.id} product={product} />)}</div>
    </section>

    <section className="offer-band page-width">
      <div className="offer-copy"><span className="eyebrow">A LITTLE SOMETHING EXTRA</span><h2>Your first Sakura<br />moment is on us.</h2><p>Enjoy 15% off your first order. Use code <b>SAKURA15</b> at checkout.</p><Link className="button button-light" to="/menu">Find your new favourite <ArrowRight size={16} /></Link></div>
      <div className="offer-art"><span className="offer-sparkle">✳</span><img src="https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=700&q=85" alt="A warm bowl of Japanese ramen" /><div className="offer-sticker">15%<small>OFF</small></div></div>
      <span className="offer-japanese">一期一会</span>
    </section>

    <section className="story-section page-width" id="our-story">
      <div className="story-image"><img src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=85" alt="A warm, intimate restaurant dining room" /><span className="story-stamp">心を<br />こめて</span></div>
      <div className="story-copy"><span className="eyebrow">OUR LITTLE STORY</span><h2>Food tastes better<br />when it's made<br /><em>with a little heart.</em></h2><p>Sakura began with a simple idea: bring the comfort and craft of a Japanese home kitchen to your table. Thoughtful ingredients, familiar flavours, and a little joy in every bite.</p><Link to="/menu" className="text-link">Get to know our menu <ArrowRight size={16} /></Link><div className="story-signature">いただきます <span>— The Sakura kitchen</span></div></div>
    </section>

    <section className="testimonial-section">
      <div className="page-width testimonial-inner"><span className="eyebrow">KIND WORDS, FULL HEARTS</span><div className="testimonial-stars">★★★★★</div><blockquote>“Like a little corner of Tokyo landed at my doorstep. The ramen is a hug in a bowl.”</blockquote><div className="testimonial-author"><span className="author-avatar">A</span><span><b>Ananya M.</b><small>Regular at Sakura · Bengaluru</small></span></div><div className="testimonial-count">01 <span>— — —</span> 03</div></div>
    </section>
    <Footer />
  </main>
}

function MenuPage() {
  const { catalog, categoryList } = useStore()
  const [params, setParams] = useSearchParams()
  const [sort, setSort] = useState('featured')
  const [vegetarianOnly, setVegetarianOnly] = useState(params.get('veg') === '1')
  const [veganOnly, setVeganOnly] = useState(params.get('vegan') === '1')
  const [glutenFreeOnly, setGlutenFreeOnly] = useState(params.get('gf') === '1')
  const [spice, setSpice] = useState(params.get('spice') || 'All')
  const [maxPrice, setMaxPrice] = useState(Number(params.get('maxPrice') || 700))
  const query = params.get('search') || ''
  const category = params.get('category') || 'All'
  const list = useMemo(() => catalog.filter((product) => (category === 'All' || product.category === category || (category === 'Japanese Desserts' && product.category === 'Desserts') || (category === 'Matcha Drinks' && product.category === 'Matcha')) && `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(query.toLowerCase()) && product.price <= maxPrice && (!vegetarianOnly || product.vegetarian) && (!veganOnly || product.dietary?.includes('Vegan')) && (!glutenFreeOnly || product.dietary?.includes('Gluten-Free')) && (spice === 'All' || product.spice === spice)).sort((a, b) => sort === 'price-low' ? a.price - b.price : sort === 'price-high' ? b.price - a.price : sort === 'rating' ? b.rating - a.rating : sort === 'popular' ? (b.reviews || 0) - (a.reviews || 0) : sort === 'newest' ? 0 : 0), [catalog, category, query, sort, maxPrice, vegetarianOnly, veganOnly, glutenFreeOnly, spice])
  const syncFilter = (key, value) => {
    const next = new URLSearchParams(params)
    if (value === 'All' || value === false || value === '' || value === 700) next.delete(key)
    else next.set(key, String(value))
    setParams(next)
  }
  const setCategory = (value) => { syncFilter('category', value === 'All' ? '' : value) }
  return <main className="page-width page-main">
    <div className="page-title"><div><span className="eyebrow">FROM OUR KITCHEN, WITH LOVE</span><h1>Our menu<span className="title-dot">.</span></h1><p>Something lovely, made fresh just for you.</p></div><div className="breadcrumbs"><Link to="/">Home</Link><span>/</span> Menu</div></div>
    <form className="menu-search" onSubmit={(event) => event.preventDefault()}><Search size={18} /><input value={query} onChange={(event) => { const next = new URLSearchParams(params); event.target.value ? next.set('search', event.target.value) : next.delete('search'); setParams(next) }} placeholder="Search sushi, ramen, matcha..." /><span>{list.length} dishes</span></form>
    <div className="menu-toolbar"><div className="filter-chips"><button className={category === 'All' ? 'active' : ''} onClick={() => setCategory('All')}>Everything</button>{categoryList.map((item) => <button key={item.name} className={category === item.name ? 'active' : ''} onClick={() => setCategory(item.name)}>{item.icon} {item.name}</button>)}</div>
      <label className="sort-select"><ArrowDownUp size={15} /><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort menu"><option value="featured">Featured</option><option value="rating">Top rated</option><option value="popular">Most popular</option><option value="newest">Newest</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select><ChevronDown size={14} /></label></div>
    <div className="advanced-filters"><label className="price-filter"><span>Up to {money(maxPrice)}</span><input type="range" min="200" max="700" step="25" value={maxPrice} onChange={(event) => { const value = Number(event.target.value); setMaxPrice(value); syncFilter('maxPrice', value) }} /></label><button className={vegetarianOnly ? 'active' : ''} onClick={() => { setVegetarianOnly(!vegetarianOnly); syncFilter('veg', !vegetarianOnly ? '1' : false) }}>Vegetarian</button><button className={veganOnly ? 'active' : ''} onClick={() => { setVeganOnly(!veganOnly); syncFilter('vegan', !veganOnly ? '1' : false) }}>Vegan</button><button className={glutenFreeOnly ? 'active' : ''} onClick={() => { setGlutenFreeOnly(!glutenFreeOnly); syncFilter('gf', !glutenFreeOnly ? '1' : false) }}>Gluten-free</button><select value={spice} onChange={(event) => { setSpice(event.target.value); syncFilter('spice', event.target.value) }} aria-label="Spice level"><option>All</option><option>Mild</option><option>Medium</option><option>Hot</option></select></div>
    {list.length ? <div className="product-grid menu-grid">{list.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <div className="empty-state"><span>おや?</span><h2>No dishes found just yet.</h2><p>Try a different search or explore the full menu.</p><button className="button button-primary" onClick={() => { setParams({}); setSort('featured') }}>Show everything</button></div>}
    <Footer />
  </main>
}

function ProductPage() {
  const { id } = useParams()
  const { add, catalog } = useStore()
  const navigate = useNavigate()
  const [quantity, setQuantity] = useState(1)
  const [size, setSize] = useState('Regular')
  const [spiceLevel, setSpiceLevel] = useState('Mild')
  const [addOns, setAddOns] = useState([])
  const [instructions, setInstructions] = useState('')
  const toggleAddOn = (name, price) => setAddOns((items) => items.some((item) => item.name === name) ? items.filter((item) => item.name !== name) : [...items, { name, price }])
  const product = catalog.find((item) => item.id === id)
  if (!product) return <main className="page-width not-found"><h1>We couldn't find that dish.</h1><Link to="/menu" className="text-link">Back to the menu <ArrowRight size={16} /></Link></main>
  const related = catalog.filter((item) => item.category === product.category && item.id !== product.id).slice(0, 4)
  const unitPrice = product.price + (size === 'Large' ? 120 : 0) + addOns.reduce((total, item) => total + item.price, 0)
  return <main className="page-width page-main">
    <Link to="/menu" className="back-link"><ArrowLeft size={16} /> Back to menu</Link>
    <section className="detail-layout"><div className="detail-photo"><img src={product.image} alt={product.name} /><span className="detail-photo-note">CRAFTED WITH CARE · 桜</span></div><div className="detail-copy"><span className="eyebrow">{product.category.toUpperCase()} · MADE FRESH</span><h1>{product.name}</h1><div className="detail-rating"><span>★★★★★</span> {product.rating} <small>({product.reviews} lovely reviews)</small></div><p>{product.description} Each ingredient is thoughtfully sourced and prepared fresh to order, so every bite feels like it came straight from a little kitchen in Japan.</p><div className="detail-tags">{product.tags.map((tag) => <span key={tag}>{tag}</span>)}</div><div className="customization-panel"><div><span>Size</span><div className="option-pills"><button className={size === 'Regular' ? 'active' : ''} onClick={() => setSize('Regular')}>Regular</button><button className={size === 'Large' ? 'active' : ''} onClick={() => setSize('Large')}>Large <small>+₹120</small></button></div></div><div><span>Spice level</span><div className="option-pills"><button className={spiceLevel === 'Mild' ? 'active' : ''} onClick={() => setSpiceLevel('Mild')}>Mild</button><button className={spiceLevel === 'Medium' ? 'active' : ''} onClick={() => setSpiceLevel('Medium')}>Medium</button><button className={spiceLevel === 'Hot' ? 'active' : ''} onClick={() => setSpiceLevel('Hot')}>Hot</button></div></div><div><span>Add a little extra</span><div className="option-pills"><button className={addOns.some((item) => item.name === 'Extra wasabi') ? 'active' : ''} onClick={() => toggleAddOn('Extra wasabi', 30)}>Wasabi <small>+₹30</small></button><button className={addOns.some((item) => item.name === 'Extra ginger') ? 'active' : ''} onClick={() => toggleAddOn('Extra ginger', 25)}>Ginger <small>+₹25</small></button><button className={addOns.some((item) => item.name === 'Soy sauce') ? 'active' : ''} onClick={() => toggleAddOn('Soy sauce', 20)}>Soy sauce <small>+₹20</small></button></div></div><label>Special instructions<textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Allergies or a little note for the kitchen..." rows="2" /></label></div><div className="detail-price">{money(unitPrice)} <small>incl. all taxes</small></div><div className="detail-buy"><div className="quantity-control"><button onClick={() => setQuantity(Math.max(1, quantity - 1))} aria-label="Decrease quantity"><Minus size={15} /></button><span>{quantity}</span><button onClick={() => setQuantity(quantity + 1)} aria-label="Increase quantity"><Plus size={15} /></button></div><button className="button button-primary" onClick={() => { add({ ...product, price: unitPrice, customization: { size, spiceLevel, addOns, instructions } }, quantity); navigate('/cart') }}>Add to bag · {money(unitPrice * quantity)} <ShoppingBag size={17} /></button></div><div className="delivery-note"><Truck size={17} /><span>Delivered fresh in 30–40 min <small>Free delivery on orders over ₹999</small></span></div><div className="detail-veg">{product.vegetarian ? <><Leaf size={15} /> Vegetarian friendly</> : <><Check size={15} /> Prepared fresh in our kitchen</>}</div></div></section>
    {related.length > 0 && <section className="related-section"><SectionHeading eyebrow="YOU MIGHT ALSO LOVE" title="A little more to savour" /><div className="product-grid">{related.map((item) => <ProductCard key={item.id} product={item} compact />)}</div></section>}
    <Footer />
  </main>
}

function CartPage() {
  const { cart, change, remove, catalog } = useStore()
  const lines = cartProducts(cart, catalog)
  const subtotal = subtotalFor(cart, catalog)
  const delivery = subtotal === 0 || subtotal >= 999 ? 0 : 49
  return <main className="page-width page-main cart-page">
    <div className="page-title"><div><span className="eyebrow">A LOVELY CHOICE</span><h1>Your bag<span className="title-dot">.</span></h1></div><div className="breadcrumbs"><Link to="/">Home</Link><span>/</span> Your bag</div></div>
    {!lines.length ? <div className="empty-state cart-empty"><span>🛍️</span><h2>Your bag is taking a little break.</h2><p>There's something delicious waiting for you.</p><Link to="/menu" className="button button-primary">Explore the menu <ArrowRight size={16} /></Link></div> : <div className="cart-layout"><div className="cart-items"><div className="cart-label-row"><span>YOUR DISHES ({cartCount(cart)})</span><span>SUBTOTAL</span></div>{lines.map(({ product, quantity }) => <article className="cart-row" key={product.id}><Link to={`/menu/${product.id}`} className="cart-thumb"><img src={product.image} alt="" /></Link><div className="cart-item-copy"><Link to={`/menu/${product.id}`}>{product.name}</Link><span>{product.category} · {money(product.price)} each</span><div className="quantity-control cart-quantity"><button onClick={() => change(product.id, -1)} aria-label={`Remove one ${product.name}`}><Minus size={13} /></button><span>{quantity}</span><button onClick={() => change(product.id, 1)} aria-label={`Add one ${product.name}`}><Plus size={13} /></button></div></div><strong className="cart-line-price">{money(product.price * quantity)}</strong><button className="remove-button" onClick={() => remove(product.id)} aria-label={`Remove ${product.name}`}><Trash2 size={16} /></button></article>)}<Link to="/menu" className="continue-link"><ArrowLeft size={15} /> Keep exploring</Link></div>
      <aside className="order-summary"><h2>A little summary</h2><div className="summary-line"><span>Subtotal</span><span>{money(subtotal)}</span></div><div className="summary-line"><span>Delivery</span><span>{delivery ? money(delivery) : 'On us'}</span></div>{subtotal > 0 && subtotal < 999 && <div className="delivery-progress"><span>Add {money(999 - subtotal)} more for free delivery</span><div><i style={{ width: `${Math.min(subtotal / 999 * 100, 100)}%` }} /></div></div>}<div className="summary-line summary-total"><span>Total</span><strong>{money(subtotal + delivery)}</strong></div><Link to="/checkout" className="button button-primary checkout-button">Continue to checkout <ArrowRight size={16} /></Link><div className="safe-checkout"><Check size={15} /> Secure, simple checkout</div><div className="summary-note"><Truck size={17} /> Fresh at your door in 30–40 min</div></aside></div>}
    <Footer />
  </main>
}

function CheckoutPage() {
  const { cart, user, clearCart, catalog } = useStore()
  const navigate = useNavigate()
  const savedAddress = readStored('sakura-last-address', {})
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [couponInput, setCouponInput] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [couponMessage, setCouponMessage] = useState('')
  const [deliveryMode, setDeliveryMode] = useState('instant')
  const [deliveryDate, setDeliveryDate] = useState('')
  const [deliverySlot, setDeliverySlot] = useState('12:00–13:00')
  const lines = cartProducts(cart, catalog)
  const subtotal = subtotalFor(cart, catalog)
  const delivery = subtotal >= 999 || subtotal === 0 ? 0 : 49
  const discount = couponCode ? Math.round(subtotal * 0.15) : 0
  const total = subtotal - discount + delivery
  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase()
    if (code !== 'SAKURA15') { setCouponCode(''); setCouponMessage('That code didn’t quite work. Please check it and try again.'); return }
    if (!apiEnabled && readStored('sakura-orders', []).length > 0) { setCouponCode(''); setCouponMessage('This welcome offer is for your first Sakura order.'); return }
    setCouponCode(code)
    setCouponMessage('Your 15% welcome saving is applied.')
  }
  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!lines.length) { setError('Your bag is empty. Add something lovely before checking out.'); return }
    const form = new FormData(event.currentTarget)
    setError('')
    setPending(true)
    try {
      let order
      if (apiEnabled) {
        if (!localStorage.getItem('sakura-token')) { setError('Please sign in before placing an order when the live API is enabled.'); return }
        const response = await api.post('/orders', {
          items: lines.map((line) => ({ product: line.product.id, quantity: line.quantity, customization: line.customization })),
          deliveryAddress: { name: form.get('name'), street: form.get('address'), city: form.get('city'), pincode: form.get('pincode'), note: form.get('note') },
          phone: form.get('phone'),
          paymentMethod: form.get('payment'),
          deliverySlot: { mode: deliveryMode, date: deliveryDate || null, start: deliverySlot.split('–')[0], end: deliverySlot.split('–')[1] },
          couponCode
        })
        const saved = response.data.order
        order = { id: saved._id, date: saved.createdAt, status: saved.status, total: saved.total, items: lines.map(({ product, quantity }) => ({ name: product.name, quantity })) }
        const orders = readStored('sakura-orders', [])
        localStorage.setItem('sakura-orders', JSON.stringify([order, ...orders]))
      } else {
        order = { id: `SK${Date.now().toString().slice(-7)}`, date: new Date().toISOString(), status: 'Confirmed', total, items: lines.map(({ product, quantity }) => ({ name: product.name, quantity })), deliverySlot: { mode: deliveryMode, date: deliveryDate, slot: deliverySlot } }
        const orders = readStored('sakura-orders', [])
        localStorage.setItem('sakura-orders', JSON.stringify([order, ...orders]))
      }
      localStorage.setItem('sakura-last-address', JSON.stringify(Object.fromEntries(form.entries())))
      clearCart()
      navigate(`/order-confirmed/${order.id}`)
    } catch (requestError) {
      setError(apiError(requestError))
    } finally {
      setPending(false)
    }
  }
  if (!lines.length) return <main className="page-width page-main empty-state"><h2>Your bag is empty.</h2><Link to="/menu" className="button button-primary">Find something delicious</Link></main>
  return <main className="page-width page-main"><Link to="/cart" className="back-link"><ArrowLeft size={16} /> Back to your bag</Link><div className="checkout-heading"><span className="eyebrow">JUST A FEW LITTLE DETAILS</span><h1>Let's get this to you<span className="title-dot">.</span></h1></div>
    <form className="checkout-layout" onSubmit={handleSubmit}><div className="checkout-form">
      <section className="form-section"><div className="form-section-title"><span>01</span><div><h2>Your details</h2><p>Who should we say hello to?</p></div></div><div className="form-grid"><label>Full name<input name="name" defaultValue={user?.name || savedAddress.name || ''} placeholder="Your name" required /></label><label>Email address<input name="email" type="email" defaultValue={user?.email || savedAddress.email || ''} placeholder="you@example.com" required /></label><label>Phone number<input name="phone" type="tel" defaultValue={localStorage.getItem('sakura-profile-phone') || savedAddress.phone || ''} placeholder="+91 98765 43210" pattern="[+]?[0-9 ]{8,18}" required /></label></div></section>
      <section className="form-section"><div className="form-section-title"><span>02</span><div><h2>Where to?</h2><p>We promise to find your doorstep.</p></div></div><div className="form-grid"><label className="full-field">Street address<input name="address" defaultValue={savedAddress.street || savedAddress.address || ''} placeholder="Flat, house no., street" required /></label><label>City<input name="city" defaultValue={savedAddress.city || ''} placeholder="Bengaluru" required /></label><label>PIN code<input name="pincode" inputMode="numeric" defaultValue={savedAddress.pincode || ''} pattern="[0-9]{6}" placeholder="560001" required /></label><label className="full-field">Delivery note <small>Optional</small><textarea name="note" rows="2" defaultValue={savedAddress.note || ''} placeholder="A landmark, gate code, or little note for our rider..." /></label></div></section>
      <section className="form-section"><div className="form-section-title"><span>03</span><div><h2>When should we arrive?</h2><p>Instant or a little later.</p></div></div><div className="delivery-mode"><button type="button" className={deliveryMode === 'instant' ? 'active' : ''} onClick={() => setDeliveryMode('instant')}><b>Instant delivery</b><small>30–40 minutes</small></button><button type="button" className={deliveryMode === 'scheduled' ? 'active' : ''} onClick={() => setDeliveryMode('scheduled')}><b>Schedule for later</b><small>Choose a time</small></button></div>{deliveryMode === 'scheduled' && <div className="form-grid scheduled-fields"><label>Delivery date<input type="date" min={new Date().toISOString().slice(0, 10)} value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} required /></label><label>Time slot<select value={deliverySlot} onChange={(event) => setDeliverySlot(event.target.value)}><option>12:00–13:00</option><option>13:00–14:00</option><option>18:00–19:00</option><option>19:00–20:00</option><option>20:00–21:00</option></select></label></div>}</section>
      <section className="form-section"><div className="form-section-title"><span>04</span><div><h2>Payment</h2><p>Pay your way, nice and easy.</p></div></div><div className="payment-options"><label className="payment-option"><input type="radio" name="payment" value="cod" defaultChecked /><span><span className="payment-icon">₹</span><span><b>Pay on delivery</b><small>Cash or UPI when your food arrives</small></span></span></label><label className="payment-option"><input type="radio" name="payment" value="upi" /><span><span className="payment-icon">UPI</span><span><b>Razorpay</b><small>UPI, cards, netbanking & wallets</small></span></span></label></div></section>
      {error && <p className="form-error">{error}</p>}
    </div><aside className="order-summary checkout-summary"><h2>Your order</h2>{lines.map(({ product, quantity }) => <div className="checkout-item" key={product.id}><img src={product.image} alt="" /><span>{product.name}<small>Qty {quantity}</small></span><b>{money(product.price * quantity)}</b></div>)}<div className="coupon-form"><label htmlFor="coupon">Have a welcome code?</label><div><input id="coupon" value={couponInput} onChange={(event) => setCouponInput(event.target.value)} placeholder="Enter code" /><button type="button" onClick={applyCoupon}>Apply</button></div>{couponMessage && <small className={couponCode ? 'coupon-success' : 'coupon-error'}>{couponMessage}</small>}</div><div className="summary-line"><span>Subtotal</span><span>{money(subtotal)}</span></div>{discount > 0 && <div className="summary-line coupon-saving"><span>SAKURA15 welcome saving</span><span>−{money(discount)}</span></div>}<div className="summary-line"><span>Delivery</span><span>{delivery ? money(delivery) : 'On us'}</span></div><div className="summary-line summary-total"><span>Total to pay</span><strong>{money(total)}</strong></div><button className="button button-primary checkout-button" type="submit" disabled={pending}>{pending ? 'Placing your order…' : 'Place my order'} {!pending && <ArrowRight size={16} />}</button><p className="terms-note">By placing your order, you agree to our friendly terms of service.</p></aside></form>
    <Footer />
  </main>
}

function OrderConfirmed() {
  const { id } = useParams()
  const order = readStored('sakura-orders', []).find((item) => item.id === id)
  return <main className="page-width page-main confirmation-page"><div className="confirmation-card"><span className="confirmation-check"><Check size={29} /></span><span className="eyebrow">ARIGATŌ · THANK YOU</span><h1>Your order is in good hands.</h1><p>Our kitchen is already getting started. We can't wait for you to take that first bite.</p><div className="order-number">ORDER NUMBER <b>#{id}</b></div>{order && <div className="confirmation-total">Order total <strong>{money(order.total)}</strong></div>}<div className="tracking-steps"><div className="tracking-step current"><span>✓</span><b>Confirmed</b><small>Just now</small></div><i /><div className="tracking-step"><span>02</span><b>In the kitchen</b><small>Freshly prepared</small></div><i /><div className="tracking-step"><span>03</span><b>On its way</b><small>At your door soon</small></div></div><p className="confirmation-delivery"><Clock3 size={16} /> Estimated delivery in 30–40 minutes</p><Link to="/menu" className="button button-primary">Back to the menu <ArrowRight size={16} /></Link></div><Footer /></main>
}

function AccountPage() {
  const { user, setUser, favorites, catalog } = useStore()
  const navigate = useNavigate()
  const [profileMessage, setProfileMessage] = useState('')
  const savedAddress = readStored('sakura-last-address', {})
  const saveProfile = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const updated = { ...user, name: String(form.get('name')).trim() }
    const phone = String(form.get('phone')).trim()
    try {
      if (apiEnabled) {
        const response = await api.patch('/users/me', { name: updated.name, phone })
        setUser({ ...user, ...response.data.user })
      } else setUser(updated)
      localStorage.setItem('sakura-profile-phone', phone)
      setProfileMessage('Your details have been saved.')
    } catch (requestError) {
      setProfileMessage(apiError(requestError))
    }
  }
  const saveAddress = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const address = { name: String(form.get('name')), street: String(form.get('street')), city: String(form.get('city')), pincode: String(form.get('pincode')), note: String(form.get('note') || '') }
    try {
      if (apiEnabled) await api.patch('/users/me', { addresses: [{ ...address, label: 'Home', isDefault: true }] })
      localStorage.setItem('sakura-last-address', JSON.stringify({ ...address, address: address.street }))
      setProfileMessage('Your delivery address has been saved.')
    } catch (requestError) {
      setProfileMessage(apiError(requestError))
    }
  }
  if (!user) return <main className="page-width page-main account-page"><div className="empty-state"><span>ようこそ</span><h2>Your Sakura account is waiting.</h2><p>Sign in to find your favourites and order history.</p><button className="button button-primary" onClick={() => navigate('/')}>Back to home</button></div></main>
  const orders = readStored('sakura-orders', [])
  const favoriteProducts = catalog.filter((product) => favorites.includes(product.id))
  const signOut = () => { localStorage.removeItem('sakura-token'); setUser(null); navigate('/') }
  return <main className="page-width page-main account-page"><div className="page-title"><div><span className="eyebrow">YOUR LITTLE CORNER</span><h1>Hello, {user.name?.split(' ')[0] || 'friend'}<span className="title-dot">.</span></h1><p>It's lovely to have you here.</p></div><button className="text-link signout-button" onClick={signOut}>Sign out</button></div>
    <div className="account-details-grid"><section className="account-panel"><span className="eyebrow">YOUR DETAILS</span><h2>A little about you</h2><form className="account-form" onSubmit={saveProfile}><label>Full name<input name="name" defaultValue={user.name} required /></label><label>Email address<input value={user.email} readOnly /></label><label>Phone number<input name="phone" type="tel" defaultValue={localStorage.getItem('sakura-profile-phone') || savedAddress.phone || ''} placeholder="+91 98765 43210" /></label><button className="button button-primary">Save details</button></form></section>
      <section className="account-panel"><span className="eyebrow">DELIVERY ADDRESS</span><h2>Where to find you</h2><form className="account-form" onSubmit={saveAddress}><label>Name for delivery<input name="name" defaultValue={savedAddress.name || user.name} required /></label><label>Street address<input name="street" defaultValue={savedAddress.street || savedAddress.address || ''} placeholder="Flat, house no., street" required /></label><div className="account-address-row"><label>City<input name="city" defaultValue={savedAddress.city || ''} required /></label><label>PIN code<input name="pincode" defaultValue={savedAddress.pincode || ''} pattern="[0-9]{6}" required /></label></div><label>Delivery note<input name="note" defaultValue={savedAddress.note || ''} placeholder="Landmark or helpful note" /></label><button className="button button-primary">Save address</button></form></section>
    </div>{profileMessage && <p className="account-message">{profileMessage}</p>}
    <div className="account-grid"><section className="account-panel"><span className="eyebrow">ORDER HISTORY</span><h2>Your recent orders</h2>{orders.length ? orders.map((order) => <div className="history-order" key={order.id}><div><b>#{order.id}</b><small>{new Date(order.date).toLocaleDateString('en-IN')} · {order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</small></div><span className="order-status">{order.status}</span><strong>{money(order.total)}</strong></div>) : <div className="panel-empty">Your story with Sakura starts with your first order. <Link to="/menu">Explore the menu <ArrowRight size={13} /></Link></div>}</section><section className="account-panel"><span className="eyebrow">YOUR FAVOURITES</span><h2>Saved with love</h2>{favoriteProducts.length ? <div className="favorite-list">{favoriteProducts.map((product) => <div className="favorite-row" key={product.id}><img src={product.image} alt="" /><Link to={`/menu/${product.id}`}>{product.name}</Link><span>{money(product.price)}</span></div>)}</div> : <div className="panel-empty">Tap the little heart on any dish to save it here.</div>}</section></div><Footer /></main>
}

function AdminPage() {
  const { catalog, setCatalog, categoryList, setCategoryList, remove, favorites, toggleFavorite } = useStore()
  const [orders, setOrders] = useState(() => readStored('sakura-orders', []))
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [draft, setDraft] = useState({ name: '', category: 'Sushi', description: '', price: '', image: '', vegetarian: false })
  const [formError, setFormError] = useState('')
  const [categoryDraft, setCategoryDraft] = useState({ name: '', icon: '🍱' })
  const [categoryError, setCategoryError] = useState('')
  const revenue = orders.reduce((total, order) => total + order.total, 0)
  const customerCount = readStored('sakura-user', null) ? 1 : 0
  const resetForm = () => {
    setDraft({ name: '', category: 'Sushi', description: '', price: '', image: '', vegetarian: false })
    setEditingId('')
    setFormError('')
    setShowForm(false)
  }
  const editProduct = (product) => {
    setDraft({ name: product.name, category: product.category, description: product.description, price: product.price, image: product.image, vegetarian: product.vegetarian })
    setEditingId(product.id)
    setShowForm(true)
    setFormError('')
  }
  const saveProduct = (event) => {
    event.preventDefault()
    const slug = draft.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!slug || Number(draft.price) <= 0) { setFormError('Add a name and a price greater than zero.'); return }
    if (catalog.some((product) => product.id !== editingId && product.id === slug)) { setFormError('A dish with that name already exists.'); return }
    if (editingId) {
      setCatalog((items) => items.map((item) => item.id === editingId ? { ...item, ...draft, price: Number(draft.price) } : item))
    } else {
      setCatalog((items) => [...items, { ...draft, id: slug, price: Number(draft.price), rating: 0, reviews: 0, popular: false, tags: [], image: draft.image || products[0].image }])
    }
    resetForm()
  }
  const deleteProduct = (product) => {
    setCatalog((items) => items.filter((item) => item.id !== product.id))
    remove(product.id)
    if (favorites.includes(product.id)) toggleFavorite(product.id)
  }
  const updateStatus = (id, status) => {
    const next = orders.map((order) => order.id === id ? { ...order, status } : order)
    setOrders(next)
    localStorage.setItem('sakura-orders', JSON.stringify(next))
  }
  const addCategory = (event) => {
    event.preventDefault()
    const name = categoryDraft.name.trim()
    if (!name || categoryList.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      setCategoryError(name ? 'That category already exists.' : 'Enter a category name.')
      return
    }
    setCategoryList((items) => [...items, { name, icon: categoryDraft.icon.trim() || '🍱', color: '#f2e9df' }])
    setCategoryDraft({ name: '', icon: '🍱' })
    setCategoryError('')
  }
  const deleteCategory = (category) => {
    if (categoryList.length <= 1) {
      setCategoryError('Keep at least one category in the menu.')
      return
    }
    if (catalog.some((product) => product.category === category.name)) {
      setCategoryError('Move this category’s dishes before removing it.')
      return
    }
    setCategoryList((items) => items.filter((item) => item.name !== category.name))
    setCategoryError('')
  }
  return <main className="page-width page-main admin-page">
    <div className="page-title"><div><span className="eyebrow">SAKURA KITCHEN</span><h1>Admin overview<span className="title-dot">.</span></h1><p>Your demo dashboard and today at a glance.</p></div><Link to="/menu" className="text-link">View storefront <ArrowRight size={16} /></Link></div>
    <div className="admin-stats"><div><span>ORDERS PLACED</span><strong>{orders.length}</strong><small>In this browser session</small></div><div><span>DEMO REVENUE</span><strong>{money(revenue)}</strong><small>From locally placed orders</small></div><div><span>CUSTOMERS</span><strong>{customerCount}</strong><small>In this browser session</small></div><div><span>MENU ITEMS</span><strong>{catalog.length}</strong><small>Across {categoryList.length} categories</small></div></div>
    <section className="account-panel admin-orders"><span className="eyebrow">RECENT ACTIVITY</span><h2>Latest orders</h2>{orders.length ? orders.slice(0, 8).map((order) => <div className="history-order" key={order.id}><div><b>#{order.id}</b><small>{order.items.map((item) => `${item.name} × ${item.quantity}`).join(', ')}</small></div><select className="status-select" value={order.status} onChange={(event) => updateStatus(order.id, event.target.value)} aria-label={`Update status for order ${order.id}`}><option>Confirmed</option><option>Preparing</option><option>Out for delivery</option><option>Delivered</option><option>Cancelled</option></select><strong>{money(order.total)}</strong></div>) : <div className="panel-empty">No orders yet. Place a demo order from the <Link to="/menu">storefront</Link> to see it here.</div>}</section>
    <section className="account-panel product-manager"><div className="manager-heading"><div><span className="eyebrow">THE MENU</span><h2>Manage dishes</h2></div><button className="button button-primary" onClick={() => { setEditingId(''); setDraft({ name: '', category: 'Sushi', description: '', price: '', image: '', vegetarian: false }); setShowForm(!showForm); setFormError('') }}><Plus size={15} /> Add a dish</button></div>
      {showForm && <form className="admin-product-form" onSubmit={saveProduct}><label>Dish name<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required /></label><label>Category<select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}>{categoryList.map((category) => <option key={category.name} value={category.name === 'Japanese Desserts' ? 'Desserts' : category.name === 'Matcha Drinks' ? 'Matcha' : category.name}>{category.name}</option>)}</select></label><label>Price (INR)<input type="number" min="1" step="1" value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} required /></label><label>Image URL<input type="url" value={draft.image} onChange={(event) => setDraft({ ...draft, image: event.target.value })} placeholder="https://…" /></label><label className="admin-description-field">Description<textarea value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} required rows="2" /></label><label className="admin-veg-field"><input type="checkbox" checked={draft.vegetarian} onChange={(event) => setDraft({ ...draft, vegetarian: event.target.checked })} /> Vegetarian</label>{formError && <p className="form-error">{formError}</p>}<div className="admin-form-actions"><button type="button" className="button button-muted" onClick={resetForm}>Cancel</button><button type="submit" className="button button-primary">{editingId ? 'Save changes' : 'Add dish'}</button></div></form>}
      <div className="product-admin-list"><div className="product-admin-heading"><span>DISH</span><span>CATEGORY</span><span>PRICE</span><span>ACTIONS</span></div>{catalog.map((product) => <div className="product-admin-row" key={product.id}><div className="product-admin-name"><img src={product.image} alt="" /><span><b>{product.name}</b><small>{product.vegetarian ? 'Vegetarian' : 'Kitchen favourite'}</small></span></div><span>{product.category}</span><strong>{money(product.price)}</strong><div><button className="text-link" onClick={() => editProduct(product)}>Edit</button><button className="remove-button" onClick={() => deleteProduct(product)} aria-label={`Delete ${product.name}`}><Trash2 size={15} /></button></div></div>)}</div>
    </section>
    <section className="account-panel category-manager"><div className="manager-heading"><div><span className="eyebrow">THE COLLECTIONS</span><h2>Manage categories</h2></div></div><form className="category-form" onSubmit={addCategory}><label>Category name<input value={categoryDraft.name} onChange={(event) => setCategoryDraft({ ...categoryDraft, name: event.target.value })} placeholder="e.g. Onigiri" /></label><label>Icon<input value={categoryDraft.icon} onChange={(event) => setCategoryDraft({ ...categoryDraft, icon: event.target.value })} maxLength="4" /></label><button className="button button-primary">Add category</button></form>{categoryError && <p className="form-error">{categoryError}</p>}<div className="category-admin-list">{categoryList.map((category) => <div key={category.name}><span>{category.icon} {category.name}</span><button className="remove-button" onClick={() => deleteCategory(category)} aria-label={`Delete category ${category.name}`}><Trash2 size={14} /></button></div>)}</div></section>
    <div className="admin-note"><Check size={15} /> Demo changes are saved in this browser. Live catalogue, order, and user management endpoints are protected by the API.</div>
    <Footer />
  </main>
}

function AuthDialog({ onClose }) {
  const { setUser } = useStore()
  const [mode, setMode] = useState('login')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const handleSubmit = async (event) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    if (mode === 'forgot') {
      if (!apiEnabled) { setMessage('Password reset is not connected in demo mode. Please contact support.'); return }
      setPending(true)
      try { const response = await api.post('/auth/forgot-password', { email: data.get('email') }); setMessage(response.data.message) }
      catch (requestError) { setMessage(apiError(requestError)) }
      finally { setPending(false) }
      return
    }
    const email = String(data.get('email'))
    const name = String(data.get('name') || email.split('@')[0])
    if (mode === 'register' && String(data.get('password')).length < 8) { setMessage('Please use a password with at least 8 characters.'); return }
    setMessage('')
    setPending(true)
    try {
      if (apiEnabled) {
        const response = await api.post(`/auth/${mode === 'register' ? 'register' : 'login'}`, { name, email, password: data.get('password') })
        localStorage.setItem('sakura-token', response.data.token)
        setUser(response.data.user)
      } else setUser({ name, email })
      onClose()
    } catch (requestError) {
      setMessage(apiError(requestError))
    } finally {
      setPending(false)
    }
  }
  return <div className="dialog-scrim" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button className="dialog-close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button><Brand /><span className="eyebrow">{mode === 'forgot' ? 'A FRESH START' : 'WELCOME TO SAKURA'}</span><h2 id="auth-title">{mode === 'login' ? 'A little more Sakura.' : mode === 'register' ? 'Come on in.' : 'Forgot your password?'}</h2><p>{mode === 'forgot' ? 'Enter your email to check password reset options.' : 'Save your favourites and keep all your orders in one place.'}</p>{message && <div className="auth-message">{message}</div>}<form onSubmit={handleSubmit}>{mode === 'register' && <label>Your name<input name="name" placeholder="First and last name" required /></label>}<label>Email address<input type="email" name="email" placeholder="you@example.com" required /></label>{mode !== 'forgot' && <label>Password<input type="password" name="password" placeholder="At least 8 characters" minLength="8" required /></label>}<button className="button button-primary auth-submit" disabled={pending}>{pending ? 'One moment…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create my account' : 'Send reset instructions'} {!pending && <ArrowRight size={16} />}</button></form>{mode === 'login' && <button className="auth-text-button" onClick={() => { setMode('forgot'); setMessage('') }}>Forgot password?</button>}<div className="auth-switch">{mode === 'register' ? 'Already part of the family?' : mode === 'forgot' ? 'Remembered it?' : 'New to Sakura?'} <button onClick={() => { setMode(mode === 'register' || mode === 'forgot' ? 'login' : 'register'); setMessage('') }}>{mode === 'register' || mode === 'forgot' ? 'Sign in' : 'Create an account'}</button></div></section></div>
}

function Footer() {
  return <footer className="site-footer" id="contact"><div className="footer-main"><div className="footer-about"><Brand light /><p>A small taste of Japan, made with a lot of heart. Come hungry, leave happy.</p><div className="social-links"><a href="https://instagram.com" aria-label="Instagram">ig</a><a href="https://facebook.com" aria-label="Facebook">f</a><a href="https://youtube.com" aria-label="YouTube">▶</a></div></div><div className="footer-column"><span>THE GOOD STUFF</span><Link to="/menu">Explore the menu</Link><Link to="/menu?category=Sushi">Sushi & rolls</Link><Link to="/menu?category=Ramen">Ramen bowls</Link><Link to="/menu?category=Matcha">Matcha moments</Link></div><div className="footer-column"><span>HERE FOR YOU</span><a href="mailto:hello@sakurafood.example">Say hello</a><Link to="/account">My account</Link><Link to="/admin">Kitchen dashboard</Link><a href="mailto:hello@sakurafood.example">Delivery questions</a></div><div className="footer-column footer-hours"><span>COME AS YOU ARE</span><b>Every day, 11am – 10pm</b><small>Made fresh in Bengaluru, India</small><span className="footer-location"><MapPin size={14} /> Bengaluru, Karnataka</span></div></div><div className="footer-bottom"><span>© 2026 Sakura Food. Made with ♡ and a little soy sauce.</span><span>Atarashii tabemono, kokoro kara. <i>新しい食べ物、心から。</i></span></div></footer>
}

function AppContent() {
  const [authOpen, setAuthOpen] = useState(false)
  return <><Header onAuth={() => setAuthOpen(true)} /><Routes><Route path="/" element={<HomePage />} /><Route path="/menu" element={<MenuPage />} /><Route path="/menu/:id" element={<ProductPage />} /><Route path="/cart" element={<CartPage />} /><Route path="/checkout" element={<CheckoutPage />} /><Route path="/order-confirmed/:id" element={<OrderConfirmed />} /><Route path="/account" element={<AccountPage />} /><Route path="/admin" element={<AdminPage />} /><Route path="*" element={<main className="page-width not-found"><h1>Page not found.</h1><Link to="/" className="text-link">Back to Sakura <ArrowRight size={16} /></Link></main>} /></Routes>{authOpen && <AuthDialog onClose={() => setAuthOpen(false)} />}</>
}

export default function App() {
  return <StoreProvider><AppContent /></StoreProvider>
}
