import { IsInt } from 'class-validator';

export class AddCartItemDto {
  @IsInt()
  productId: number;

  // SEEDED BUG (backlog B-20): no @Min(1) -> quantity 0 or negative is accepted.
  @IsInt()
  quantity: number;
}
