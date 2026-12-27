import { BadRequestException, PipeTransform } from '@nestjs/common';

export const SYMBOL_PATTERN = /^[A-Z0-9&.-]{1,20}$/;

export function normalizeSymbol(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

/** Normalises a :symbol route param and rejects malformed values with 400. */
export class ParseSymbolPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const symbol = normalizeSymbol(value) as string;
    if (!SYMBOL_PATTERN.test(symbol)) {
      throw new BadRequestException(`'${value}' is not a valid symbol (1-20 chars: A-Z, 0-9, & . -)`);
    }
    return symbol;
  }
}
