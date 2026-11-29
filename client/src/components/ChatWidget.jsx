// Floating AI shop assistant (answers in Bangla or English)
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { ChatIcon, CloseIcon } from './Icons.jsx';

const QUICK = ['ডেলিভারি চার্জ কত?', 'bKash e payment kivabe?', 'What products do you have?'];

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "আসসালামু আলাইকুম! Hi! 👋 I'm the Roomly assistant. Ask me about any product, price, delivery or payment." },
  ]);
  const bottomRef = useRef(null);
  const location = useLocation();
  const productId = location.pathname.startsWith('/product/') ? location.pathname.split('/')[2] : undefined;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  async function send(text) {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setInput('');
    setSending(true);
    try {
      // the first greeting is not sent, so the history starts with the customer
      const { reply } = await api('/chat', { method: 'POST', body: { messages: next.slice(1), productId } });
      setMessages((m) => [...m, { role: 'assistant', content: reply }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', content: `⚠️ ${err.message}` }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={`chat ${open ? 'open' : ''}`}>
      {open && (
        <div className="chat-box">
          <div className="chat-head">
            <span className="chat-dot" aria-hidden="true" />
            <b>Roomly assistant</b>
            <small>বাংলা · English</small>
            <button onClick={() => setOpen(false)} aria-label="Close chat">✕</button>
          </div>
          <div className="chat-messages">
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role}`}>{m.content}</div>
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
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type a message…" />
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
