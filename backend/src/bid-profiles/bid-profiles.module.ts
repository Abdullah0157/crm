import { Module } from '@nestjs/common';
import { BidProfilesController } from './bid-profiles.controller';
import { BidProfilesService } from './bid-profiles.service';

@Module({
  controllers: [BidProfilesController],
  providers: [BidProfilesService],
})
export class BidProfilesModule {}
