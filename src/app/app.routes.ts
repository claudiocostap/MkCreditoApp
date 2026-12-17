import { Routes } from '@angular/router';
import { AnaliseCreditoListaComponent } from './analise-credito/analise-credito-lista/analise-credito-lista.component';
import { AnaliseCreditoFormComponent } from './analise-credito/analise-credito-form/analise-credito-form.component';
import { ClienteListaComponent } from './clientes/cliente-lista/cliente-lista.component';
import { ClienteFormComponent } from './clientes/cliente-form/cliente-form.component';

export const routes: Routes = [
  { path: 'dashboard', loadComponent: () => import('./dashboard/dashboard.component').then(module => module.DashboardComponent) },
  { path: 'analise-credito', component: AnaliseCreditoListaComponent },
  { path: 'analise-credito/novo', component: AnaliseCreditoFormComponent },
  { path: 'analise-credito/editar/:id', component: AnaliseCreditoFormComponent },
  { path: 'clientes', component: ClienteListaComponent },
  { path: 'clientes/novo', component: ClienteFormComponent },
  { path: 'clientes/editar/:id', component: ClienteFormComponent },
  { path: 'parcelas', loadComponent: () => import('./parcelas/parcelas.component').then(module => module.ParcelasComponent) },
  { path: 'boletos', loadComponent: () => import('./boletos/boletos.component').then(module => module.BoletosComponent) },
  { path: 'inadimplencia', loadComponent: () => import('./parcelas/parcelas.component').then(module => module.ParcelasComponent), data: { onlyOverdue: true } },
  { path: 'relatorios', loadComponent: () => import('./relatorios/relatorios.component').then(module => module.RelatoriosComponent) },
  // Redirecionamentos para compatibilidade
  { path: 'mk-credito', redirectTo: 'analise-credito', pathMatch: 'full' },
  { path: 'pessoas', redirectTo: 'clientes', pathMatch: 'full' },
  // Rota raiz
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
];
