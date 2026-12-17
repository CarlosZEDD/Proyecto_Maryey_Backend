import { ApiProperty } from '@nestjs/swagger';
import { Body, Controller, Get, Header, Post, Req, UseGuards } from '@nestjs/common';
import { IsEmail, IsString, IsUUID, Length, Matches, MaxLength } from 'class-validator';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { RolesGuard } from './roles.guard';

class CorreoDto {
  @IsEmail() @MaxLength(180) @ApiProperty() email!: string;
  @IsUUID() @ApiProperty() reto!: string;
  @IsString() @Length(5, 5) @ApiProperty() respuesta!: string;
}
class LoginDto extends CorreoDto {
  @IsString() @Length(1, 256) @ApiProperty() password!: string;
}
export class RegistroDto extends LoginDto {
  @Length(2, 120)
  @Matches(/^\p{L}[\p{L}\p{M} .’'-]*\p{L}$/u, { message: 'Ingresa un nombre válido' })
  @ApiProperty()
  nombre!: string;
}
class CambioDto {
  @Matches(/^[a-f0-9]{64}$/) @ApiProperty() token!: string;
  @IsString() @Length(8, 72) @ApiProperty() password!: string;
}
@Controller('auth')
export class AuthController {
  constructor(private service: AuthService) {}
  @Get('captcha')
  @Header('Cache-Control', 'no-store')
  captcha() {
    return this.service.captcha();
  }

  @Post('login') async login(@Body() data: LoginDto, @Req() req: Request) {
    await this.service.verificar(data);
    return this.service.login(data.email, data.password, req);
  }
  @Post('register') async register(@Body() data: RegistroDto) {
    await this.service.verificar(data);
    return this.service.register(data.nombre, data.email, data.password);
  }
  @Post('logout')
  @UseGuards(RolesGuard)
  logout(@Req() req: Request & { user: { sub: number; sid: string } }) {
    return this.service.logout(req.user.sub, req.user.sid, req);
  }
  @Post('forgot') async forgot(@Body() data: CorreoDto) {
    await this.service.verificar(data);
    return this.service.forgot(data.email);
  }
  @Post('reset') reset(@Body() data: CambioDto) {
    return this.service.reset(data.token, data.password);
  }
}
