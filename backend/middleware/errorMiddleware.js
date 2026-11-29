export function notFound(req, res, _next) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(error, _req, res, _next) {
  if (error.name === 'MulterError') {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    return res.status(tooLarge ? 413 : 400).json({
      message: tooLarge ? 'Media must be 20 MB or smaller' : 'Choose one media file to upload'
    });
  }
  const status = error.status || (error.name === 'ValidationError' ? 400 : 500);
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0];
    const message = field === 'email'
      ? 'An account with this email already exists. Try logging in instead.'
      : field === 'username'
        ? 'That username is already taken. Please choose another one.'
        : 'That value is already in use.';
    return res.status(409).json({ message });
  }
  res.status(status).json({
    message: status === 500 ? 'An unexpected server error occurred' : error.message,
    ...(process.env.NODE_ENV !== 'production' && status === 500 ? { detail: error.message } : {})
  });
}
