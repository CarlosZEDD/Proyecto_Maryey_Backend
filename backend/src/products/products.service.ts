import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { paginar } from '../database/pagina';
import { DatabaseService } from '../database/database.service';

export type ProductoInput = {
  nombre: string;
  categoria: string;
  precio: number;
  costo?: number;
  stock: number;
  talla: string;
  color: string;
  descripcion?: string;
  imagen?: string;
};
const SELECT = `
    SELECT p.id, p.nombre, c.nombre AS categoria, p.precio::float AS precio,
           v.stock, t.nombre AS talla, co.nombre AS color,
           COALESCE(p.imagen,'') AS imagen, p.descripcion, v.id AS variante_id
    FROM productos p
    JOIN categorias c ON c.id = p.categoria_id
    JOIN variantes v ON v.producto_id = p.id
    JOIN tallas t ON t.id = v.talla_id
    JOIN colores co ON co.id = v.color_id
    WHERE p.activo = TRUE
`;
@Injectable()
export class ProductsService {
  constructor(private db: DatabaseService) {}

  async list() {
    return (await this.db.query(SELECT + ' ORDER BY p.id DESC,v.id DESC')).rows;
  }

  async movimientos(pagina?: number) {
    return paginar(
      this.db,
      `
      SELECT m.id,m.tipo,m.cantidad,m.observacion,m.creado_en,p.nombre,t.nombre AS talla,c.nombre AS color,
             u.nombre AS responsable
      FROM movimientos_inventario m JOIN variantes v ON v.id=m.variante_id
      JOIN productos p ON p.id=v.producto_id JOIN tallas t ON t.id=v.talla_id JOIN colores c ON c.id=v.color_id
      LEFT JOIN usuarios u ON u.id=m.usuario_id `,
      'id DESC',
      [],
      pagina,
      150,
    );
  }

  async mover(
    data: { id: number; cantidad: number; tipo: 'ENTRADA' | 'SALIDA'; motivo: string },
    usuarioId: number,
  ) {
    return this.db.transaction(async (client) => {
      const { rows } = await client.query(
        `SELECT v.id,v.stock FROM variantes v JOIN productos p ON v.producto_id=p.id
        WHERE p.id=$1 AND p.activo ORDER BY v.id LIMIT 1 FOR UPDATE OF p,v`,
        [data.id],
      );
      const variante = rows[0];
      if (!variante) throw new NotFoundException('Prenda no disponible');
      const stock = variante.stock + (data.tipo === 'ENTRADA' ? data.cantidad : -data.cantidad);
      if (stock < 0) throw new BadRequestException('La salida supera el stock disponible');
      if (stock > 1000000) throw new BadRequestException('El stock supera el límite');
      await client.query('UPDATE variantes SET stock=$1 WHERE id=$2', [stock, variante.id]);
      await client.query(
        `INSERT INTO movimientos_inventario(variante_id,usuario_id,tipo,cantidad,observacion)
        VALUES($1,$2,$3,$4,$5)`,
        [variante.id, usuarioId, data.tipo, data.cantidad, data.motivo.trim()],
      );
      return { stock };
    });
  }

  async catalogs() {
    const [categorias, tallas, colores] = await Promise.all([
      this.db.query('SELECT nombre FROM categorias ORDER BY nombre'),
      this.db.query('SELECT nombre FROM tallas ORDER BY id'),
      this.db.query('SELECT nombre FROM colores ORDER BY nombre'),
    ]);
    return { categorias: categorias.rows, tallas: tallas.rows, colores: colores.rows };
  }

  async save(input: ProductoInput, id?: number, usuarioId?: number) {
    if (
      !input.nombre?.trim() ||
      !Number.isFinite(+input.precio) ||
      +input.precio < 0 ||
      !Number.isInteger(+input.stock) ||
      +input.stock < 0
    ) {
      throw new BadRequestException('Nombre, precio y stock inválidos');
    }
    return this.db.transaction(async (client) => {
      const getId = async (table: string, value: string) => {
        const { rows } = await client.query(
          `INSERT INTO ${table}(nombre) VALUES($1) ON CONFLICT(nombre) DO UPDATE SET nombre=EXCLUDED.nombre RETURNING id`,
          [value || 'Otro'],
        );
        return rows[0].id;
      };
      const categoria = await getId('categorias', input.categoria);
      const talla = await getId('tallas', input.talla);
      const color = await getId('colores', input.color);
      let productId = id;
      let previousStock = 0;
      if (id) {
        const existing = await client.query(
          'SELECT id FROM productos WHERE id=$1 AND activo=TRUE FOR UPDATE',
          [id],
        );
        if (!existing.rowCount) throw new NotFoundException('Producto no encontrado');
        const old = await client.query('SELECT stock FROM variantes WHERE producto_id=$1 FOR UPDATE', [
          id,
        ]);
        previousStock = old.rows[0]?.stock ?? 0;
        // El formulario de edición no debe pisar movimientos simultáneos.
        if (input.stock !== previousStock)
          throw new BadRequestException(
            'El stock cambió. Actualiza el inventario y usa Movimientos para entradas o salidas.',
          );
        await client.query(
          `UPDATE productos SET nombre=$1,categoria_id=$2,precio=$3,descripcion=$4,
                    imagen=COALESCE(NULLIF($5,''),imagen) WHERE id=$6`,
          [input.nombre, categoria, input.precio, input.descripcion || '', input.imagen || '', id],
        );
        // Si hay ventas históricas, conservamos la variante y solo cambiamos el stock.
        const current = await client.query(
          'SELECT id,talla_id,color_id FROM variantes WHERE producto_id=$1 ORDER BY id DESC LIMIT 1',
          [id],
        );
        if (current.rowCount) {
          const sold = await client.query(
            'SELECT 1 FROM pedido_detalles WHERE variante_id=$1 LIMIT 1',
            [current.rows[0].id],
          );
          if (sold.rowCount) {
            if (current.rows[0].talla_id !== talla || current.rows[0].color_id !== color)
              throw new BadRequestException(
                'Esta prenda tiene ventas. Registra otra prenda para cambiar talla o color.',
              );
            await client.query('UPDATE variantes SET stock=$1 WHERE id=$2', [
              input.stock,
              current.rows[0].id,
            ]);
          } else {
            await client.query('UPDATE variantes SET stock=$1,talla_id=$2,color_id=$3 WHERE id=$4', [
              input.stock,
              talla,
              color,
              current.rows[0].id,
            ]);
          }
        } else {
          await client.query(
            'INSERT INTO variantes(producto_id,talla_id,color_id,stock) VALUES($1,$2,$3,$4)',
            [id, talla, color, input.stock],
          );
        }
      } else {
        const { rows } = await client.query(
          `INSERT INTO productos(categoria_id,nombre,precio,descripcion,imagen)
                    VALUES($1,$2,$3,$4,$5) RETURNING id`,
          [categoria, input.nombre, input.precio, input.descripcion || '', input.imagen || ''],
        );
        productId = rows[0].id;
        await client.query(
          'INSERT INTO variantes(producto_id,talla_id,color_id,stock) VALUES($1,$2,$3,$4)',
          [productId, talla, color, input.stock],
        );
      }
      // Los formularios sin costo (por ejemplo, el de empleado) conservan el costo registrado.
      if (input.costo != null) {
        await client.query('UPDATE productos SET costo_unitario=$1 WHERE id=$2', [
          input.costo,
          productId,
        ]);
      }
      const variant = await client.query(
        'SELECT id,talla_id,color_id FROM variantes WHERE producto_id=$1 ORDER BY id DESC LIMIT 1',
        [productId],
      );
      const diff = +input.stock - previousStock;
      if (diff !== 0) {
        await client.query(
          `INSERT INTO movimientos_inventario(variante_id,usuario_id,tipo,cantidad,observacion)
                    VALUES($1,$2,$3,$4,$5)`,
          [
            variant.rows[0].id,
            usuarioId,
            diff > 0 ? 'ENTRADA' : 'SALIDA',
            Math.abs(diff),
            'Registro o ajuste manual',
          ],
        );
      }
      await client.query('INSERT INTO auditoria(usuario_id,accion,detalle) VALUES($1,$2,$3)', [
        usuarioId,
        id ? 'EDITAR_PRODUCTO' : 'CREAR_PRODUCTO',
        String(productId),
      ]);
      return { id: productId };
    });
  }

  async remove(id: number, userId: number) {
    const result = await this.db.query(
      'UPDATE productos SET activo=FALSE,eliminado_en=now() WHERE id=$1 AND activo=TRUE RETURNING id',
      [id],
    );
    if (!result.rowCount) throw new NotFoundException('Producto no encontrado');
    await this.db.query('INSERT INTO auditoria(usuario_id,accion,detalle) VALUES($1,$2,$3)', [
      userId,
      'ELIMINAR_PRODUCTO',
      String(id),
    ]);
    return { ok: true };
  }
}
