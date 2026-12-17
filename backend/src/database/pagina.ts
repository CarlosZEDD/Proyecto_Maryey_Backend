import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { DatabaseService } from './database.service';

export class ConsultaPagina {
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 1000000,
    description: 'Página desde 1. Si se indica, devuelve 15 filas como máximo y el total filtrado.',
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  @IsOptional()
  pagina?: number;
}

// SQL y orden son constantes internas. Los valores del usuario siempre usan parámetros.
// Una misma consulta cuenta y recorta las filas para que la página y el total coincidan.
export async function paginar(
  db: DatabaseService,
  sql: string,
  orden: string,
  valores: unknown[],
  pagina?: number,
  limiteAnterior?: number,
) {
  if (!pagina) {
    const limite = limiteAnterior ? ' LIMIT ' + limiteAnterior : '';
    return (await db.query(`${sql} ORDER BY ${orden}${limite}`, valores)).rows;
  }
  const { rows } = await db.query(
    `
    WITH filtrados AS (${sql}),
    parte AS (SELECT * FROM filtrados ORDER BY ${orden} LIMIT 15 OFFSET $${valores.length + 1})
    SELECT (SELECT COUNT(*) FROM filtrados) AS total,
           COALESCE((SELECT json_agg(parte ORDER BY ${orden}) FROM parte),'[]'::json) AS items`,
    [...valores, (pagina - 1) * 15],
  );
  return { ...rows[0], pagina, porPagina: 15 };
}
