import { Component, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { AuthService } from './core/auth.service';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-login-page',
  styleUrl: './login-page.scss',
  templateUrl: './login-page.html',
})
export class LoginPage {
  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
  ) {}

  protected readonly registerForm = new FormGroup(
    {
      companyName: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(150)],
      }),
      cnpj: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.pattern(/^(?:\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/),
        ],
      }),
      fullName: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(100)],
      }),
      cpf: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.pattern(/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/),
        ],
      }),
      registerEmail: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.email, Validators.maxLength(70)],
      }),
      phone: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(20)],
      }),
      registerPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(8), Validators.maxLength(128)],
      }),
      confirmPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
    },
    { validators: matchingPasswords },
  );
  protected readonly loginForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
    rememberMe: new FormControl(false, { nonNullable: true }),
  });
  protected readonly codeForm = new FormGroup({
    code: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/^\d{6}$/)],
    }),
  });
  protected readonly resetEmailForm = new FormGroup({
    resetEmail: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(70)],
    }),
  });
  protected readonly resetConfirmForm = new FormGroup(
    {
      resetCode: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/^\d{6}$/)],
      }),
      newPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(8), Validators.maxLength(128)],
      }),
      confirmNewPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
    },
    { validators: matchingResetPasswords },
  );
  protected readonly isRegistering = signal(false);
  protected readonly isPasswordVisible = signal(false);
  protected readonly notice = signal('');
  protected readonly debugCode = signal<string | null>(null);
  protected readonly awaitingCode = signal(false);
  protected readonly isRecovering = signal(false);
  protected readonly awaitingResetCode = signal(false);
  protected readonly resetEmailSent = signal('');
  protected readonly isSubmitting = signal(false);
  protected readonly isResending = signal(false);

  protected get email(): FormControl<string> {
    return this.loginForm.controls.email;
  }

  protected get password(): FormControl<string> {
    return this.loginForm.controls.password;
  }

  protected get code(): FormControl<string> {
    return this.codeForm.controls.code;
  }

  protected setRegistrationMode(registering: boolean): void {
    this.isRegistering.set(registering);
    this.isPasswordVisible.set(false);
    this.awaitingCode.set(false);
    this.debugCode.set(null);
    this.notice.set('');
  }

  protected togglePasswordVisibility(): void {
    this.isPasswordVisible.update((visible) => !visible);
  }

  protected showRecovery(): void {
    this.isRegistering.set(false);
    this.isRecovering.set(true);
    this.awaitingCode.set(false);
    this.awaitingResetCode.set(false);
    this.debugCode.set(null);
    this.notice.set('');
  }

  protected backToLogin(): void {
    this.isRecovering.set(false);
    this.awaitingResetCode.set(false);
    this.resetEmailSent.set('');
    this.debugCode.set(null);
    this.notice.set('');
  }

  protected submitResetEmail(): void {
    if (this.isSubmitting()) {
      return;
    }
    if (this.resetEmailForm.invalid) {
      this.resetEmailForm.markAllAsTouched();
      return;
    }
    this.notice.set('');
    this.isSubmitting.set(true);
    const email = this.resetEmailForm.controls.resetEmail.value.trim();
    this.authService
      .requestPasswordReset(email)
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (desafio) => {
          this.resetEmailSent.set(email);
          this.awaitingResetCode.set(true);
          this.debugCode.set(desafio.debug_codigo ?? null);
          this.notice.set('Enviamos um código de 6 dígitos para o seu e-mail.');
        },
        error: (error: unknown) => {
          this.notice.set(this.getRequestError(error));
        },
      });
  }

  protected submitResetConfirm(): void {
    if (this.isSubmitting()) {
      return;
    }
    if (this.resetConfirmForm.invalid) {
      this.resetConfirmForm.markAllAsTouched();
      return;
    }
    this.notice.set('');
    this.isSubmitting.set(true);
    this.authService
      .confirmPasswordReset(
        this.resetEmailSent(),
        this.resetConfirmForm.controls.resetCode.value.trim(),
        this.resetConfirmForm.controls.newPassword.value,
      )
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (resposta) => {
          this.backToLogin();
          this.notice.set(resposta.mensagem);
        },
        error: (error: unknown) => {
          this.notice.set(this.getRequestError(error));
        },
      });
  }

  protected onSubmit(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.notice.set('');

    if (this.awaitingCode()) {
      this.submitCode();
      return;
    }

    const form = this.isRegistering() ? this.registerForm : this.loginForm;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    if (this.isRegistering()) {
      this.authService
        .register({
          nome_empresa: this.registerForm.controls.companyName.value.trim(),
          cnpj: this.registerForm.controls.cnpj.value.replace(/\D/g, ''),
          nome_completo: this.registerForm.controls.fullName.value.trim(),
          cpf: this.registerForm.controls.cpf.value.replace(/\D/g, ''),
          email: this.registerForm.controls.registerEmail.value.trim(),
          telefone: this.registerForm.controls.phone.value.trim(),
          senha: this.registerForm.controls.registerPassword.value,
        })
        .pipe(finalize(() => this.isSubmitting.set(false)))
        .subscribe({
          next: () => {
            void this.router.navigate(['/dashboard']);
          },
          error: (error: unknown) => {
            this.notice.set(this.getRequestError(error));
          },
        });
      return;
    }
    this.authService
      .login(
        this.email.value.trim(),
        this.password.value,
        this.loginForm.controls.rememberMe.value,
      )
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: (desafio) => {
          this.awaitingCode.set(true);
          this.debugCode.set(desafio.debug_codigo ?? null);
          this.notice.set(
            'Enviamos um código de 6 dígitos para o seu e-mail. Digite-o para concluir.',
          );
        },
        error: (error: unknown) => {
          this.notice.set(this.getRequestError(error));
        },
      });
  }

  protected submitCode(): void {
    if (this.codeForm.invalid) {
      this.codeForm.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.authService
      .verifyCode(this.code.value.trim())
      .pipe(finalize(() => this.isSubmitting.set(false)))
      .subscribe({
        next: () => {
          void this.router.navigate(['/dashboard']);
        },
        error: (error: unknown) => {
          this.notice.set(this.getRequestError(error));
        },
      });
  }

  protected resendCode(): void {
    if (this.isResending()) {
      return;
    }
    this.isResending.set(true);
    this.authService
      .resendCode()
      .pipe(finalize(() => this.isResending.set(false)))
      .subscribe({
        next: (desafio) => {
          this.debugCode.set(desafio.debug_codigo ?? null);
          this.notice.set('Enviamos um novo código para o seu e-mail.');
        },
        error: (error: unknown) => {
          this.notice.set(this.getRequestError(error));
        },
      });
  }

  protected backToCredentials(): void {
    this.authService.cancelChallenge();
    this.awaitingCode.set(false);
    this.debugCode.set(null);
    this.codeForm.reset();
    this.notice.set('');
  }

  private getRequestError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error instanceof Error && error.message
        ? error.message
        : 'Não foi possível concluir a solicitação. Tente novamente.';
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

function matchingPasswords(control: AbstractControl): ValidationErrors | null {
  const password = control.get('registerPassword')?.value;
  const confirmation = control.get('confirmPassword')?.value;

  return password && confirmation && password !== confirmation ? { passwordMismatch: true } : null;
}

function matchingResetPasswords(control: AbstractControl): ValidationErrors | null {
  const password = control.get('newPassword')?.value;
  const confirmation = control.get('confirmNewPassword')?.value;

  return password && confirmation && password !== confirmation ? { passwordMismatch: true } : null;
}
