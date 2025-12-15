import { Test, TestingModule } from '@nestjs/testing';
import { WalletService } from './wallet.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TransactionType } from './enums/transaction-type.enum';

describe('WalletService', () => {
  let service: WalletService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [WalletService],
    }).compile();

    service = module.get<WalletService>(WalletService);
  });

  afterEach(() => {
    service['wallets'].clear();
    service['transactionMap'].clear();
    service['processedKeys'].clear();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a wallet with 0 balance', () => {
      const wallet = service.create({ currency: 'USD' });
      expect(wallet).toBeDefined();
      expect(wallet.balance).toBe(0);
      expect(wallet.currency).toBe('USD');
      expect(wallet.id).toBeDefined();
    });

    it('should create wallets with unique IDs', () => {
      const wallet1 = service.create({ currency: 'USD' });
      const wallet2 = service.create({ currency: 'USD' });

      expect(wallet1.id).not.toBe(wallet2.id);
    });

    it('should initialize wallet with createdAt timestamp', () => {
      const wallet = service.create({ currency: 'USD' });
      expect(wallet.createdAt).toBeInstanceOf(Date);
    });

    it('should initialize transaction history for new wallet', () => {
      const wallet = service.create({ currency: 'USD' });
      const result = service.findOne(wallet.id);

      expect(result.transactions).toBeDefined();
      expect(result.transactions).toHaveLength(0);
    });
  });

  describe('findOne', () => {
    it('should return wallet with transaction history', () => {
      const wallet = service.create({ currency: 'USD' });
      const result = service.findOne(wallet.id);

      expect(result.wallet).toBeDefined();
      expect(result.wallet.id).toBe(wallet.id);
      expect(result.transactions).toBeDefined();
      expect(Array.isArray(result.transactions)).toBe(true);
    });

    it('should throw NotFoundException for non-existent wallet', () => {
      expect(() => service.findOne('non-existent-id')).toThrow(
        NotFoundException,
      );
      expect(() => service.findOne('non-existent-id')).toThrow(
        'Wallet not found',
      );
    });

    it('should return empty transactions for new wallet', () => {
      const wallet = service.create({ currency: 'USD' });
      const result = service.findOne(wallet.id);

      expect(result.transactions).toHaveLength(0);
    });
  });

  describe('fund', () => {
    it('should fund a wallet', () => {
      const wallet = service.create({ currency: 'USD' });
      const funded = service.fund(wallet.id, { amount: 100 });
      expect(funded.balance).toBe(100);

      const { transactions } = service.findOne(wallet.id);
      expect(transactions.length).toBe(1);
      expect(transactions[0].type).toBe(TransactionType.FUND);
      expect(transactions[0].amount).toBe(100);
    });

    it('should be idempotent', () => {
      const wallet = service.create({ currency: 'USD' });
      service.fund(wallet.id, { amount: 100 }, 'key1');
      service.fund(wallet.id, { amount: 100 }, 'key1');

      const check = service.findOne(wallet.id).wallet;
      expect(check.balance).toBe(100);
    });

    it('should add multiple funds correctly', () => {
      const wallet = service.create({ currency: 'USD' });

      service.fund(wallet.id, { amount: 100 });
      service.fund(wallet.id, { amount: 50 });
      const result = service.fund(wallet.id, { amount: 25 });

      expect(result.balance).toBe(175);
    });

    it('should throw NotFoundException for non-existent wallet', () => {
      expect(() => service.fund('non-existent-id', { amount: 100 })).toThrow(
        NotFoundException,
      );
    });

    it('should handle decimal amounts correctly', () => {
      const wallet = service.create({ currency: 'USD' });
      service.fund(wallet.id, { amount: 99.99 });

      expect(wallet.balance).toBe(99.99);
    });

    it('should create transaction only once with idempotency key', () => {
      const wallet = service.create({ currency: 'USD' });
      const idempotencyKey = 'test-key-456';

      service.fund(wallet.id, { amount: 100 }, idempotencyKey);
      service.fund(wallet.id, { amount: 100 }, idempotencyKey);

      const result = service.findOne(wallet.id);
      expect(result.transactions).toHaveLength(1);
    });

    it('should allow different operations with different idempotency keys', () => {
      const wallet = service.create({ currency: 'USD' });

      service.fund(wallet.id, { amount: 100 }, 'key-1');
      service.fund(wallet.id, { amount: 50 }, 'key-2');

      expect(wallet.balance).toBe(150);
    });

    it('should store transaction with correct metadata', () => {
      const wallet = service.create({ currency: 'USD' });
      service.fund(wallet.id, { amount: 100 });

      const result = service.findOne(wallet.id);
      const transaction = result.transactions[0];

      expect(transaction.id).toBeDefined();
      expect(transaction.walletId).toBe(wallet.id);
      expect(transaction.amount).toBe(100);
      expect(transaction.type).toBe(TransactionType.FUND);
      expect(transaction.date).toBeInstanceOf(Date);
    });
  });

  describe('transfer', () => {
    it('should transfer funds between wallets', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 100 });

      service.transfer(sender.id, { toWalletId: receiver.id, amount: 50 });

      const senderCheck = service.findOne(sender.id).wallet;
      const receiverCheck = service.findOne(receiver.id).wallet;

      expect(senderCheck.balance).toBe(50);
      expect(receiverCheck.balance).toBe(50);
    });

    it('should fail if insufficient funds', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });

      expect(() => {
        service.transfer(sender.id, { toWalletId: receiver.id, amount: 50 });
      }).toThrow(BadRequestException);
    });

    it('should be idempotent', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 100 });

      service.transfer(
        sender.id,
        { toWalletId: receiver.id, amount: 50 },
        'txKey1',
      );
      service.transfer(
        sender.id,
        { toWalletId: receiver.id, amount: 50 },
        'txKey1',
      );

      const senderCheck = service.findOne(sender.id).wallet;
      expect(senderCheck.balance).toBe(50);
    });

    it('should throw NotFoundException for non-existent sender', () => {
      const receiver = service.create({ currency: 'USD' });

      expect(() =>
        service.transfer('non-existent-id', {
          toWalletId: receiver.id,
          amount: 100,
        }),
      ).toThrow(NotFoundException);
      expect(() =>
        service.transfer('non-existent-id', {
          toWalletId: receiver.id,
          amount: 100,
        }),
      ).toThrow('Sender wallet not found');
    });

    it('should throw NotFoundException for non-existent receiver', () => {
      const sender = service.create({ currency: 'USD' });
      service.fund(sender.id, { amount: 200 });

      expect(() =>
        service.transfer(sender.id, {
          toWalletId: 'non-existent-id',
          amount: 100,
        }),
      ).toThrow(NotFoundException);
      expect(() =>
        service.transfer(sender.id, {
          toWalletId: 'non-existent-id',
          amount: 100,
        }),
      ).toThrow('Receiver wallet not found');
    });

    it('should throw BadRequestException when transferring to same wallet', () => {
      const wallet = service.create({ currency: 'USD' });
      service.fund(wallet.id, { amount: 200 });

      expect(() =>
        service.transfer(wallet.id, {
          toWalletId: wallet.id,
          amount: 100,
        }),
      ).toThrow(BadRequestException);
      expect(() =>
        service.transfer(wallet.id, {
          toWalletId: wallet.id,
          amount: 100,
        }),
      ).toThrow('Cannot transfer to same wallet');
    });

    it('should throw BadRequestException for currency mismatch', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });

      service.fund(sender.id, { amount: 200 });

      // Manually change currency to test mismatch
      service['wallets'].get(receiver.id)!.currency = 'EUR';

      expect(() =>
        service.transfer(sender.id, {
          toWalletId: receiver.id,
          amount: 100,
        }),
      ).toThrow(BadRequestException);
      expect(() =>
        service.transfer(sender.id, {
          toWalletId: receiver.id,
          amount: 100,
        }),
      ).toThrow('Currency mismatch');
    });

    it('should create transaction records for both sender and receiver', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });

      service.fund(sender.id, { amount: 200 });
      service.transfer(sender.id, { toWalletId: receiver.id, amount: 100 });

      const senderTxs = service.findOne(sender.id).transactions;
      const receiverTxs = service.findOne(receiver.id).transactions;

      expect(senderTxs).toHaveLength(2); // Fund + Transfer
      expect(receiverTxs).toHaveLength(1); // Transfer only

      const senderTransfer = senderTxs.find(
        (tx) => tx.type === TransactionType.TRANSFER,
      );
      const receiverTransfer = receiverTxs[0];

      expect(senderTransfer?.amount).toBe(-100);
      expect(receiverTransfer.amount).toBe(100);
      expect(senderTransfer?.referenceWalletId).toBe(receiver.id);
      expect(receiverTransfer.referenceWalletId).toBe(sender.id);
    });

    it('should handle multiple transfers correctly', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });

      service.fund(sender.id, { amount: 300 });

      service.transfer(sender.id, { toWalletId: receiver.id, amount: 100 });
      service.transfer(sender.id, { toWalletId: receiver.id, amount: 50 });

      expect(sender.balance).toBe(150);
      expect(receiver.balance).toBe(150);
    });

    it('should not allow transfer that results in negative balance', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });

      service.fund(sender.id, { amount: 100 });

      expect(() =>
        service.transfer(sender.id, {
          toWalletId: receiver.id,
          amount: 100.01,
        }),
      ).toThrow(BadRequestException);
    });

    it('should create transfer transactions only once with idempotency', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });
      const idempotencyKey = 'transfer-key-999';

      service.fund(sender.id, { amount: 200 });

      service.transfer(
        sender.id,
        { toWalletId: receiver.id, amount: 100 },
        idempotencyKey,
      );
      service.transfer(
        sender.id,
        { toWalletId: receiver.id, amount: 100 },
        idempotencyKey,
      );

      const senderTxs = service.findOne(sender.id).transactions;
      const receiverTxs = service.findOne(receiver.id).transactions;

      // Should have Fund + 1 Transfer (not 2)
      expect(senderTxs).toHaveLength(2);
      expect(receiverTxs).toHaveLength(1);
    });

    it('should handle decimal transfer amounts', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });

      service.fund(sender.id, { amount: 100.5 });
      service.transfer(sender.id, { toWalletId: receiver.id, amount: 25.25 });

      expect(sender.balance).toBe(75.25);
      expect(receiver.balance).toBe(25.25);
    });

    it('should handle exact balance transfer', () => {
      const sender = service.create({ currency: 'USD' });
      const receiver = service.create({ currency: 'USD' });

      service.fund(sender.id, { amount: 100 });
      service.transfer(sender.id, { toWalletId: receiver.id, amount: 100 });

      expect(sender.balance).toBe(0);
      expect(receiver.balance).toBe(100);
    });
  });

  describe('Complex scenarios', () => {
    it('should handle multiple wallets and transactions', () => {
      const wallet1 = service.create({ currency: 'USD' });
      const wallet2 = service.create({ currency: 'USD' });
      const wallet3 = service.create({ currency: 'USD' });

      service.fund(wallet1.id, { amount: 1000 });
      service.transfer(wallet1.id, { toWalletId: wallet2.id, amount: 300 });
      service.transfer(wallet1.id, { toWalletId: wallet3.id, amount: 200 });
      service.transfer(wallet2.id, { toWalletId: wallet3.id, amount: 100 });

      expect(wallet1.balance).toBe(500);
      expect(wallet2.balance).toBe(200);
      expect(wallet3.balance).toBe(300);
    });

    it('should maintain transaction history correctly across operations', () => {
      const wallet1 = service.create({ currency: 'USD' });
      const wallet2 = service.create({ currency: 'USD' });

      service.fund(wallet1.id, { amount: 100 });
      service.fund(wallet1.id, { amount: 50 });
      service.transfer(wallet1.id, { toWalletId: wallet2.id, amount: 75 });

      const wallet1Txs = service.findOne(wallet1.id).transactions;
      const wallet2Txs = service.findOne(wallet2.id).transactions;

      expect(wallet1Txs).toHaveLength(3); // 2 funds + 1 transfer
      expect(wallet2Txs).toHaveLength(1); // 1 transfer received
    });

    it('should handle round-robin transfers', () => {
      const w1 = service.create({ currency: 'USD' });
      const w2 = service.create({ currency: 'USD' });
      const w3 = service.create({ currency: 'USD' });

      service.fund(w1.id, { amount: 300 });
      service.transfer(w1.id, { toWalletId: w2.id, amount: 100 });
      service.transfer(w2.id, { toWalletId: w3.id, amount: 50 });
      service.transfer(w3.id, { toWalletId: w1.id, amount: 25 });

      expect(w1.balance).toBe(225); // 300 - 100 + 25
      expect(w2.balance).toBe(50); // 0 + 100 - 50
      expect(w3.balance).toBe(25); // 0 + 50 - 25
    });
  });
});
