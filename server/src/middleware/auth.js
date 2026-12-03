import jwt from 'jsonwebtoken';

// Requires a valid login token: "Authorization: Bearer <token>"
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Please log in first' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET); // { id, role, name }
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired, please log in again' });
  }
}

export function requireSeller(req, res, next) {
  if (req.user?.role !== 'seller') {
    return res.status(403).json({ message: 'Seller account required' });
  }
  next();
}

// Reads the login token when there is one, but also lets guests through (req.user stays undefined)
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    } catch {
      /* expired or bad token: treat as a guest */
    }
  }
  next();
}
