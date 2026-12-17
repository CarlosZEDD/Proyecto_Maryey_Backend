import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';
import { Request } from 'express';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { PoolClient } from 'pg';
import * as bcrypt from 'bcryptjs';
import * as svg from 'svg-captcha';
import { validarClave } from './politica';

import { configuracion, entregarCorreo } from './correo';

const hash = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class AuthService {
  constructor(
    private db: DatabaseService,
    private jwt: JwtService,
  ) {}

  async captcha() {
    const reto = randomUUID();
    const { data, text } = svg.create({
      size: 5,
      noise: 3,
      charPreset: '23456789ABCDEFGHJKMNPQRSTUVWXYZ',
    });
    await this.db.query('DELETE FROM retos WHERE vence<=now()');
    await this.db.query("INSERT INTO retos VALUES($1,$2,now()+interval '3 minutes')", [
      reto,
      hash(reto + text),
    ]);
    return { reto, imagen: 'data:image/svg+xml;base64,' + Buffer.from(data).toString('base64') };
  }

  async verificar({ reto, respuesta }: { reto: string; respuesta: string }) {
    const result = await this.db.query(
      'DELETE FROM retos WHERE id=$1 AND vence>now() RETURNING solucion',
      [reto],
    );
    if (result.rows[0]?.solucion !== hash(reto + respuesta.toUpperCase()))
      throw new BadRequestException('CAPTCHA incorrecto o vencido. Intenta con la nueva imagen.');
  }

  private async registrarEvento(
    client: PoolClient,
    id: number,
    sid: string,
    evento: string,
    req: Request,
  ) {
    const ua = req.get('user-agent') || '';
    const browser = ['Edg', 'OPR', 'Firefox', 'Chrome', 'Safari'].find((b) => ua.includes(b + '/'));
    const ip = (req.ip || req.socket.remoteAddress || '').replace(/^::ffff:/, '');
    await client.query(
      'INSERT INTO log_acceso(usuario_id,sesion_id,evento,ip,browser) VALUES($1,$2,$3,$4,$5)',
      [
        id,
        sid,
        evento,
        ip,
        browser === 'Edg' ? 'Edge' : browser === 'OPR' ? 'Opera' : browser || ua.slice(0, 80) || 'Otro',
      ],
    );
  }

  async login(email: string, password: string, req: Request) {
    // Serializar los intentos de la cuenta. Los errores se lanzan después del COMMIT.
    const result = await this.db.transaction(async (client) => {
      const { rows } = await client.query(
        `
                SELECT u.*,r.nombre AS rol, bloqueo_hasta>now() AS bloqueado
                FROM usuarios u JOIN roles r ON r.id=u.rol_id
                WHERE u.email=lower($1) AND u.activo FOR UPDATE OF u`,
        [email],
      );
      const user = rows[0];
      if (!user) return null;
      if (user.bloqueado) return 'bloqueado';
      const { id, nombre, rol } = user;
      if (!(await bcrypt.compare(password, user.password_hash))) {
        const n = user.bloqueo_hasta ? 1 : user.intentos + 1;
        await client.query(
          `UPDATE usuarios SET intentos=$2::int,
                    bloqueo_hasta=CASE WHEN $2::int>=3 THEN now()+interval '5 minutes' END WHERE id=$1`,
          [id, n],
        );
        return n >= 3 ? 'bloqueado' : null;
      }
      await client.query('UPDATE usuarios SET intentos=0,bloqueo_hasta=NULL WHERE id=$1', [id]);
      const sid = randomUUID();
      await client.query(
        "INSERT INTO sesiones(id,usuario_id,vence) VALUES($1,$2,now()+interval '8 hours')",
        [sid, id],
      );
      await this.registrarEvento(client, id, sid, 'INGRESO', req);
      return {
        token: this.jwt.sign({ sub: id, rol, sid }),
        usuario: { id, nombre, email: user.email, rol },
      };
    });
    if (result === 'bloqueado')
      throw new HttpException('Cuenta bloqueada durante 5 minutos desde el tercer fallo.', 429);
    if (!result) throw new UnauthorizedException('Correo o contraseña incorrectos');
    return result;
  }

  async logout(id: number, sid: string, req: Request) {
    return this.db.transaction(async (client) => {
      const result = await client.query(
        'UPDATE sesiones SET cerrada=now() WHERE id=$1 AND usuario_id=$2 AND cerrada IS NULL',
        [sid, id],
      );
      if (result.rowCount) await this.registrarEvento(client, id, sid, 'SALIDA', req);
      return { ok: true };
    });
  }

  async register(nombre: string, email: string, password: string) {
    validarClave(password);
    const result = await this.db.query(
      `INSERT INTO usuarios(rol_id,nombre,email,password_hash)
            VALUES ((SELECT id FROM roles WHERE nombre='cliente'),$1,LOWER($2),$3)
            ON CONFLICT(email) DO NOTHING RETURNING id`,
      [nombre, email, await bcrypt.hash(password, 12)],
    );
    if (!result.rowCount) throw new ConflictException('Este correo ya está registrado');
    return { ok: true };
  }

  async forgot(email: string) {
    let origen: string;
    try {
      origen = configuracion().origen;
    } catch {
      throw new ServiceUnavailableException(
        'El envío de correo aún no está configurado. Contacta al administrador de MARYEY.',
      );
    }
    const token = randomBytes(32).toString('hex');
    const result = await this.db.query(
      `UPDATE usuarios SET reset_hash=$2,reset_hasta=now()+interval '15 minutes'
            WHERE email=lower($1) AND activo AND (reset_hasta IS NULL OR reset_hasta<now()+interval '14 minutes')
            RETURNING email`,
      [email, hash(token)],
    );
    if (result.rowCount) {
      const url = origen + '/#/reset/' + token;
      // Mismo mensaje para cuentas existentes y desconocidas. Nunca se registra el enlace en modo correo.
      void this.enviar(result.rows[0].email, url).catch(async (err) => {
        const code = String(err?.code || '');
        console.error(
          'Falló el envío del correo. Ejecuta la verificación de correo.',
          /^[A-Z_]+$/.test(code) ? code : '',
        );
        await this.db
          .query('UPDATE usuarios SET reset_hash=NULL, reset_hasta=NULL WHERE reset_hash=$1', [
            hash(token),
          ])
          .catch(() => console.error('No se pudo anular el enlace fallido'));
      });
    }
    return { ok: true };
  }

  private async enviar(email: string, url: string) {
    return entregarCorreo(email, url);
  }

  async reset(token: string, password: string) {
    validarClave(password);
    const digest = hash(token);
    const invalid = new BadRequestException('Enlace vencido o ya utilizado');
    if (
      !(
        await this.db.query('SELECT 1 FROM usuarios WHERE reset_hash=$1 AND reset_hasta>now()', [
          digest,
        ])
      ).rowCount
    )
      throw invalid;
    const nueva = await bcrypt.hash(password, 12);
    return this.db.transaction(async (client) => {
      const { rows } = await client.query(
        `UPDATE usuarios SET password_hash=$1,reset_hash=NULL,reset_hasta=NULL,
                bloqueo_hasta=NULL,intentos=0 WHERE reset_hash=$2 AND reset_hasta>now() AND activo RETURNING id`,
        [nueva, digest],
      );
      if (!rows.length) throw invalid;
      await client.query('UPDATE sesiones SET cerrada=now() WHERE usuario_id=$1 AND cerrada IS NULL', [
        rows[0].id,
      ]);
      return { ok: true };
    });
  }
}
