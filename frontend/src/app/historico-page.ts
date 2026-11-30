import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AuthUser, Company, Movement } from './core/auth.models';
import { AuthService } from './core/auth.service';
import { CatalogService } from './core/catalog.service';
import { DashboardService } from './core/dashboard.service';
import { Sidebar } from './shared/sidebar/sidebar';
import { UserMenu } from './shared/user-menu/user-menu';

type MovementRow = Movement & {
  detail: string;
  actor: string;
  time: string;
  date: string;
  type: 'entry' | 'exit';
};

@Component({
  imports: [Sidebar, UserMenu],
  selector: 'app-historico-page',
  styleUrls: ['./shared/page-chrome.scss', './historico-page.scss'],
  templateUrl: './historico-page.html',
})
export class HistoricoPage {
  private readonly authService = inject(AuthService);
  private readonly catalogService = inject(CatalogService);
  private readonly dashboardService = inject(DashboardService);
  private readonly router = inject(Router);

  protected readonly company = signal<Company | null>(null);
  protected readonly user = signal<AuthUser | null>(this.authService.currentUser());
  protected readonly movements = signal<MovementRow[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly notice = signal('');
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);
  protected readonly total = signal(0);

  protected readonly resultsLabel = computed(() => {
    const count = this.total();
    return count === 1 ? '1 movimentação registrada' : `${count} movimentações registradas`;
  });

  protected readonly todayLabel = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  private readonly pageSize = 20;
  private readonly timeFormatter = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  private readonly dateFormatter = new Intl.DateTimeFormat('pt-BR');

  constructor() {
    this.dashboardService.getCompany().subscribe({
      next: (company) => this.company.set(company),
      error: (error: unknown) => this.handleUnauthorized(error),
    });
    this.authService.loadCurrentUser().subscribe({
      next: (user) => this.user.set(user),
      error: (error: unknown) => this.handleUnauthorized(error),
    });

    this.loadMovements();
  }

  protected goToPage(target: number): void {
    if (target < 1 || target > this.totalPages() || target === this.page()) {
      return;
    }
    this.page.set(target);
    this.loadMovements();
  }

  protected dismissNotice(): void {
    this.notice.set('');
  }

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/']);
  }

  private loadMovements(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.catalogService.listMovements(this.page(), this.pageSize).subscribe({
      next: (response) => {
        if (response.items.length === 0 && this.page() > 1) {
          this.page.set(this.page() - 1);
          this.loadMovements();
          return;
        }
        this.movements.set(response.items.map((movement) => this.toRow(movement)));
        this.total.set(response.total);
        this.totalPages.set(response.total_pages);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        if (this.handleUnauthorized(error)) {
          return;
        }
        this.loadError.set(
          'Não foi possível carregar o histórico. Confira se a API e o banco estão disponíveis.',
        );
      },
    });
  }

  private toRow(movement: Movement): MovementRow {
    const parsed = new Date(movement.data_hora);
    return {
      ...movement,
      detail: movement.tipo === 'ENTRADA' ? 'Entrada de estoque' : 'Saída de estoque',
      actor: movement.usuario_nome ?? 'Usuário da empresa',
      time: Number.isNaN(parsed.getTime()) ? '—' : this.timeFormatter.format(parsed),
      date: Number.isNaN(parsed.getTime()) ? '—' : this.dateFormatter.format(parsed),
      type: movement.tipo === 'ENTRADA' ? 'entry' : 'exit',
    };
  }

  private handleUnauthorized(error: unknown): boolean {
    const status = error instanceof HttpErrorResponse ? error.status : null;
    if (
      status === 401 ||
      (typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        (error as { status: unknown }).status === 401)
    ) {
      this.authService.logout();
      void this.router.navigate(['/']);
      return true;
    }
    return false;
  }
}
