import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const adminAuthGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  try { await auth.readAdminSession(); } catch { return router.createUrlTree(['/admin/login']); }
  if (auth.isAuthenticated() && (auth.isAdmin() || auth.user()?.role?.name === 'staff')) {
    return true;
  }

  return router.createUrlTree(['/admin/login']);
};
