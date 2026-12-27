import { registerDecorator, ValidationOptions } from 'class-validator';

export function isIsoCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Strict YYYY-MM-DD that is also a real calendar date (rejects 2026-02-30). */
export function IsIsoCalendarDate(options?: ValidationOptions): PropertyDecorator {
  return (target, propertyName) =>
    registerDecorator({
      name: 'isIsoCalendarDate',
      target: target.constructor,
      propertyName: propertyName as string,
      options: { message: `$property must be a valid date in YYYY-MM-DD format`, ...options },
      validator: { validate: isIsoCalendarDate },
    });
}
