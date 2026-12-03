import { HttpErrorResponse } from '@angular/common/http';
import { catchError, Observable, throwError } from 'rxjs';
import { ErrorHandlingEnabledBaseType } from '../../shared/infrastructure/error-handling-enabled-base-type';

/** Keeps the shared user-facing message and the status needed by inventory retries. */
export class InventoryHttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export abstract class InventoryErrorHandling extends ErrorHandlingEnabledBaseType {
  protected override handleError(operation: string) {
    const handleError = super.handleError(operation);
    return (error: HttpErrorResponse): Observable<never> => handleError(error).pipe(
      catchError((mapped: Error) => throwError(() => new InventoryHttpError(mapped.message, error.status))),
    );
  }
}
