import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { paginar } from '../database/pagina';
import type { FiltrosCotizacion } from './quotes.controller';
import { Linea } from '../orders/orders.service';

@Injectable()
export class QuotesService {
  constructor(private db: DatabaseService) {}
  async list(f: FiltrosCotizacion) {
    // Búsqueda literal. Se ignoran mayúsculas y tildes, incluyendo las de los datos guardados.
    const texto = (campo: string) =>
      `translate(lower(translate(${campo},'ÁÉÍÓÚÜÑ','áéíóúüñ')),'áéíóúüñ','aeiouun')`;
    return paginar(
      this.db,
      `
            SELECT q.id,q.cliente_nombre,CASE WHEN q.valido_hasta<CURRENT_DATE THEN 'Vencida' ELSE q.estado END AS estado,q.total::float AS total,
                   to_char(q.creado_en,'YYYY-MM-DD') AS fecha,u.nombre AS responsable
            FROM cotizaciones q JOIN usuarios u ON u.id=q.usuario_id WHERE ($1::date IS NULL OR (q.creado_en >= $1::date AND q.creado_en < $1::date+1))
              AND strpos(${texto('q.cliente_nombre')},${texto('$2::text')})>0
              AND strpos(${texto('u.nombre')},${texto('$3::text')})>0
        `,
      'id DESC',
      [f.fecha, f.cliente?.trim() || '', f.responsable?.trim() || ''],
      f.pagina,
    );
  }
  async detail(id: number) {
    const { rows } = await this.db.query(
      `
      SELECT q.id,q.cliente_nombre AS cliente,q.creado_en,to_char(q.valido_hasta,'YYYY-MM-DD') AS vence,
        CASE WHEN q.valido_hasta<CURRENT_DATE THEN 'Vencida' ELSE q.estado END AS estado,
        q.total::float AS total,u.nombre AS vendedor
      FROM cotizaciones q JOIN usuarios u ON u.id=q.usuario_id WHERE q.id=$1`,
      [id],
    );
    if (!rows.length) throw new NotFoundException('Cotización no encontrada');
    const detalles = await this.db.query(
      `
      SELECT prenda->>'nombre' AS nombre, prenda->>'color' AS color,prenda->>'talla' AS talla,
         prenda->>'imagen' AS imagen, cantidad,precio_unitario::float AS precio,
         (cantidad*precio_unitario)::float AS subtotal
      FROM cotizacion_detalles WHERE cotizacion_id=$1 ORDER BY id`,
      [id],
    );
    return { ...rows[0], items: detalles.rows };
  }
  async create(userId: number, cliente: string, items: Linea[]) {
    if (
      !cliente?.trim() ||
      !items?.length ||
      items.some((x) => !Number.isInteger(x.cantidad) || x.cantidad < 1)
    ) {
      throw new BadRequestException('Completa el cliente y los artículos');
    }
    return this.db.transaction(async (client) => {
      const lines = [];
      let total = 0;
      for (const item of items) {
        const { rows } = await client.query(
          `SELECT v.id,p.precio::float AS precio
                    FROM variantes v JOIN productos p ON p.id=v.producto_id
                    WHERE p.id=$1 AND p.activo=TRUE ORDER BY v.id LIMIT 1`,
          [item.id],
        );
        if (!rows.length) throw new BadRequestException('Producto inexistente');
        lines.push({ variante: rows[0].id, cantidad: item.cantidad, precio: rows[0].precio });
        total += Math.round(rows[0].precio * 100) * item.cantidad;
      }
      total /= 100;
      if (total > 9999999999.99) throw new BadRequestException('El importe supera el máximo permitido');
      const { rows } = await client.query(
        `INSERT INTO cotizaciones(usuario_id,cliente_nombre,total,valido_hasta)
                VALUES($1,$2,$3,CURRENT_DATE + 7) RETURNING id`,
        [userId, cliente, total],
      );
      for (const line of lines) {
        await client.query(
          `INSERT INTO cotizacion_detalles(cotizacion_id,variante_id,cantidad,precio_unitario,prenda)
                    VALUES($1,$2,$3,$4,maryey_ficha($2))`,
          [rows[0].id, line.variante, line.cantidad, line.precio],
        );
      }
      return { id: rows[0].id, total };
    });
  }
}
