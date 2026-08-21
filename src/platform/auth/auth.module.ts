import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { PermissionService } from './permission.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { PermissionGuard } from './guards/permission.guard';
import { StaffService } from './staff.service';
import { RoleAssignmentService } from './role-assignment.service';
import { StaffController } from './staff.controller';
import { STAFF_CONTRACT } from './contracts/staff.contract';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow('JWT_ACCESS_SECRET'),
        signOptions: { expiresIn: config.get('JWT_ACCESS_TTL') ?? '15m' },
      }),
    }),
  ],
  controllers: [AuthController, StaffController],
  providers: [
    AuthService,
    PermissionService,
    JwtStrategy,
    PermissionGuard,
    StaffService,
    RoleAssignmentService,
    { provide: STAFF_CONTRACT, useExisting: StaffService },
  ],
  exports: [AuthService, PermissionService, PermissionGuard, STAFF_CONTRACT],
})
export class AuthModule {}
