import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UsePipes,
  ValidationPipe,
  Headers,
} from '@nestjs/common';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { TransferWalletDto } from './dto/transfer-wallet.dto';
import { WalletService } from './wallet.service';

@Controller('wallets')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Post()
  @UsePipes(new ValidationPipe({ transform: true }))
  create(@Body() createWalletDto: CreateWalletDto) {
    return this.walletService.create(createWalletDto);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.walletService.findOne(id);
  }

  @Post(':id/fund')
  @UsePipes(new ValidationPipe({ transform: true }))
  fund(
    @Param('id') id: string,
    @Body() fundWalletDto: FundWalletDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.walletService.fund(id, fundWalletDto, idempotencyKey);
  }

  @Post(':id/transfer')
  @UsePipes(new ValidationPipe({ transform: true }))
  transfer(
    @Param('id') id: string,
    @Body() transferWalletDto: TransferWalletDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.walletService.transfer(id, transferWalletDto, idempotencyKey);
  }
}
