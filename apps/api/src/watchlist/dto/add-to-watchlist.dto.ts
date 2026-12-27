import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';
import { normalizeSymbol, SYMBOL_PATTERN } from '../../common/validation/symbol';

export class AddToWatchlistDto {
  @Transform(({ value }) => normalizeSymbol(value))
  @IsString({ message: 'symbol is required and must be a string' })
  @Matches(SYMBOL_PATTERN, { message: 'symbol must be 1-20 chars: A-Z, 0-9, & . -' })
  symbol: string;
}
