import { Body, Controller, Get, Param, Patch, Put, Query } from '@nestjs/common';
import type { Session } from '../auth/access-token.service.js';
import { CurrentSession } from '../auth/auth.decorators.js';
import { Client, type ClientInfo } from '../common/client-info.js';
import { idSchema } from '../common/id.dto.js';
import { type Page, type PageQuery, pageQuerySchema } from '../common/page.dto.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { RequirePermissions } from '../roles/roles.decorators.js';
import { UserAdminService } from './user-admin.service.js';
import {
  type SetRolesDto,
  setRolesSchema,
  type UpdateUserDto,
  updateUserSchema,
  type UserDetailsResponse,
} from './users.dto.js';

const UserId = () => Param('id', new ZodValidationPipe(idSchema));

@Controller('users')
export class UsersController {
  constructor(private readonly users: UserAdminService) {}

  @RequirePermissions('users:read')
  @Get()
  list(
    @Query(new ZodValidationPipe(pageQuerySchema)) query: PageQuery,
  ): Promise<Page<UserDetailsResponse>> {
    return this.users.list(query);
  }

  @RequirePermissions('users:write')
  @Patch(':id')
  update(
    @UserId() id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) body: UpdateUserDto,
    @CurrentSession() { userId }: Session,
    @Client() client: ClientInfo,
  ): Promise<UserDetailsResponse> {
    return this.users.update(userId, id, body, client);
  }

  @RequirePermissions('roles:manage')
  @Put(':id/roles')
  setRoles(
    @UserId() id: string,
    @Body(new ZodValidationPipe(setRolesSchema)) body: SetRolesDto,
    @CurrentSession() { userId }: Session,
    @Client() client: ClientInfo,
  ): Promise<UserDetailsResponse> {
    return this.users.setRoles(userId, id, body, client);
  }
}
