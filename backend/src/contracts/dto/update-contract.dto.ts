export class UpdateContractDto {
  title?: string;
  value?: number;
  currency?: string;
  startDate?: string;
  endDate?: string;
  content?: string;
  notes?: string;
}

export class UpdateContractStatusDto {
  status: string; // Sent | Signed | Cancelled
}
