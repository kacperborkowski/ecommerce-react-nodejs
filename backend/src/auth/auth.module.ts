import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AdminGuard, AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { LoginLimiter } from './login-limiter.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthGuard, AdminGuard, LoginLimiter],
  // Other modules (e.g. orders) ask who is logged in, or protect endpoints
  exports: [AuthService, AuthGuard, AdminGuard],
})
export class AuthModule {}
