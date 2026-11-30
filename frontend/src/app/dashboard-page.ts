import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AuthUser, Company, DashboardSummary } from './core/auth.models';
import { AuthService } from './core/auth.service';
import { DashboardService } from './core/dashboard.service';
import { Sidebar } from './shared/sidebar/sidebar';
import { UserMenu } from './shared/user-menu/user-menu';
import { NotificationMenu } from './shared/notification-menu/notification-menu';

@Component({
  imports: [Sidebar, UserMenu, NotificationMenu],
  selector: 'app-dashboard-page',
  styleUrls: ['./shared/page-chrome.scss', './dashboard-page.scss'],
  templateUrl: './dashboard-page.html',
})
export class DashboardPage {
  private readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly router = inject(Router);

  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly company = signal<Company | null>(null);
  protected readonly user = signal<AuthUser | null>(this.authService.currentUser());
  protected readonly firstName = computed(
    () => (this.user()?.nome_completo ?? '').trim().split(/\s+/)[0] || 'usuário',
  );
  protected readonly period = signal(7);
  protected readonly periodOptions = [7, 15, 30];
  protected readonly Math = Math;
  protected readonly periodLabel = computed(() => `Últimos ${this.period()} dias`);

  protected readonly chartDays = computed(() => this.summary()?.serie_movimentacoes ?? []);
  protected readonly weekBuckets = computed(() => {
    const days = this.chartDays();
    const groups = new Map<string, { start: string; end: string; entradas: number; saidas: number }>();
    for (const day of days) {
      const date = new Date(`${day.data}T12:00:00`);
      const monday = new Date(date);
      monday.setDate(date.getDate() - ((date.getDay() + 6) % 7));
      const key = monday.toISOString().slice(0, 10);
      const group = groups.get(key) ?? { start: day.data, end: day.data, entradas: 0, saidas: 0 };
      group.end = day.data;
      group.entradas += day.entradas;
      group.saidas += day.saidas;
      groups.set(key, group);
    }
    const fmt = (iso: string) =>
      new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(
        new Date(`${iso}T12:00:00`),
      );
    return [...groups.values()].map((group) => ({
      ...group,
      total: group.entradas + group.saidas,
      label: `${fmt(group.start).slice(0, 2)}–${fmt(group.end)}`,
    }));
  });
  protected readonly chartScale = computed(() =>
    Math.max(1, ...this.weekBuckets().map((week) => Math.max(week.entradas, week.saidas))),
  );
  protected readonly barSeries = computed(() => {
    const weeks = this.weekBuckets();
    const max = this.chartScale();
    const plotLeft = 48;
    const plotWidth = 617;
    const base = 152;
    const height = 126;
    const slot = weeks.length > 0 ? plotWidth / weeks.length : 0;
    const barWidth = Math.max(22, Math.min(64, slot * 0.24));

    return weeks.map((week, index) => {
      const center = plotLeft + slot * index + slot / 2;
      const inHeight = (week.entradas / max) * height;
      const outHeight = (week.saidas / max) * height;
      return {
        ...week,
        center,
        inX: center - barWidth - 3,
        outX: center + 3,
        width: barWidth,
        inY: base - inHeight,
        inHeight,
        outY: base - outHeight,
        outHeight,
      };
    });
  });
  protected readonly chartTitle = computed(
    () => `Entradas e saídas por semana nos últimos ${this.period()} dias`,
  );
  protected readonly chartDates = computed(() => this.barSeries().map((bar) => bar.label));
  protected readonly lowStockItems = computed(() =>
    (this.summary()?.estoque_baixo ?? []).map((item) => ({
      ...item,
      unit: item.quantidade === 1 ? 'unidade' : 'unidades',
      level: Math.max(
        8,
        Math.min(100, Math.round((item.quantidade / Math.max(item.limite_minimo, 1)) * 100)),
      ),
    })),
  );
  protected readonly recentMovements = computed(() =>
    (this.summary()?.movimentacoes_recentes ?? []).map((movement) => ({
      ...movement,
      detail: movement.tipo === 'ENTRADA' ? 'Entrada de estoque' : 'Saída de estoque',
      actor: movement.usuario ?? 'Usuário da empresa',
      time: new Intl.DateTimeFormat('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(movement.data_hora)),
      date: new Intl.DateTimeFormat('pt-BR').format(new Date(movement.data_hora)),
      type: movement.tipo === 'ENTRADA' ? 'entry' : 'exit',
      quantity: `${movement.tipo === 'ENTRADA' ? '+' : '−'}${movement.quantidade} un.`,
    })),
  );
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
      error: (error: unknown) => {
        if (this.isUnauthorized(error)) {
          this.authService.logout();
          void this.router.navigate(['/']);
        }
      },
    });

    this.loadSummary();
  }

  protected setPeriod(days: number): void {
    if (days === this.period()) {
      return;
    }
    this.period.set(days);
    this.loadSummary();
  }

  protected openReport(): void {
    void this.router.navigate(['/relatorios']);
  }

  protected openHistory(): void {
    void this.router.navigate(['/historico']);
  }

  protected reviewLowStock(): void {
    void this.router.navigate(['/catalogo'], { queryParams: { estoque_baixo: 'true' } });
  }

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/']);
  }

  private loadSummary(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.dashboardService.getSummary(this.period()).subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        if (this.isUnauthorized(error)) {
          this.authService.logout();
          void this.router.navigate(['/']);
          return;
        }
        this.loadError.set(
          'Não foi possível carregar os dados do painel. Confira se a API e o banco estão disponíveis.',
        );
      },
    });
  }

  private isUnauthorized(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'status' in error && error.status === 401;
  }
}
