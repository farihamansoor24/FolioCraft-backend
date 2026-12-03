export function notFoundHandler(req, res) {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  const isClientUploadOrParseError =
    err?.name === 'MulterError' ||
    err?.name === 'ValidationError' ||
    err?.name === 'CastError' ||
    err?.type === 'entity.parse.failed';

  const statusCode =
    err?.statusCode ||
    err?.http_code ||
    (isClientUploadOrParseError ? 400 : 500);

  const message =
    err?.code === 'LIMIT_FILE_SIZE'
      ? 'Uploaded image exceeds the 5 MB size limit.'
      : err?.message || err?.error?.message || 'An unexpected server error occurred.';

  if (statusCode >= 500) {
    console.error('[API Error]', message);
  }

  res.status(statusCode).json({ message });
}
