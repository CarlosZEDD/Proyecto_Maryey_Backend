import { ApiQuery } from '@nestjs/swagger';
import PDFDocument from 'pdfkit';
import { BadRequestException, Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { DatabaseService } from '../database/database.service';
import { Roles, RolesGuard } from '../auth/roles.guard';

@Controller('reportes')
@UseGuards(RolesGuard)
@Roles('administrador', 'empleado')
export class ReportsController {
  constructor(private db: DatabaseService) {}
  @Get('resumen')
  async summary() {
    const { rows } = await this.db.query(`
            SELECT (SELECT COUNT(*) FROM productos WHERE activo) AS productos,
                   (SELECT COALESCE(SUM(stock),0) FROM variantes v JOIN productos p ON p.id=v.producto_id WHERE p.activo) AS unidades,
                   (SELECT COALESCE(SUM(v.stock*p.precio),0) FROM variantes v JOIN productos p ON p.id=v.producto_id WHERE p.activo) AS valor,
                   (SELECT COUNT(*) FROM variantes v JOIN productos p ON p.id=v.producto_id WHERE p.activo AND stock < 10) AS stock_bajo,
                   (SELECT COALESCE(SUM(total),0) FROM pedidos WHERE estado = 'Entregado') AS ventas,
                   (SELECT count(*) FROM pedidos WHERE canal='TIENDA') AS pedidos,
                   (SELECT count(*) FROM pedidos WHERE canal='DIRECTA') AS directas
        `);
    return rows[0];
  }
  @Get('tendencia')
  @ApiQuery({
    name: 'periodo',
    required: false,
    enum: ['7d', '30d', '12m'],
    description: 'Últimos 7 días, 30 días o 12 meses, incluyendo el período actual.',
  })
  async tendencia(@Query('periodo') periodo = '7d') {
    if (!['7d', '30d', '12m'].includes(periodo)) throw new BadRequestException('Período inválido');
    const meses = periodo === '12m';
    const cantidad = meses ? 12 : periodo === '30d' ? 30 : 7;
    // La conexión usa America/La_Paz. Incluimos fechas en cero y contamos cada cabecera una sola vez.
    const { rows } = await this.db.query(
      `
      WITH rango AS (
        SELECT CASE WHEN $1::boolean THEN date_trunc('month',CURRENT_DATE)
              ELSE CURRENT_DATE::timestamptz END AS ultimo,
          CASE WHEN $1 THEN interval '1 month' ELSE interval '1 day' END AS paso
      ), fechas AS (
        SELECT ultimo - n*paso AS inicio, paso FROM rango,generate_series(0,$2::int-1) n
      )
      SELECT to_char(f.inicio,'YYYY-MM-DD') AS fecha, COUNT(p.id) AS operaciones,
        COALESCE(SUM(p.total) FILTER (WHERE canal='TIENDA'),0)::float AS tienda,
        COALESCE(SUM(p.total) FILTER (WHERE canal='DIRECTA'),0)::float AS directa
      FROM fechas f LEFT JOIN pedidos p ON p.estado='Entregado' AND p.creado_en>=f.inicio
        AND p.creado_en<f.inicio+f.paso AND p.creado_en < CURRENT_DATE+1
      GROUP BY f.inicio ORDER BY f.inicio`,
      [meses, cantidad],
    );
    return rows;
  }

  @Get('prendas.pdf')
  @ApiQuery({
    name: 'categoria',
    required: false,
    type: String,
    description: 'Nombre exacto de la categoría. Omite para incluir todas.',
  })
  async prendas(@Query('categoria') categoria: string | undefined, @Res() res: Response) {
    const { rows } = await this.db.query(
      `
      SELECT p.nombre,p.precio::float AS precio,c.nombre AS categoria,t.nombre AS talla,co.nombre AS color,v.stock
      FROM productos p JOIN categorias c ON c.id=p.categoria_id JOIN variantes v ON v.producto_id=p.id
      JOIN tallas t ON t.id=v.talla_id JOIN colores co ON co.id=v.color_id
      WHERE p.activo AND ($1::text IS NULL OR c.nombre=$1) ORDER BY c.nombre,p.nombre,p.id`,
      [categoria || null],
    );
    const doc = new PDFDocument({ size: 'A4', margin: 42 });
    res.type('application/pdf').attachment('prendas.pdf');
    doc.pipe(res);
    let y = 0;
    const fila = (valores: string[]) => {
      const x = [42, 195, 290, 343, 423, 488, 554];
      valores.forEach((v, i) =>
        doc.text(v, x[i], y, {
          width: x[i + 1] - x[i] - 6,
          height: 26,
          ellipsis: true,
          align: i > 3 ? 'right' : 'left',
        }),
      );
      y += 30;
    };
    const cabecera = () => {
      doc
        .fillColor('#882c42')
        .font('Helvetica-Bold')
        .fontSize(21)
        .text('MARYEY    /    Prendas', 42, 42);
      doc
        .fillColor('#302932')
        .fontSize(11)
        .text(categoria || 'Todas las categorías', 42, 78);
      y = 112;
      doc.fontSize(9);
      fila(['Producto', 'Categoría', 'Talla', 'Color', 'Stock', 'Bs / ud.']);
      doc.font('Helvetica');
    };
    cabecera();
    let unidades = 0;
    for (const r of rows) {
      if (y > 730) {
        doc.addPage();
        cabecera();
      }
      fila([r.nombre, r.categoria, r.talla, r.color, String(r.stock), r.precio.toFixed(2)]);
      unidades += r.stock;
    }
    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(rows.length + ' referencias    /    ' + unidades + ' unidades', 42, y);
    doc.end();
  }
  @Get('ventas.pdf')
  async pdf(@Query('periodo') periodo: string, @Query('fecha') fecha: string, @Res() res: Response) {
    const { rows, etiqueta } = await this.ventas(periodo, fecha);
    const doc = new PDFDocument({ size: 'A4', margin: 46 });
    res.type('application/pdf').attachment('ventas.pdf');
    doc.pipe(res);
    const header = () => {
      doc.fillColor('#942749').fontSize(22).text('MARYEY   /   Ventas', 46, 45);
      doc
        .fillColor('#282329')
        .fontSize(11)
        .text('Periodo de registro   ·   ' + etiqueta, 46, 82);
      doc.font('Helvetica-Bold').fontSize(9);
      fila(['Tipo / Nº', 'Fecha (Bolivia)', 'Cliente', 'Estado', 'Total Bs'], 112);
      doc.font('Helvetica');
    };
    function fila(values: string[], y: number) {
      const x = [46, 124, 219, 360, 452, 554];
      values.forEach((v, i) =>
        doc.text(v, x[i], y, {
          width: x[i + 1] - x[i] - 4,
          height: 14,
          ellipsis: true,
          align: i === 4 ? 'right' : 'left',
        }),
      );
    }
    header();
    let y = 138,
      centavos = 0;
    for (const r of rows) {
      if (y > 710) {
        doc.addPage();
        header();
        y = 138;
      }
      fila(
        [
          (r.canal === 'DIRECTA' ? 'Directa ' : 'Pedido ') + r.id,
          r.fecha,
          r.cliente,
          r.estado,
          r.total.toFixed(2),
        ],
        y,
      );
      if (r.estado === 'Entregado') centavos += Math.round(r.total * 100);
      y += 21;
    }
    doc
      .fontSize(12)
      .text(
        'Operaciones: ' + rows.length + '     |     Total entregado: Bs ' + (centavos / 100).toFixed(2),
        46,
        y + 16,
      );
    doc.end();
  }
  @Get('ventas.csv')
  async csv(@Query('periodo') periodo: string, @Query('fecha') fecha: string, @Res() res: Response) {
    const { rows } = await this.ventas(periodo, fecha);
    const safe = (value: unknown) =>
      '"' +
      String(value ?? '')
        .replace(/^[=+@-]/, (match) => String.fromCharCode(39) + match)
        .replace(/"/g, '""') +
      '"';
    const csv =
      '\uFEFF' +
      [
        'Numero,Canal,Fecha,Cliente,Estado,Total',
        ...rows.map((r) => [r.id, r.canal, r.fecha, r.cliente, r.estado, r.total].map(safe).join(',')),
      ].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="ventas.csv"`);
    res.send(csv);
  }
  private async ventas(periodo: string, fecha: string) {
    if (!['dia', 'mes', 'anio'].includes(periodo)) periodo = 'mes';
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(fecha || '') ||
      !Number.isFinite(Date.parse(fecha)) ||
      new Date(fecha).toISOString().slice(0, 10) !== fecha ||
      fecha.startsWith('0000')
    )
      fecha = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/La_Paz' });
    const format = periodo === 'dia' ? 'YYYY-MM-DD' : periodo === 'anio' ? 'YYYY' : 'YYYY-MM';
    const { rows } = await this.db.query(
      `
            SELECT p.id,to_char(p.creado_en,'YYYY-MM-DD HH24:MI') AS fecha,
                   COALESCE(p.comprador,u.nombre) AS cliente,p.canal,p.estado,p.total::float AS total
            FROM pedidos p LEFT JOIN usuarios u ON u.id=p.cliente_id
            WHERE to_char(p.creado_en,$1)=to_char($2::date,$1)
            ORDER BY p.id DESC
        `,
      [format, fecha],
    );
    return { rows, etiqueta: fecha.slice(0, periodo === 'dia' ? 10 : periodo === 'mes' ? 7 : 4) };
  }
}
