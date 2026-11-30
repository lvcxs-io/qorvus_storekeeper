import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, map, of, switchMap } from 'rxjs';

import { resolveImageUrl } from './core/api';
import { AuthService } from './core/auth.service';
import {
  AuthUser,
  Brand,
  Category,
  Company,
  ItemCreatePayload,
  ItemUpdatePayload,
} from './core/auth.models';
import { CatalogService } from './core/catalog.service';
import { DashboardService } from './core/dashboard.service';
import { ConfirmDialog } from './shared/confirm-dialog/confirm-dialog';
import { Sidebar } from './shared/sidebar/sidebar';
import { UserMenu } from './shared/user-menu/user-menu';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type QuickCreateKind = 'categoria' | 'marca';

const byNome = (first: { nome: string }, second: { nome: string }): number =>
  first.nome.localeCompare(second.nome);

@Component({
  imports: [Sidebar, UserMenu, RouterLink, ReactiveFormsModule, ConfirmDialog],
  selector: 'app-item-form-page',
  styleUrls: ['./shared/page-chrome.scss', './item-form-page.scss'],
  templateUrl: './item-form-page.html',
})
export class ItemFormPage {
  private readonly authService = inject(AuthService);
  private readonly catalogService = inject(CatalogService);
  private readonly dashboardService = inject(DashboardService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly imageInput = viewChild<ElementRef<HTMLInputElement>>('imageInput');
  private readonly quickCreateNameInput =
    viewChild<ElementRef<HTMLInputElement>>('quickCreateName');

  protected readonly mode = signal<'create' | 'edit'>('create');
  protected readonly itemId = signal<number | null>(null);
  protected readonly isEdit = computed(() => this.mode() === 'edit');

  protected readonly company = signal<Company | null>(null);
  protected readonly user = signal<AuthUser | null>(this.authService.currentUser());
  protected readonly categories = signal<Category[]>([]);
  protected readonly brands = signal<Brand[]>([]);

  protected readonly loadingItem = signal(false);
  protected readonly loadError = signal('');
  protected readonly currentQuantity = signal(0);
  protected readonly itemName = signal('');

  protected readonly isSubmitting = signal(false);
  protected readonly uploadingImage = signal(false);
  protected readonly imagePreview = signal<string | null>(null);
  protected readonly uploadedImagePath = signal<string | null>(null);
  protected readonly imageError = signal('');
  protected readonly notice = signal('');
  protected readonly confirmDeleteOpen = signal(false);

  protected readonly isAdmin = computed(() => this.user()?.perfil === 'ADMINISTRADOR');
  protected readonly quickCreateKind = signal<QuickCreateKind | null>(null);
  protected readonly quickCreateSubmitting = signal(false);
  protected readonly quickCreateError = signal('');
  protected readonly quickCreateForm = new FormGroup({
    nome: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)],
    }),
    descricao: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(255)],
    }),
  });

  private previewObjectUrl: string | null = null;

  protected readonly todayLabel = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  protected readonly itemForm = new FormGroup({
    nome: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    categoriaId: new FormControl<number | null>(null, { validators: [Validators.required] }),
    marcaId: new FormControl<number | null>(null),
    precoVenda: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0.01)],
    }),
    precoCusto: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0.01)],
    }),
    limiteMinimo: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.min(0)],
    }),
    quantidadeInicial: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.min(0)],
    }),
    descricao: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(255)],
    }),
  });

  constructor() {
    forkJoin({
      company: this.dashboardService.getCompany(),
      user: this.authService.loadCurrentUser(),
      categories: this.catalogService.listCategories(),
      brands: this.catalogService.listBrands(),
    }).subscribe({
      next: ({ company, user, categories, brands }) => {
        this.company.set(company);
        this.user.set(user);
        this.categories.set(categories.filter((category) => category.status_ativo !== false));
        this.brands.set(brands.filter((brand) => brand.status_ativo !== false));
      },
      error: (error: unknown) => this.handleUnauthorized(error),
    });

    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.mode.set('edit');
        this.itemId.set(Number(id));
        this.loadItem(Number(id));
      } else {
        this.mode.set('create');
        this.itemId.set(null);
        this.resetForCreate();
      }
    });

    effect(() => {
      if (this.quickCreateKind()) {
        this.quickCreateNameInput()?.nativeElement.focus();
      }
    });
  }

  protected onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    this.imageError.set('');
    this.notice.set('');

    if (!file.type.startsWith('image/')) {
      this.imageError.set('Selecione um arquivo de imagem (PNG, JPG, WEBP ou GIF).');
      input.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.imageError.set('A imagem deve ter no máximo 5 MB.');
      input.value = '';
      return;
    }

    this.setPreview(URL.createObjectURL(file));
    this.uploadingImage.set(true);
    this.catalogService
      .uploadImage(file)
      .pipe(finalize(() => this.uploadingImage.set(false)))
      .subscribe({
        next: (response) => this.uploadedImagePath.set(response.imagem_item),
        error: (error: unknown) => {
          this.uploadedImagePath.set(null);
          this.clearPreview();
          input.value = '';
          this.imageError.set(this.getRequestError(error));
        },
      });
  }

  protected removeImage(): void {
    this.clearPreview();
    this.uploadedImagePath.set(null);
    this.imageError.set('');
    const input = this.imageInput()?.nativeElement;
    if (input) {
      input.value = '';
    }
  }

  protected onSubmit(): void {
    if (this.isSubmitting() || this.uploadingImage()) {
      return;
    }
    this.notice.set('');

    if (this.itemForm.invalid) {
      this.itemForm.markAllAsTouched();
      return;
    }

    const value = this.itemForm.getRawValue();
    this.isSubmitting.set(true);

    if (this.isEdit()) {
      const id = this.itemId();
      if (id === null) {
        this.isSubmitting.set(false);
        return;
      }
      const payload: ItemUpdatePayload = {
        nome: value.nome.trim(),
        categoria_id: value.categoriaId as number,
        marca_id: value.marcaId,
        preco_venda: value.precoVenda as number,
        preco_custo: value.precoCusto as number,
        limite_minimo: value.limiteMinimo,
        descricao: value.descricao.trim() || null,
        imagem_item: this.uploadedImagePath(),
      };
      this.catalogService
        .updateItem(id, payload)
        .pipe(finalize(() => this.isSubmitting.set(false)))
        .subscribe({
          next: () => void this.router.navigate(['/catalogo']),
          error: (error: unknown) => this.notice.set(this.getRequestError(error)),
        });
      return;
    }

    const payload: ItemCreatePayload = {
      nome: value.nome.trim(),
      quantidade: 0,
      categoria_id: value.categoriaId as number,
      marca_id: value.marcaId,
      preco_venda: value.precoVenda as number,
      preco_custo: value.precoCusto as number,
      limite_minimo: value.limiteMinimo,
      descricao: value.descricao.trim() || null,
      imagem_item: this.uploadedImagePath(),
    };
    this.catalogService
      .createItem(payload)
      .pipe(
        switchMap((item) => {
          if (value.quantidadeInicial > 0) {
            return this.catalogService
              .createMovement({
                item_id: item.id,
                tipo: 'ENTRADA',
                quantidade: value.quantidadeInicial,
              })
              .pipe(map(() => item));
          }
          return of(item);
        }),
        finalize(() => this.isSubmitting.set(false)),
      )
      .subscribe({
        next: () => void this.router.navigate(['/catalogo']),
        error: (error: unknown) => this.notice.set(this.getRequestError(error)),
      });
  }

  protected requestDelete(): void {
    this.confirmDeleteOpen.set(true);
  }

  protected cancelDelete(): void {
    this.confirmDeleteOpen.set(false);
  }

  protected confirmDelete(): void {
    const id = this.itemId();
    this.confirmDeleteOpen.set(false);
    if (id === null || this.isSubmitting()) {
      return;
    }

    this.notice.set('');
    this.isSubmitting.set(true);
    this.catalogService
      .deleteItem(id)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/catalogo']),
        error: (error: unknown) => this.notice.set(this.getRequestError(error)),
      });
  }

  protected quickCreateTitle(): string {
    return this.quickCreateKind() === 'marca' ? 'Nova marca' : 'Nova categoria';
  }

  protected openQuickCreate(kind: QuickCreateKind): void {
    this.quickCreateForm.reset({ nome: '', descricao: '' });
    this.quickCreateError.set('');
    this.quickCreateKind.set(kind);
  }

  protected cancelQuickCreate(): void {
    this.quickCreateKind.set(null);
    this.quickCreateError.set('');
  }

  protected submitQuickCreate(): void {
    const kind = this.quickCreateKind();
    if (!kind || this.quickCreateSubmitting()) {
      return;
    }
    if (this.quickCreateForm.invalid) {
      this.quickCreateForm.markAllAsTouched();
      return;
    }

    const value = this.quickCreateForm.getRawValue();
    const payload = { nome: value.nome.trim(), descricao: value.descricao.trim() || null };
    this.quickCreateSubmitting.set(true);
    this.quickCreateError.set('');

    if (kind === 'categoria') {
      this.catalogService
        .createCategory(payload)
        .pipe(finalize(() => this.quickCreateSubmitting.set(false)))
        .subscribe({
          next: (created) => {
            this.categories.update((list) => [...list, created].sort(byNome));
            this.itemForm.controls.categoriaId.setValue(created.id);
            this.quickCreateKind.set(null);
          },
          error: (error: unknown) => this.quickCreateError.set(this.getRequestError(error)),
        });
      return;
    }

    this.catalogService
      .createBrand(payload)
      .pipe(finalize(() => this.quickCreateSubmitting.set(false)))
      .subscribe({
        next: (created) => {
          this.brands.update((list) => [...list, created].sort(byNome));
          this.itemForm.controls.marcaId.setValue(created.id);
          this.quickCreateKind.set(null);
        },
        error: (error: unknown) => this.quickCreateError.set(this.getRequestError(error)),
      });
  }

  protected imagePreviewUrl(): string {
    return this.imagePreview() ?? resolveImageUrl(this.uploadedImagePath());
  }

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/']);
  }

  private loadItem(id: number): void {
    this.loadingItem.set(true);
    this.loadError.set('');
    this.notice.set('');
    this.catalogService
      .getItem(id)
      .pipe(finalize(() => this.loadingItem.set(false)))
      .subscribe({
        next: (item) => {
          this.currentQuantity.set(item.quantidade);
          this.itemName.set(item.nome);
          this.itemForm.patchValue({
            nome: item.nome,
            categoriaId: item.categoria_id,
            marcaId: item.marca_id,
            precoVenda: Number(item.preco_venda),
            precoCusto: Number(item.preco_custo),
            limiteMinimo: item.limite_minimo,
            descricao: item.descricao ?? '',
          });
          this.clearPreview();
          this.uploadedImagePath.set(item.imagem_item);
        },
        error: (error: unknown) => {
          if (this.handleUnauthorized(error)) {
            return;
          }
          this.loadError.set(
            error instanceof HttpErrorResponse && error.status === 404
              ? 'Item não encontrado.'
              : this.getRequestError(error),
          );
        },
      });
  }

  private resetForCreate(): void {
    this.itemForm.reset({
      nome: '',
      categoriaId: null,
      marcaId: null,
      precoVenda: null,
      precoCusto: null,
      limiteMinimo: 0,
      quantidadeInicial: 0,
      descricao: '',
    });
    this.clearPreview();
    this.uploadedImagePath.set(null);
    this.imageError.set('');
    this.notice.set('');
    this.loadError.set('');
    this.currentQuantity.set(0);
    this.itemName.set('');
  }

  private setPreview(url: string): void {
    this.revokePreview();
    this.previewObjectUrl = url;
    this.imagePreview.set(url);
  }

  private clearPreview(): void {
    this.revokePreview();
    this.imagePreview.set(null);
  }

  private revokePreview(): void {
    if (this.previewObjectUrl) {
      URL.revokeObjectURL(this.previewObjectUrl);
      this.previewObjectUrl = null;
    }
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
      return 'Somente administradores podem gerenciar itens.';
    }
    return 'Não foi possível concluir a solicitação. Tente novamente.';
  }
}
