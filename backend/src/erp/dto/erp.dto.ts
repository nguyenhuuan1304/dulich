import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import {
  ApprovalStatus,
  ApprovalType,
  BookingStage,
} from '../../common/types';

export class CreateTourDto {
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập mã tour.' })
  code!: string;

  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập tên tour.' })
  name!: string;

  @IsIn(['GHEP', 'DOAN'])
  tourType!: 'GHEP' | 'DOAN';

  @IsString()
  @IsNotEmpty()
  duration!: string;

  @IsInt()
  @Min(0)
  pricePerPax!: number;

  @IsString()
  @IsNotEmpty()
  departureSchedule!: string;
}

export class CreateLeadDto {
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập tên khách hàng.' })
  customerName!: string;

  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại.' })
  phone!: string;

  @IsString()
  @IsNotEmpty()
  source!: string;

  @IsOptional()
  @IsInt()
  interestedTourId?: number;

  @IsInt()
  @Min(1)
  paxCount!: number;

  @IsOptional()
  @IsString()
  expectedDate?: string;

  @IsInt()
  @Min(0)
  estimatedValue!: number;

  @IsOptional()
  @IsInt()
  assignedSaleId?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class AssignLeadDto {
  @IsOptional()
  @IsInt()
  saleId?: number | null;
}

export class UpdateLeadStatusDto {
  @IsIn(['NEW', 'ASSIGNED', 'CONTACTED', 'CONVERTED', 'LOST'])
  status!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateBookingDto {
  @IsOptional()
  @IsInt()
  tourId?: number;

  @IsString()
  @IsNotEmpty()
  customerName!: string;

  @IsString()
  @IsNotEmpty()
  customerPhone!: string;

  @IsInt()
  @Min(1)
  paxCount!: number;

  @IsString()
  @IsNotEmpty()
  departureDate!: string;

  @IsInt()
  @Min(0)
  totalAmount!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  depositAmount?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateBookingDto {
  @IsOptional()
  @IsString()
  customerName?: string;

  @IsOptional()
  @IsString()
  customerPhone?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  paxCount?: number;

  @IsOptional()
  @IsString()
  departureDate?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  totalAmount?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  depositAmount?: number;

  @IsOptional()
  @IsString()
  guideName?: string;

  @IsOptional()
  @IsString()
  vehicleInfo?: string;

  @IsOptional()
  @IsString()
  hotelInfo?: string;

  @IsOptional()
  @IsString()
  invoiceNumber?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsInt()
  operatorId?: number;

  @IsOptional()
  @IsInt()
  accountantId?: number;
}

export class AdvanceBookingDto {
  @IsIn([
    BookingStage.CHOT_KHACH,
    BookingStage.DIEU_TOUR,
    BookingStage.THU_CHI,
    BookingStage.XUAT_HOA_DON,
    BookingStage.HOAN_THANH,
  ])
  targetStage!: BookingStage;

  @IsOptional()
  @IsString()
  invoiceNumber?: string;
}

export class CreateApprovalDto {
  @IsIn([
    ApprovalType.PHIEU_CHI,
    ApprovalType.HOP_DONG,
    ApprovalType.TAM_UNG,
  ])
  type!: ApprovalType;

  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập tiêu đề đề xuất.' })
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsInt()
  @Min(0)
  amount!: number;

  @IsOptional()
  @IsInt()
  bookingId?: number;
}

export class ReviewApprovalDto {
  @IsIn([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED])
  decision!: ApprovalStatus.APPROVED | ApprovalStatus.REJECTED;

  @IsOptional()
  @IsString()
  reviewNote?: string;
}

export class RecordTransactionDto {
  @IsOptional()
  @IsInt()
  bookingId?: number;

  @IsIn(['THU', 'CHI'])
  txType!: 'THU' | 'CHI';

  @IsString()
  @IsNotEmpty()
  category!: string;

  @IsInt()
  @Min(1)
  amount!: number;

  @IsOptional()
  @IsString()
  txDate?: string;

  @IsOptional()
  @IsString()
  description?: string;
}
