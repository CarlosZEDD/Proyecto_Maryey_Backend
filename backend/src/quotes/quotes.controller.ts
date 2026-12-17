import { ConsultaPagina } from '../database/pagina';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  Query,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  IsOptional,
  IsDateString,
  ArrayMaxSize,
  Max,
  IsInt,
  Min,
  Matches,
  MaxLength,
  IsArray,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { QuotesService } from './quotes.service';
class QuotesItemDto {
  @IsInt() @Min(1) @ApiProperty() id!: number;
  @IsInt() @Min(1) @Max(1000000) @ApiProperty() cantidad!: number;
}
class CotizacionDto {
  @IsString() @MaxLength(120) @Matches(/\p{L}/u) @ApiProperty() cliente!: string;
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => QuotesItemDto)
  @ApiProperty({ type: [QuotesItemDto] })
  items!: QuotesItemDto[];
}
export class FiltrosCotizacion extends ConsultaPagina {
  @ApiPropertyOptional({ format: 'date', description: 'Día de registro en Bolivia, AAAA-MM-DD.' })
  @IsOptional()
  @Matches(/^[1-9]\d{3}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  fecha?: string;
  @ApiPropertyOptional({ description: 'Parte del nombre del cliente.' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  cliente?: string;
  @ApiPropertyOptional({ description: 'Parte del nombre del empleado o administrador que atendió.' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  responsable?: string;
}

@Controller('cotizaciones')
@UseGuards(RolesGuard)
@Roles('administrador', 'empleado')
export class QuotesController {
  constructor(private service: QuotesService) {}
  @Get() list(@Query() filtros: FiltrosCotizacion) {
    return this.service.list(filtros);
  }
  @Get(':id') detail(@Param('id', ParseIntPipe) id: number) {
    return this.service.detail(id);
  }
  @Post() create(@Req() req: any, @Body() data: CotizacionDto) {
    return this.service.create(req.user.sub, data.cliente, data.items);
  }
}
