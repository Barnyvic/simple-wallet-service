import { IsNumber, IsPositive, IsString, IsUUID } from 'class-validator';

export class TransferWalletDto {
  @IsString()
  @IsUUID()
  toWalletId: string;

  @IsNumber()
  @IsPositive()
  amount: number;
}
