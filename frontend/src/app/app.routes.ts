import { Routes } from '@angular/router';
import { CatalogPage } from './catalog-page';
import { DashboardPage } from './dashboard-page';
import { FuncionariosPage } from './funcionarios-page';
import { HistoricoPage } from './historico-page';
import { ItemFormPage } from './item-form-page';
import { LoginPage } from './login-page';
import { adminGuard, authenticatedGuard } from './core/auth.guard';

export const routes: Routes = [
  { path: '', component: LoginPage, title: 'Entrar | Qorvus' },
  {
    path: 'dashboard',
    component: DashboardPage,
    canActivate: [authenticatedGuard],
    title: 'Visão geral | Qorvus',
  },
  {
    path: 'catalogo',
    component: CatalogPage,
    canActivate: [authenticatedGuard],
    title: 'Catálogo | Qorvus',
  },
  {
    path: 'catalogo/novo',
    component: ItemFormPage,
    canActivate: [adminGuard],
    title: 'Novo item | Qorvus',
  },
  {
    path: 'catalogo/:id/editar',
    component: ItemFormPage,
    canActivate: [adminGuard],
    title: 'Editar item | Qorvus',
  },
  {
    path: 'catalogo/:id/movimentar',
    loadComponent: () =>
      import('./movement-form-page').then((module) => module.MovementFormPage),
    canActivate: [authenticatedGuard],
    title: 'Movimentar estoque | Qorvus',
  },
  {
    path: 'funcionarios',
    component: FuncionariosPage,
    canActivate: [adminGuard],
    title: 'Funcionários | Qorvus',
  },
  {
    path: 'funcionarios/novo',
    loadComponent: () =>
      import('./employee-form-page').then((module) => module.EmployeeFormPage),
    canActivate: [adminGuard],
    title: 'Novo funcionário | Qorvus',
  },
  {
    path: 'funcionarios/:id/editar',
    loadComponent: () =>
      import('./employee-form-page').then((module) => module.EmployeeFormPage),
    canActivate: [adminGuard],
    title: 'Editar funcionário | Qorvus',
  },
  {
    path: 'historico',
    component: HistoricoPage,
    canActivate: [authenticatedGuard],
    title: 'Histórico | Qorvus',
  },
  {
    path: 'relatorios',
    loadComponent: () => import('./relatorios-page').then((module) => module.RelatoriosPage),
    canActivate: [authenticatedGuard],
    title: 'Relatórios | Qorvus',
  },
  { path: '**', redirectTo: '' },
];
