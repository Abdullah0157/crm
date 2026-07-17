import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { DepartmentsModule } from './departments/departments.module';
import { TeamsModule } from './teams/teams.module';
import { UsersModule } from './users/users.module';
import { CrmConfigModule } from './config/crm-config.module';
import { LeadsModule } from './leads/leads.module';
import { MeetingsModule } from './meetings/meetings.module';
import { PaymentsModule } from './payments/payments.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ReportsModule } from './reports/reports.module';
import { BidProfilesModule } from './bid-profiles/bid-profiles.module';
import { ConnectsBudgetModule } from './connects-budget/connects-budget.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { FollowUpsModule } from './follow-ups/follow-ups.module';
import { QuotationsModule } from './quotations/quotations.module';
import { AuditLogsModule } from './audit-logs/audit-logs.module';
import { TasksModule } from './tasks/tasks.module';
import { ActivitiesModule } from './activities/activities.module';
import { ProfileModule } from './profile/profile.module';
import { ClientsModule } from './clients/clients.module';
import { InvoicesModule } from './invoices/invoices.module';
import { SalesTargetsModule } from './sales-targets/sales-targets.module';
import { CommissionsModule } from './commissions/commissions.module';
import { FilesModule } from './files/files.module';
import { CalendarModule } from './calendar/calendar.module';
import { ContractsModule } from './contracts/contracts.module';
import { RemindersModule } from './reminders/reminders.module';
import { SearchModule } from './search/search.module';
import { CustomFieldsModule } from './custom-fields/custom-fields.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    DepartmentsModule,
    TeamsModule,
    UsersModule,
    CrmConfigModule,
    LeadsModule,
    MeetingsModule,
    PaymentsModule,
    NotificationsModule,
    ReportsModule,
    BidProfilesModule,
    ConnectsBudgetModule,
    DashboardModule,
    FollowUpsModule,
    QuotationsModule,
    AuditLogsModule,
    TasksModule,
    ActivitiesModule,
    ProfileModule,
    ClientsModule,
    InvoicesModule,
    SalesTargetsModule,
    CommissionsModule,
    FilesModule,
    CalendarModule,
    ContractsModule,
    RemindersModule,
    SearchModule,
    CustomFieldsModule,
  ],
})
export class AppModule {}
