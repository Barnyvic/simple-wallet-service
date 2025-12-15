import { TransactionType } from '../enums/transaction-type.enum';

export interface Wallet {
  id: string;
  currency: string;
  balance: number;
  createdAt: Date;
}

export interface Transaction {
  id: string;
  walletId: string;
  amount: number;
  type: TransactionType;
  date: Date;
  referenceWalletId?: string;
}
