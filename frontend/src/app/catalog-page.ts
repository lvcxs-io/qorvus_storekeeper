import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize, forkJoin } from 'rxjs';

import { AuthUser, CatalogItem, Category, Company } from './core/auth.models';
import { resolveImageUrl } from './core/api';
import { AuthService } from './core/auth.service';
import { CatalogService } from './core/catalog.service';
import { DashboardService } from './core/dashboard.service';
import { ConfirmDialog } from './shared/confirm-dialog/confirm-dialog';
import { Sidebar } from './shared/sidebar/sidebar';
import { UserMenu } from './shared/user-menu/user-menu';
import { NotificationMenu } from './shared/notification-menu/notification-menu';

@Component({
  imports: [Sidebar, UserMenu, NotificationMenu, RouterLink, ConfirmDialog],
  selector: 'app-catalog-page',
  styleUrls: ['./shared/page-chrome.scss', './catalog-page.scss'],
  templateUrl: './catalog-page.html',
})
export class CatalogPage {
  private readonly authService = inject(AuthService);
  private readonly catalogService = inject(CatalogService);
  private readonly dashboardService = inject(DashboardService);
  private readonly router = inject(Router);

  protected readonly company = signal<Company | null>(null);
  protected readonly user = signal<AuthUser | null>(this.authService.currentUser());
  protected readonly categories = signal<Category[]>([]);
  protected readonly items = signal<CatalogItem[]>([]);
  protected readonly failedImages = signal<ReadonlySet<number>>(new Set());

  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly totalPages = signal(1);

  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly notice = signal('');
  protected readonly pendingDeletion = signal<CatalogItem | null>(null);

  protected readonly search = signal('');
  protected readonly categoryId = signal<number | null>(null);
  protected readonly priceMin = signal<number | null>(null);
  protected readonly priceMax = signal<number | null>(null);
  protected readonly lowStockOnly = signal(false);

  private readonly searchChanges = new Subject<string>();
  private readonly pageSize = 12;
  private readonly route = inject(ActivatedRoute);
  private readonly currency = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

  protected readonly todayLabel = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  protected readonly resultsLabel = computed(() => {
    const count = this.total();
    return count === 1 ? '1 item encontrado' : `${count} itens encontrados`;
  });

  protected readonly isAdmin = computed(() => this.user()?.perfil === 'ADMINISTRADOR');

  constructor() {
    this.lowStockOnly.set(this.route.snapshot.queryParamMap.get('estoque_baixo') === 'true');
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.lowStockOnly.set(params.get('estoque_baixo') === 'true');
      this.page.set(1);
      this.loadItems();
    });

    this.searchChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe(() => {
        this.page.set(1);
        this.loadItems();
      });

    forkJoin({
      company: this.dashboardService.getCompany(),
      user: this.authService.loadCurrentUser(),
      categories: this.catalogService.listCategories(),
    }).subscribe({
      next: ({ company, user, categories }) => {
        this.company.set(company);
        this.user.set(user);
        this.categories.set(categories.filter((category) => category.status_ativo !== false));
      },
      error: (error: unknown) => this.handleUnauthorized(error),
    });

    this.loadItems();
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.search.set(value);
    this.searchChanges.next(value);
  }

  protected onCategoryChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.categoryId.set(value ? Number(value) : null);
    this.applyFilters();
  }

  protected onPriceMin(event: Event): void {
    this.priceMin.set(this.parsePrice(event));
    this.applyFilters();
  }

  protected onPriceMax(event: Event): void {
    this.priceMax.set(this.parsePrice(event));
    this.applyFilters();
  }

  protected clearFilters(): void {
    this.search.set('');
    this.categoryId.set(null);
    this.priceMin.set(null);
    this.priceMax.set(null);
    this.lowStockOnly.set(false);
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
    this.applyFilters();
  }

  protected toggleLowStock(): void {
    this.lowStockOnly.set(!this.lowStockOnly());
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: this.lowStockOnly() ? { estoque_baixo: 'true' } : {},
    });
    this.applyFilters();
  }

  protected goToPage(target: number): void {
    if (target < 1 || target > this.totalPages() || target === this.page()) {
      return;
    }
    this.page.set(target);
    this.loadItems();
  }

  protected onImageError(itemId: number): void {
    this.failedImages.update((current) => new Set(current).add(itemId));
  }

  protected showImage(item: CatalogItem): boolean {
    return !!item.imagem_item && !this.failedImages().has(item.id);
  }

  protected imageUrl(item: CatalogItem): string {
    return resolveImageUrl(item.imagem_item);
  }

  protected level(item: CatalogItem): 'low' | 'medium' | 'high' {
    if (item.quantidade <= item.limite_minimo) {
      return 'low';
    }
    if (item.limite_minimo <= 0) {
      return 'high';
    }
    return item.quantidade >= item.limite_minimo * 2 ? 'high' : 'medium';
  }

  protected statusLabel(item: CatalogItem): string {
    if (item.quantidade === 0) {
      return 'Sem estoque';
    }
    switch (this.level(item)) {
      case 'low':
        return 'Estoque baixo';
      case 'high':
        return 'Estoque alto';
      default:
        return 'Estoque médio';
    }
  }

  protected formatCurrency(value: number): string {
    return this.currency.format(value);
  }

  protected requestDelete(item: CatalogItem): void {
    this.notice.set('');
    this.pendingDeletion.set(item);
  }

  protected cancelDelete(): void {
    this.pendingDeletion.set(null);
  }

  protected confirmDelete(): void {
    const item = this.pendingDeletion();
    this.pendingDeletion.set(null);
    if (!item) {
      return;
    }

    this.catalogService.deleteItem(item.id).subscribe({
      next: () => this.loadItems(),
      error: (error: unknown) => {
        if (this.handleUnauthorized(error)) {
          return;
        }
        this.notice.set('Não foi possível excluir o item. Tente novamente.');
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

  private applyFilters(): void {
    this.page.set(1);
    this.loadItems();
  }

  private loadItems(): void {
    this.loading.set(true);
    this.loadError.set('');

    this.catalogService
      .listItems({
        busca: this.search() || undefined,
        categoriaId: this.categoryId(),
        precoMin: this.priceMin(),
        precoMax: this.priceMax(),
        estoqueBaixo: this.lowStockOnly() || undefined,
        page: this.page(),
        size: this.pageSize,
      })
      .subscribe({
        next: (response) => {
          if (response.items.length === 0 && this.page() > 1) {
            this.page.set(this.page() - 1);
            this.loadItems();
            return;
          }
          this.items.set(response.items);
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
            'Não foi possível carregar o catálogo. Confira se a API e o banco estão disponíveis.',
          );
        },
      });
  }

  private hasActiveFilters(): boolean {
    return (
      this.search().trim().length > 0 ||
      this.categoryId() !== null ||
      this.priceMin() !== null ||
      this.priceMax() !== null ||
      this.lowStockOnly()
    );
  }

  private parsePrice(event: Event): number | null {
    const raw = (event.target as HTMLInputElement).value;
    if (raw === '') {
      return null;
    }
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }

  private handleUnauthorized(error: unknown): boolean {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.authService.logout();
      void this.router.navigate(['/']);
      return true;
    }
    return false;
  }

}
