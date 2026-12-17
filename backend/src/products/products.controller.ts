import { ConsultaPagina } from '../database/pagina';
import { Query } from '@nestjs/common';
import { ApiProperty, ApiBody, ApiConsumes } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { writeFile } from 'node:fs/promises';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { Matches, MaxLength, Max, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ProductsService } from './products.service';

class MovimientoDto {
  @IsInt() @Min(1) @ApiProperty() id!: number;
  @Matches(/^(ENTRADA|SALIDA)$/) @ApiProperty() tipo!: 'ENTRADA' | 'SALIDA';
  @IsInt() @Min(1) @Max(1000000) @ApiProperty() cantidad!: number;
  @Matches(/\S/) @MaxLength(250) @ApiProperty() motivo!: string;
}
class ProductoDto {
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999)
  @ApiProperty({ required: false })
  costo?: number;

  @Matches(/\S/) @MaxLength(160) @ApiProperty() nombre!: string;
  @Matches(/\S/) @MaxLength(80) @ApiProperty() categoria!: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) @Max(9999999) @ApiProperty() precio!: number;
  @IsInt() @Min(0) @Max(1000000) @ApiProperty() stock!: number;
  @Matches(/\S/) @MaxLength(30) @ApiProperty() talla!: string;
  @Matches(/\S/) @MaxLength(60) @ApiProperty() color!: string;
  @IsOptional() @MaxLength(2000) @ApiProperty({ required: false }) descripcion?: string;
  @IsOptional()
  @Matches(/^(?:https:\/\/[^\s]+|\/uploads\/[\w.-]+|)$/)
  @MaxLength(2048)
  @ApiProperty({ required: false })
  imagen?: string;
}
@Controller('productos')
export class ProductsController {
  constructor(private service: ProductsService) {}
  @Get() list() {
    return this.service.list();
  }
  @Get('movimientos')
  @UseGuards(RolesGuard)
  @Roles('administrador', 'empleado')
  movimientos(@Query() f: ConsultaPagina) {
    return this.service.movimientos(f.pagina);
  }
  @Post('movimientos')
  @UseGuards(RolesGuard)
  @Roles('administrador', 'empleado')
  mover(@Body() data: MovimientoDto, @Req() req: any) {
    return this.service.mover(data, req.user.sub);
  }
  @Get('catalogos') catalogs() {
    return this.service.catalogs();
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles('administrador', 'empleado')
  create(@Body() body: ProductoDto, @Req() req: any) {
    if (body.costo != null && req.user.rol !== 'administrador')
      throw new ForbiddenException('Solo el administrador puede cambiar el costo');
    return this.service.save(body, undefined, req.user.sub);
  }
  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles('administrador', 'empleado')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: ProductoDto, @Req() req: any) {
    if (body.costo != null && req.user.rol !== 'administrador')
      throw new ForbiddenException('Solo el administrador puede cambiar el costo');
    return this.service.save(body, id, req.user.sub);
  }
  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles('administrador')
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.service.remove(id, req.user.sub);
  }
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { imagen: { type: 'string', format: 'binary' } } } })
  @Post('imagen')
  @UseGuards(RolesGuard)
  @Roles('administrador', 'empleado')
  @UseInterceptors(
    FileInterceptor('imagen', {
      limits: { fileSize: 3 * 1024 * 1024 },
      fileFilter: (_, file, cb) =>
        cb(
          null,
          ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype) &&
            /\.(jpg|jpeg|png|webp)$/i.test(file.originalname),
        ),
    }),
  )
  async upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Selecciona una imagen JPG, PNG o WebP menor a 3 MB');
    const b = file.buffer;
    const ext =
      b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
        ? 'png'
        : b.subarray(0, 3).toString('hex') === 'ffd8ff'
          ? 'jpg'
          : b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP'
            ? 'webp'
            : '';
    if (!ext) throw new BadRequestException('El contenido no corresponde a una imagen admitida');
    const nombre = randomUUID() + '.' + ext;
    await writeFile(join(process.cwd(), 'uploads', nombre), b);
    return { url: '/uploads/' + nombre };
  }
}
