import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-admin-login',
  imports: [FormsModule],
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.scss',
})
export class AdminLogin {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  email = 'admin@nexalab.local';
  password = '';
  loading = signal(false);
  localAllowed = signal(false);

  async ngOnInit() {
    try {
      const state = await this.auth.readAdminSession();
      if (state.user) { await this.router.navigate(['/admin']); return; }
      if (state.enabled && !new URLSearchParams(location.search).has('local')) this.auth.startIdentity();
      else this.localAllowed.set(true);
    } catch {
      this.toast.error('No se pudo consultar el acceso administrativo');
    }
  }

  submit() {
    if (!this.localAllowed()) return;
    this.loading.set(true);
    this.auth.login(this.email, this.password).subscribe({
      next: () => {
        this.toast.success('Sesión iniciada');
        void this.router.navigate(['/admin']);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err?.error?.message || 'Credenciales inválidas');
      },
      complete: () => this.loading.set(false),
    });
  }
}
