import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  adminResetUserPassword,
  createCustomRole,
  createOrgUser,
  deleteCustomRole,
  deleteOrgUser,
  getRbacOverview,
  updateOrgUser,
  updateRolePermissions,
} from './src/db/rbac.ts';
import {
  AuthAccessError,
  authenticateWithCredentials,
  changeOwnPassword,
  createInitialLocalAdmin,
  getAuthSetupStatus,
  requestPasswordReset,
  type DbUser,
} from './src/db/users.ts';
import {
  getWorkspaceData,
  isDatasetKey,
  saveAllWorkspace,
  saveCompanyProfile,
  saveDataset,
  type DatasetKey,
} from './src/db/workspace.ts';
import { checkAuthRateLimit, signSessionToken } from './src/lib/security.ts';
import {
  requireAuth,
  requirePermissions,
  type AuthenticatedRequest,
} from './src/middleware/auth.ts';
import { hasAnyPermission, type PermissionKey } from './src/rbac/permissions.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function getClientKey(req: Request, suffix: string): string {
  const ip =
    (typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : req.ip) || 'unknown';
  return `${suffix}:${ip}`;
}

function serializeDbUser(user: DbUser) {
  return {
    id: user.id,
    uid: user.uid,
    organizationId: user.organizationId,
    organizationName: user.organizationName,
    username: user.username,
    email: user.email,
    displayName: user.displayName,
    photoUrl: user.photoUrl,
    authProvider: user.authProvider,
    role: user.role,
    roleId: user.roleId,
    roleName: user.roleName,
    customPermissions: user.customPermissions,
    permissions: user.permissions,
    isActive: user.isActive,
    hasPassword: user.hasPassword,
  };
}

const DATASET_WRITE_PERMISSIONS: Record<DatasetKey, PermissionKey[]> = {
  financialYears: ['fy.manage', 'company.manage'],
  accounts: ['coa.manage', 'fy.manage', 'company.manage'],
  bankBranches: ['masters.manage', 'company.manage'],
  customers: ['masters.manage', 'company.manage'],
  vendors: ['masters.manage', 'company.manage'],
  employees: ['masters.manage', 'company.manage'],
  vouchers: [
    'vouchers.create',
    'invoicing.create',
    'money_receipt.create',
    'reports.reconciliation',
    'fy.manage',
    'company.manage',
  ],
  salesInvoices: [
    'invoicing.create',
    'vouchers.create',
    'money_receipt.create',
    'masters.manage',
    'company.manage',
  ],
  purchaseInvoices: [
    'invoicing.create',
    'vouchers.create',
    'masters.manage',
    'company.manage',
  ],
  pettyCashRecords: ['reports.reconciliation', 'vouchers.create', 'company.manage'],
  moneyReceipts: ['money_receipt.create', 'company.manage'],
  bankReconciliation: ['reports.reconciliation', 'vouchers.create', 'company.manage'],
};

app.get('/api/health', (_req, res: Response) => {
  res.json({ ok: true });
});

// Public Auth Routes
app.get('/api/auth/setup-status', async (_req, res: Response) => {
  try {
    const status = await getAuthSetupStatus();
    res.json(status);
  } catch (error) {
    console.error('[GET /api/auth/setup-status failed]:', error);
    res.status(500).json({ error: 'Unable to check workspace setup status.' });
  }
});

app.post('/api/auth/bootstrap-admin', async (req: Request, res: Response) => {
  if (!checkAuthRateLimit(getClientKey(req, 'bootstrap'), 10)) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
    return;
  }

  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Invalid request body.' });
    return;
  }

  const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const displayName =
    typeof req.body.displayName === 'string' ? req.body.displayName.trim() : '';

  if (username.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
    res.status(400).json({
      error: 'Username must be at least 3 characters (letters, numbers, dot, underscore, hyphen).',
    });
    return;
  }
  if (!email.includes('@')) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }

  try {
    const dbUser = await createInitialLocalAdmin({
      username,
      email,
      password,
      displayName: displayName || username,
    });
    const token = signSessionToken({
      userId: dbUser.id,
      uid: dbUser.uid,
      tokenVersion: dbUser.tokenVersion,
    });
    res.status(201).json({
      token,
      user: serializeDbUser(dbUser),
    });
  } catch (error) {
    if (error instanceof AuthAccessError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('[POST /api/auth/bootstrap-admin failed]:', error);
    res.status(500).json({ error: 'Failed to create initial administrator account.' });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  if (!checkAuthRateLimit(getClientKey(req, 'login'), 20)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
    return;
  }

  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Invalid sign-in payload.' });
    return;
  }

  const identifier =
    typeof req.body.identifier === 'string'
      ? req.body.identifier
      : typeof req.body.username === 'string'
        ? req.body.username
        : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  try {
    const dbUser = await authenticateWithCredentials(identifier, password);
    const token = signSessionToken({
      userId: dbUser.id,
      uid: dbUser.uid,
      tokenVersion: dbUser.tokenVersion,
    });
    res.json({
      token,
      user: serializeDbUser(dbUser),
    });
  } catch (error) {
    if (error instanceof AuthAccessError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('[POST /api/auth/login failed]:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
  if (!checkAuthRateLimit(getClientKey(req, 'forgot'), 10)) {
    res.status(429).json({ error: 'Too many reset requests. Please try again later.' });
    return;
  }

  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Invalid request.' });
    return;
  }

  const identifier =
    typeof req.body.identifier === 'string' ? req.body.identifier.trim() : '';
  const note = typeof req.body.note === 'string' ? req.body.note.trim() : '';

  if (!identifier) {
    res.status(400).json({ error: 'Please enter your username or email.' });
    return;
  }

  try {
    await requestPasswordReset(identifier, note);
    res.json({
      ok: true,
      message:
        'If an active account matches those details, a password reset request has been submitted to your workspace Administrator.',
    });
  } catch (error) {
    console.error('[POST /api/auth/forgot-password failed]:', error);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

// Authenticated Profile & Session Routes
app.get('/api/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  if (!req.dbUser) {
    res.status(401).json({ error: 'User profile unavailable.' });
    return;
  }
  res.json(serializeDbUser(req.dbUser));
});

app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.dbUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }

  const currentPassword =
    typeof req.body.currentPassword === 'string' ? req.body.currentPassword : undefined;
  const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
  const username =
    typeof req.body.username === 'string' ? req.body.username.trim() : undefined;

  if (newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  if (username !== undefined && username.length > 0 && (username.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(username))) {
    res.status(400).json({
      error: 'Username must be at least 3 characters (letters, numbers, dot, underscore, hyphen).',
    });
    return;
  }

  try {
    const updatedUser = await changeOwnPassword(
      req.dbUser.id,
      currentPassword,
      newPassword,
      username
    );
    res.json({ ok: true, user: serializeDbUser(updatedUser) });
  } catch (error) {
    if (error instanceof AuthAccessError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('[POST /api/auth/change-password failed]:', error);
    res.status(500).json({ error: 'Unable to update password.' });
  }
});

// Accounting Workspace Routes (Shared per Organization, Protected by RBAC Permissions)
app.get('/api/workspace', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.dbUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const workspace = await getWorkspaceData(req.dbUser.organizationId, req.dbUser.id);
    res.json(workspace);
  } catch (error) {
    console.error('[GET /api/workspace failed]:', error);
    res.status(500).json({ error: 'Failed to load accounting workspace.' });
  }
});

app.put('/api/workspace/bootstrap', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.dbUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  if (!isPlainObject(req.body)) {
    res.status(400).json({ error: 'Invalid workspace payload.' });
    return;
  }

  const rawCompany = req.body.company;
  const rawDatasets = req.body.datasets;

  if (rawCompany !== undefined && !isPlainObject(rawCompany)) {
    res.status(400).json({ error: 'Invalid company profile format.' });
    return;
  }

  const cleanDatasets: Partial<Record<DatasetKey, unknown>> = {};
  if (rawDatasets !== undefined) {
    if (!isPlainObject(rawDatasets)) {
      res.status(400).json({ error: 'Invalid datasets format.' });
      return;
    }
    for (const [key, value] of Object.entries(rawDatasets)) {
      if (!isDatasetKey(key)) {
        res.status(400).json({ error: `Unsupported dataset key: ${key}` });
        return;
      }
      cleanDatasets[key] = value;
    }
  }

  try {
    const current = await getWorkspaceData(req.dbUser.organizationId, req.dbUser.id);
    if (
      current.isInitialized &&
      !hasAnyPermission(req.dbUser.permissions, ['company.manage'])
    ) {
      res.status(403).json({
        error: 'Access denied: only administrators with Company Setup permission can restore or reset the full workspace.',
      });
      return;
    }

    await saveAllWorkspace(req.dbUser.organizationId, req.dbUser.id, {
      company: rawCompany as Record<string, unknown> | undefined,
      datasets: cleanDatasets,
    });
    res.json({ ok: true });
  } catch (error) {
    console.error('[PUT /api/workspace/bootstrap failed]:', error);
    res.status(500).json({ error: 'Failed to save accounting workspace.' });
  }
});

app.put(
  '/api/workspace/company',
  requireAuth,
  requirePermissions('company.manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid company profile payload.' });
      return;
    }

    try {
      await saveCompanyProfile(req.dbUser.organizationId, req.dbUser.id, req.body);
      res.json({ ok: true });
    } catch (error) {
      console.error('[PUT /api/workspace/company failed]:', error);
      res.status(500).json({ error: 'Failed to save company profile.' });
    }
  }
);

app.put('/api/workspace/datasets/:key', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.dbUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const key = req.params.key;
  if (!isDatasetKey(key)) {
    res.status(400).json({ error: 'Invalid accounting dataset key.' });
    return;
  }

  const requiredPerms = DATASET_WRITE_PERMISSIONS[key];
  if (!hasAnyPermission(req.dbUser.permissions, requiredPerms)) {
    res.status(403).json({
      error: `Access denied: your role cannot modify ${key}.`,
    });
    return;
  }

  if (!isPlainObject(req.body) || !('payload' in req.body)) {
    res.status(400).json({ error: 'Missing dataset payload.' });
    return;
  }

  try {
    await saveDataset(req.dbUser.organizationId, req.dbUser.id, key, req.body.payload);
    res.json({ ok: true });
  } catch (error) {
    console.error(`[PUT /api/workspace/datasets/${key} failed]:`, error);
    res.status(500).json({ error: 'Failed to save accounting dataset.' });
  }
});

// RBAC & User Access Control Endpoints
app.get(
  '/api/rbac/overview',
  requireAuth,
  requirePermissions('rbac.manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const overview = await getRbacOverview(req.dbUser!.organizationId);
      res.json(overview);
    } catch (error) {
      console.error('[GET /api/rbac/overview failed]:', error);
      res.status(500).json({ error: 'Failed to load RBAC overview.' });
    }
  }
);

app.post(
  '/api/rbac/users',
  requireAuth,
  requirePermissions('rbac.manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid user payload.' });
      return;
    }

    const displayName = typeof req.body.displayName === 'string' ? req.body.displayName : '';
    const username = typeof req.body.username === 'string' ? req.body.username : undefined;
    const email = typeof req.body.email === 'string' ? req.body.email : '';
    const password = typeof req.body.password === 'string' ? req.body.password : undefined;
    const authProvider =
      req.body.authProvider === 'local' ||
      req.body.authProvider === 'google' ||
      req.body.authProvider === 'both'
        ? req.body.authProvider
        : 'both';
    const roleId = Number(req.body.roleId);
    const isActive = req.body.isActive !== false;

    if (!Number.isInteger(roleId) || roleId <= 0) {
      res.status(400).json({ error: 'A valid role must be selected.' });
      return;
    }

    try {
      await createOrgUser(req.dbUser!, {
        displayName,
        username,
        email,
        password,
        authProvider,
        roleId,
        isActive,
      });
      res.status(201).json({ ok: true });
    } catch (error) {
      if (error instanceof AuthAccessError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('[POST /api/rbac/users failed]:', error);
      res.status(500).json({ error: 'Failed to create user.' });
    }
  }
);

app.put(
  '/api/rbac/users/:id',
  requireAuth,
  requirePermissions('rbac.manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0 || !isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid user update request.' });
      return;
    }

    const authProvider =
      req.body.authProvider === 'local' ||
      req.body.authProvider === 'google' ||
      req.body.authProvider === 'both'
        ? req.body.authProvider
        : undefined;

    try {
      await updateOrgUser(req.dbUser!, targetId, {
        displayName:
          typeof req.body.displayName === 'string' ? req.body.displayName : undefined,
        username:
          req.body.username === null
            ? null
            : typeof req.body.username === 'string'
              ? req.body.username
              : undefined,
        email: typeof req.body.email === 'string' ? req.body.email : undefined,
        authProvider,
        roleId:
          req.body.roleId !== undefined ? Number(req.body.roleId) : undefined,
        customPermissions: isPlainObject(req.body.customPermissions)
          ? (req.body.customPermissions as { allow?: any[]; deny?: any[] })
          : undefined,
        isActive:
          typeof req.body.isActive === 'boolean' ? req.body.isActive : undefined,
      });
      res.json({ ok: true });
    } catch (error) {
      if (error instanceof AuthAccessError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('[PUT /api/rbac/users/:id failed]:', error);
      res.status(500).json({ error: 'Failed to update user.' });
    }
  }
);

app.post(
  '/api/rbac/users/:id/reset-password',
  requireAuth,
  requirePermissions('rbac.manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0 || !isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid password reset payload.' });
      return;
    }

    const newPassword = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
    const username = typeof req.body.username === 'string' ? req.body.username : undefined;

    try {
      await adminResetUserPassword(req.dbUser!, targetId, newPassword, username);
      res.json({ ok: true });
    } catch (error) {
      if (error instanceof AuthAccessError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('[POST /api/rbac/users/:id/reset-password failed]:', error);
      res.status(500).json({ error: 'Failed to reset user password.' });
    }
  }
);

app.delete(
  '/api/rbac/users/:id',
  requireAuth,
  requirePermissions('rbac.manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    try {
      await deleteOrgUser(req.dbUser!, targetId);
      res.json({ ok: true });
    } catch (error) {
      if (error instanceof AuthAccessError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('[DELETE /api/rbac/users/:id failed]:', error);
      res.status(500).json({ error: 'Failed to delete user.' });
    }
  }
);

app.post(
  '/api/rbac/roles',
  requireAuth,
  requirePermissions('rbac.manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid role payload.' });
      return;
    }

    const name = typeof req.body.name === 'string' ? req.body.name : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description : '';
    const permissions = Array.isArray(req.body.permissions) ? req.body.permissions : [];

    try {
      await createCustomRole(req.dbUser!, { name, description, permissions });
      res.status(201).json({ ok: true });
    } catch (error) {
      if (error instanceof AuthAccessError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('[POST /api/rbac/roles failed]:', error);
      res.status(500).json({ error: 'Failed to create role.' });
    }
  }
);

app.put(
  '/api/rbac/roles/:id',
  requireAuth,
  requirePermissions('rbac.manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    const roleId = Number(req.params.id);
    if (!Number.isInteger(roleId) || roleId <= 0 || !isPlainObject(req.body)) {
      res.status(400).json({ error: 'Invalid role update payload.' });
      return;
    }

    try {
      await updateRolePermissions(req.dbUser!, roleId, {
        name: typeof req.body.name === 'string' ? req.body.name : undefined,
        description:
          typeof req.body.description === 'string' ? req.body.description : undefined,
        permissions: req.body.permissions,
      });
      res.json({ ok: true });
    } catch (error) {
      if (error instanceof AuthAccessError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('[PUT /api/rbac/roles/:id failed]:', error);
      res.status(500).json({ error: 'Failed to update role permissions.' });
    }
  }
);

app.delete(
  '/api/rbac/roles/:id',
  requireAuth,
  requirePermissions('rbac.manage'),
  async (req: AuthenticatedRequest, res: Response) => {
    const roleId = Number(req.params.id);
    if (!Number.isInteger(roleId) || roleId <= 0) {
      res.status(400).json({ error: 'Invalid role ID.' });
      return;
    }

    try {
      await deleteCustomRole(req.dbUser!, roleId);
      res.json({ ok: true });
    } catch (error) {
      if (error instanceof AuthAccessError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error('[DELETE /api/rbac/roles/:id failed]:', error);
      res.status(500).json({ error: 'Failed to delete role.' });
    }
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
