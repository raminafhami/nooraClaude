import { BaseRepositoryImpl } from 'src/shared/crud/repositories/base-repository.impl';
import { Invoice, InvoiceDocument } from '../schemas/invoice.schema';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { Injectable } from '@nestjs/common';

@Injectable()
export class InvoiceRepository extends BaseRepositoryImpl<InvoiceDocument> {
  constructor(
    @InjectModel(Invoice.name) protected invoiceModel: Model<InvoiceDocument>,
  ) {
    super(invoiceModel);
  }

  findForPayment(invoiceIds: string[], session?: ClientSession) {
    return this.invoiceModel
      .find({ _id: { $in: invoiceIds } })
      .session(session ?? null)
      .populate('items')
      .exec();
  }
}
