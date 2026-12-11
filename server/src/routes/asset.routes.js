// server/src/routes/asset.routes.js
import { Router } from 'express';
import { getAssets, getAssetById, createAsset, updateAsset, uploadAssetImage } from '../controllers/asset.controller.js';
import { authenticateJWT } from '../middlewares/auth.middleware.js';
import { authorizeRoles, applyAssetScopeFilter } from '../middlewares/rbac.middleware.js';
import { USER_ROLES } from '../constants/enums.js';

const router = Router();

router.use(authenticateJWT);

router.post('/upload-image', authorizeRoles(USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), uploadAssetImage);
router.get('/', applyAssetScopeFilter, getAssets);
router.get('/:id', applyAssetScopeFilter, getAssetById);
router.post('/', authorizeRoles(USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), createAsset);
router.patch('/:id', authorizeRoles(USER_ROLES.ASSET_MANAGER, USER_ROLES.SYSTEM_ADMIN), updateAsset);

export default router;