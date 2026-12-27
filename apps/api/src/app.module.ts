import { Module } from '@nestjs/common';
import { BriefModule } from './brief/brief.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { InstrumentsModule } from './instruments/instruments.module';
import { WatchlistModule } from './watchlist/watchlist.module';

@Module({
  imports: [DatabaseModule, InstrumentsModule, WatchlistModule, BriefModule],
  controllers: [HealthController],
})
export class AppModule {}
