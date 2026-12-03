// "View in your room" button. Opens the phone's own AR app straight from the tap, with no
// waiting inside the page (a long wait makes the browser forget the tap and block AR):
//   Android: Google's Scene Viewer, via an intent link, with the AR-friendly .glb (no meshopt/WebP).
//            mode=ar_preferred falls back to Scene Viewer's 3D view on phones without ARCore.
//   iPhone/iPad: Quick Look, via a <a rel="ar"> link to the .usdz. If a product has no .usdz,
//            model-viewer builds one on the phone (activateAR).
//   Facebook/Instagram/Messenger in-app browsers, and computers: a message explaining what to do.
import { useEffect, useRef, useState } from 'react';

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const IS_IOS = /iPad|iPhone|iPod/.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /Android/i.test(ua);
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|MicroMessenger/i.test(ua);

const MESSAGES = {
  inApp: `AR can't open inside the Facebook / Instagram browser. Tap ⋯ and choose "Open in ${IS_IOS ? 'Safari' : 'Chrome'}", then try again.`,
  android: 'AR could not open. Make sure the Google app and "Google Play Services for AR" are installed and up to date, then try again in Chrome.',
  ios: 'AR could not open. Open this page in Safari and try again (needs iOS 13 or newer).',
  desktop: 'AR works on phones. Open this page on your phone to see the product in your room.',
};
const FAIL_HASH = '#ar-failed';
const abs = (u) => new URL(u, window.location.href).href;

function sceneViewerUrl(file, title) {
  const page = window.location.href.split('#')[0];
  const q = new URLSearchParams({ file: abs(file), mode: 'ar_preferred', resizable: 'false', title: title || '' });
  return `intent://arvr.google.com/scene-viewer/1.0?${q}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(page + FAIL_HASH)};end;`;
}

function openQuickLook(usdz) {
  const a = document.createElement('a');
  a.rel = 'ar';
  a.href = `${abs(usdz)}#allowsContentScaling=0`; // keep the real size
  a.appendChild(document.createElement('img')); // Safari only treats rel="ar" links with an <img> as AR links
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// mvRef: ref to the <model-viewer>; arSrc: AR .glb (Android); iosSrc: .usdz (iPhone); title: product name
export default function ArButton({ mvRef, arSrc, iosSrc, title }) {
  const [message, setMessage] = useState('');
  const watch = useRef(null);

  useEffect(() => {
    // Scene Viewer could not start (no Google app): Android sends the browser back here with #ar-failed
    if (window.location.hash === FAIL_HASH) {
      setMessage(MESSAGES.android);
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    const onHide = () => { if (document.visibilityState === 'hidden') clearTimeout(watch.current); };
    document.addEventListener('visibilitychange', onHide);
    return () => { clearTimeout(watch.current); document.removeEventListener('visibilitychange', onHide); };
  }, []);

  // If the AR app hasn't covered the page after a while, say so instead of doing nothing.
  const watchFor = (text, ms) => { clearTimeout(watch.current); watch.current = setTimeout(() => setMessage(text), ms); };

  function onClick() {
    setMessage('');
    const mv = mvRef.current;
    if (IN_APP) return setMessage(MESSAGES.inApp);
    if (IS_ANDROID) {
      const file = arSrc || mv?.src;
      if (!file) return setMessage(MESSAGES.android);
      watchFor(MESSAGES.android, 8000);
      window.location.href = sceneViewerUrl(file, title);
      return;
    }
    if (IS_IOS) {
      if (iosSrc) return openQuickLook(iosSrc);
      if (mv?.canActivateAR) return mv.activateAR();
      return setMessage(MESSAGES.ios);
    }
    setMessage(MESSAGES.desktop);
  }

  return (
    <>
      <button type="button" className="btn accent small ar-btn" onClick={onClick}>📱 View in your room</button>
      {message && (
        <div className="ar-msg" role="status">
          <p>{message}</p>
          <button type="button" className="ar-msg-close" onClick={() => setMessage('')} aria-label="Close message">×</button>
        </div>
      )}
    </>
  );
}
