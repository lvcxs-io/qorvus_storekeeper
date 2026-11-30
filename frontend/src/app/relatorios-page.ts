import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AuthUser, Company, ReportSummary } from './core/auth.models';
import { AuthService } from './core/auth.service';
import { DashboardService } from './core/dashboard.service';
import { ReportService } from './core/report.service';
import { Sidebar } from './shared/sidebar/sidebar';
import { UserMenu } from './shared/user-menu/user-menu';

type CategoryRow = {
  categoria: string;
  entradas: number;
  saidas: number;
  total: number;
};

@Component({
  imports: [Sidebar, UserMenu],
  selector: 'app-relatorios-page',
  styleUrls: ['./shared/page-chrome.scss', './relatorios-page.scss'],
  templateUrl: './relatorios-page.html',
})
export class RelatoriosPage {
  private readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly reportService = inject(ReportService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly company = signal<Company | null>(null);
  protected readonly user = signal<AuthUser | null>(this.authService.currentUser());
  protected readonly summary = signal<ReportSummary | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly notice = signal('');

  protected readonly dataInicio = signal(this.defaultStart());
  protected readonly dataFim = signal(this.defaultEnd());

  protected readonly todayLabel = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  protected readonly categoryRows = computed<CategoryRow[]>(() =>
    (this.summary()?.movimentacoes_por_categoria ?? []).map((row) => ({
      ...row,
      total: row.entradas + row.saidas,
    })),
  );

  protected readonly saldoLabel = computed(() => {
    const saldo = this.summary()?.saldo ?? 0;
    return saldo > 0 ? `+${saldo}` : `${saldo}`;
  });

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

  protected readonly periodLabel = computed(
    () => `${this.formatDate(this.dataInicio())} a ${this.formatDate(this.dataFim())}`,
  );

  private readonly currency = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
  private readonly dateFormatter = new Intl.DateTimeFormat('pt-BR');

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.dataInicio.set(params.get('data_inicio') ?? this.defaultStart());
      this.dataFim.set(params.get('data_fim') ?? this.defaultEnd());
      this.loadSummary();
    });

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
  }

  protected onDataInicio(event: Event): void {
    this.dataInicio.set((event.target as HTMLInputElement).value);
  }

  protected onDataFim(event: Event): void {
    this.dataFim.set((event.target as HTMLInputElement).value);
  }

  protected applyPeriod(): void {
    const inicio = this.dataInicio();
    const fim = this.dataFim();
    if (!inicio || !fim) {
      this.notice.set('Informe a data inicial e a data final para gerar o relatório.');
      return;
    }
    if (inicio > fim) {
      this.notice.set('A data inicial não pode ser posterior à data final.');
      return;
    }
    this.notice.set('');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { data_inicio: inicio, data_fim: fim },
    });
  }

  protected formatCurrency(value: number): string {
    return this.currency.format(value);
  }

  protected formatDate(value: string): string {
    const parsed = new Date(`${value}T12:00:00`);
    return Number.isNaN(parsed.getTime()) ? value : this.dateFormatter.format(parsed);
  }

  protected printReport(): void {
    window.print();
  }

  protected exportCsv(): void {
    const report = this.summary();
    if (!report) {
      return;
    }

    const lines: string[] = [];
    lines.push('Relatório Qorvus');
    lines.push(`Empresa;${this.csvCell(this.company()?.nome_empresa ?? '')}`);
    lines.push(
      `Período;${this.formatDate(report.data_inicio)};${this.formatDate(report.data_fim)}`,
    );
    lines.push('');
    lines.push('Resumo do período');
    lines.push('Indicador;Valor');
    lines.push(`Entradas (unidades);${report.entradas}`);
    lines.push(`Saídas (unidades);${report.saidas}`);
    lines.push(`Saldo (unidades);${report.saldo}`);
    lines.push(`Movimentações registradas;${report.movimentacoes_total}`);
    lines.push(`Itens movimentados;${report.itens_movimentados}`);
    lines.push('');
    lines.push('Movimentações por categoria');
    lines.push('Categoria;Entradas;Saídas;Total');
    for (const row of this.categoryRows()) {
      lines.push(`${this.csvCell(row.categoria)};${row.entradas};${row.saidas};${row.total}`);
    }
    lines.push('');
    lines.push('Situação do estoque');
    lines.push('Indicador;Valor');
    lines.push(`Valor do estoque (custo);${this.formatCurrency(report.valor_estoque_custo)}`);
    lines.push(`Valor do estoque (venda);${this.formatCurrency(report.valor_estoque_venda)}`);
    lines.push(`Itens abaixo do mínimo;${report.itens_estoque_baixo}`);
    lines.push('');
    lines.push('Itens abaixo do mínimo');
    lines.push('Item;Quantidade;Mínimo');
    for (const item of report.estoque_baixo) {
      lines.push(`${this.csvCell(item.nome)};${item.quantidade};${item.limite_minimo}`);
    }

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `qorvus-relatorio-${report.data_inicio}-a-${report.data_fim}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  protected dismissNotice(): void {
    this.notice.set('');
  }

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/']);
  }

  private loadSummary(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.reportService.getSummary(this.dataInicio(), this.dataFim()).subscribe({
      next: (summary) => {
        this.summary.set(summary);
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

  private csvCell(value: string): string {
    return /[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }

  private defaultStart(): string {
    const date = new Date();
    date.setDate(date.getDate() - 29);
    return this.toIsoDate(date);
  }

  private defaultEnd(): string {
    return this.toIsoDate(new Date());
  }

  private toIsoDate(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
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
      return 'Não foi possível carregar o relatório. Tente novamente.';
    }
    if (typeof error.error?.detail === 'string') {
      return error.error.detail;
    }
    if (error.status === 0) {
      return 'Não foi possível conectar à API. Confirme se o servidor está rodando.';
    }
    return 'Não foi possível carregar o relatório. Tente novamente.';
  }
}
