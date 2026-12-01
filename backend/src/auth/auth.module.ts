import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthGuard],
  // Other modules (e.g. orders) ask who is logged in, or protect endpoints
  exports: [AuthService, AuthGuard],
})
export class AuthModule {}
