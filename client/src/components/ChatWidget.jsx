// Floating AI shop assistant (answers in Bangla, English or Banglish).
// When the customer asks to see products, the answer comes with real product cards from the database.
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api, taka } from '../api.js';
import { useCart } from '../context/CartContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { ChatIcon, CloseIcon } from './Icons.jsx';

const QUICK = ['সোফা দেখাও', 'Lamps under 3000', 'kom daamer ghori ache?', 'ডেলিভারি চার্জ কত?'];

function StockBadge({ stock }) {
  if (stock <= 0) return <span className="stock-badge out">Out of stock</span>;
  if (stock <= 3) return <span className="stock-badge low">Only {stock} left</span>;
  return <span className="stock-badge ok">In stock</span>;
}

function ProductCards({ products, onOpen }) {
  const { addItem, items } = useCart();
  const toast = useToast();

  function add(p) {
    const inCart = items.filter((i) => i.productId === p.id).reduce((s, i) => s + i.quantity, 0);
    if (inCart + 1 > p.stock) {
      toast(`Only ${p.stock} available, and ${inCart} already in your cart`, { type: 'error' });
      return;
    }
    // same defaults as the product page: the first colour and size
    addItem({ _id: p.id, name: p.name, price: p.price, stock: p.stock, media: { thumb: p.thumbnail } }, { color: p.colors?.[0] || '', size: p.sizes?.[0] || '' });
    toast(`${p.name} added to cart`, { action: { label: 'View cart', to: '/cart' } });
  }

  return (
    <div className="chat-cards" role="list" aria-label="Products">
      {products.map((p) => (
        <div className="chat-card" role="listitem" key={p.id}>
          <Link to={`/product/${p.id}`} className="chat-card-photo" onClick={onOpen} tabIndex={-1} aria-hidden="true">
            {p.thumbnail ? <img src={p.thumbnail} alt="" loading="lazy" width="600" height="600" /> : <span className="chat-card-noimg">📦</span>}
            {p.has3D && <span className="chat-card-3d">3D</span>}
          </Link>
          <Link to={`/product/${p.id}`} className="chat-card-name" onClick={onOpen}>{p.name}</Link>
          <div className="chat-card-meta">
            <b>{taka(p.price)}</b>
            <StockBadge stock={p.stock} />
          </div>
          <div className="chat-card-actions">
            <button type="button" className="btn small" disabled={p.stock <= 0} onClick={() => add(p)}>Add to cart</button>
            <div className="chat-card-links">
              <Link to={`/product/${p.id}`} className="btn small ghost" onClick={onOpen}>View</Link>
              {p.has3D && <Link to={`/product/${p.id}`} className="btn small ghost" onClick={onOpen}>View in 3D</Link>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "আসসালামু আলাইকুম! Hi! 👋 I'm the Roomly assistant. Tell me what you're looking for, or ask about price, delivery or payment." },
  ]);
  const bottomRef = useRef(null);
  const location = useLocation();
  const productId = location.pathname.startsWith('/product/') ? location.pathname.split('/')[2] : undefined;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, open]);

  // On a phone the chat covers the page, so it closes when a card opens a product (the conversation is kept)
  const onOpen = () => {
    if (window.matchMedia('(max-width: 640px)').matches) setOpen(false);
  };

  async function send(text) {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setInput('');
    setSending(true);
    try {
      // the previous search, so "cheaper ones", "show more" and "only black" can refine it
      const lastSearch = [...messages].reverse().find((m) => m.search)?.search;
      // the first greeting is not sent; the AI is told which products it showed before
      const history = next.slice(1).map((m) => ({
        role: m.role,
        content: m.products?.length ? `${m.content}\n[Shown: ${m.products.map((p) => `${p.name} (${p.price} BDT)`).join('; ')}]` : m.content,
      }));
      const res = await api('/chat', { method: 'POST', body: { messages: history, productId, lastSearch } });
      setMessages((m) => [...m, { role: 'assistant', content: res.reply, products: res.products || [], search: res.search || null }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', content: `⚠️ ${err.message}` }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={`chat ${open ? 'open' : ''}`}>
      {open && (
        <div className="chat-box" role="dialog" aria-label="Roomly assistant">
          <div className="chat-head">
            <span className="chat-dot" aria-hidden="true" />
            <b>Roomly assistant</b>
            <small>বাংলা · English</small>
            <button onClick={() => setOpen(false)} aria-label="Close chat">✕</button>
          </div>
          <div className="chat-messages" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={`msg-row ${m.role}`}>
                <div className={`msg ${m.role}`}>{m.content}</div>
                {m.products?.length > 0 && <ProductCards products={m.products} onOpen={onOpen} />}
              </div>
            ))}
            {sending && <div className="msg assistant typing">typing…</div>}
            <div ref={bottomRef} />
          </div>
          {messages.length <= 1 && (
            <div className="chat-quick">
              {QUICK.map((q) => (
                <button key={q} onClick={() => send(q)}>{q}</button>
              ))}
            </div>
          )}
          <form
            className="chat-input"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type a message…" aria-label="Message" />
            <button className="btn small" disabled={sending}>Send</button>
          </form>
        </div>
      )}
      <button className="chat-fab" onClick={() => setOpen(!open)} aria-label={open ? 'Close chat' : 'Open chat'}>
        {open ? <CloseIcon /> : <ChatIcon />}
      </button>
    </div>
  );
}
