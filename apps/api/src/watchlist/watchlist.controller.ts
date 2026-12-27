import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ParseSymbolPipe } from '../common/validation/symbol';
import { AddToWatchlistDto } from './dto/add-to-watchlist.dto';
import { WatchlistItem, WatchlistService } from './watchlist.service';

@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlist: WatchlistService) {}

  @Get()
  findAll(): Promise<WatchlistItem[]> {
    return this.watchlist.findAll();
  }

  @Post()
  add(@Body() dto: AddToWatchlistDto): Promise<WatchlistItem> {
    return this.watchlist.add(dto.symbol);
  }

  @Delete(':symbol')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('symbol', ParseSymbolPipe) symbol: string): Promise<void> {
    return this.watchlist.remove(symbol);
  }
}
