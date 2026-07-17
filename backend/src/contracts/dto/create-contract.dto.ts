export class CreateContractDto {
  leadId: number;
  quotationId?: number;
  title: string;
  value?: number;
  currency?: string;
  startDate?: string;
  endDate?: string;
  content?: string;
  notes?: string;
}
