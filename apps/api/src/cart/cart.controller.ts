import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { JwtPayload } from '../auth/auth.service';
import { CurrentUser, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AddCartItemDto } from './cart.dto';
import { CartService } from './cart.service';

@ApiTags('cart')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  get(@CurrentUser() user: JwtPayload) {
    return this.cart.get(user.sub);
  }

  @Post('items')
  add(@CurrentUser() user: JwtPayload, @Body() dto: AddCartItemDto) {
    return this.cart.add(user.sub, dto);
  }

  @Delete('items/:productId')
  remove(@CurrentUser() user: JwtPayload, @Param('productId', ParseIntPipe) productId: number) {
    return this.cart.remove(user.sub, productId);
  }
}
