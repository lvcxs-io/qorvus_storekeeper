import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, Observable } from 'rxjs';

import { resolveImageUrl } from '../../core/api';
import { AuthService } from '../../core/auth.service';
import { Company, ProfileUpdatePayload } from '../../core/auth.models';
import { DashboardService } from '../../core/dashboard.service';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-user-menu',
  imports: [ReactiveFormsModule],
  templateUrl: './user-menu.html',
  styleUrl: './user-menu.scss',
})
export class UserMenu {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly dashboardService = inject(DashboardService);

  private readonly photoInput = viewChild<ElementRef<HTMLInputElement>>('photoInput');
  private readonly companyPhotoInput = viewChild<ElementRef<HTMLInputElement>>('companyPhotoInput');

  protected readonly user = this.authService.currentUser;

  protected readonly menuOpen = signal(false);
  protected readonly editOpen = signal(false);

  protected readonly photoPath = signal<string | null>(null);
  protected readonly photoPreview = signal<string | null>(null);
  protected readonly photoError = signal('');
  protected readonly uploadingPhoto = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');

  protected readonly company = signal<Company | null>(null);
  protected readonly companyPhotoPath = signal<string | null>(null);
  protected readonly companyPhotoPreview = signal<string | null>(null);
  protected readonly companyPhotoError = signal('');
  protected readonly uploadingCompanyPhoto = signal(false);

  protected readonly avatarText = computed(() => {
    const name = this.user()?.nome_completo ?? '';
    return (name.trim().charAt(0) || 'U').toUpperCase();
  });

  protected readonly avatarImage = computed(() => {
    const photo = this.photoPath() ?? this.user()?.foto_perfil ?? null;
    return photo ? resolveImageUrl(photo) : '';
  });

  protected readonly isAdmin = computed(() => this.user()?.perfil === 'ADMINISTRADOR');

  protected readonly companyLogoUrl = computed(() => {
    const photo = this.companyPhotoPath() ?? this.company()?.foto_perfil ?? null;
    return photo ? resolveImageUrl(photo) : '';
  });

  protected readonly companyLogoText = computed(() => {
    const name = this.company()?.nome_empresa ?? '';
    return (name.trim().charAt(0) || 'E').toUpperCase();
  });

  protected readonly passwordForm = new FormGroup({
    displayName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.minLength(2), Validators.maxLength(100)],
    }),
    senhaAtual: new FormControl('', { nonNullable: true }),
    novaSenha: new FormControl('', {
      nonNullable: true,
      validators: [Validators.minLength(8)],
    }),
    confirmarSenha: new FormControl('', { nonNullable: true }),
  });

  private previewObjectUrl: string | null = null;
  private companyPreviewObjectUrl: string | null = null;

  protected toggleMenu(): void {
    this.menuOpen.update((isOpen) => !isOpen);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected openEdit(): void {
    this.closeMenu();
    this.resetForm();
    const currentName = this.user()?.nome_completo ?? '';
    this.passwordForm.controls.displayName.setValue(currentName);
    if (this.isAdmin()) {
      this.dashboardService.getCompany().subscribe({
        next: (company) => this.company.set(company),
        error: () => this.company.set(null),
      });
    }
    this.editOpen.set(true);
  }

  protected closeEdit(): void {
    this.clearPreview();
    this.clearCompanyPreview();
    this.photoPath.set(null);
    this.companyPhotoPath.set(null);
    this.editOpen.set(false);
  }

  protected triggerPhotoInput(): void {
    this.photoInput()?.nativeElement.click();
  }

  protected onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    this.photoError.set('');
    this.error.set('');

    if (!file.type.startsWith('image/')) {
      this.photoError.set('Selecione uma imagem válida (PNG, JPG, WEBP ou GIF).');
      input.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.photoError.set('A imagem deve ter no máximo 5 MB.');
      input.value = '';
      return;
    }

    this.setPreview(URL.createObjectURL(file));
    this.uploadingPhoto.set(true);
    this.authService.uploadProfilePhoto(file).subscribe({
      next: (response) => {
        this.photoPath.set(response.foto_perfil);
        this.uploadingPhoto.set(false);
      },
      error: (error: unknown) => {
        this.uploadingPhoto.set(false);
        this.clearPreview();
        input.value = '';
        this.photoError.set(this.getMessage(error));
      },
    });
  }

  protected triggerCompanyPhotoInput(): void {
    this.companyPhotoInput()?.nativeElement.click();
  }

  protected onCompanyPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    this.companyPhotoError.set('');
    this.error.set('');

    if (!file.type.startsWith('image/')) {
      this.companyPhotoError.set('Selecione uma imagem válida (PNG, JPG, WEBP ou GIF).');
      input.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.companyPhotoError.set('A imagem deve ter no máximo 5 MB.');
      input.value = '';
      return;
    }

    this.setCompanyPreview(URL.createObjectURL(file));
    this.uploadingCompanyPhoto.set(true);
    this.dashboardService.uploadCompanyPhoto(file).subscribe({
      next: (response) => {
        this.companyPhotoPath.set(response.foto_perfil);
        this.uploadingCompanyPhoto.set(false);
      },
      error: (error: unknown) => {
        this.uploadingCompanyPhoto.set(false);
        this.clearCompanyPreview();
        input.value = '';
        this.companyPhotoError.set(this.getMessage(error));
      },
    });
  }

  protected save(): void {
    if (this.saving() || this.uploadingPhoto() || this.uploadingCompanyPhoto()) {
      return;
    }
    this.error.set('');
    this.success.set('');

    const payload: ProfileUpdatePayload = {};

    const displayName = this.passwordForm.controls.displayName.value.trim();
    if (displayName && displayName !== (this.user()?.nome_completo ?? '')) {
      if (displayName.length < 2) {
        this.passwordForm.controls.displayName.markAsTouched();
        return;
      }
      payload.nome_completo = displayName;
    }

    const novaSenha = this.passwordForm.controls.novaSenha.value.trim();
    const senhaAtual = this.passwordForm.controls.senhaAtual.value;
    const confirmarSenha = this.passwordForm.controls.confirmarSenha.value;

    if (novaSenha) {
      if (novaSenha.length < 8) {
        this.passwordForm.controls.novaSenha.markAsTouched();
        return;
      }
      if (novaSenha !== confirmarSenha) {
        this.passwordForm.controls.confirmarSenha.setErrors({ mismatch: true });
        return;
      }
      payload.senha_atual = senhaAtual;
      payload.nova_senha = novaSenha;
    }

    const newPhoto = this.photoPath();
    if (newPhoto && newPhoto !== this.user()?.foto_perfil) {
      payload.foto_perfil = newPhoto;
    }

    const profileChanged =
      payload.nome_completo !== undefined ||
      payload.foto_perfil !== undefined ||
      payload.nova_senha !== undefined;

    const newCompanyPhoto = this.companyPhotoPath();
    const companyChanged =
      this.isAdmin() &&
      newCompanyPhoto !== null &&
      newCompanyPhoto !== this.company()?.foto_perfil;

    const requests: Observable<unknown>[] = [];
    if (profileChanged) {
      requests.push(this.authService.updateProfile(payload));
    }
    if (companyChanged) {
      requests.push(this.dashboardService.updateCompany({ foto_perfil: newCompanyPhoto }));
    }

    if (requests.length === 0) {
      this.error.set('Nenhuma alteração foi feita.');
      return;
    }

    this.saving.set(true);
    forkJoin(requests).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set('Perfil atualizado com sucesso.');
        this.editOpen.set(false);
        this.clearPreview();
        this.clearCompanyPreview();
        this.photoPath.set(null);
        this.companyPhotoPath.set(null);
        if (companyChanged) {
          window.location.reload();
        }
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(this.getMessage(error));
      },
    });
  }

  protected logout(): void {
    this.closeMenu();
    this.authService.logout();
    void this.router.navigate(['/']);
  }

  private resetForm(): void {
    this.passwordForm.reset({
      displayName: '',
      senhaAtual: '',
      novaSenha: '',
      confirmarSenha: '',
    });
    this.photoPath.set(null);
    this.photoError.set('');
    this.company.set(null);
    this.companyPhotoPath.set(null);
    this.companyPhotoError.set('');
    this.error.set('');
    this.success.set('');
    this.clearPreview();
    this.clearCompanyPreview();
  }

  private setPreview(url: string): void {
    this.revokePreview();
    this.previewObjectUrl = url;
    this.photoPreview.set(url);
  }

  private clearPreview(): void {
    this.revokePreview();
    this.photoPreview.set(null);
  }

  private revokePreview(): void {
    if (this.previewObjectUrl) {
      URL.revokeObjectURL(this.previewObjectUrl);
      this.previewObjectUrl = null;
    }
  }

  private setCompanyPreview(url: string): void {
    this.revokeCompanyPreview();
    this.companyPreviewObjectUrl = url;
    this.companyPhotoPreview.set(url);
  }

  private clearCompanyPreview(): void {
    this.revokeCompanyPreview();
    this.companyPhotoPreview.set(null);
  }

  private revokeCompanyPreview(): void {
    if (this.companyPreviewObjectUrl) {
      URL.revokeObjectURL(this.companyPreviewObjectUrl);
      this.companyPreviewObjectUrl = null;
    }
  }

  private getMessage(error: unknown): string {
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
    return 'Não foi possível concluir a solicitação. Tente novamente.';
  }
}
