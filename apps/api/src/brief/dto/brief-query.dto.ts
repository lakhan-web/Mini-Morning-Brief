import { IsOptional } from 'class-validator';
import { IsIsoCalendarDate } from '../../common/validation/is-iso-date';

export class BriefQueryDto {
  @IsOptional()
  @IsIsoCalendarDate()
  date?: string;
}
