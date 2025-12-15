import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { FundWalletDto } from './dto/fund-wallet.dto';
import { TransferWalletDto } from './dto/transfer-wallet.dto';
import { TransactionType } from './enums/transaction-type.enum';
import { Transaction, Wallet } from './interfaces/wallet.interface';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class WalletService {
  private wallets: Map<string, Wallet> = new Map();
  private transactions: Transaction[] = [];
  private transactionMap: Map<string, Transaction[]> = new Map();
  private processedKeys: Set<string> = new Set();

  private readonly MAX_TRANSACTIONS_PER_WALLET = 10000;

  create(createWalletDto: CreateWalletDto): Wallet {
    const id = uuidv4();
    const wallet: Wallet = {
      id,
      currency: createWalletDto.currency,
      balance: 0,
      createdAt: new Date(),
    };
    this.wallets.set(id, wallet);
    this.transactionMap.set(id, []);
    return wallet;
  }

  findOne(id: string): { wallet: Wallet; transactions: Transaction[] } {
    const wallet = this.wallets.get(id);
    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }
    const transactions = this.transactionMap.get(id) || [];
    return { wallet, transactions };
  }

  fund(
    id: string,
    fundWalletDto: FundWalletDto,
    idempotencyKey?: string,
  ): Wallet {
    if (idempotencyKey && this.processedKeys.has(idempotencyKey)) {
      const wallet = this.wallets.get(id);
      if (!wallet) throw new NotFoundException('Wallet not found');
      return wallet;
    }

    const wallet = this.wallets.get(id);
    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    const txs = this.transactionMap.get(id) || [];
    if (txs.length >= this.MAX_TRANSACTIONS_PER_WALLET) {
      throw new BadRequestException(
        'Transaction limit reached. Please contact support.',
      );
    }

    const transaction: Transaction = {
      id: uuidv4(),
      walletId: id,
      amount: fundWalletDto.amount,
      type: TransactionType.FUND,
      date: new Date(),
    };

    wallet.balance += fundWalletDto.amount;
    txs.push(transaction);
    this.transactionMap.set(id, txs);

    if (idempotencyKey) {
      this.processedKeys.add(idempotencyKey);
    }

    return wallet;
  }

  transfer(
    senderId: string,
    transferWalletDto: TransferWalletDto,
    idempotencyKey?: string,
  ): { sender: Wallet; receiver: Wallet } {
    const { toWalletId, amount } = transferWalletDto;

    if (amount <= 0) {
      throw new BadRequestException('Amount must be positive');
    }

    if (idempotencyKey && this.processedKeys.has(idempotencyKey)) {
      const sender = this.wallets.get(senderId);
      const receiver = this.wallets.get(transferWalletDto.toWalletId);
      if (!sender || !receiver) throw new NotFoundException('Wallet not found');
      return { sender, receiver };
    }

    if (senderId === toWalletId) {
      throw new BadRequestException('Cannot transfer to same wallet');
    }

    const sender = this.wallets.get(senderId);
    const receiver = this.wallets.get(toWalletId);

    if (!sender) {
      throw new NotFoundException('Sender wallet not found');
    }
    if (!receiver) {
      throw new NotFoundException('Receiver wallet not found');
    }

    if (sender.currency !== receiver.currency) {
      throw new BadRequestException('Currency mismatch');
    }

    if (sender.balance < amount) {
      throw new BadRequestException('Insufficient funds');
    }

    const senderTxs = this.transactionMap.get(senderId) || [];
    const receiverTxs = this.transactionMap.get(toWalletId) || [];

    if (senderTxs.length >= this.MAX_TRANSACTIONS_PER_WALLET) {
      throw new BadRequestException(
        'Sender transaction limit reached. Please contact support.',
      );
    }
    if (receiverTxs.length >= this.MAX_TRANSACTIONS_PER_WALLET) {
      throw new BadRequestException(
        'Receiver transaction limit reached. Please contact support.',
      );
    }

    const date = new Date();
    const senderTx: Transaction = {
      id: uuidv4(),
      walletId: senderId,
      amount: -amount,
      type: TransactionType.TRANSFER,
      date,
      referenceWalletId: toWalletId,
    };
    const receiverTx: Transaction = {
      id: uuidv4(),
      walletId: toWalletId,
      amount: amount,
      type: TransactionType.TRANSFER,
      date,
      referenceWalletId: senderId,
    };

    sender.balance -= amount;
    receiver.balance += amount;
    senderTxs.push(senderTx);
    receiverTxs.push(receiverTx);
    this.transactionMap.set(senderId, senderTxs);
    this.transactionMap.set(toWalletId, receiverTxs);

    const result = {
      sender: { ...sender },
      receiver: { ...receiver },
    };
    if (idempotencyKey) {
      this.processedKeys.add(idempotencyKey);
    }

    return result;
  }
}
