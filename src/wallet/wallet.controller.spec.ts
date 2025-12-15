import { Test, TestingModule } from '@nestjs/testing';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { TransferWalletDto } from './dto/transfer-wallet.dto';
import { TransactionType } from './enums/transaction-type.enum';

describe('WalletController', () => {
  let controller: WalletController;
  let service: WalletService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WalletController],
      providers: [WalletService],
    }).compile();

    controller = module.get<WalletController>(WalletController);
    service = module.get<WalletService>(WalletService);
  });

  afterEach(() => {
    // Clear service state between tests
    service['wallets'].clear();
    service['transactionMap'].clear();
    service['processedKeys'].clear();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a new wallet', () => {
      const createWalletDto: CreateWalletDto = { currency: 'USD' };
      const result = controller.create(createWalletDto);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.currency).toBe('USD');
      expect(result.balance).toBe(0);
      expect(result.createdAt).toBeInstanceOf(Date);
    });

    it('should delegate to service.create', () => {
      const createSpy = jest.spyOn(service, 'create');
      const createWalletDto: CreateWalletDto = { currency: 'USD' };
      
      controller.create(createWalletDto);

      expect(createSpy).toHaveBeenCalledWith(createWalletDto);
      expect(createSpy).toHaveBeenCalledTimes(1);
    });

    it('should return wallet with unique ID each time', () => {
      const dto: CreateWalletDto = { currency: 'USD' };
      const wallet1 = controller.create(dto);
      const wallet2 = controller.create(dto);

      expect(wallet1.id).not.toBe(wallet2.id);
    });
  });

  describe('findOne', () => {
    it('should return wallet details with transactions', async () => {
      const wallet = service.create({ currency: 'USD' });
      const result = await controller.findOne(wallet.id);

      expect(result).toBeDefined();
      expect(result.wallet).toBeDefined();
      expect(result.wallet.id).toBe(wallet.id);
      expect(result.transactions).toBeDefined();
      expect(Array.isArray(result.transactions)).toBe(true);
    });

    it('should delegate to service.findOne', async () => {
      const findOneSpy = jest.spyOn(service, 'findOne');
      const wallet = service.create({ currency: 'USD' });
      
      await controller.findOne(wallet.id);

      expect(findOneSpy).toHaveBeenCalledWith(wallet.id);
      expect(findOneSpy).toHaveBeenCalledTimes(1);
    });

    it('should return transactions after funding', async () => {
      const wallet = service.create({ currency: 'USD' });
      service.fund(wallet.id, { amount: 100 });
      
      const result = await controller.findOne(wallet.id);

      expect(result.transactions).toHaveLength(1);
      expect(result.transactions[0].type).toBe(TransactionType.FUND);
      expect(result.transactions[0].amount).toBe(100);
    });

    it('should throw error for non-existent wallet', async () => {
      await expect(controller.findOne('non-existent-id')).rejects.toThrow();
    });
  });

  describe('fund', () => {
    it('should fund a wallet successfully', () => {
      const wallet = service.create({ currency: 'USD' });
      const fundDto: FundWalletDto = { amount: 100 };
      
      const result = controller.fund(wallet.id, fundDto);

      expect(result).toBeDefined();
      expect(result.balance).toBe(100);
    });

    it('should delegate to service.fund', () => {
      const fundSpy = jest.spyOn(service, 'fund');
      const wallet = service.create({ currency: 'USD' });
      const fundDto: FundWalletDto = { amount: 100 };
      
      controller.fund(wallet.id, fundDto);

      expect(fundSpy).toHaveBeenCalledWith(wallet.id, fundDto, undefined);
      expect(fundSpy).toHaveBeenCalledTimes(1);
    });

    it('should pass idempotency key to service', () => {
      const fundSpy = jest.spyOn(service, 'fund');
      const wallet = service.create({ currency: 'USD' });
      const fundDto: FundWalletDto = { amount: 100 };
      const idempotencyKey = 'test-key-123';
      
      controller.fund(wallet.id, fundDto, idempotencyKey);

      expect(fundSpy).toHaveBeenCalledWith(wallet.id, fundDto, idempotencyKey);
    });

    it('should support idempotency through header', () => {
      const wallet = service.create({ currency: 'USD' });
      const fundDto: FundWalletDto = { amount: 100 };
      const idempotencyKey = 'idempotent-fund';
      
      controller.fund(wallet.id, fundDto, idempotencyKey);
      controller.fund(wallet.id, fundDto, idempotencyKey);

      expect(wallet.balance).toBe(100); // Not 200
    });

    it('should handle multiple fund operations', () => {
      const wallet = service.create({ currency: 'USD' });
      
      controller.fund(wallet.id, { amount: 50 });
      controller.fund(wallet.id, { amount: 75 });
      const result = controller.fund(wallet.id, { amount: 25 });

      expect(result.balance).toBe(150);
    });

    it('should throw error for non-existent wallet', () => {
      const fundDto: FundWalletDto = { amount: 100 };
      
      expect(() => controller.fund('non-existent-id', fundDto)).toThrow();
    });
  });

  describe('transfer', () => {
    it('should transfer funds between wallets', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 200 });
      
      const transferDto: TransferWalletDto = {
        toWalletId: receiver.id,
        amount: 100,
      };
      
      const result = controller.transfer(sender.id, transferDto);

      expect(result).toBeDefined();
      expect(result.sender.balance).toBe(100);
      expect(result.receiver.balance).toBe(100);
    });

    it('should delegate to service.transfer', () => {
      const transferSpy = jest.spyOn(service, 'transfer');
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 200 });
      
      const transferDto: TransferWalletDto = {
        toWalletId: receiver.id,
        amount: 100,
      };
      
      controller.transfer(sender.id, transferDto);

      expect(transferSpy).toHaveBeenCalledWith(sender.id, transferDto, undefined);
      expect(transferSpy).toHaveBeenCalledTimes(1);
    });

    it('should pass idempotency key to service for transfers', () => {
      const transferSpy = jest.spyOn(service, 'transfer');
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 200 });
      
      const transferDto: TransferWalletDto = {
        toWalletId: receiver.id,
        amount: 100,
      };
      const idempotencyKey = 'transfer-key-456';
      
      controller.transfer(sender.id, transferDto, idempotencyKey);

      expect(transferSpy).toHaveBeenCalledWith(sender.id, transferDto, idempotencyKey);
    });

    it('should support idempotent transfers', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 200 });
      
      const transferDto: TransferWalletDto = {
        toWalletId: receiver.id,
        amount: 100,
      };
      const idempotencyKey = 'idempotent-transfer';
      
      controller.transfer(sender.id, transferDto, idempotencyKey);
      controller.transfer(sender.id, transferDto, idempotencyKey);

      expect(sender.balance).toBe(100); // Not 0
      expect(receiver.balance).toBe(100); // Not 200
    });

    it('should handle multiple transfers from same wallet', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver1 = service.create({ currency: 'USD' });
      const receiver2 = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 300 });
      
      controller.transfer(sender.id, { toWalletId: receiver1.id, amount: 100 });
      controller.transfer(sender.id, { toWalletId: receiver2.id, amount: 50 });

      expect(sender.balance).toBe(150);
      expect(receiver1.balance).toBe(100);
      expect(receiver2.balance).toBe(50);
    });

    it('should throw error for insufficient funds', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 50 });
      
      const transferDto: TransferWalletDto = {
        toWalletId: receiver.id,
        amount: 100,
      };
      
      expect(() => controller.transfer(sender.id, transferDto)).toThrow();
    });

    it('should throw error for non-existent sender', () => {
      const receiver = service.create({ currency: 'USD' });
      const transferDto: TransferWalletDto = {
        toWalletId: receiver.id,
        amount: 100,
      };
      
      expect(() => controller.transfer('non-existent-id', transferDto)).toThrow();
    });

    it('should throw error for non-existent receiver', () => {
      const sender = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 200 });
      
      const transferDto: TransferWalletDto = {
        toWalletId: 'non-existent-id',
        amount: 100,
      };
      
      expect(() => controller.transfer(sender.id, transferDto)).toThrow();
    });

    it('should throw error when transferring to same wallet', () => {
      const wallet = service.create({ currency: 'USD' });
      service.fund(wallet.id, { amount: 200 });
      
      const transferDto: TransferWalletDto = {
        toWalletId: wallet.id,
        amount: 100,
      };
      
      expect(() => controller.transfer(wallet.id, transferDto)).toThrow();
    });
  });

  describe('Integration with ValidationPipe', () => {
    it('should work with valid CreateWalletDto', () => {
      const dto: CreateWalletDto = { currency: 'USD' };
      const result = controller.create(dto);
      
      expect(result).toBeDefined();
      expect(result.currency).toBe('USD');
    });

    it('should work with valid FundWalletDto', () => {
      const wallet = service.create({ currency: 'USD' });
      const dto: FundWalletDto = { amount: 99.99 };
      
      const result = controller.fund(wallet.id, dto);
      
      expect(result.balance).toBe(99.99);
    });

    it('should work with valid TransferWalletDto', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 200 });
      
      const dto: TransferWalletDto = {
        toWalletId: receiver.id,
        amount: 100.50,
      };
      
      const result = controller.transfer(sender.id, dto);
      
      expect(result.sender.balance).toBe(99.50);
      expect(result.receiver.balance).toBe(100.50);
    });
  });
});
