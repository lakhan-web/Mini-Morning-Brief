import { Controller, Get, Query } from '@nestjs/common';
import { BriefQueryDto } from './dto/brief-query.dto';
import { BriefResponse, BriefService } from './brief.service';

@Controller('brief')
export class BriefController {
  constructor(private readonly brief: BriefService) {}

  /** GET /brief?date=YYYY-MM-DD (defaults to the latest date in the data). */
  @Get()
  getBrief(@Query() query: BriefQueryDto): Promise<BriefResponse> {
    return this.brief.getBrief(query.date);
  }

  /** Trading dates with data, newest first. Feeds the date picker. */
  @Get('dates')
  listDates(): Promise<string[]> {
    return this.brief.listTradingDates();
  }
}
