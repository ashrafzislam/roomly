# Credits

## Photos (banners and categories)
All photos are from [Unsplash](https://unsplash.com) and used under the [Unsplash License](https://unsplash.com/license)
(free for commercial use; attribution appreciated, not required). Resized to 1600px WebP by `tools/process-photos.mjs`.

| File | Used for | Photo | Photographer |
|---|---|---|---|
| `client/public/images/hero.webp` | Home hero / lifestyle | [A smiling woman wears a sari](https://unsplash.com/photos/GP4DkFcEu5c) | Rejaul Karim |
| `client/public/images/furniture.webp` | Category: Furniture | [Modern and bright living space with minimalist design](https://unsplash.com/photos/Hu_6KP4m9xA) | Home Makers Interior |
| `client/public/images/lighting.webp` | Category: Lighting | [Pendant lamp hanged on white room](https://unsplash.com/photos/VtppxC-GfZs) | Tormius |
| `client/public/images/home-decor.webp` | Category: Home Decor | [A white vase with flowers in it on a shelf](https://unsplash.com/photos/P-W0iA-6iz4) | Georgia de Lotz |
| `client/public/images/kitchen.webp` | Category: Kitchen | [Cooked food on white ceramic plate](https://unsplash.com/photos/0j4bisyPo3M) | Shreyak Singh |
| `client/public/images/accessories.webp` | Category: Accessories | [Wayfarer-style sunglasses on a desk](https://unsplash.com/photos/qr2cn19ixQs) | Kirill |
| `client/public/images/footwear.webp` | Category: Footwear | [A pair of white sneakers on a white background](https://unsplash.com/photos/8GzbKs74yq4) | Maria Fernanda Pissioli |
| `client/public/images/fashion.webp` | Category: Fashion | [Clothing hangs on a rack in a minimalist boutique](https://unsplash.com/photos/pkOSF1frs1g) | Samuel Sng |
| `client/public/images/electronics.webp` | Category: Electronics | [Black and brown speaker on white table](https://unsplash.com/photos/EKfkHf2ftkw) | Med Badr Chemmaoui |
| `client/public/images/collectibles.webp` | Category: Collectibles | [An old camera sitting on top of a shelf](https://unsplash.com/photos/qghTEHmwoY4) | Jen Theodore |
| `client/public/images/toys.webp` | Category: Toys | [Colourful wooden toy cars](https://unsplash.com/photos/soPzKshLkfk) | Eric Prouzet |
| `client/public/images/lifestyle.webp` | Category: Lifestyle | [Man with backpack near tower (Qutub Minar, Delhi)](https://unsplash.com/photos/ofplmxR0II8) | Arun Anoop |

## 3D models and product photos
Product 3D models come from the [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets)
(CC-BY 4.0 or CC0, depending on the model; see each model's folder for its author and licence).
They were compressed by `tools/optimize-models.mjs`, and every product photo in `client/public/products`
was rendered from that same model by `tools/render-products.mjs`, so photos always match the 3D view.

## Fonts
Barlow Condensed, Inter and Hind Siliguri from Google Fonts (SIL Open Font License).

## Code
meshoptimizer decoder (`client/public/vendor/meshopt_decoder.js`), MIT License, by Arseny Kapoulkine.
