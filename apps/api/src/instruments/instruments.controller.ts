import { Controller, Get } from '@nestjs/common';
import { Instrument, InstrumentsService } from './instruments.service';

@Controller('instruments')
export class InstrumentsController {
  constructor(private readonly instruments: InstrumentsService) {}

  @Get()
  findAll(): Promise<Instrument[]> {
    return this.instruments.findAll();
  }
}
