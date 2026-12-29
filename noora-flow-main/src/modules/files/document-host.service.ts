import { Injectable, NotFoundException } from '@nestjs/common';
import { ContractNumberService } from '../contract-number/contract-number.service';
import { ProcessInstanceService } from '../process-instances/process-instances.service';
import { processDocuments } from './process-documents';
import { CONTRACT_NUMBER_DOCUMENTS } from './contract-documents.const';

type DocumentHost = {
  id: string;
  documents: any;
  kind: 'process' | 'contract';
};

@Injectable()
export class DocumentHostService {
  constructor(
    private readonly processInstanceService: ProcessInstanceService,
    private readonly contractNumberService: ContractNumberService,
  ) {}

  async resolve(id: string): Promise<DocumentHost> {
    try {
      const instance = await this.processInstanceService.findOne(id, []);
      return {
        id: String(instance.id || instance._id || id),
        documents: processDocuments(instance.processDefinitionKey, instance.documents),
        kind: 'process',
      };
    } catch (err) {
      if (!(err instanceof NotFoundException)) {
        throw err;
      }
    }

    const contract = await this.contractNumberService.findById(id);
    if (!contract || (contract as any).isDeleted) {
      throw new NotFoundException('document host not found.');
    }

    return {
      id: String((contract as any).id || (contract as any)._id || id),
      documents: CONTRACT_NUMBER_DOCUMENTS as DocumentHost['documents'],
      kind: 'contract',
    };
  }
}
