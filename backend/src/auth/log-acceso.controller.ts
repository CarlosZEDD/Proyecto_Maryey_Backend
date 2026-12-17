import { ConsultaPagina, paginar } from '../database/pagina';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { IsDateString, IsIn, IsNumberString, IsOptional, Matches } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { Roles, RolesGuard } from './roles.guard';

class Filtros extends ConsultaPagina {
  @ApiPropertyOptional() @IsOptional() @IsNumberString({ no_symbols: true }) idUsuario?: string;
  @ApiPropertyOptional({ enum: ['INGRESO', 'SALIDA'] })
  @IsOptional()
  @IsIn(['INGRESO', 'SALIDA'])
  evento?: string;
  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(/^\d{4}-\d\d-\d\d$/)
  @IsDateString({ strict: true })
  desde?: string;
  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(/^\d{4}-\d\d-\d\d$/)
  @IsDateString({ strict: true })
  hasta?: string;
}
@Controller('log-acceso')
@UseGuards(RolesGuard)
@Roles('administrador')
export class LogAccesoController {
  constructor(private db: DatabaseService) {}
  @Get()
  async consultar(@Query() f: Filtros) {
    return paginar(
      this.db,
      `
            SELECT l.id,u.nombre,u.email,l.evento,l.ip,l.browser,l.fecha_hora
            FROM log_acceso l JOIN usuarios u ON l.usuario_id=u.id
            WHERE ($1::text IS NULL OR u.id::text=$1)
              AND ($2::text IS NULL OR l.evento=$2)
              AND ($3::date IS NULL OR l.fecha_hora >= $3::date)
              AND ($4::date IS NULL OR l.fecha_hora < $4::date+1)
            `,
      'id DESC',
      [f.idUsuario, f.evento, f.desde, f.hasta],
      f.pagina,
      250,
    );
  }
}
