import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { resolveImageUrl } from '../../core/api';
import { AuthService } from '../../core/auth.service';

type NavigationItem = {
  label: string;
  icon: 'home' | 'box' | 'history' | 'chart';
  route: string;
};

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, NgTemplateOutlet],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  readonly companyName = input<string>('');
  readonly companyPhoto = input<string>('');
  readonly userName = input<string>('');
  readonly userRole = input<string>('');
  readonly logoutRequested = output<void>();

  readonly mobileMenuOpen = signal(false);

  private readonly authService = inject(AuthService);

  protected readonly isAdmin = computed(() => this.userRole() === 'Administrador');

  protected readonly userPhoto = computed(() => {
    const photo = this.authService.currentUser()?.foto_perfil;
    return photo ? resolveImageUrl(photo) : '';
  });

  protected readonly companyPhotoUrl = computed(() => {
    const photo = this.companyPhoto();
    return photo ? resolveImageUrl(photo) : '';
  });

  protected readonly primaryNavigation: NavigationItem[] = [
    { label: 'Visão geral', icon: 'home', route: '/dashboard' },
    { label: 'Catálogo', icon: 'box', route: '/catalogo' },
    { label: 'Histórico', icon: 'history', route: '/historico' },
    { label: 'Relatórios', icon: 'chart', route: '/relatorios' },
  ];

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((isOpen) => !isOpen);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  protected requestLogout(): void {
    this.logoutRequested.emit();
  }
}
