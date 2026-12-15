const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { getJwtSecret } = require('../config/jwtSecret');
const {
  ACCESS_COOKIE,
  CSRF_COOKIE,
  accessCookieOptions,
  csrfCookieOptions,
  clearCookieOptions,
} = require('../config/authCookie');

const MIN_PASSWORD_LENGTH = 8;

function validatePassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return null;
}

async function issueAuth(res, user, tokenVersion = 0) {
  const token = jwt.sign(
    { userId: user.id, v: tokenVersion },
    await getJwtSecret(),
    { expiresIn: '7d' }
  );
  const csrfToken = crypto.randomBytes(32).toString('hex');
  res.cookie(ACCESS_COOKIE, token, accessCookieOptions());
  res.cookie(CSRF_COOKIE, csrfToken, csrfCookieOptions());
  return csrfToken;
}

function clearAuth(res) {
  res.clearCookie(ACCESS_COOKIE, clearCookieOptions(true));
  res.clearCookie(CSRF_COOKIE, clearCookieOptions(false));
}

const register = async (req, res) => {
  try {
    const { name, phone, password, address } = req.body;

    if (!name || !phone || !password) {
      return res.status(400).json({ error: 'Name, phone, and password are required' });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    const existingUser = await db.query('SELECT id FROM users WHERE phone = $1', [phone]);
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'Phone number already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await db.query(
      'INSERT INTO users (name, phone, password_hash, address) VALUES ($1, $2, $3, $4) RETURNING id, name, phone, address, role, created_at',
      [name, phone, passwordHash, address]
    );

    const user = result.rows[0];
    await issueAuth(res, user, 0);

    res.status(201).json({ user });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const login = async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).json({ error: 'Phone and password are required' });
    }

    const result = await db.query('SELECT * FROM users WHERE phone = $1', [phone]);
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    await issueAuth(res, user, user.token_version || 0);
    delete user.password_hash;
    delete user.token_version;
    res.json({ user });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const logout = async (req, res) => {
  clearAuth(res);
  res.json({ ok: true });
};

const getMe = async (req, res) => {
  res.json({ user: req.user });
};

const updateProfile = async (req, res) => {
  try {
    const { name, address, currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Current password is required to set a new password' });
      }
      const passwordError = validatePassword(newPassword);
      if (passwordError) {
        return res.status(400).json({ error: passwordError });
      }
      const result = await db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
      const valid = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
      if (!valid) {
        return res.status(400).json({ error: 'Current password is incorrect' });
      }
      const newHash = await bcrypt.hash(newPassword, 10);
      await db.query(
        'UPDATE users SET name = COALESCE($1, name), address = COALESCE($2, address), password_hash = $3, token_version = token_version + 1 WHERE id = $4',
        [name, address, newHash, userId]
      );
      const updated = await db.query('SELECT id, name, phone, address, role, token_version FROM users WHERE id = $1', [userId]);
      // Re-issue auth so this session stays valid after password rotation.
      await issueAuth(res, updated.rows[0], updated.rows[0].token_version || 0);
      delete updated.rows[0].token_version;
      return res.json({ user: updated.rows[0] });
    }

    await db.query(
      'UPDATE users SET name = COALESCE($1, name), address = COALESCE($2, address) WHERE id = $3',
      [name, address, userId]
    );
    const updated = await db.query('SELECT id, name, phone, address, role FROM users WHERE id = $1', [userId]);
    res.json({ user: updated.rows[0] });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const deleteAccount = async (req, res) => {
  try {
    const { password } = req.body;
    const userId = req.user.id;

    if (!password) {
      return res.status(400).json({ error: 'Password is required to delete your account' });
    }

    const result = await db.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const valid = await bcrypt.compare(password, result.rows[0].password_hash);
    if (!valid) {
      return res.status(400).json({ error: 'Incorrect password' });
    }

    await db.query('DELETE FROM users WHERE id = $1', [userId]);
    clearAuth(res);
    res.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const getAllUsers = async (req, res) => {
  try {
    const result = await db.query('SELECT id, name, phone, address, role, created_at FROM users ORDER BY created_at DESC');
    res.json({ users: result.rows });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const adminAddUser = async (req, res) => {
  try {
    const { name, phone, password, address, role } = req.body;
    if (!name || !phone || !password) {
      return res.status(400).json({ error: 'Name, phone, and password are required' });
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }
    const existing = await db.query('SELECT id FROM users WHERE phone = $1', [phone]);
    if (existing.rows.length > 0) return res.status(400).json({ error: 'Phone already exists' });

    const hash = await bcrypt.hash(password, 10);
    const result = await db.query(
      'INSERT INTO users (name, phone, password_hash, address, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, phone, address, role, created_at',
      [name, phone, hash, address || null, role || 'customer']
    );
    res.status(201).json({ user: result.rows[0] });
  } catch (error) {
    console.error('Admin add user error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const adminUpdateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, name, address, phone, password } = req.body;

    if (phone) {
      const duplicate = await db.query('SELECT id FROM users WHERE phone = $1 AND id <> $2', [phone, id]);
      if (duplicate.rows.length > 0) {
        return res.status(400).json({ error: 'Phone number already in use' });
      }
    }

    let updateQuery = 'UPDATE users SET role = COALESCE($1, role), name = COALESCE($2, name), address = COALESCE($3, address), phone = COALESCE($4, phone)';
    let params = [role, name, address, phone];
    
    if (password) {
      const passwordError = validatePassword(password);
      if (passwordError) {
        return res.status(400).json({ error: passwordError });
      }
      const hash = await bcrypt.hash(password, 10);
      // Bump token_version so existing sessions for this user are invalidated.
      updateQuery += ', password_hash = $' + (params.length + 1) + ', token_version = token_version + 1';
      params.push(hash);
    }
    
    updateQuery += ' WHERE id = $' + (params.length + 1) + ' RETURNING id, name, phone, address, role';
    params.push(id);
    
    const result = await db.query(updateQuery, params);
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error('Admin update user error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

const adminDeleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user.id === parseInt(id)) return res.status(400).json({ error: 'You cannot delete your own admin account' });
    
    await db.query('DELETE FROM users WHERE id = $1', [id]);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Admin delete user error:', error);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = { register, login, logout, getMe, updateProfile, deleteAccount, getAllUsers, adminAddUser, adminUpdateUser, adminDeleteUser };