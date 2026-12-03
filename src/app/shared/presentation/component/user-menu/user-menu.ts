import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { TranslatePipe } from '@ngx-translate/core';
import { IamStore } from '../../../../iam/application/iam.store';

/**
 * @summary Menú de usuario del toolbar principal.
 * @remarks Muestra el nombre del usuario autenticado y un desplegable con
 * accesos a su perfil y a cerrar sesión. Usa el IamStore existente, igual que
 * el guard y el login, para no duplicar el manejo de la sesión.
 * @author FuelBridge Platform
 */
@Component({
  selector: 'app-user-menu',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatMenuModule, RouterLink, TranslatePipe],
  templateUrl: './user-menu.html',
  styleUrl: './user-menu.css',
})
export class UserMenu {
  private readonly store = inject(IamStore);
  private readonly router = inject(Router);

  readonly session = this.store.session;

  logout(): void {
    this.store.signOut();
    this.router.navigateByUrl('/iam');
  }
}
