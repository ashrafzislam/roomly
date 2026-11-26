// "View in your room" button for a <model-viewer>, replacing model-viewer's own AR button
// (which silently hides itself, or does nothing, when AR can't start).
// Android: switch the viewer to the AR-friendly .glb (arModelUrl: no meshopt, no WebP, because Scene Viewer downloads
// the file itself), wait for it to load, then activateAR(). iPhone: Quick Look opens the .usdz (ios-src) at once.
// When AR is not supported, or doesn't open, a friendly message is shown instead.
import { useEffect, useRef, useState } from 'react';

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
const IS_IOS = /iPad|iPhone|iPod/.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /Android/i.test(ua);

const MESSAGES = {
  android: "Your phone or browser doesn't support AR. Try Google Chrome, or update Google Play Services for AR.",
  ios: "Your iPhone or browser doesn't support AR. Try Safari, or update iOS.",
  desktop: 'AR works on phones. Open this page on your phone to see the product in your room.',
};
const unsupportedMessage = () => MESSAGES[IS_IOS ? 'ios' : IS_ANDROID ? 'android' : 'desktop'];

function waitForLoad(mv, ms = 30000) {
  return new Promise((resolve, reject) => {
    const done = (fn) => (e) => { clearTimeout(t); mv.removeEventListener('load', onLoad); mv.removeEventListener('error', onError); fn(e); };
    const onLoad = done(() => resolve());
    const onError = done(() => reject(new Error('load')));
    const t = setTimeout(onError, ms);
    mv.addEventListener('load', onLoad);
    mv.addEventListener('error', onError);
  });
}

// mvRef: ref to the <model-viewer>; arSrc: the AR .glb; switchToArSrc(): tells the parent to set src={arSrc}
export default function ArButton({ mvRef, arSrc, arActive, switchToArSrc }) {
  const [state, setState] = useState('idle'); // idle | loading | tap (model ready, tap again) | message
  const [message, setMessage] = useState('');
  const watch = useRef(null);

  const show = (text) => { setMessage(text); setState('message'); };

  // Did AR really open? WebXR reports "session-started"; Scene Viewer is another app, so the page gets hidden.
  // If neither happens soon after activateAR(), AR failed quietly: say so instead of doing nothing.
  useEffect(() => {
    const mv = mvRef.current;
    const opened = () => { clearTimeout(watch.current); };
    const onStatus = (e) => {
      if (e.detail?.status === 'session-started') opened();
      if (e.detail?.status === 'failed') { opened(); show(unsupportedMessage()); }
    };
    const onHide = () => { if (document.visibilityState === 'hidden') opened(); };
    mv?.addEventListener('ar-status', onStatus);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearTimeout(watch.current);
      mv?.removeEventListener('ar-status', onStatus);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [mvRef, arActive]);

  function start(mv) {
    setState('idle');
    if (IS_ANDROID) {
      clearTimeout(watch.current);
      watch.current = setTimeout(() => show(unsupportedMessage()), 6000);
    }
    mv.activateAR();
  }

  async function onClick() {
    const mv = mvRef.current;
    if (!mv) return;
    if (!mv.canActivateAR) return show(unsupportedMessage());
    if (state === 'tap' || IS_IOS || !arSrc || (arActive && mv.loaded)) return start(mv);
    setState('loading');
    try {
      const loaded = waitForLoad(mv);
      if (!arActive) switchToArSrc();
      await loaded;
    } catch {
      return show("The AR model didn't load. Check your internet connection and try again.");
    }
    // Opening AR needs a recent tap. If loading took too long, ask for one more tap.
    if (navigator.userActivation && !navigator.userActivation.isActive) return setState('tap');
    start(mv);
  }

  return (
    <>
      <button type="button" className="btn accent small ar-btn" onClick={onClick} disabled={state === 'loading'} aria-busy={state === 'loading'}>
        {state === 'loading' ? 'Preparing AR…' : state === 'tap' ? '📱 Tap to open AR' : '📱 View in your room'}
      </button>
      {state === 'message' && (
        <div className="ar-msg" role="status">
          <p>{message}</p>
          <button type="button" className="ar-msg-close" onClick={() => setState('idle')} aria-label="Close message">×</button>
        </div>
      )}
    </>
  );
}
