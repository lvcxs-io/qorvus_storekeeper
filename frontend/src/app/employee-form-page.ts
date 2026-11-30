import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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

import { AuthUser, Company } from './core/auth.models';
import { AuthService } from './core/auth.service';
import { DashboardService } from './core/dashboard.service';
import { EmployeeService } from './core/employee.service';
import { Sidebar } from './shared/sidebar/sidebar';
import { UserMenu } from './shared/user-menu/user-menu';

@Component({
  imports: [Sidebar, UserMenu, RouterLink, ReactiveFormsModule],
  selector: 'app-employee-form-page',
  styleUrls: ['./shared/page-chrome.scss', './employee-form-page.scss'],
  templateUrl: './employee-form-page.html',
})
export class EmployeeFormPage {
  private readonly authService = inject(AuthService);
  private readonly employeeService = inject(EmployeeService);
  private readonly dashboardService = inject(DashboardService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly mode = signal<'create' | 'edit'>('create');
  protected readonly employeeId = signal<number | null>(null);
  protected readonly isEdit = computed(() => this.mode() === 'edit');

  protected readonly company = signal<Company | null>(null);
  protected readonly user = signal<AuthUser | null>(this.authService.currentUser());

  protected readonly loadingEmployee = signal(false);
  protected readonly loadError = signal('');
  protected readonly isSubmitting = signal(false);
  protected readonly notice = signal('');

  protected readonly employeeForm = new FormGroup(
    {
      nomeCompleto: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(100), validFullName],
      }),
      cpf: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, validCpf],
      }),
      telefone: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, validBrazilianPhone],
      }),
      email: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.email, Validators.maxLength(70)],
      }),
      dataAdmissao: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, notFutureDate],
      }),
      senha: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(8), Validators.maxLength(128)],
      }),
      confirmarSenha: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
    },
    { validators: matchingPasswords },
  );

  protected readonly todayLabel = new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  protected readonly todayDate = formatLocalDate(new Date());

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

    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('id');
      if (id) {
        this.mode.set('edit');
        this.employeeId.set(Number(id));
        this.setPasswordRequired(false);
        this.loadEmployee(Number(id));
      } else {
        this.mode.set('create');
        this.employeeId.set(null);
        this.resetForCreate();
        this.setPasswordRequired(true);
      }
    });
  }

  protected clearForm(): void {
    if (this.isEdit()) {
      const id = this.employeeId();
      if (id !== null) {
        this.loadEmployee(id);
      }
      return;
    }
    this.resetForCreate();
  }

  protected filterDigits(
    event: Event,
    field: 'cpf' | 'telefone',
    maxLength: number,
  ): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, maxLength);
    input.value = digits;
    this.employeeForm.controls[field].setValue(digits);
  }

  protected onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.notice.set('');
    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      return;
    }

    const value = this.employeeForm.getRawValue();
    const base = {
      nome_completo: value.nomeCompleto.trim(),
      cpf: value.cpf.replace(/\D/g, ''),
      data_admissao: value.dataAdmissao,
      email: value.email.trim(),
      telefone: value.telefone.trim(),
    };
    this.isSubmitting.set(true);

    if (this.isEdit()) {
      const id = this.employeeId();
      if (id === null) {
        this.isSubmitting.set(false);
        return;
      }
      this.employeeService
        .updateEmployee(id, base)
        .pipe(finalize(() => this.isSubmitting.set(false)))
        .subscribe({
          next: () => void this.router.navigate(['/funcionarios']),
          error: (error: unknown) => this.notice.set(this.getRequestError(error)),
        });
      return;
    }

    this.employeeService
      .createEmployee({ ...base, senha: value.senha })
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => void this.router.navigate(['/funcionarios']),
        error: (error: unknown) => this.notice.set(this.getRequestError(error)),
      });
  }

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/']);
  }

  private loadEmployee(id: number): void {
    this.loadingEmployee.set(true);
    this.loadError.set('');
    this.notice.set('');
    this.employeeService
      .getEmployee(id)
      .pipe(finalize(() => this.loadingEmployee.set(false)))
      .subscribe({
        next: (employee) => {
          this.employeeForm.patchValue({
            nomeCompleto: employee.nome_completo,
            cpf: employee.cpf.replace(/\D/g, ''),
            telefone: employee.telefone.replace(/\D/g, ''),
            email: employee.email,
            dataAdmissao: employee.data_admissao,
          });
        },
        error: (error: unknown) => {
          if (this.handleUnauthorized(error)) {
            return;
          }
          this.loadError.set(
            error instanceof HttpErrorResponse && error.status === 404
              ? 'Funcionário não encontrado.'
              : this.getRequestError(error),
          );
        },
      });
  }

  private resetForCreate(): void {
    this.employeeForm.reset({
      nomeCompleto: '',
      cpf: '',
      telefone: '',
      email: '',
      dataAdmissao: '',
      senha: '',
      confirmarSenha: '',
    });
    this.loadError.set('');
    this.notice.set('');
  }

  private setPasswordRequired(required: boolean): void {
    const senha = this.employeeForm.controls.senha;
    const confirmar = this.employeeForm.controls.confirmarSenha;
    if (required) {
      senha.setValidators([
        Validators.required,
        Validators.minLength(8),
        Validators.maxLength(128),
      ]);
      confirmar.setValidators([Validators.required]);
    } else {
      senha.clearValidators();
      confirmar.clearValidators();
      senha.setValue('');
      confirmar.setValue('');
    }
    senha.updateValueAndValidity();
    confirmar.updateValueAndValidity();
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

function matchingPasswords(control: AbstractControl): ValidationErrors | null {
  const senha = control.get('senha')?.value;
  const confirmar = control.get('confirmarSenha')?.value;
  return senha && confirmar && senha !== confirmar ? { passwordMismatch: true } : null;
}

function validFullName(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value.trim() : '';
  return control.value === '' || /^[\p{L}]+(?:[ '\u2019.-][\p{L}]+)*$/u.test(value)
    ? null
    : { invalidFullName: true };
}

function validCpf(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value : '';
  if (!value) {
    return null;
  }
  if (!/^\d{11}$/.test(value) || /^(\d)\1{10}$/.test(value)) {
    return { invalidCpf: true };
  }

  const firstCheckDigit = calculateCpfDigit(value.slice(0, 9), 10);
  const secondCheckDigit = calculateCpfDigit(`${value.slice(0, 9)}${firstCheckDigit}`, 11);
  return value.endsWith(`${firstCheckDigit}${secondCheckDigit}`)
    ? null
    : { invalidCpf: true };
}

function calculateCpfDigit(digits: string, initialWeight: number): number {
  const sum = [...digits].reduce(
    (total, digit, index) => total + Number(digit) * (initialWeight - index),
    0,
  );
  const remainder = (sum * 10) % 11;
  return remainder === 10 ? 0 : remainder;
}

function validBrazilianPhone(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value : '';
  if (!value) {
    return null;
  }
  if (!/^\d+$/.test(value)) {
    return { invalidPhone: true };
  }

  const hasValidLength = value.length === 10 || value.length === 11;
  const hasValidAreaCode = /^(?:1[1-9]|2[1-478]|3[1-578]|4[1-9]|5[1-5]|6[1-9]|7[134579]|8[1-9]|9[1-9])$/.test(
    value.slice(0, 2),
  );
  const localNumber = value.slice(2);
  const hasValidLocalNumber =
    (value.length === 10 && /^[2-5]/.test(localNumber)) ||
    (value.length === 11 && /^9/.test(localNumber));
  return hasValidLength && hasValidAreaCode && hasValidLocalNumber
    ? null
    : { invalidPhone: true };
}

function notFutureDate(control: AbstractControl): ValidationErrors | null {
  const value = typeof control.value === 'string' ? control.value : '';
  return !value || value <= formatLocalDate(new Date()) ? null : { futureDate: true };
}

function formatLocalDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
