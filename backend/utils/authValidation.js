export const normalizeUsername = (value) => value.trim().toLowerCase();
export const normalizeEmail = (value) => value.trim().toLowerCase();

export const validateUsername = (value) => {
  if (typeof value !== 'string') return 'Username is required';
  const username = normalizeUsername(value);
  if (username.length < 3 || username.length > 30) return 'Username must be between 3 and 30 characters';
  if (!/^[a-z0-9._]+$/.test(username)) return 'Username can only use letters, numbers, periods, and underscores';
  return '';
};

export const validateEmail = (value) => {
  if (typeof value !== 'string') return 'Enter a valid email address';
  const email = normalizeEmail(value);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address';
  return '';
};

export const validatePassword = (value) => {
  if (typeof value !== 'string' || value.length < 8) return 'Password must be at least 8 characters';
  if (Buffer.byteLength(value, 'utf8') > 72) return 'Password must be 72 bytes or fewer';
  return '';
};
