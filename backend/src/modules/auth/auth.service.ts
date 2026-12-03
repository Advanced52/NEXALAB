import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { plainToInstance } from 'class-transformer';
import { ROLE_ADMIN, ROLE_CUSTOMER, ROLE_STAFF } from '../../common/constants/roles';
import type { Request } from 'express';
import { createAdminOidc } from './admin-oidc';
import { User } from '../../database/entities/user.entity';
import { UserStatus } from '../../database/enums';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';

export const adminIdentity = createAdminOidc({
  prefix:'/api/v1/auth/admin', landing:'/admin', cookie:'nexalab-admin',
});
const configuredUsers: Record<string,string> = adminIdentity.enabled
  ? JSON.parse(process.env.ADMIN_OIDC_USER_LINKS ?? '{}') : {};
if(adminIdentity.enabled && !Object.keys(configuredUsers).length) throw new Error('Faltan vínculos de usuarios para NEXALAB OIDC');
const link = (subject: string) => Object.hasOwn(configuredUsers,subject) ? configuredUsers[subject] : undefined;
const isLinked = (userId:string) => Object.values(configuredUsers).includes(userId);

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const user = await this.usersService.create({
      ...dto,
      roleName: ROLE_CUSTOMER,
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('La cuenta no está activa');
    }

    if (adminIdentity.required && isLinked(user.id)) {
      throw new UnauthorizedException('Usa NexaLabs Identity para acceder a esta cuenta.');
    }

    const valid = await this.usersService.validatePassword(user, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    return this.buildAuthResponse(user);
  }

  async me(userId: string) {
    const user = await this.usersService.findById(userId);
    return plainToInstance(UserResponseDto, user, {
      excludeExtraneousValues: true,
    });
  }

  async validateUserById(userId: string): Promise<User> {
    const user = await this.usersService.findById(userId);
    if (user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('La cuenta no está activa');
    }
    return user;
  }

  async linkedAdmin(subject: string): Promise<User | null> {
    const id = link(subject);
    if (!id) return null;
    try {
      const user = await this.validateUserById(id);
      return [ROLE_ADMIN,ROLE_STAFF].includes(user.role.name) ? user : null;
    } catch {
      return null;
    }
  }

  async oidcProfile(request: Request) {
    const session = adminIdentity.current(request);
    const linked = session ? await this.linkedAdmin(session.subject) : null;
    return {
      enabled:adminIdentity.enabled,
      user:linked ? plainToInstance(UserResponseDto,linked,{excludeExtraneousValues:true}) : null,
    };
  }

  extractAdminCredential(request:Request): string | null {
    const session = adminIdentity.current(request);
    const id = session && link(session.subject);
    if (!session || !id) return null;
    if (!['GET','HEAD','OPTIONS'].includes(request.method)) adminIdentity.requireOrigin(request);
    return this.jwtService.sign({sub:id,oidcSubject:session.subject},{expiresIn:'15s'});
  }

  async validateCredential(payload: JwtPayload & {oidcSubject?:string}, request: Request): Promise<User> {
    if (payload.oidcSubject) {
      const session = adminIdentity.current(request);
      const user = session?.subject===payload.oidcSubject ? await this.linkedAdmin(session.subject) : null;
      if (user?.id===payload.sub) return user;
      throw new UnauthorizedException('Sesión de Identity inválida.');
    }
    if (adminIdentity.required && isLinked(payload.sub))
      throw new UnauthorizedException('Usa NexaLabs Identity para acceder a esta cuenta.');
    return this.validateUserById(payload.sub);
  }

  private buildAuthResponse(user: User) {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role.name,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.configService.get<string>('app.jwtExpiresIn', '7d'),
      user: plainToInstance(UserResponseDto, user, {
        excludeExtraneousValues: true,
      }),
    };
  }
}
