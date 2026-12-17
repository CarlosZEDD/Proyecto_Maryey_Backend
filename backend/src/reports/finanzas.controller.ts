import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiProperty, ApiQuery } from '@nestjs/swagger';
import { IsDateString, IsNumber, Matches, Max, MaxLength, Min } from 'class-validator';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { DatabaseService } from '../database/database.service';

class CostoDto {
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999999) costo!: number;
}
class GastoDto {
  @ApiProperty() @Matches(/\S/) @MaxLength(150) concepto!: string;
  @ApiProperty() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(9999999) importe!: number;
  @ApiProperty() @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/) @IsDateString({ strict: true }) fecha!: string;
}

@Controller('finanzas')
@UseGuards(RolesGuard)
@Roles('administrador')
export class FinanzasController {
  constructor(private db: DatabaseService) {}

  @Get()
  @ApiQuery({ name: 'periodo', required: false, enum: ['total', 'mes', 'hoy'] })
  async resumen(@Query('periodo') periodo = 'total') {
    if (!['total', 'mes', 'hoy'].includes(periodo)) throw new BadRequestException('Período inválido');
    // Igual que en el reporte comercial, se agrupa por fecha de registro en La Paz.
    // Se suman las cabeceras por separado para no repetir el total al vender varias prendas.
    const { rows } = await this.db.query(
      `
  WITH limite AS (
    SELECT CASE $1::text WHEN 'hoy' THEN CURRENT_DATE WHEN 'mes' THEN date_trunc('month',CURRENT_DATE)::date ELSE '-infinity'::date END AS desde
  ), entregas AS (
    SELECT id,total FROM pedidos,limite WHERE estado='Entregado' AND creado_en>=desde
      AND creado_en < CURRENT_DATE + 1
  ), ventas AS (
    SELECT COUNT(*) AS operaciones, COALESCE(SUM(total),0) AS ventas FROM entregas
  ), detalle AS (
    SELECT COALESCE(SUM(d.cantidad),0) AS unidades, COUNT(*) FILTER(WHERE d.costo_unitario IS NULL) AS pendientes,
      CASE WHEN COUNT(*) FILTER(WHERE d.costo_unitario IS NULL)=0
           THEN COALESCE(SUM(d.cantidad*d.costo_unitario),0) END AS costo
    FROM entregas e LEFT JOIN pedido_detalles d ON d.pedido_id=e.id
  ), existencias AS (
    SELECT count(*) FILTER(WHERE p.costo_unitario IS NULL) AS faltantes,
      CASE WHEN COUNT(*) FILTER(WHERE p.costo_unitario IS NULL)=0
           THEN COALESCE(SUM(p.costo_unitario*v.stock),0) END AS inventario,
      COALESCE(SUM(p.precio*v.stock),0) AS valor
    FROM productos p JOIN variantes v ON p.id=v.producto_id WHERE p.activo AND v.stock>0
  ), egresos AS (
    SELECT COALESCE(SUM(importe),0) AS gastos FROM gastos,limite
    WHERE anulado_en IS NULL AND fecha BETWEEN desde AND CURRENT_DATE
  )
  SELECT operaciones,unidades,ventas::float,costo::float,pendientes,gastos::float,
         (ventas-costo)::float AS utilidad,(ventas-costo-gastos)::float AS ganancia,
         ROUND((ventas-costo)*100/NULLIF(ventas,0),2)::float AS margen,
         inventario::float,faltantes,valor::float
  FROM ventas CROSS JOIN detalle CROSS JOIN existencias CROSS JOIN egresos`,
      [periodo],
    );
    return rows[0];
  }

  @Get('costos')
  async costos() {
    return (
      await this.db.query(
        `SELECT id,costo_unitario::float AS costo FROM productos WHERE activo ORDER BY id`,
      )
    ).rows;
  }

  @Patch('costos/:id')
  async cambiarCosto(@Param('id', ParseIntPipe) id: number, @Body() data: CostoDto, @Req() req: any) {
    return this.db.transaction(async (client) => {
      const r = await client.query('UPDATE productos SET costo_unitario=$1 WHERE id=$2 AND activo', [
        data.costo,
        id,
      ]);
      if (!r.rowCount) throw new NotFoundException('Prenda no disponible');
      await client.query(
        "INSERT INTO auditoria(usuario_id,accion,detalle) VALUES($1,'CAMBIAR_COSTO',$2)",
        [req.user.sub, JSON.stringify({ producto: id, costo: data.costo })],
      );
      return { ok: true };
    });
  }

  @Get('pendientes')
  async pendientes() {
    return (
      await this.db.query(`
   SELECT d.id,p.id AS pedido,to_char(p.creado_en,'YYYY-MM-DD') AS fecha,d.prenda->>'nombre' AS nombre,
     d.prenda->>'talla' AS talla,d.prenda->>'color' AS color,d.cantidad,d.precio_unitario::float AS precio
   FROM pedido_detalles d JOIN pedidos p ON p.id=d.pedido_id
   WHERE p.estado='Entregado' AND d.costo_unitario IS NULL ORDER BY p.id DESC,d.id`)
    ).rows;
  }

  @Patch('pendientes/:id')
  async completar(@Param('id', ParseIntPipe) id: number, @Body() data: CostoDto, @Req() req: any) {
    return this.db.transaction(async (client) => {
      const result = await client.query(
        `
    UPDATE pedido_detalles d SET costo_unitario=$2 FROM pedidos p
    WHERE d.id=$1 AND d.costo_unitario IS NULL AND d.pedido_id=p.id AND p.estado='Entregado'`,
        [id, data.costo],
      );
      if (!result.rowCount)
        throw new BadRequestException('Este detalle ya tiene costo o la venta no está entregada');
      await client.query(
        "INSERT INTO auditoria(usuario_id,accion,detalle) VALUES($1,'COMPLETAR_COSTO',$2)",
        [req.user.sub, JSON.stringify({ detalle: id, costo: data.costo })],
      );
      return { ok: true };
    });
  }

  @Get('gastos')
  async gastos() {
    return (
      await this.db.query(`SELECT id,concepto,importe::float,to_char(fecha,'YYYY-MM-DD') AS fecha
   FROM gastos WHERE anulado_en IS NULL ORDER BY fecha DESC,id DESC`)
    ).rows;
  }

  @Post('gastos')
  async agregar(@Body() data: GastoDto, @Req() req: any) {
    const { rows } = await this.db.query(
      `INSERT INTO gastos(concepto,importe,fecha,usuario_id)
    SELECT $1,$2,$3::date,$4 WHERE $3::date<=CURRENT_DATE RETURNING id`,
      [data.concepto.trim(), data.importe, data.fecha, req.user.sub],
    );
    if (!rows.length) throw new BadRequestException('La fecha del gasto no puede ser futura');
    return rows[0];
  }

  @Delete('gastos/:id')
  async anular(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    const r = await this.db.query(
      'UPDATE gastos SET anulado_en=now(),anulado_por=$1 WHERE id=$2 AND anulado_en IS NULL',
      [req.user.sub, id],
    );
    if (!r.rowCount) throw new NotFoundException('Gasto no disponible');
    return { ok: true };
  }
}
