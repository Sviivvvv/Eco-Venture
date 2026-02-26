import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET;
const DEFAULT_EXP = process.env.JWT_EXPIRES || '7d';

// creates a JWT with a safe role value
export function signToken(user, exp = DEFAULT_EXP) {
  const role = user.role === 'admin' ? 'admin' : 'customer';
  return jwt.sign({ id: user.id, username: user.username, role }, SECRET, { expiresIn: exp });
}

// reads a Bearer token from the Authorization header
function getBearerToken(req) {
  const h = (req.headers.authorization || '').trim();
  return h.startsWith('Bearer ') ? h.slice(7) : null;
}

// verifies the token and puts the decoded user on req.user
export function authRequired(req, res, next) {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    req.user = jwt.verify(token, SECRET);
    if (req.user.role !== 'admin') req.user.role = 'customer';
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// blocks non-admins; expects authRequired to have run
export function adminRequired(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Unauthenticated' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
  next();
}
