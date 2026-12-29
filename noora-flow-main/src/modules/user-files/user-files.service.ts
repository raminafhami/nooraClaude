import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { CrudService } from 'src/shared/crud/service/crud.service';
import { UserFileDocument } from './schemas/user-file.schema';
import { UserFileRepositoryImpl } from './repository/user-files.repository';
import * as fs from 'fs/promises';
@Injectable()
export class UserFilesService extends CrudService<UserFileDocument> {
  constructor(private userFileRepositoryImpl: UserFileRepositoryImpl) {
    super(userFileRepositoryImpl);
  }

  async getFinancialManagerSignature(): Promise<string> {
    const db = this.userFileRepositoryImpl.model.db;
    const groups = await db.collection('usergroups').find(
      { $or: [{ name: 'Financial Manager' }, { title: 'مدیر مالی' }] },
      { projection: { _id: 1 } },
    ).toArray();
    const managers = await db.collection('users').find({
      groups: { $in: groups.flatMap(({ _id }) => [_id, String(_id)]) },
      isActive: true,
    }, { projection: { _id: 1 } }).limit(2).toArray();
    if (managers.length !== 1) {
      throw new UnprocessableEntityException('برای امضای فاکتور، یک مدیر مالی فعال مشخص کنید.');
    }
    const signature = await this.getUserSignature(String(managers[0]._id), 'data-url')
      .catch(() => null);
    if (!signature || !/^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/]+=*$/i.test(signature)) {
      throw new UnprocessableEntityException('تصویر امضای تأییدشده مدیر مالی در دسترس نیست.');
    }
    return signature;
  }

  async getUserSignature(userId: string, format: 'base64' | 'data-url' = 'base64') {
    const file = await this.userFileRepositoryImpl.findOne({
      userId,
      key: 'signature',
      status: 'confirm',
    });
    if (!file) return null;
    const encoded = await fs.readFile(file.path, { encoding: 'base64' });
    return format === 'data-url' ? `data:${file.mimetype};base64,${encoded}` : encoded;
  }
}
