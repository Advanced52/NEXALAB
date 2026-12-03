import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { User } from '../../database/entities/user.entity';
import { adminIdentity,AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Get('admin/session')
  adminSession(@Req() request:Request) {
    return this.authService.oidcProfile(request);
  }
  @Public()
  @Get('admin/start')
  adminStart(@Res() response:Response) {
    adminIdentity.start(response);
  }
  @Public()
  @Get('admin/callback')
  adminCallback(@Req() request:Request,@Res() response:Response) {
    return adminIdentity.callback(request,response,async identity=>!!await this.authService.linkedAdmin(identity.subject));
  }
  @Public()
  @Post('admin/logout')
  adminLogout(@Req() request:Request,@Res({passthrough:true}) response:Response) {
    return adminIdentity.logout(request,response);
  }
  @Public()
  @Post('admin/backchannel')
  adminBackchannel(@Body('logout_token') token:unknown) {
    return adminIdentity.backchannel(token);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Get('me')
  me(@CurrentUser() user: User) {
    return this.authService.me(user.id);
  }
}
