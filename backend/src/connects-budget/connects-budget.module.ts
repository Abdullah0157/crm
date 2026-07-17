import { Module } from '@nestjs/common';
import { ConnectsBudgetController } from './connects-budget.controller';
import { ConnectsBudgetService } from './connects-budget.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ConnectsBudgetController],
  providers: [ConnectsBudgetService],
})
export class ConnectsBudgetModule {}
