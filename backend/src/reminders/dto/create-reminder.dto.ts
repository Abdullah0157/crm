export class CreateReminderDto {
  title: string;
  remindAt: string; // ISO datetime
  entityType?: string; // Lead | Task | Meeting | FollowUp
  entityId?: number;
}
