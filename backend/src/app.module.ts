import { LogAccesoController } from './auth/log-acceso.controller';
import 'dotenv/config';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { DatabaseService } from './database/database.service';
import { AuthService } from './auth/auth.service';
import { AuthController } from './auth/auth.controller';
import { RolesGuard } from './auth/roles.guard';
import { ProductsService } from './products/products.service';
import { ProductsController } from './products/products.controller';
import { OrdersService } from './orders/orders.service';
import { OrdersController } from './orders/orders.controller';
import { QuotesService } from './quotes/quotes.service';
import { QuotesController } from './quotes/quotes.controller';
import { FinanzasController } from './reports/finanzas.controller';
import { ReportsController } from './reports/reports.controller';
import { UsersController } from './users/users.controller';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
  throw new Error('Configura JWT_SECRET de al menos 32 caracteres');
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: '8h' },
    }),
  ],
  controllers: [
    LogAccesoController,
    AuthController,
    ProductsController,
    OrdersController,
    QuotesController,
    ReportsController,
    FinanzasController,
    UsersController,
  ],
  providers: [DatabaseService, AuthService, RolesGuard, ProductsService, OrdersService, QuotesService],
})
export class AppModule {}
