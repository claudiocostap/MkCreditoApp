import { Routes } from '@angular/router';
import { AnaliseCreditoListaComponent } from './analise-credito/analise-credito-lista/analise-credito-lista.component';
import { AnaliseCreditoFormComponent } from './analise-credito/analise-credito-form/analise-credito-form.component';
import { ClienteListaComponent } from './clientes/cliente-lista/cliente-lista.component';
import { ClienteFormComponent } from './clientes/cliente-form/cliente-form.component';

export const routes: Routes = [
  { path: 'analise-credito', component: AnaliseCreditoListaComponent },
  { path: 'analise-credito/novo', component: AnaliseCreditoFormComponent },
  { path: 'analise-credito/editar/:id', component: AnaliseCreditoFormComponent },
  { path: 'clientes', component: ClienteListaComponent },
  { path: 'clientes/novo', component: ClienteFormComponent },
  { path: 'clientes/editar/:id', component: ClienteFormComponent },
  // Redirecionamentos para compatibilidade
  { path: 'mk-credito', redirectTo: 'analise-credito', pathMatch: 'full' },
  { path: 'pessoas', redirectTo: 'clientes', pathMatch: 'full' },
  // Rota raiz
  { path: '', redirectTo: 'analise-credito', pathMatch: 'full' }
];
