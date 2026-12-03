import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-login',
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.scss',
})
export class AdminLogin {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  async ngOnInit() {
    try {
      const state = await this.auth.readAdminSession();
      if (state.user) {
        await this.router.navigate(['/admin']);
      } else if (state.enabled) {
        this.auth.startIdentity();
      }
    } catch {
      this.toast.error('No se pudo consultar el acceso administrativo');
    }
  }
}
