import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { resolveImageUrl } from './core/api';
import { AuthUser, Company, Employee } from './core/auth.models';
import { AuthService } from './core/auth.service';
import { DashboardService } from './core/dashboard.service';
import { EmployeeService } from './core/employee.service';
import { ConfirmDialog } from './shared/confirm-dialog/confirm-dialog';
import { Sidebar } from './shared/sidebar/sidebar';
import { UserMenu } from './shared/user-menu/user-menu';

@Component({
  imports: [Sidebar, UserMenu, RouterLink, ConfirmDialog],
  selector: 'app-funcionarios-page',
  styleUrls: ['./shared/page-chrome.scss', './funcionarios-page.scss'],
  templateUrl: './funcionarios-page.html',
})
export class FuncionariosPage {
  private readonly authService = inject(AuthService);
  private readonly employeeService = inject(EmployeeService);
  private readonly dashboardService = inject(DashboardService);
  private readonly router = inject(Router);

  protected readonly company = signal<Company | null>(null);
  protected readonly user = signal<AuthUser | null>(this.authService.currentUser());
  protected readonly employees = signal<Employee[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly notice = signal('');
  protected readonly pendingDeactivation = signal<Employee | null>(null);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);

  protected readonly hasEmployees = computed(() => this.employees().length > 0);
  protected readonly showEmptyState = computed(
    () => !this.loading() && !this.loadError() && this.employees().length === 0,
  );

  private readonly pageSize = 10;
  private readonly dateFormatter = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  protected readonly todayLabel = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  constructor() {
    forkJoin({
      company: this.dashboardService.getCompany(),
      user: this.authService.loadCurrentUser(),
    }).subscribe({
      next: ({ company, user }) => {
        this.company.set(company);
        this.user.set(user);
      },
      error: (error: unknown) => this.handleUnauthorized(error),
    });

    this.loadEmployees();
  }

  protected formatDate(value: string): string {
    const parsed = new Date(`${value}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? value : this.dateFormatter.format(parsed);
  }

  protected employeePhoto(employee: Employee): string {
    return resolveImageUrl(employee.foto_perfil);
  }

  protected goToPage(target: number): void {
    if (target < 1 || target > this.totalPages() || target === this.page()) {
      return;
    }
    this.page.set(target);
    this.loadEmployees();
  }

  protected requestDeactivate(employee: Employee): void {
    this.notice.set('');
    this.pendingDeactivation.set(employee);
  }

  protected cancelDeactivate(): void {
    this.pendingDeactivation.set(null);
  }

  protected confirmDeactivate(): void {
    const employee = this.pendingDeactivation();
    this.pendingDeactivation.set(null);
    if (!employee) {
      return;
    }

    this.employeeService.deactivateEmployee(employee.id).subscribe({
      next: () => this.loadEmployees(),
      error: (error: unknown) => {
        if (this.handleUnauthorized(error)) {
          return;
        }
        this.notice.set(this.getRequestError(error));
      },
    });
  }

  protected reactivate(employee: Employee): void {
    this.notice.set('');
    this.employeeService.setActive(employee.id, true).subscribe({
      next: () => this.loadEmployees(),
      error: (error: unknown) => {
        if (this.handleUnauthorized(error)) {
          return;
        }
        this.notice.set(this.getRequestError(error));
      },
    });
  }

  protected dismissNotice(): void {
    this.notice.set('');
  }

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/']);
  }

  private loadEmployees(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.employeeService.listEmployees(this.page(), this.pageSize).subscribe({
      next: (response) => {
        if (response.items.length === 0 && this.page() > 1) {
          this.page.set(this.page() - 1);
          this.loadEmployees();
          return;
        }
        this.employees.set(response.items);
        this.totalPages.set(response.total_pages);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        if (this.handleUnauthorized(error)) {
          return;
        }
        this.loadError.set(this.getRequestError(error));
      },
    });
  }

  private handleUnauthorized(error: unknown): boolean {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.authService.logout();
      void this.router.navigate(['/']);
      return true;
    }
    return false;
  }

  private getRequestError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'Não foi possível concluir a solicitação. Tente novamente.';
    }
    if (typeof error.error?.detail === 'string') {
      return error.error.detail;
    }
    if (Array.isArray(error.error?.detail)) {
      return error.error.detail
        .map((issue: { msg?: string }) => issue.msg)
        .filter((message: string | undefined): message is string => !!message)
        .join(' ');
    }
    if (error.status === 0) {
      return 'Não foi possível conectar à API. Confirme se o servidor está rodando.';
    }
    if (error.status === 403) {
      return 'Somente administradores podem gerenciar funcionários.';
    }
    return 'Não foi possível concluir a solicitação. Tente novamente.';
  }
}
