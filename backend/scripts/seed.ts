import 'dotenv/config';
import { Pool } from 'pg';
import * as bcrypt from 'bcryptjs';

// Crea usuarios de prueba con contraseñas cifradas; no duplica los existentes.
async function seed() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const users = [
    ['administrador', 'Administrador MARYEY', 'admin@maryey.com', 'Admin123!'],
    ['empleado', 'Empleado MARYEY', 'empleado@maryey.com', 'Empleado123!'],
    ['cliente', 'Cliente Demo', 'cliente@maryey.com', 'Cliente123!'],
  ];
  try {
    for (const [rol, nombre, email, pass] of users) {
      const hash = await bcrypt.hash(pass, 12);
      await pool.query(
        `INSERT INTO usuarios(rol_id,nombre,email,password_hash)
                VALUES((SELECT id FROM roles WHERE nombre=$1),$2,$3,$4)
                ON CONFLICT(email) DO NOTHING`,
        [rol, nombre, email, hash],
      );
    }
    // Prendas iniciales para que el catálogo tenga contenido desde el primer arranque.
    // Costos ficticios solo para el catálogo de demostración recién creado.
    const samples = [
      [
        'Camisa lino esencial',
        'Camisas',
        189,
        24,
        'L',
        'Blanco',
        105,
        'https://images.unsplash.com/photo-1598032895397-b9472444bf93?w=700&auto=format&fit=crop',
      ],
      [
        'Vestido midi elegante',
        'Vestidos',
        260,
        12,
        'M',
        'Beige',
        147,
        'https://images.unsplash.com/photo-1539008835657-9e8e9680c956?w=700&auto=format&fit=crop',
      ],
      [
        'Chaqueta urbana',
        'Chaquetas',
        330,
        8,
        'L',
        'Negro',
        205,
        'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=700&auto=format&fit=crop',
      ],
      [
        'Polera básica premium',
        'Poleras',
        95,
        32,
        'M',
        'Blanco',
        50,
        'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=700&auto=format&fit=crop',
      ],
      [
        'Pantalón denim clásico',
        'Pantalones',
        220,
        17,
        'M',
        'Azul',
        136,
        'https://images.unsplash.com/photo-1542272604-787c3835535d?w=700&auto=format&fit=crop',
      ],
      [
        'Vestido de verano',
        'Vestidos',
        245,
        14,
        'S',
        'Rojo',
        128,
        'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=700&auto=format&fit=crop',
      ],
    ] as const;
    const count = await pool.query('SELECT COUNT(*)::int AS n FROM productos');
    if (count.rows[0].n === 0) {
      for (const [nombre, categoria, precio, stock, talla, color, costo, imagen] of samples) {
        const created = await pool.query(
          `INSERT INTO productos(categoria_id,nombre,precio,costo_unitario,imagen)
                    VALUES((SELECT id FROM categorias WHERE nombre=$1), $2,$3,$4,$5) RETURNING id`,
          [categoria, nombre, precio, costo, imagen],
        );
        await pool.query(
          `INSERT INTO variantes(producto_id,talla_id,color_id,stock)
                    VALUES($1,(SELECT id FROM tallas WHERE nombre=$2),(SELECT id FROM colores WHERE nombre=$3),$4)`,
          [created.rows[0].id, talla, color, stock],
        );
      }
    }
    console.log('Usuarios y catálogo de ejemplo listos. Cambia las claves antes de publicar.');
  } finally {
    await pool.end();
  }
}
seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
