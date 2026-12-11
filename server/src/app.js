import express from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import authRoutes from './routes/auth.routes.js';
import assetRoutes from './routes/asset.routes.js';
import allocationRoutes from './routes/allocation.routes.js';
import transferRoutes from './routes/transfer.routes.js';
import maintenanceRoutes from './routes/maintenance.routes.js';
import lifecycleRoutes from './routes/lifecycle.routes.js';
import systemRoutes from './routes/system.routes.js';
import { errorHandler } from './middlewares/error.middleware.js';
import { AppError } from './utils/appError.js';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger.js';

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.resolve('uploads')));

// Health check
app.get('/api/v1/health', (req, res) => {
  res.json({ success: true, message: 'AssetPulse API v1.1 (Full 11 Workflows) is running' });
});

// Toàn bộ 11 Luồng Nghiệp Vụ
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/assets', assetRoutes);
app.use('/api/v1/allocations', allocationRoutes);
app.use('/api/v1/transfers', transferRoutes);
app.use('/api/v1/maintenances', maintenanceRoutes);
app.use('/api/v1', lifecycleRoutes);
app.use('/api/v1', systemRoutes);

// 404 Handler
app.use((req, res, next) => {
  next(AppError.notFound(`Không tìm thấy đường dẫn ${req.originalUrl}`));
});

// Global Error Handler
app.use(errorHandler);

export default app;