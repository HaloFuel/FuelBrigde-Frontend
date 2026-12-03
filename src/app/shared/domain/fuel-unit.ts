/** Equivalent labels only; quantities and prices are never converted. */
export function fuelUnit(unit: string): string {
  switch (unit?.toUpperCase()) {
    case 'L': case 'LITERS': return 'LITERS';
    case 'GAL': case 'GALLONS': return 'GALLONS';
    default: return '';
  }
}
