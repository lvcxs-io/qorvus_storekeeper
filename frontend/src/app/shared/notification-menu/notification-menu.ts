import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { CatalogItem, TeamActivity } from '../../core/auth.models';
import { CatalogService } from '../../core/catalog.service';

type Tab = 'equipe' | 'estoque';

@Component({
  selector: 'app-notification-menu',
  imports: [RouterLink],
  templateUrl: './notification-menu.html',
  styleUrl: './notification-menu.scss',
})
export class NotificationMenu {
  private readonly catalogService = inject(CatalogService);

  protected readonly open = signal(false);
  protected readonly tab = signal<Tab>('equipe');
  protected readonly loading = signal(true);

  protected readonly lowStockItems = signal<CatalogItem[]>([]);
  protected readonly lowStockTotal = signal(0);
  protected readonly teamActivity = signal<TeamActivity[]>([]);
  protected readonly teamError = signal('');

  protected readonly total = computed(
    () => this.lowStockTotal() + this.teamActivity().length,
  );
  protected readonly teamDisplay = computed(() =>
    this.teamActivity().map((activity) => ({
      ...activity,
      detail:
        activity.tipo === 'ENTRADA'
          ? `adicionou ${activity.quantidade} un. de ${activity.item}`
          : `retirou ${activity.quantidade} un. de ${activity.item}`,
      when: new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(activity.data_hora)),
    })),
  );

  constructor() {
    this.loadAll();
  }

  protected toggle(): void {
    const willOpen = !this.open();
    this.open.set(willOpen);
    if (willOpen) {
      this.loadAll();
    }
  }

  protected close(): void {
    this.open.set(false);
  }

  protected selectTab(selected: Tab): void {
    this.tab.set(selected);
  }

  private loadAll(): void {
    this.loading.set(true);
    this.teamError.set('');
    forkJoin({
      lowStock: this.catalogService.listItems({ estoqueBaixo: true, page: 1, size: 10 }),
      activity: this.catalogService.listTeamActivity(10),
    }).subscribe({
      next: ({ lowStock, activity }) => {
        this.lowStockItems.set(lowStock.items);
        this.lowStockTotal.set(lowStock.total);
        this.teamActivity.set(activity);
        this.loading.set(false);
      },
      error: () => {
        this.lowStockItems.set([]);
        this.lowStockTotal.set(0);
        this.teamActivity.set([]);
        this.teamError.set('Não foi possível carregar as novidades da equipe.');
        this.loading.set(false);
      },
    });
  }
}
