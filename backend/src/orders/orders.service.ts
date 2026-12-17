import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

export type Linea = { id: number; cantidad: number };
@Injectable()
export class OrdersService {
  constructor(private db: DatabaseService) {}

  async list(user: { sub: number; rol: string }) {
    const filter = user.rol === 'cliente' ? 'WHERE p.cliente_id=$1' : '';
    const { rows } = await this.db.query(
      `
            SELECT p.id,COALESCE(p.comprador,u.nombre) AS cliente,p.canal,operador.nombre AS vendedor,to_char(p.creado_en,'YYYY-MM-DD') AS fecha,
                   p.total::float AS total,p.estado
            FROM pedidos p LEFT JOIN usuarios u ON u.id=p.cliente_id LEFT JOIN usuarios operador ON operador.id=p.vendedor_id
            ${filter} ORDER BY p.id DESC
        `,
      user.rol === 'cliente' ? [user.sub] : [],
    );
    return rows;
  }

  async create(userId: number, items: Linea[], clienteDirecto?: string) {
    if (
      !items?.length ||
      items.some((x) => !Number.isInteger(x.id) || !Number.isInteger(x.cantidad) || x.cantidad < 1)
    ) {
      throw new BadRequestException('Carrito inválido');
    }
    const directa = clienteDirecto !== undefined;
    const grouped = new Map<number, number>();
    items.forEach((x) => grouped.set(x.id, (grouped.get(x.id) || 0) + x.cantidad));
    return this.db.transaction(async (client) => {
      const lines: { variante: number; cantidad: number; precio: number; costo: string | null }[] = [];
      let total = 0;
      // Bloqueo de filas evita vender dos veces la misma unidad en compras simultáneas.
      for (const [id, cantidad] of [...grouped].sort((a, b) => a[0] - b[0])) {
        const { rows } = await client.query(
          `
                    SELECT v.id AS variante, v.stock, p.precio::float AS precio, p.costo_unitario
                    FROM variantes v JOIN productos p ON p.id=v.producto_id
                    WHERE p.id=$1 AND p.activo=TRUE ORDER BY v.id LIMIT 1 FOR UPDATE OF v,p
                `,
          [id],
        );
        if (!rows.length || rows[0].stock < cantidad) {
          throw new BadRequestException(`Stock insuficiente para el producto ${id}`);
        }
        lines.push({
          variante: rows[0].variante,
          cantidad,
          precio: rows[0].precio,
          costo: rows[0].costo_unitario,
        });
        total += Math.round(rows[0].precio * 100) * cantidad;
      }
      total /= 100;
      if (total > 9999999999.99) throw new BadRequestException('El importe supera el máximo permitido');
      const { rows } = await client.query(
        `INSERT INTO pedidos(cliente_id,total,canal,vendedor_id,comprador,estado)
          VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
        [
          directa ? null : userId,
          total,
          directa ? 'DIRECTA' : 'TIENDA',
          directa ? userId : null,
          directa ? clienteDirecto.trim() : null,
          directa ? 'Entregado' : 'Pendiente',
        ],
      );
      const pedidoId = rows[0].id;
      // Congelar el costo junto al precio. Una reposición posterior no modifica la utilidad de esta venta.
      for (const line of lines) {
        await client.query(
          `INSERT INTO pedido_detalles(pedido_id,variante_id,cantidad,precio_unitario,prenda,costo_unitario)
                    VALUES($1,$2,$3,$4,maryey_ficha($2),$5)`,
          [pedidoId, line.variante, line.cantidad, line.precio, line.costo],
        );
        await client.query('UPDATE variantes SET stock=stock-$1 WHERE id=$2', [
          line.cantidad,
          line.variante,
        ]);
        await client.query(
          `INSERT INTO movimientos_inventario(variante_id,usuario_id,tipo,cantidad,observacion)
                    VALUES($1,$2,'SALIDA',$3,$4)`,
          [line.variante, userId, line.cantidad, (directa ? 'Venta directa #' : 'Pedido #') + pedidoId],
        );
      }
      await client.query('INSERT INTO auditoria(usuario_id,accion,detalle) VALUES($1,$2,$3)', [
        userId,
        directa ? 'VENTA_DIRECTA' : 'CREAR_PEDIDO',
        String(pedidoId),
      ]);
      return { id: pedidoId, total };
    });
  }

  async change(id: number, estado: string, userId: number) {
    if (!['Pendiente', 'Preparando', 'Entregado', 'Cancelado'].includes(estado)) {
      throw new BadRequestException('Estado inválido');
    }
    return this.db.transaction(async (client) => {
      const { rows } = await client.query('SELECT estado FROM pedidos WHERE id=$1 FOR UPDATE', [id]);
      if (!rows.length) throw new NotFoundException('Pedido no encontrado');
      if (rows[0].estado === 'Cancelado' || rows[0].estado === 'Entregado') {
        throw new BadRequestException('El pedido ya está cerrado');
      }
      if (estado === 'Cancelado') {
        const details = await client.query(
          'SELECT variante_id,cantidad FROM pedido_detalles WHERE pedido_id=$1',
          [id],
        );
        for (const line of details.rows) {
          await client.query('UPDATE variantes SET stock=stock+$1 WHERE id=$2', [
            line.cantidad,
            line.variante_id,
          ]);
          await client.query(
            `INSERT INTO movimientos_inventario(variante_id,usuario_id,tipo,cantidad,observacion)
                        VALUES($1,$2,'ENTRADA',$3,$4)`,
            [line.variante_id, userId, line.cantidad, 'Cancelación #' + id],
          );
        }
      }
      await client.query('UPDATE pedidos SET estado=$1 WHERE id=$2', [estado, id]);
      await client.query('INSERT INTO auditoria(usuario_id,accion,detalle) VALUES($1,$2,$3)', [
        userId,
        'CAMBIAR_ESTADO',
        id + ':' + estado,
      ]);
      return { ok: true };
    });
  }

  async detail(id: number, user: { sub: number; rol: string }) {
    const { rows } = await this.db.query(
      `
            SELECT p.id,p.total::float AS total,p.estado,p.creado_en,
                   COALESCE(p.comprador,u.nombre) AS cliente,p.canal,operador.nombre AS vendedor,u.email
            FROM pedidos p LEFT JOIN usuarios u ON u.id=p.cliente_id LEFT JOIN usuarios operador ON operador.id=p.vendedor_id WHERE p.id=$1
            AND ($2::text <> 'cliente' OR p.cliente_id=$3)
        `,
      [id, user.rol, user.sub],
    );
    if (!rows.length) throw new NotFoundException('Venta no encontrada');
    const details = await this.db.query(
      `
            SELECT d.prenda->>'nombre' AS nombre,d.prenda->>'talla' AS talla,d.prenda->>'color' AS color,
                   d.prenda->>'imagen' AS imagen,d.cantidad,d.precio_unitario::float AS precio,
                   d.subtotal::float AS subtotal
            FROM pedido_detalles d
            WHERE d.pedido_id=$1 ORDER BY d.id
        `,
      [id],
    );
    return { ...rows[0], items: details.rows };
  }
}
