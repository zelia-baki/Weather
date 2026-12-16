import React, { useEffect, useState } from 'react';
import { Outlet, NavLink, Link, useLocation } from 'react-router-dom';
import { BRAND } from '../../brand';
import { CartProvider, useCart } from '../../context/CartContext';
import LiveAuctionBar from '../Auction/LiveAuctionBar';
import AuctionPopup from '../Auction/AuctionPopup';
import { ActivityFeed, LIVE_CSS, IS_TUME } from './live';
import {
  BG, INK, BROWN, GREEN, BORDER, MUTED, FAINT, sans, serif, FONTS_URL, EASE,
  STORE_NAV, STORE_BLURB,
} from './storefront';

// =============================================================================
//  src/components/Shop/ShopLayout.jsx — the shell around shop, auctions, receipts
//
//  Same header and footer as the landing page, same navigation (STORE_NAV),
//  so moving from the landing into the shop or an auction feels like one site.
//
//  The cart counts LINES, not the sum of quantities: adding 12.5 kg and
//  3 bags means nothing.
// =============================================================================

const HOME = BRAND.landingIsShop ? '/' : '/welcome';

const CartIcon = ({ color }) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={color}
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" />
  </svg>
);

const CartButton = ({ night = false }) => {
  const { totalCount } = useCart();
  const { pathname } = useLocation();
  const active = pathname === '/shop/checkout';

  return (
    <Link to="/shop/checkout" aria-label={`Cart, ${totalCount} item(s)`}
      style={{
        ...sans, display: 'inline-flex', alignItems: 'center', gap: 8,
        padding: '9px 16px', borderRadius: 100, textDecoration: 'none',
        fontSize: 13, fontWeight: 600,
        border: `1px solid ${active ? INK : night ? 'rgba(255,255,255,0.3)' : BORDER}`,
        background: active ? INK : 'transparent',
        color: active || night ? '#fff' : INK,
        transition: `all .3s ${EASE}`,
      }}>
      <CartIcon color={active || night ? '#fff' : INK} />
      Cart
      {totalCount > 0 && (
        <span style={{ minWidth: 19, height: 19, borderRadius: 100, background: BROWN, color: '#fff',
          fontSize: 11, fontWeight: 700, display: 'inline-flex', alignItems: 'center',
          justifyContent: 'center', padding: '0 6px' }}>
          {totalCount}
        </span>
      )}
    </Link>
  );
};

/** True on the landing page, where the header floats over the hero. */
const useOnLanding = () => {
  const { pathname } = useLocation();
  return pathname === '/welcome' || (BRAND.landingIsShop && pathname === '/');
};

/** True once the page has been scrolled a little. */
const useScrolled = (threshold = 40) => {
  const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > threshold);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);
  return scrolled;
};

/** 2tume: a thin orange bar under the header that fills as the page is read. */
const ReadingProgress = () => {
  const [p, setP] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setP(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame); };
  }, []);
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: 0, bottom: -1, height: 2, width: `${p * 100}%`,
      background: 'linear-gradient(90deg, #d24e0c, #ff8a3d)', boxShadow: '0 0 10px rgba(210,78,12,0.6)',
      transition: 'width .1s linear', pointerEvents: 'none' }} />
  );
};

const ShopHeader = () => {
  const [open, setOpen] = useState(false);
  const onLanding = useOnLanding();
  const scrolled = useScrolled();
  // Over the landing hero the header is see-through; everywhere else, and as
  // soon as the visitor scrolls, it is the usual frosted bar.
  const floating = onLanding && !scrolled && !open;
  // The 2tume landing opens on a dark hero: the floating header turns light.
  const night = floating && BRAND.key === '2tume';

  const linkStyle = ({ isActive }) => ({
    ...sans, fontSize: 13.5, textDecoration: 'none', padding: '6px 0',
    color: night ? (isActive ? '#fff' : 'rgba(255,255,255,0.72)') : (isActive ? INK : MUTED),
    fontWeight: isActive ? 600 : 400,
    borderBottom: `1.5px solid ${isActive ? BROWN : 'transparent'}`,
    transition: 'color .25s ease, border-color .25s ease',
  });

  return (
    <header style={{ position: onLanding ? 'fixed' : 'sticky', top: 0, left: 0, right: 0, zIndex: 40,
      background: floating ? 'transparent' : 'rgba(248,245,239,0.9)',
      backdropFilter: floating ? 'none' : 'blur(10px)',
      borderBottom: `1px solid ${floating ? 'transparent' : BORDER}`,
      transition: `background .4s ${EASE}, border-color .4s ${EASE}` }}>
      <LiveAuctionBar />
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '0 24px', height: 68,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24 }}>

        <Link to={HOME} style={{ ...serif, fontSize: 27, color: night ? '#fff' : INK, textDecoration: 'none', lineHeight: 1, flexShrink: 0,
          fontWeight: BRAND.key === '2tume' ? 700 : 400, letterSpacing: BRAND.key === '2tume' ? -0.5 : 0, transition: 'color .4s ease' }}>
          {BRAND.name}
        </Link>

        <nav className="shop-nav-desktop" style={{ display: 'flex', gap: 30, alignItems: 'center' }}>
          {STORE_NAV.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} className={night ? 'shop-link-night' : 'shop-link'} style={linkStyle}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          {localStorage.getItem('token') && (
            <Link to="/shop/orders" className={night ? 'shop-link-night' : 'shop-link'}
              style={{ ...sans, fontSize: 13.5, textDecoration: 'none', color: night ? '#fff' : INK, whiteSpace: 'nowrap' }}>
              My orders
            </Link>
          )}
          <CartButton night={night} />
          <button onClick={() => setOpen(o => !o)} aria-label="Menu" aria-expanded={open}
            className="shop-nav-toggle"
            style={{ ...sans, display: 'none', background: 'none', border: 'none', cursor: 'pointer',
              fontSize: 22, color: night ? '#fff' : INK, padding: '4px 6px', lineHeight: 1 }}>
            {open ? '×' : '☰'}
          </button>
        </div>
      </div>

      {IS_TUME && <ReadingProgress />}
      {open && (
        <nav className="shop-nav-mobile" style={{ borderTop: `1px solid ${BORDER}`, padding: '6px 24px 16px' }}>
          {STORE_NAV.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setOpen(false)}
              style={({ isActive }) => ({
                ...sans, display: 'block', padding: '12px 0', fontSize: 15, textDecoration: 'none',
                borderBottom: `1px solid ${BORDER}`,
                color: isActive ? GREEN : INK, fontWeight: isActive ? 600 : 400,
              })}>
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
};

const FooterColumn = ({ title, links }) => (
  <div>
    <div style={{ ...sans, fontSize: 10.5, letterSpacing: 1.6, textTransform: 'uppercase', color: FAINT, marginBottom: 14 }}>
      {title}
    </div>
    {links.map(([label, to]) => (
      <Link key={to} to={to} className="shop-link"
        style={{ ...sans, display: 'block', fontSize: 13.5, marginBottom: 10, color: MUTED, textDecoration: 'none' }}>
        {label}
      </Link>
    ))}
  </div>
);

const ShopFooter = () => (
  <footer style={{ background: BG, padding: '0 24px 40px' }}>
    <div style={{ maxWidth: 1180, margin: '0 auto', paddingTop: 80, borderTop: `1px solid ${BORDER}` }}>
      <p style={{ ...serif, fontSize: 'clamp(36px, 5.4vw, 76px)', lineHeight: 1, fontWeight: 500, color: INK, margin: '0 0 64px' }}>
        {BRAND.key === '2tume'
          ? <>Every lot graded. <em style={{ color: GREEN, fontStyle: 'normal' }}>Every trade on record.</em></>
          : <>Good things come <em style={{ color: GREEN }}>from somewhere.</em></>}
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 40, flexWrap: 'wrap', marginBottom: 56 }}>
        <div style={{ maxWidth: 340 }}>
          <div style={{ ...serif, fontSize: 30, color: INK, lineHeight: 1, marginBottom: 14 }}>{BRAND.name}</div>
          <p style={{ ...sans, fontSize: 13.5, lineHeight: 1.7, color: MUTED, margin: 0 }}>{STORE_BLURB}</p>
        </div>
        <div style={{ display: 'flex', gap: 64, flexWrap: 'wrap' }}>
          <FooterColumn title="Buy" links={STORE_NAV.map(n => [n.label, n.to])} />
          <FooterColumn title="Company" links={[['Home', HOME],
            // Nkusu: the shop lives under the platform; one link back to nkusu.com.
            ...(BRAND.landingIsShop ? [] : [['Nkusu platform', '/']]),
            ...(STORE_NAV.some(n => n.to === '/shop/ourstory') ? [] : [['Our story', '/shop/ourstory']]),
            ['My orders', '/shop/orders'], ['Contact', '/contactus'], ['Sign in', '/login']]} />
          <FooterColumn title="Legal" links={[['Privacy Policy', '/privacy'], ['Terms and Conditions', '/terms']]} />
        </div>
      </div>
      <div style={{ ...sans, fontSize: 12, color: FAINT, display: 'flex', gap: 18, flexWrap: 'wrap' }}>
        <span>© {new Date().getFullYear()} {BRAND.name}</span>
        <Link to="/privacy" className="shop-link" style={{ color: FAINT, textDecoration: 'none' }}>Privacy</Link>
        <Link to="/terms" className="shop-link" style={{ color: FAINT, textDecoration: 'none' }}>Terms</Link>
      </div>
    </div>
  </footer>
);

const ShopLayout = () => {
  const { pathname } = useLocation();
  return (
  <CartProvider>
    <div style={{ background: BG, minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <ShopHeader />
      <main style={{ flex: 1 }}>
        {/* 2tume: each page arrives with a short fade-up */}
        {IS_TUME ? <div key={pathname} className="live-page"><Outlet /></div> : <Outlet />}
      </main>
      <ShopFooter />
      {IS_TUME && <ActivityFeed />}
      {IS_TUME && <AuctionPopup />}

      <style>{`
        @import url('${FONTS_URL}');
        ${IS_TUME ? LIVE_CSS : ''}
        .shop-link:hover { color: ${INK} !important; }
        .shop-link-night:hover { color: #fff !important; }
        @media (max-width: 760px) {
          .shop-nav-desktop { display: none !important; }
          .shop-nav-toggle  { display: inline-block !important; }
        }
        @media (min-width: 761px) {
          .shop-nav-mobile { display: none !important; }
        }
      `}</style>
    </div>
  </CartProvider>
  );
};

export default ShopLayout;
