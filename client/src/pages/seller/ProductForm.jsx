import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useToast } from '../../context/ToastContext.jsx';
import ModelViewer from '../../components/ModelViewer.jsx';

const EMPTY = { name: '', description: '', category: '', price: '', stock: '', colors: '', sizes: '', image: '', modelUrl: '', featured: false };

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (!id) return;
    api(`/products/${id}`)
      .then((p) => setForm({ ...p, colors: p.colors.join(', '), sizes: p.sizes.join(', ') }))
      .catch((e) => setError(e.message));
  }, [id]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const toList = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

  async function submit(e) {
    e.preventDefault();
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
      image: form.image,
      modelUrl: form.modelUrl,
      featured: Boolean(form.featured),
    };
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
        <label>Image URL<input value={form.image} onChange={set('image')} placeholder="https://…/photo.jpg" /></label>
        <label>
          3D model URL (.glb)
          <input value={form.modelUrl} onChange={set('modelUrl')} placeholder="https://…/model.glb" />
        </label>
        <small className="muted">
          Free .glb models: Sketchfab (downloadable), Poly Pizza, or Khronos glTF Sample Assets. Keep models under 5 MB.
        </small>
        <label className="check">
          <input type="checkbox" checked={Boolean(form.featured)} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
          Feature on the home page (best with a small 3D model)
        </label>
        {error && <p className="alert error">{error}</p>}
        <button className="btn full" disabled={saving}>{saving ? 'Saving…' : 'Save product'}</button>
      </form>

      <div className="viewer card">
        {form.modelUrl ? (
          <ModelViewer src={form.modelUrl} camera-controls auto-rotate shadow-intensity="1" style={{ width: '100%', height: '100%' }} />
        ) : (
          <div className="center muted">3D preview appears here when you add a .glb URL</div>
        )}
      </div>
    </div>
  );
}
