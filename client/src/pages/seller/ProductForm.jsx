import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import ModelViewer from '../../components/ModelViewer.jsx';
import { MAX_PHOTOS, checkModel, checkPhoto, discardUploads, fileSize, uploadModel, uploadPhoto } from '../../uploads.js';

const EMPTY = { name: '', description: '', category: '', price: '', stock: '', colors: '', sizes: '', image: '', modelUrl: '', arModelUrl: '', featured: false, sizeW: '', sizeD: '', sizeH: '' };
let nextKey = 0;
const key = () => `k${++nextKey}`;

function Progress({ value, label }) {
  return (
    <div className="upload-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
      <span style={{ width: `${value}%` }} />
    </div>
  );
}

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const loadedSize = useRef(null); // W/D/H as loaded, so an unchanged size is not re-sent
  // photos: { key, photo, thumb, preview, status: 'done' | 'uploading' | 'processing' | 'error', progress, error }
  const [photos, setPhotos] = useState([]);
  // model upload state: null, or { name, size, status: 'uploading' | 'processing' | 'done' | 'error', progress, error, warning }
  const [modelUp, setModelUp] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fresh = useRef(new Set()); // every file uploaded on this page; unused ones are deleted when leaving
  const photoInput = useRef(null);
  const modelInput = useRef(null);

  useEffect(() => {
    if (!id) return;
    api(`/products/${id}`)
      .then((p) => {
        const sz = { sizeW: p.size?.w ?? '', sizeD: p.size?.d ?? '', sizeH: p.size?.h ?? '' };
        loadedSize.current = JSON.stringify(Object.values(sz).map(String));
        setForm({ ...EMPTY, ...p, ...sz, image: p.media?.photo ? '' : p.image || '', colors: p.colors.join(', '), sizes: p.sizes.join(', ') });
        if (p.media?.photo) {
          const list = [{ photo: p.media.photo, thumb: p.media.thumb || p.media.photo }, ...(p.media.gallery || [])];
          setPhotos(list.filter((x) => x.photo).map((x) => ({ key: key(), photo: x.photo, thumb: x.thumb || x.photo, status: 'done' })));
        }
      })
      .catch((e) => setError(e.message));
  }, [id]);

  // Leaving the page (saved or not): delete uploads no product uses. The server keeps files the saved product uses.
  useEffect(() => {
    const files = fresh.current;
    return () => discardUploads([...files]);
  }, []);
  // Free the local photo previews
  const previews = useRef([]);
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toList = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
  const updatePhoto = (k, patch) => setPhotos((list) => list.map((p) => (p.key === k ? { ...p, ...patch } : p)));
  const track = (...urls) => urls.forEach((u) => u && fresh.current.add(u));

  // ---------- photos ----------
  function addPhotos(fileList) {
    const files = [...fileList];
    if (photoInput.current) photoInput.current.value = '';
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) return toast(`Up to ${MAX_PHOTOS} photos per product`, { type: 'error' });
    if (files.length > room) toast(`Only ${room} more photo${room > 1 ? 's' : ''} can be added (${MAX_PHOTOS} max)`, { type: 'error' });
    for (const file of files.slice(0, room)) {
      const problem = checkPhoto(file);
      if (problem) { toast(problem, { type: 'error' }); continue; }
      const k = key();
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      setPhotos((list) => [...list, { key: k, preview, status: 'uploading', progress: 0 }]);
      uploadPhoto(file, {
        userId: user.id,
        onProgress: (progress) => updatePhoto(k, { progress }),
        onStage: (status, rawUrl) => { track(rawUrl); updatePhoto(k, { status, progress: 100 }); },
      })
        .then(({ photo, thumb }) => { track(photo, thumb); updatePhoto(k, { photo, thumb, status: 'done' }); })
        .catch((err) => updatePhoto(k, { status: 'error', error: err.message }));
    }
  }
  function movePhoto(index, by) {
    setPhotos((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(index + by, 0, item);
      return next;
    });
  }
  // Removed photos are deleted from Blob when the product is saved (or right away if they were never saved)
  const removePhoto = (k) => setPhotos((list) => list.filter((p) => p.key !== k));

  // ---------- 3D model ----------
  function addModel(fileList) {
    const file = fileList[0];
    if (modelInput.current) modelInput.current.value = '';
    if (!file) return;
    const problem = checkModel(file);
    if (problem) return toast(problem, { type: 'error' });
    setModelUp({ name: file.name, size: file.size, status: 'uploading', progress: 0 });
    uploadModel(file, {
      userId: user.id,
      onProgress: (progress) => setModelUp((m) => m && { ...m, progress }),
      onStage: (status, rawUrl) => { track(rawUrl); setModelUp((m) => m && { ...m, status, progress: 100 }); },
    })
      .then(({ modelUrl, arModelUrl, warning }) => {
        track(modelUrl, arModelUrl);
        setForm((f) => ({ ...f, modelUrl, arModelUrl }));
        setModelUp((m) => ({ ...m, status: 'done', warning }));
        if (warning) toast(warning, { type: 'error' });
      })
      .catch((err) => setModelUp((m) => ({ ...m, status: 'error', error: err.message })));
  }
  function removeModel() {
    setForm((f) => ({ ...f, modelUrl: '', arModelUrl: '' }));
    setModelUp(null);
  }

  const busy = photos.some((p) => p.status === 'uploading' || p.status === 'processing') || ['uploading', 'processing'].includes(modelUp?.status);
  const readyPhotos = photos.filter((p) => p.status === 'done');

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setSaving(true);
    setError('');
    const body = {
      name: form.name,
      description: form.description,
      category: form.category || 'General',
      price: Number(form.price),
      stock: Number(form.stock),
      colors: toList(form.colors),
      sizes: toList(form.sizes),
      photos: readyPhotos.map(({ photo, thumb }) => ({ photo, thumb })),
      image: form.image.trim(),
      modelUrl: form.modelUrl.trim(),
      arModelUrl: form.arModelUrl,
      featured: Boolean(form.featured),
    };
    const sizeNow = [form.sizeW, form.sizeD, form.sizeH].map(String);
    if (JSON.stringify(sizeNow) !== loadedSize.current) {
      body.size = sizeNow.every((v) => v === '') ? null : { w: form.sizeW, d: form.sizeD, h: form.sizeH };
    }
    try {
      await api(id ? `/products/${id}` : '/products', { method: id ? 'PUT' : 'POST', body });
      toast(id ? 'Product updated' : 'Product added');
      navigate('/seller');
    } catch (err) {
      setError(err.message);
      toast(err.message, { type: 'error' });
      setSaving(false);
    }
  }

  const previewPhoto = readyPhotos[0]?.photo || photos[0]?.preview || form.image;

  return (
    <div className="page product-page">
      <form className="card form" onSubmit={submit}>
        <h1>{id ? 'Edit product' : 'Add product'}</h1>
        <label>Name<input required value={form.name} onChange={set('name')} /></label>
        <label>Description<textarea rows={3} value={form.description} onChange={set('description')} /></label>
        <div className="two">
          <label>Category<input value={form.category} onChange={set('category')} placeholder="Footwear" /></label>
          <label>Price (৳)<input type="number" min="0" required value={form.price} onChange={set('price')} /></label>
          <label>Stock<input type="number" min="0" required value={form.stock} onChange={set('stock')} /></label>
        </div>
        <div className="two">
          <label>Colors (comma separated)<input value={form.colors} onChange={set('colors')} placeholder="Black, White" /></label>
          <label>Sizes (comma separated)<input value={form.sizes} onChange={set('sizes')} placeholder="40, 41, 42" /></label>
        </div>
        <fieldset className="size-fields">
          <legend>Product size in cm <small className="muted">(used by “Will it fit?” and Compare)</small></legend>
          <div className="three">
            <label>Width<input type="number" inputMode="decimal" min="0.1" max="2000" step="0.1" value={form.sizeW} onChange={set('sizeW')} placeholder="e.g. 85" /></label>
            <label>Depth<input type="number" inputMode="decimal" min="0.1" max="2000" step="0.1" value={form.sizeD} onChange={set('sizeD')} placeholder="e.g. 77" /></label>
            <label>Height<input type="number" inputMode="decimal" min="0.1" max="2000" step="0.1" value={form.sizeH} onChange={set('sizeH')} placeholder="e.g. 107" /></label>
          </div>
        </fieldset>

        <fieldset className="upload-block">
          <legend>Photos <small className="muted">({photos.length}/{MAX_PHOTOS})</small></legend>
          <p className="upload-help">JPG, PNG or WebP, up to 5 MB each. The first photo is the main one.</p>
          <div className="photo-grid">
            {photos.map((p, i) => (
              <div key={p.key} className={`photo-tile ${p.status}`}>
                <img src={p.preview || p.thumb} alt={`Photo ${i + 1}`} />
                {i === 0 && p.status === 'done' && <span className="tile-badge">Main</span>}
                {(p.status === 'uploading' || p.status === 'processing') && (
                  <div className="tile-status">
                    <small>{p.status === 'uploading' ? `Uploading ${Math.round(p.progress || 0)}%` : 'Optimising…'}</small>
                    <Progress value={p.progress || 0} label={`Photo ${i + 1} upload`} />
                  </div>
                )}
                {p.status === 'error' && <div className="tile-status error" title={p.error}><small>Failed</small></div>}
                <div className="tile-actions">
                  <button type="button" onClick={() => movePhoto(i, -1)} disabled={i === 0} aria-label={`Move photo ${i + 1} left`}>‹</button>
                  <button type="button" onClick={() => removePhoto(p.key)} aria-label={`Remove photo ${i + 1}`}>×</button>
                  <button type="button" onClick={() => movePhoto(i, 1)} disabled={i === photos.length - 1} aria-label={`Move photo ${i + 1} right`}>›</button>
                </div>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <label className="photo-add">
                <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => addPhotos(e.target.files)} />
                <span aria-hidden="true">+</span>
                <small>Add photos</small>
              </label>
            )}
          </div>
          {photos.filter((p) => p.status === 'error').map((p) => <p key={p.key} className="alert error small">{p.error}</p>)}
        </fieldset>

        <fieldset className="upload-block">
          <legend>3D model <small className="muted">(optional)</small></legend>
          <p className="upload-help">A .glb file up to 20 MB. It adds the 3D view and “View in your room” (AR).</p>
          {modelUp && modelUp.status !== 'done' ? (
            <div className="model-file">
              <div className="model-info">
                <b>{modelUp.name}</b>
                <small className="muted">
                  {fileSize(modelUp.size)} · {modelUp.status === 'uploading' ? `Uploading ${Math.round(modelUp.progress)}%` : modelUp.status === 'processing' ? 'Checking the model and making the AR copy…' : 'Upload failed'}
                </small>
                {modelUp.status !== 'error' && <Progress value={modelUp.progress} label="3D model upload" />}
                {modelUp.error && <p className="alert error small">{modelUp.error}</p>}
              </div>
              {modelUp.status === 'error' && <button type="button" className="link" onClick={() => setModelUp(null)}>Dismiss</button>}
            </div>
          ) : form.modelUrl ? (
            <div className="model-file">
              <div className="model-info">
                <b>{modelUp?.name || decodeURIComponent(form.modelUrl.split('/').pop().split('?')[0])}</b>
                <small className={form.arModelUrl ? 'ok' : 'muted'}>{form.arModelUrl ? '✓ 3D view and AR ready' : '3D view ready'}</small>
              </div>
              <div className="model-actions">
                <label className="link">Replace<input type="file" accept=".glb,model/gltf-binary" hidden onChange={(e) => addModel(e.target.files)} /></label>
                <button type="button" className="link danger" onClick={removeModel}>Remove</button>
              </div>
            </div>
          ) : (
            <label className="model-add">
              <input ref={modelInput} type="file" accept=".glb,model/gltf-binary" onChange={(e) => addModel(e.target.files)} />
              <span aria-hidden="true">⬆</span> Choose a .glb file
            </label>
          )}
        </fieldset>

        <details className="advanced">
          <summary>Advanced: use links instead of uploads</summary>
          <label>Image URL <small className="muted">(used only when there are no photos above)</small>
            <input value={form.image} onChange={set('image')} placeholder="https://…/photo.jpg" />
          </label>
          <label>3D model URL (.glb)
            <input value={form.modelUrl} onChange={(e) => { setModelUp(null); setForm((f) => ({ ...f, modelUrl: e.target.value, arModelUrl: '' })); }} placeholder="https://…/model.glb" />
          </label>
          <small className="muted">Free .glb models: Poly Haven (CC0), Sketchfab (downloadable) or Poly Pizza. A pasted model gets no separate AR copy.</small>
        </details>

        <label className="check">
          <input type="checkbox" checked={Boolean(form.featured)} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
          Feature on the home page (best with a small 3D model)
        </label>
        {error && <p className="alert error">{error}</p>}
        <button className="btn full" disabled={saving || busy}>{saving ? 'Saving…' : busy ? 'Waiting for uploads…' : 'Save product'}</button>
      </form>

      <div className="viewer card">
        {form.modelUrl ? (
          <ModelViewer src={form.modelUrl} poster={previewPhoto || undefined} camera-controls auto-rotate shadow-intensity="1" style={{ width: '100%', height: '100%' }} />
        ) : previewPhoto ? (
          <img src={previewPhoto} alt="Main photo preview" />
        ) : (
          <div className="center muted">Your main photo or 3D model preview appears here</div>
        )}
      </div>
    </div>
  );
}
