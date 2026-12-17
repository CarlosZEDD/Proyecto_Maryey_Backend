import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { DatabaseService } from '../database/database.service';
import { SetMetadata } from '@nestjs/common';

export const Roles = (...roles: string[]) => SetMetadata('roles', roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    private reflector: Reflector,
    private db: DatabaseService,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const roles = this.reflector.getAllAndOverride<string[]>('roles', [
      context.getHandler(),
      context.getClass(),
    ]);
    const token = (req.headers.authorization || '').replace(/^Bearer /i, '');
    if (!token) throw new UnauthorizedException('Inicia sesión');
    try {
      req.user = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Sesión inválida o vencida');
    }
    const account = await this.db.query(
      `SELECT r.nombre AS rol FROM usuarios u
            JOIN roles r ON r.id=u.rol_id JOIN sesiones s ON s.usuario_id=u.id WHERE u.id=$1 AND u.activo AND s.id=$2 AND s.cerrada IS NULL AND s.vence>now()`,
      [req.user.sub, req.user.sid],
    );
    if (!account.rows.length) throw new UnauthorizedException('Cuenta inactiva');
    req.user.rol = account.rows[0].rol;
    if (roles && !roles.includes(req.user.rol)) throw new ForbiddenException('No tienes permiso');
    return true;
  }
}
