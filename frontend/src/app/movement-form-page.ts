import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';

import { AuthUser, CatalogItem, Company } from './core/auth.models';
import { AuthService } from './core/auth.service';
import { CatalogService } from './core/catalog.service';
import { DashboardService } from './core/dashboard.service';
import { Sidebar } from './shared/sidebar/sidebar';
import { UserMenu } from './shared/user-menu/user-menu';

type MovementType = 'ENTRADA' | 'SAIDA';

@Component({
  imports: [Sidebar, UserMenu, RouterLink, ReactiveFormsModule],
  selector: 'app-movement-form-page',
  styleUrls: ['./shared/page-chrome.scss', './movement-form-page.scss'],
  templateUrl: './movement-form-page.html',
})
export class MovementFormPage {
  private readonly authService = inject(AuthService);
  private readonly catalogService = inject(CatalogService);
  private readonly dashboardService = inject(DashboardService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly itemId = signal<number | null>(null);
  protected readonly item = signal<CatalogItem | null>(null);

  protected readonly company = signal<Company | null>(null);
  protected readonly user = signal<AuthUser | null>(this.authService.currentUser());

  protected readonly loadingItem = signal(true);
  protected readonly loadError = signal('');
  protected readonly isSubmitting = signal(false);
  protected readonly notice = signal('');

  protected readonly todayLabel = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  protected readonly movementForm = new FormGroup({
    tipo: new FormControl<MovementType>('ENTRADA', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    quantidade: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(1), integerQuantity],
    }),
  });

  private readonly tipo = toSignal(this.movementForm.controls.tipo.valueChanges, {
    initialValue: this.movementForm.controls.tipo.value,
  });
  private readonly quantidade = toSignal(this.movementForm.controls.quantidade.valueChanges, {
    initialValue: this.movementForm.controls.quantidade.value,
  });
  private readonly formStatus = toSignal(this.movementForm.statusChanges, {
    initialValue: this.movementForm.status,
  });

  protected readonly submitLabel = computed(() =>
    this.tipo() === 'ENTRADA' ? 'Registrar entrada' : 'Registrar saída',
  );

  protected readonly projectedQuantity = computed(() => {
    const item = this.item();
    if (!item) {
      return 0;
    }
    const quantidade = this.quantidade() ?? 0;
    return this.tipo() === 'ENTRADA'
      ? item.quantidade + quantidade
      : item.quantidade - quantidade;
  });

  protected readonly movementValidationMessage = computed(() => {
    const quantity = this.quantidade();
    const item = this.item();

    if (quantity === null) {
      return '';
    }
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      return 'Informe uma quantidade inteira maior que zero.';
    }
    if (this.tipo() === 'SAIDA' && item && quantity > item.quantidade) {
      return `A saída não pode ser maior que o saldo atual de ${item.quantidade} unidades.`;
    }
    return '';
  });

  protected readonly canSubmit = computed(
    () =>
      !this.isSubmitting() &&
      this.item() !== null &&
      this.formStatus() === 'VALID' &&
      this.movementValidationMessage() === '',
  );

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
        if (!this.handleUnauthorized(error)) {
          this.loadError.set(this.getRequestError(error));
          this.loadingItem.set(false);
        }
      },
    });

    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const rawId = params.get('id');
      const parsedId = rawId === null ? Number.NaN : Number(rawId);
      const id = Number.isSafeInteger(parsedId) && parsedId > 0 ? parsedId : null;
      this.itemId.set(id);
      this.item.set(null);

      if (id === null) {
        this.loadingItem.set(false);
        this.loadError.set('Identificador de item inválido.');
        return;
      }
      this.loadItem(id);
    });
  }

  protected onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.notice.set('');

    if (this.movementForm.invalid) {
      this.movementForm.markAllAsTouched();
      return;
    }

    const itemId = this.itemId();
    const item = this.item();
    const { tipo, quantidade } = this.movementForm.getRawValue();
    if (
      itemId === null ||
      item === null ||
      quantidade === null ||
      !Number.isSafeInteger(quantidade) ||
      quantidade <= 0 ||
      (tipo === 'SAIDA' && quantidade > item.quantidade)
    ) {
      this.movementForm.controls.quantidade.markAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.catalogService
      .createMovement({ item_id: itemId, tipo, quantidade })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/catalogo']),
        error: (error: unknown) => {
          if (!this.handleUnauthorized(error)) {
            this.notice.set(this.getRequestError(error));
          }
        },
      });
  }

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/']);
  }

  private loadItem(id: number): void {
    this.loadingItem.set(true);
    this.loadError.set('');
    this.catalogService
      .getItem(id)
      .pipe(finalize(() => this.loadingItem.set(false)))
      .subscribe({
        next: (item) => this.item.set(item),
        error: (error: unknown) => {
          if (!this.handleUnauthorized(error)) {
            this.loadError.set(
              error instanceof HttpErrorResponse && error.status === 404
                ? 'Item não encontrado.'
                : this.getRequestError(error),
            );
          }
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
      return 'Não foi possível concluir a movimentação. Tente novamente.';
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
    return 'Não foi possível concluir a movimentação. Tente novamente.';
  }
}

function integerQuantity(control: AbstractControl<number | null>): ValidationErrors | null {
  const value = control.value;
  return value === null || Number.isSafeInteger(value) ? null : { integer: true };
}
