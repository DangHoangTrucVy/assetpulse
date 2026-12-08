export const errorHandler = (err, req, res, next) => {
  // Xử lý lỗi trùng Unique Index của MongoDB (E11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      error_code: 'DUPLICATE_ENTRY',
      message: `Giá trị của trường '${field}' đã tồn tại trong hệ thống.`,
    });
  }

  // Xử lý lỗi Validation của Mongoose
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      error_code: 'VALIDATION_ERROR',
      message: messages.join('; '),
    });
  }

  const statusCode = err.statusCode || 500;
  const response = {
    success: false,
    error_code: err.errorCode || 'INTERNAL_SERVER_ERROR',
    message: err.message || 'Lỗi hệ thống không xác định',
  };

  if (err.details) {
    response.details = err.details;
  }

  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json(response);
};