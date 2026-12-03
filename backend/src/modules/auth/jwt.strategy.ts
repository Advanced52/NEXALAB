import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { User } from '../../database/entities/user.entity';
import { AuthService } from './auth.service';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import type { Request } from 'express';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly authService: AuthService,
  ) {
    super({
      jwtFromRequest: (request:Request) => ExtractJwt.fromAuthHeaderAsBearerToken()(request) ?? authService.extractAdminCredential(request),
      passReqToCallback: true,
      ignoreExpiration: false,
      secretOrKey: configService.get<string>(
        'app.jwtSecret',
        'change_me_nexalab_jwt_secret_min_32_chars',
      ),
    });
  }

  async validate(request:Request,payload: JwtPayload): Promise<User> {
    return this.authService.validateCredential(payload,request);
  }
}
