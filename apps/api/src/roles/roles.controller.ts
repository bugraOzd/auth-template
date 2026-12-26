import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import type { Session } from '../auth/access-token.service.js';
import { CurrentSession } from '../auth/auth.decorators.js';
import { Client, type ClientInfo } from '../common/client-info.js';
import { idSchema } from '../common/id.dto.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { RequirePermissions } from './roles.decorators.js';
import {
  type CreateRoleDto,
  createRoleSchema,
  type RoleResponse,
  type SetPermissionsDto,
  setPermissionsSchema,
} from './roles.dto.js';
import { RolesService } from './roles.service.js';

@Controller('roles')
@RequirePermissions('roles:manage')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  list(): Promise<RoleResponse[]> {
    return this.roles.list();
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createRoleSchema)) body: CreateRoleDto,
    @CurrentSession() { userId }: Session,
    @Client() client: ClientInfo,
  ): Promise<RoleResponse> {
    return this.roles.create(userId, body, client);
  }

  @Put(':id/permissions')
  setPermissions(
    @Param('id', new ZodValidationPipe(idSchema)) id: string,
    @Body(new ZodValidationPipe(setPermissionsSchema)) body: SetPermissionsDto,
    @CurrentSession() { userId }: Session,
    @Client() client: ClientInfo,
  ): Promise<RoleResponse> {
    return this.roles.setPermissions(userId, id, body, client);
  }
}
