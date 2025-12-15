import { IsString, IsIn } from 'class-validator';

export class CreateWalletDto {
  @IsString()
  @IsIn(['USD'], { message: 'Currency must be USD' })
  currency: string;
}
