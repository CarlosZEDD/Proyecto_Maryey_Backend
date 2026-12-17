import { ApiProperty } from '@nestjs/swagger';
import { validarClave } from '../auth/politica';
import { Matches, MaxLength } from 'class-validator';
import {
  Body,
  Controller,
  Get,
  Delete,
  NotFoundException,
  Patch,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { IsBoolean, IsEmail, IsIn, IsString, MinLength } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { Roles, RolesGuard } from '../auth/roles.guard';
import * as bcrypt from 'bcryptjs';
class NuevoUsuarioDto {
  @Matches(/^\p{L}[\p{L}\p{M} .’'-]*\p{L}$/u) @MaxLength(120) @ApiProperty() nombre!: string;
  @IsEmail() @MaxLength(180) @ApiProperty() email!: string;
  @IsString() @MinLength(8) @ApiProperty() password!: string;
  @IsIn(['administrador', 'empleado', 'cliente']) @ApiProperty() rol!: string;
}
class UsersEstadoDto {
  @IsBoolean() @ApiProperty() activo!: boolean;
}
@Controller('usuarios')
@UseGuards(RolesGuard)
@Roles('administrador')
export class UsersController {
  constructor(private db: DatabaseService) {}
  @Get('auditoria') async audit() {
    return (
      await this.db.query(`SELECT a.id,a.accion,a.detalle,a.creado_en,u.nombre AS usuario
            FROM auditoria a LEFT JOIN usuarios u ON u.id=a.usuario_id
            ORDER BY a.id DESC LIMIT 200`)
    ).rows;
  }
  @Get() async list() {
    return (
      await this.db.query(`SELECT u.id,u.nombre,u.email,r.nombre AS rol,u.activo
            FROM usuarios u JOIN roles r ON r.id=u.rol_id WHERE u.eliminado_en IS NULL ORDER BY u.id`)
    ).rows;
  }
  @Post() async create(@Body() body: NuevoUsuarioDto, @Req() req: any) {
    validarClave(body.password);
    const hash = await bcrypt.hash(body.password, 12);
    const { rows } = await this.db.query(
      `INSERT INTO usuarios(rol_id,nombre,email,password_hash)
            VALUES((SELECT id FROM roles WHERE nombre=$1),$2,LOWER($3),$4) ON CONFLICT(email) DO NOTHING RETURNING id`,
      [body.rol, body.nombre, body.email, hash],
    );
    if (!rows.length) throw new BadRequestException('Correo ya registrado');
    await this.db.query('INSERT INTO auditoria(usuario_id,accion,detalle) VALUES($1,$2,$3)', [
      req.user.sub,
      'CREAR_USUARIO',
      String(rows[0].id),
    ]);
    return rows[0];
  }
  @Patch(':id/activo') async active(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UsersEstadoDto,
    @Req() req: any,
  ) {
    if (id === req.user.sub && !data.activo)
      throw new BadRequestException('No puedes desactivarte a ti mismo');
    await this.db.transaction(async (client) => {
      const r = await client.query(
        'UPDATE usuarios SET activo=$1 WHERE id=$2 AND eliminado_en IS NULL',
        [data.activo, id],
      );
      if (!r.rowCount) throw new NotFoundException('Cuenta no disponible');
      await client.query('INSERT INTO auditoria(usuario_id,accion,detalle) VALUES($1,$2,$3)', [
        req.user.sub,
        data.activo ? 'ACTIVAR_USUARIO' : 'INACTIVAR_USUARIO',
        String(id),
      ]);
      if (!data.activo)
        await client.query('UPDATE sesiones SET cerrada=now() WHERE usuario_id=$1 AND cerrada IS NULL', [
          id,
        ]);
    });
    return { ok: true };
  }

  @Delete(':id')
  async eliminar(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    if (id === req.user.sub) throw new BadRequestException('No puedes eliminar tu propia cuenta');
    return this.db.transaction(async (client) => {
      const r = await client.query(
        `UPDATE usuarios SET eliminado_en=now(),activo=false,reset_hash=NULL,reset_hasta=NULL
        WHERE id=$1 AND eliminado_en IS NULL`,
        [id],
      );
      if (!r.rowCount) throw new NotFoundException('Cuenta no disponible');
      await client.query('UPDATE sesiones SET cerrada=now() WHERE usuario_id=$1 AND cerrada IS NULL', [
        id,
      ]);
      await client.query('INSERT INTO auditoria(usuario_id,accion,detalle) VALUES($1,$2,$3)', [
        req.user.sub,
        'ELIMINAR_USUARIO',
        String(id),
      ]);
      return { ok: true };
    });
  }
}
