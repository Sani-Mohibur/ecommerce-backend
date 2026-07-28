import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import path from 'path';

import { corsOptions } from './config/cors';
import { env } from './config/env';
import { errorHandler } from './common/middleware/error.middleware';

// Routes
import authRoutes from './modules/auth/auth.routes';
import permissionRoutes from './modules/permission/permission.routes';
import roleRoutes from './modules/role/role.routes';
import userRoutes from './modules/user/user.routes';
import mediaRoutes from './modules/media/media.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
import categoryRoutes from './modules/category/category.routes';
import brandRoutes from './modules/brand/brand.routes';
import attributeRoutes from './modules/attribute/attribute.routes';
import productRoutes from './modules/product/product.routes';

const app = express();

// Security and Utility Middleware
app.use(helmet());
app.use(cors(corsOptions));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Static files for local uploads (if not using Cloudinary)
if (env.STORAGE_PROVIDER === 'local') {
  app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)));
}

// API Routes
const apiRouter = express.Router();

apiRouter.use('/auth', authRoutes);

import { authGuard, activeUserGuard } from './common/middleware/auth.middleware';

apiRouter.use(authGuard);
apiRouter.use(activeUserGuard);
apiRouter.use('/permissions', permissionRoutes);
apiRouter.use('/roles', roleRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/dashboard', dashboardRoutes);
apiRouter.use('/media', mediaRoutes);
apiRouter.use('/categories', categoryRoutes);
apiRouter.use('/brands', brandRoutes);
apiRouter.use('/attributes', attributeRoutes);
apiRouter.use('/products', productRoutes);

app.use('/api', apiRouter);

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 Handler
app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'API Endpoint Not Found',
  });
});

// Global Error Handler
app.use(errorHandler);

export { app };
