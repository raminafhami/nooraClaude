import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { PermissionAction, Subjects } from '../iam/authentication/enums';
import { CaslAbilityFactory } from '../iam/authentication/factories/casl-ability.factory';
import { AuthenticationGuard } from '../iam/authentication/guards/authentication.guard';

export function isProcessInvoice(template: unknown): boolean {
  return template === 'inspection/shared/Invoice.html' ||
    template === 'inspection/sampling/shared/Invoice.html';
}

// Legacy process exports share a route with public certificate downloads.
@Injectable()
export class InvoiceExportGuard implements CanActivate {
  constructor(
    private readonly auth: AuthenticationGuard,
    private readonly abilities: CaslAbilityFactory,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    if (!isProcessInvoice(request.query?.template)) return true;
    if (!(await this.auth.canActivate(context))) return false;
    const ability = await this.abilities.createForUser(request.user);
    return ability.can(PermissionAction.READ, Subjects.INVOICES);
  }
}
