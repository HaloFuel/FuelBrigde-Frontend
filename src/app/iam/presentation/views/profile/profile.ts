import { Component, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { IamStore } from '../../../application/iam.store';

/**
 * @summary Vista de perfil del usuario autenticado.
 * @remarks Muestra los datos ya disponibles en la sesión (IamStore), sin
 * consumir ningún endpoint nuevo del backend.
 * @author FuelBridge Platform
 */
@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [MatCardModule, MatIconModule, TranslatePipe],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile {
  private readonly store = inject(IamStore);

  readonly session = this.store.session;
}
