import { computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, filter, Observable, Subject, takeUntil, throwError } from 'rxjs';
import { IamStore } from './iam.store';

/** Per-store lifecycle, using the same invalidation pattern as InventoryStore. */
export class SessionState {
  private readonly iam = inject(IamStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly identity = signal(this.iam.session());
  private readonly cancelled = new Subject<void>();
  private reset: () => void = () => {};
  readonly current = computed(() => this.identity() === this.iam.session());

  constructor() {
    effect(() => {
      const session = this.iam.session();
      untracked(() => {
        if (session !== this.identity()) {
          this.cancelled.next();
          this.identity.set(session);
          this.reset();
        }
      });
    });
  }

  onChange(reset: () => void): void { this.reset = reset; }

  readonly request = <T>(source: Observable<T>): Observable<T> => {
    const session = this.iam.session();
    return source.pipe(
      filter(() => session === this.iam.session()),
      catchError((error) => session === this.iam.session() ? throwError(() => error) : EMPTY),
      takeUntil(this.cancelled), takeUntilDestroyed(this.destroyRef),
    );
  };
}
