import { Controller, Get, Query } from '@nestjs/common';
import { type Page, type PageQuery, pageQuerySchema } from '../common/page.dto.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import type { AuditLog } from '../generated/prisma/client.js';
import { RequirePermissions } from '../roles/roles.decorators.js';
import { AuditService } from './audit.service.js';

@Controller('audit')
@RequirePermissions('audit:read')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** Newest first. */
  @Get()
  list(@Query(new ZodValidationPipe(pageQuerySchema)) query: PageQuery): Promise<Page<AuditLog>> {
    return this.audit.list(query);
  }
}
