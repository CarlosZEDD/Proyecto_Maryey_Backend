import { ApiProperty } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  Matches,
  MaxLength,
  Max,
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Response } from 'express';
import PDFDocument from 'pdfkit';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { OrdersService } from './orders.service';

class OrdersItemDto {
  @IsInt() @ApiProperty() id!: number;
  @IsInt() @Min(1) @Max(1000000) @ApiProperty() cantidad!: number;
}
class CheckoutDto {
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => OrdersItemDto)
  @ApiProperty({ type: [OrdersItemDto] })
  items!: OrdersItemDto[];
}
class VentaDirectaDto extends CheckoutDto {
  @Matches(/\p{L}/u, { message: 'Ingresa el nombre del cliente' })
  @MaxLength(120)
  @ApiProperty()
  cliente!: string;
}
class OrdersEstadoDto {
  @IsIn(['Pendiente', 'Preparando', 'Entregado', 'Cancelado']) @ApiProperty() estado!: string;
}
@Controller('pedidos')
@UseGuards(RolesGuard)
export class OrdersController {
  constructor(private service: OrdersService) {}
  @Get() list(@Req() req: any) {
    return this.service.list(req.user);
  }
  @Post()
  @Roles('cliente', 'administrador', 'empleado')
  create(@Req() req: any, @Body() data: CheckoutDto) {
    return this.service.create(req.user.sub, data.items);
  }
  @Post('directa')
  @Roles('administrador', 'empleado')
  directa(@Req() req: any, @Body() data: VentaDirectaDto) {
    return this.service.create(req.user.sub, data.items, data.cliente);
  }
  @Patch(':id/estado')
  @Roles('administrador', 'empleado')
  change(@Param('id', ParseIntPipe) id: number, @Body() body: OrdersEstadoDto, @Req() req: any) {
    return this.service.change(id, body.estado, req.user.sub);
  }
  @Get(':id') detail(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.service.detail(id, req.user);
  }
  @Get(':id/pdf')
  async pdf(@Param('id', ParseIntPipe) id: number, @Req() req: any, @Res() res: Response) {
    const venta = await this.service.detail(id, req.user);
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="nota-venta-${id}.pdf"`);
    doc.pipe(res);
    doc.fontSize(24).text('MARYEY', { align: 'center' });
    doc
      .fontSize(11)
      .text(venta.canal === 'DIRECTA' ? 'VENTA DIRECTA' : 'NOTA DE VENTA', { align: 'center' });
    doc.moveDown(2);
    doc.text(`Venta Nro: ${venta.id}`);
    doc.text(
      `Fecha: ${new Date(venta.creado_en).toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}`,
    );
    doc.text(`Cliente: ${venta.cliente}`);
    if (venta.vendedor) doc.text('Atendió: ' + venta.vendedor);
    doc.text(`Estado: ${venta.estado}`);
    doc.moveDown();
    doc.fontSize(12).text('Detalle de prendas', { underline: true });
    doc.moveDown(0.5);
    venta.items.forEach((item: any) => {
      doc.fontSize(10).text(`${item.nombre} (${item.talla}, ${item.color})`);
      doc.text(`${item.cantidad} x Bs ${item.precio.toFixed(2)} = Bs ${item.subtotal.toFixed(2)}`, {
        align: 'right',
      });
      doc.moveDown(0.5);
    });
    doc.moveDown();
    doc.fontSize(16).text(`TOTAL: Bs ${venta.total.toFixed(2)}`, { align: 'right' });
    doc.moveDown(2).fontSize(9).text('Gracias por comprar en MARYEY.', { align: 'center' });
    doc.end();
  }
}
