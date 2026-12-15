import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import { readSessionToken } from './session-cookie.js';
import { User } from './user.interface.js';

// The request after AuthGuard let it through
type AuthenticatedRequest = Request & { user: User };

// Put @UseGuards(AuthGuard) on a controller method that needs a logged-in
// user. Nest runs the guard before the method: no valid session → 401, and
// the method doesn't run at all.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.authService.getUserBySession(readSessionToken(req));

    if (!user) {
      throw new UnauthorizedException('Please sign in');
    }

    // Saved on the request for @CurrentUser() below
    req.user = user;
    return true;
  }
}

// For the admin API: like AuthGuard, but the user must also be an admin.
// 401 Unauthorized = "we don't know who you are, sign in",
// 403 Forbidden = "we know who you are, and you may not do this".
@Injectable()
export class AdminGuard extends AuthGuard {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context);

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (req.user.role !== 'admin') {
      throw new ForbiddenException('Admins only');
    }
    return true;
  }
}

// The logged-in user in a method protected by AuthGuard or AdminGuard:
//   getMyOrders(@CurrentUser() user: User)
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
