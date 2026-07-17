import { Module } from '@nestjs/common';
import { CrmConfigController } from './crm-config.controller';
import { CrmConfigService } from './crm-config.service';

@Module({
  controllers: [CrmConfigController],
  providers: [CrmConfigService],
  exports: [CrmConfigService],
})
export class CrmConfigModule {}
