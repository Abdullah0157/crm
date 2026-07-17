export type UserRole = 'SuperAdmin' | 'Manager' | 'Agent';
export type TeamRole = 'TeamLeader' | 'Agent' | 'Assister';

export interface CrmUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  workCode?: string | null;
  phone?: string | null;
  profileImage?: string | null;
  isActive?: boolean;
}

export interface CrmDepartment {
  id: number;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdOn: string;
}

export interface CrmTeam {
  id: number;
  departmentId: number;
  name: string;
  description?: string | null;
  isActive: boolean;
  createdOn: string;
  department?: CrmDepartment;
}

export interface CrmPipelineStage {
  id: number;
  name: string;
  displayOrder: number;
  bgColor: string;
  isActive: boolean;
}

export interface CrmSource {
  id: number;
  name: string;
  platform: string;
  connectType?: string | null;
  hasConnects: boolean;
  isActive: boolean;
}

export interface CrmService {
  id: number;
  name: string;
  category: string;
  isActive: boolean;
}

export type BillingType = 'HOURLY' | 'FIXED';
export type LeadPriority = 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface CrmLead {
  id: number;
  title: string;
  sourceId: number;
  source?: CrmSource;
  pipelineStageId: number;
  pipelineStage?: CrmPipelineStage;
  agentId: number;
  agent?: Pick<CrmUser, 'id' | 'fullName' | 'workCode'>;
  assisterId?: number | null;
  assister?: Pick<CrmUser, 'id' | 'fullName'> | null;
  teamId: number;
  team?: CrmTeam;
  departmentId: number;
  department?: Pick<CrmDepartment, 'id' | 'name'>;
  bidProfileId?: number | null;
  bidProfile?: { id: number; profileName: string; platform: string } | null;
  companyName?: string | null;
  clientName?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
  clientLocation?: string | null;
  billingType?: BillingType | null;
  hourlyRate?: number | null;
  fixedPrice?: number | null;
  priority?: LeadPriority | null;
  isBad: boolean;
  isActive: boolean;
  createdOn: string;
  connectsUsed?: number | null;
  services?: Array<{ service: { id: number; name: string; category: string } }>;
}

export interface CrmMeeting {
  id: number;
  leadId: number;
  title: string;
  meetingDateTime: string;
  durationMinutes?: number | null;
  meetingType: 'Call' | 'Video' | 'InPerson';
  meetingLink?: string | null;
  notes?: string | null;
  assistorNotes?: string | null;
  outcome?: string | null;
  bookedById: number;
  isActive: boolean;
  createdOn: string;
}

export interface CrmSalesTarget {
  id: number;
  userId?: number | null;
  teamId?: number | null;
  targetMonth: string;
  targetAmount: number;
  currency: string;
  notes?: string | null;
  setById: number;
  createdOn: string;
  user?: Pick<CrmUser, 'id' | 'fullName' | 'workCode'> | null;
  team?: { id: number; name: string } | null;
  setBy?: Pick<CrmUser, 'id' | 'fullName'>;
  achievedAmount?: number;
}

export interface CrmPayment {
  id: number;
  leadId: number;
  amount: number;
  currency: string;
  isPaid: boolean;
  paymentDate?: string | null;
  createdOn: string;
}

export interface CrmNotification {
  id: number;
  title: string;
  message: string;
  type: 'MeetingBooked' | 'LeadStageChanged' | 'LeadAssigned' | 'PaymentAdded';
  referenceId?: number | null;
  referenceType?: string | null;
  isRead: boolean;
  createdOn: string;
}
