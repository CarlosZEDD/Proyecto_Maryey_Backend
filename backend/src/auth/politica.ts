import { BadRequestException } from '@nestjs/common';

export function fuerza(clave: string) {
  const clases = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9\s]/].filter((re) => re.test(clave)).length;
  if (clave.length < 8 || clases < 3 || Buffer.byteLength(clave) > 72) return 'Débil';
  return clave.length >= 12 && clases === 4 ? 'Fuerte' : 'Intermedio';
}

export function validarClave(clave: string) {
  if (fuerza(clave) === 'Débil') {
    throw new BadRequestException(
      'Usa al menos 8 caracteres y combina 3 de estos grupos (mayúsculas, minúsculas, números y símbolos). Máximo 72 bytes.',
    );
  }
}
