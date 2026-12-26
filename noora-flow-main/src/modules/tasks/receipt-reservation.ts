import { ConflictException } from '@nestjs/common';
import { ClientSession, Connection } from 'mongoose';
import { InvoicePaymentStatuses } from 'src/common/const/enums';

export const receiptProcess = 'Inspection_Payment_ReceiptRecord';

export async function releaseReceipt(connection: Connection, owner: string, session: ClientSession) {
  const claims = connection.db.collection('receiptclaims');
  if (await claims.findOne({ owner, confirmed: true }, { session }))
    throw new ConflictException('وصول تأییدشده قابل لغو نیست.');
  await claims.deleteMany({ owner, confirmed: false }, { session });
  const cases = connection.db.collection('processinstances');
  const filter = {
    'parameters.InvoicePaymentRequests': { $elemMatch: { instanceId: owner, status: 'pending' } },
  };
  for (const record of await cases.find(filter, { session }).toArray()) {
    const requests = record.parameters.InvoicePaymentRequests;
    const request = requests[requests.length - 1];
    if (request?.instanceId !== owner || request.status !== 'pending')
      throw new ConflictException('وضعیت درخواست وصول تغییر کرده است.');
    const previous =
      request.previousStatus ??
      (requests.some((r) => r.status === 'confirmed')
        ? InvoicePaymentStatuses.PARTIALLY_PAID
        : InvoicePaymentStatuses.UNPAID);
    await cases.updateOne(
      { _id: record._id },
      {
        $set: {
          'parameters.InvoicePaymentRequests': [
            ...requests.slice(0, -1),
            { ...request, status: 'canceled' },
          ],
          'parameters.InvoicePaymentStatus': previous,
        },
      },
      { session },
    );
  }
}
