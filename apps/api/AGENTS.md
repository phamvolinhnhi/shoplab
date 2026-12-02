# apps/api – NestJS rules

- One folder per feature: `<feature>.module.ts`, `.controller.ts`, `.service.ts`, `.dto.ts`, `.service.spec.ts`.
- Controllers stay thin: validation via DTO + class-validator, logic in services.
- Entities live in `src/database/entities.ts` and must be added to `ENTITIES`.
- Schema change → `pnpm typeorm migration:generate src/database/migrations/<Name>`; never `synchronize`.
- Multi-table writes use `dataSource.transaction`.
- Auth: protect user routes with `@UseGuards(JwtAuthGuard)` and read the user via `@CurrentUser()`.
- Errors: throw Nest HTTP exceptions (`NotFoundException`, `BadRequestException`, `ConflictException`).
- Money is integer cents (`priceCents`, `totalCents`). Never use floats.
- Tests: unit tests mock repositories (see `cart.service.spec.ts`); flows go into `test/*.e2e-spec.ts`.
- Add `@ApiTags`/`@ApiBearerAuth` to new controllers so Swagger stays complete.
