// Share a product: the phone's share sheet (Web Share API: Messenger, WhatsApp, Facebook…) or copy the link.
import { useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';
import { ShareIcon } from './Icons.jsx';

export default function ShareButton({ title, text }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function share() {
    const url = window.location.href.split('#')[0];
    if (navigator.share) {
      try {
        setBusy(true);
        await navigator.share({ title, text, url });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return; // the customer closed the share sheet
      } finally {
        setBusy(false);
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied. Paste it in Messenger or WhatsApp.');
    } catch {
      window.prompt('Copy this link:', url); // very old browsers
    }
  }

  return (
    <button type="button" className="heart-btn labelled" onClick={share} disabled={busy}>
      <ShareIcon width={18} height={18} /> <span>Share</span>
    </button>
  );
}
