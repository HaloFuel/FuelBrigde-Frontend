
import { inject, DestroyRef } from '@angular/core';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { TranslateService } from '@ngx-translate/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

export function createPaginatorIntl(): MatPaginatorIntl {
  const translate = inject(TranslateService);
  const destroyRef = inject(DestroyRef);
  const paginator = new MatPaginatorIntl();

  const updateLabels = () => {
    const isSpanish = translate.getCurrentLang() === 'es';

    paginator.itemsPerPageLabel = isSpanish
      ? 'Elementos por página:'
      : 'Items per page:';

    paginator.nextPageLabel = isSpanish
      ? 'Página siguiente'
      : 'Next page';

    paginator.previousPageLabel = isSpanish
      ? 'Página anterior'
      : 'Previous page';

    paginator.firstPageLabel = isSpanish
      ? 'Primera página'
      : 'First page';

    paginator.lastPageLabel = isSpanish
      ? 'Última página'
      : 'Last page';

    paginator.getRangeLabel = (
      page: number,
      pageSize: number,
      length: number
    ): string => {
      const separator = isSpanish ? 'de' : 'of';

      if (length === 0 || pageSize === 0) {
        return `0 ${separator} ${length}`;
      }

      length = Math.max(length, 0);

      const startIndex = page * pageSize;

      const endIndex = startIndex < length
        ? Math.min(startIndex + pageSize, length)
        : startIndex + pageSize;

      return `${startIndex + 1} – ${endIndex} ${separator} ${length}`;
    };

    paginator.changes.next();
  };

  updateLabels();

  translate.onLangChange
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe(() => {
      updateLabels();
    });

  return paginator;
}
