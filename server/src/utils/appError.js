export class AppError extends Error {
  constructor(statusCode, errorCode, message, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static conflict(errorCode, message, details = null) {
    return new AppError(409, errorCode, message, details);
  }

  static badRequest(message, details = null) {
    return new AppError(400, 'VALIDATION_ERROR', message, details);
  }

  static forbidden(message = 'Bạn không có quyền thực hiện thao tác này') {
    return new AppError(403, 'RBAC_DENIED', message);
  }

  static notFound(message = 'Không tìm thấy dữ liệu yêu cầu') {
    return new AppError(404, 'RESOURCE_NOT_FOUND', message);
  }
}