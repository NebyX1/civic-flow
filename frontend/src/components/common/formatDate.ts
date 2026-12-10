const dateOnly = /^\d{4}-\d{2}-\d{2}$/;

export const formatDate = (value: string, dateStyle: 'short' | 'medium' | 'long' = 'medium') => {
  const date = new Date(dateOnly.test(value) ? value + 'T12:00:00' : value);
  return Number.isNaN(date.valueOf()) ? '—' : new Intl.DateTimeFormat('es-UY', { dateStyle }).format(date);
};
