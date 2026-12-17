import { isEmail } from 'class-validator';
import nodemailer from 'nodemailer';

export function configuracion() {
  const env = process.env;
  const base = new URL(env.FRONTEND_URL || 'http://localhost:5173');
  if (
    !['http:', 'https:'].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.pathname !== '/' ||
    base.search ||
    base.hash
  )
    throw Error('FRONTEND_URL debe ser el origen de la tienda');
  const remitente = (env.MAIL_FROM || env.SMTP_USER || '').trim();
  const modo = (env.RECOVERY_MODE || 'smtp').trim().toLowerCase();
  if (modo === 'console' && env.NODE_ENV === 'test' && !env.SMTP_PASS && !env.BREVO_API_KEY) {
    return { modo, remitente, origen: base.origin };
  }
  if (!isEmail(remitente)) throw Error('Configura MAIL_FROM con un remitente válido');
  if (modo === 'brevo' || (modo === 'console' && env.BREVO_API_KEY)) {
    if (!env.BREVO_API_KEY?.trim()) throw Error('Falta BREVO_API_KEY');
    return { modo: 'brevo', remitente, origen: base.origin, llave: env.BREVO_API_KEY.trim() };
  }
  if (modo !== 'smtp' && !(modo === 'console' && env.SMTP_PASS))
    throw Error('Usa RECOVERY_MODE=smtp o brevo');
  const host = (env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(env.SMTP_PORT || 465);
  const user = (env.SMTP_USER || remitente).trim();
  const pass = host === 'smtp.gmail.com' ? env.SMTP_PASS?.replace(/\s/g, '') : env.SMTP_PASS;
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !pass?.trim())
    throw Error('Revisa SMTP_HOST, SMTP_PORT, SMTP_USER y SMTP_PASS');
  return {
    modo: 'smtp',
    remitente,
    origen: base.origin,
    smtp: {
      host,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      disableFileAccess: true,
      disableUrlAccess: true,
    },
  };
}

export async function verificarCorreo() {
  const cfg = configuracion();
  if (cfg.smtp) return nodemailer.createTransport(cfg.smtp).verify();
  if (cfg.llave) {
    const r = await fetch('https://api.brevo.com/v3/senders', {
      headers: { 'api-key': cfg.llave },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw Error('No se pudo consultar el remitente en Brevo');
    const datos = (await r.json()) as { senders: { email: string; active: boolean }[] };
    if (!datos.senders?.some((s) => s.active && s.email.toLowerCase() === cfg.remitente.toLowerCase()))
      throw Error('Remitente sin verificar');
    return true;
  }
  throw Error('Modo local sin envío');
}

export async function entregarCorreo(email: string, url: string) {
  const cfg = configuracion();
  if (cfg.modo === 'console') throw Error('Las pruebas deben inyectar su propio transporte de correo.');
  const subject = 'Restablece tu contraseña de MARYEY';
  const text =
    'Recibimos una solicitud para cambiar tu contraseña de MARYEY. Abre este enlace de un solo uso en los próximos 15 minutos:\n\n' +
    url +
    '\n\nSi no lo solicitaste, ignora el correo.';
  const html = `<div style="font:16px/1.6 Arial,sans-serif;max-width:550px;margin:auto;padding:28px;color:#30232b">
    <strong style="font-size:23px;letter-spacing:3px;color:#812142">MARYEY</strong>
    <h1 style="font-size:24px">Recupera tu cuenta</h1>
    <p>Usa este enlace una sola vez durante los próximos <b>15 minutos</b> para elegir una contraseña nueva.</p>
    <p style="padding:14px 0"><a style="background:#812142;padding:14px 20px;color:#fff;text-decoration:none;border-radius:8px" href="${url}">Cambiar contraseña</a></p>
    <p>Si el botón no abre la tienda, copia el enlace en tu navegador.</p><p style="word-break:break-all;font-size:13px">${url}</p>
    <p>Si no solicitaste el cambio, puedes ignorar este correo.</p></div>`;
  const sender = { name: 'MARYEY', email: cfg.remitente };
  if (cfg.smtp) {
    const envio = await nodemailer.createTransport(cfg.smtp).sendMail({
      from: { name: sender.name, address: sender.email },
      to: { address: email, name: '' },
      subject,
      text,
      html,
    });
    if (!envio.accepted.length) throw Error('Correo rechazado');
    return;
  }
  if (!cfg.llave) throw Error('Falta la configuración de envío');
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': cfg.llave, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender, to: [{ email }], subject, textContent: text, htmlContent: html }),
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error('El proveedor rechazó el correo');
}
